import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { mapOrder } from '@/lib/server/mappers';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const orders = await prisma.order.findMany({
      where: { buyerId: auth.user.sub },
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
    });
    return NextResponse.json({ data: orders.map(mapOrder) });
  } catch (err) {
    console.error('My orders error:', err);
    return NextResponse.json({ message: 'Failed to load orders' }, { status: 500 });
  }
}
