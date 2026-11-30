import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapProduct } from '@/lib/server/mappers';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req, [RoleName.VENDOR, RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    if (!vendor) {
      return NextResponse.json({ data: [], meta: { total: 0, page: 1, limit: 50, totalPages: 1 } });
    }

    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));

    const items = await prisma.product.findMany({
      where: { vendorId: vendor.id },
      include: {
        vendor: { select: { storeName: true } },
        category: { select: { name: true } },
        inventory: true,
        images: { orderBy: { position: 'asc' } },
        variants: { include: { inventory: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return NextResponse.json({
      data: items.map(mapProduct),
      meta: { total: items.length, page: 1, limit, totalPages: 1 },
    });
  } catch (err) {
    console.error('Vendor products error:', err);
    return NextResponse.json({ message: 'Failed to load vendor products' }, { status: 500 });
  }
}
