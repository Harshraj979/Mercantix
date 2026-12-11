import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapProduct } from '@/lib/server/mappers';
import { cacheGet, cacheSet, invalidateCatalogCache } from '@/lib/server/redis';

const productInclude = {
  vendor: { select: { storeName: true } },
  category: { select: { name: true } },
  inventory: true,
  images: { orderBy: { position: 'asc' as const } },
  variants: { include: { inventory: true } },
};

export async function GET(req: NextRequest) {
  const start = performance.now();
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search')?.trim() || '';
    const categoryId = searchParams.get('categoryId')?.trim() || '';
    const minPriceRaw = searchParams.get('minPrice') || '';
    const maxPriceRaw = searchParams.get('maxPrice') || '';
    const sort = searchParams.get('sort') || 'newest';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));

    const cacheKey = `products:list:${JSON.stringify({ search, categoryId, minPriceRaw, maxPriceRaw, sort, page, limit })}`;
    const cached = await cacheGet<any>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'X-Cache': 'HIT',
          'X-Response-Time': `${Math.round(performance.now() - start)}ms`,
        },
      });
    }

    const where: any = { status: 'ACTIVE' };
    if (categoryId) {
      const children = await prisma.category.findMany({
        where: { parentId: categoryId },
        select: { id: true },
      });
      where.categoryId = children.length > 0
        ? { in: [categoryId, ...children.map((c) => c.id)] }
        : categoryId;
    }

    const minPrice = minPriceRaw ? Number(minPriceRaw) : NaN;
    const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : NaN;
    if (Number.isFinite(minPrice) || Number.isFinite(maxPrice)) {
      where.price = {};
      if (Number.isFinite(minPrice) && minPrice >= 0) where.price.gte = minPrice;
      if (Number.isFinite(maxPrice) && maxPrice >= 0) where.price.lte = maxPrice;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { tags: { has: search.toLowerCase() } },
      ];
    }

    const orderBy =
      sort === 'price_asc'
        ? { price: 'asc' as const }
        : sort === 'price_desc'
          ? { price: 'desc' as const }
          : { createdAt: 'desc' as const };

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    const payload = {
      data: items.map(mapProduct),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };

    await cacheSet(cacheKey, payload, 60);

    return NextResponse.json(payload, {
      headers: {
        'X-Cache': 'MISS',
        'X-Response-Time': `${Math.round(performance.now() - start)}ms`,
      },
    });
  } catch (err) {
    console.error('List products error:', err);
    return NextResponse.json({ message: 'Failed to load products' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req, [RoleName.VENDOR, RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    if (!vendor) {
      return NextResponse.json({ message: 'Vendor profile not found' }, { status: 404 });
    }
    if (vendor.status !== 'APPROVED') {
      return NextResponse.json({ message: 'Vendor must be APPROVED to create products' }, { status: 403 });
    }

    const body = await req.json();
    const name = String(body.name || '').trim();
    const price = Number(body.price);
    const stock = Math.max(0, parseInt(String(body.stock ?? 0), 10) || 0);
    if (!name || !body.categoryId || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ message: 'Name, categoryId, and positive price are required' }, { status: 400 });
    }

    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${baseSlug}-${Date.now().toString(36)}`;

    const created = await prisma.product.create({
      data: {
        vendorId: vendor.id,
        categoryId: body.categoryId,
        name,
        slug,
        description: body.description || null,
        tags: Array.isArray(body.tags) ? body.tags : [],
        price,
        status: 'ACTIVE',
        inventory: { create: { availableQuantity: stock, reservedQuantity: 0 } },
        images: Array.isArray(body.images) && body.images.length > 0
          ? {
              create: body.images.map((img: any, idx: number) => ({
                storageKey: String(img.storageKey),
                altText: img.altText || name,
                position: typeof img.position === 'number' ? img.position : idx,
              })),
            }
          : undefined,
      },
      include: productInclude,
    });

    await invalidateCatalogCache();

    return NextResponse.json(mapProduct(created), { status: 201 });
  } catch (err) {
    console.error('Create product error:', err);
    return NextResponse.json({ message: 'Failed to create product' }, { status: 500 });
  }
}
