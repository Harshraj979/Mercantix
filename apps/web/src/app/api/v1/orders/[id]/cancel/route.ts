import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { mapOrder } from '@/lib/server/mappers';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: { orderItems: true, payment: true },
    });

    if (!order || order.buyerId !== auth.user.sub) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }
    if (order.status !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { message: 'Only unpaid pending orders can be cancelled' },
        { status: 400 },
      );
    }

    const cancelled = await prisma.$transaction(async (tx) => {
      for (const item of order.orderItems) {
        await tx.inventory.updateMany({
          where: {
            productId: item.productId,
            reservedQuantity: { gte: item.quantity },
          },
          data: {
            availableQuantity: { increment: item.quantity },
            reservedQuantity: { decrement: item.quantity },
            version: { increment: 1 },
          },
        });
      }

      await tx.orderItem.updateMany({
        where: { orderId: order.id },
        data: { status: 'CANCELLED' },
      });

      if (order.payment && order.payment.status !== 'CAPTURED') {
        await tx.payment.update({
          where: { id: order.payment.id },
          data: { status: 'FAILED' },
        });
      }

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          previousStatus: order.status,
          newStatus: 'CANCELLED',
          actorId: auth.user.sub,
        },
      });

      return tx.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED' },
        include: {
          orderItems: {
            include: {
              vendor: { select: { storeName: true } },
              product: { select: { name: true, slug: true } },
            },
          },
          payment: true,
        },
      });
    });

    return NextResponse.json(mapOrder(cancelled));
  } catch (err) {
    console.error('Cancel order error:', err);
    return NextResponse.json({ message: 'Failed to cancel order' }, { status: 500 });
  }
}
