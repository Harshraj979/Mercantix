import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { mapProduct } from '@/lib/server/mappers';
import { cacheGet, cacheSet } from '@/lib/server/redis';

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } },
) {
  const start = performance.now();
  try {
    const cacheKey = `products:slug:${params.slug}`;
    const cached = await cacheGet<any>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'X-Cache': 'HIT',
          'X-Response-Time': `${Math.round(performance.now() - start)}ms`,
        },
      });
    }

    const product = await prisma.product.findUnique({
      where: { slug: params.slug },
      include: {
        vendor: { select: { storeName: true } },
        category: { select: { name: true } },
        inventory: true,
        images: { orderBy: { position: 'asc' } },
        variants: { include: { inventory: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    const mapped = mapProduct(product);
    await cacheSet(cacheKey, mapped, 120);

    return NextResponse.json(mapped, {
      headers: {
        'X-Cache': 'MISS',
        'X-Response-Time': `${Math.round(performance.now() - start)}ms`,
      },
    });
  } catch (err) {
    console.error('Get product by slug error:', err);
    return NextResponse.json({ message: 'Failed to load product' }, { status: 500 });
  }
}
