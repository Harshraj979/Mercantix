import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapOrder } from '@/lib/server/mappers';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req, [RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        include: {
          orderItems: {
            include: {
              vendor: { select: { storeName: true } },
              product: { select: { name: true, slug: true } },
            },
          },
          payment: true,
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.order.count(),
    ]);

    return NextResponse.json({
      data: orders.map(mapOrder),
      meta: { total },
    });
  } catch (err) {
    console.error('Admin orders error:', err);
    return NextResponse.json({ message: 'Failed to load orders' }, { status: 500 });
  }
}
