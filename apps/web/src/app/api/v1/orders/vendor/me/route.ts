import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapOrder } from '@/lib/server/mappers';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req, [RoleName.VENDOR, RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    if (!vendor) {
      return NextResponse.json({ data: [], meta: { total: 0 } });
    }

    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));

    const orders = await prisma.order.findMany({
      where: { orderItems: { some: { vendorId: vendor.id } } },
      include: {
        orderItems: {
          where: { vendorId: vendor.id },
          include: {
            vendor: { select: { storeName: true } },
            product: { select: { name: true, slug: true } },
          },
        },
        payment: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return NextResponse.json({
      data: orders.map(mapOrder),
      meta: { total: orders.length },
    });
  } catch (err) {
    console.error('Vendor orders error:', err);
    return NextResponse.json({ message: 'Failed to load vendor orders' }, { status: 500 });
  }
}
