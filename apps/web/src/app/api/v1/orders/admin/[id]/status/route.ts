import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapOrder } from '@/lib/server/mappers';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, [RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const existing = await prisma.order.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }

    const { status, note } = await req.json();
    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: params.id },
        data: { status },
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

      await tx.orderEvent.create({
        data: {
          orderId: params.id,
          previousStatus: existing.status,
          newStatus: status,
          actorId: auth.user.sub,
          metadata: note ? { note } : undefined,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: auth.user.sub,
          action: 'ADMIN_ORDER_STATUS_OVERRIDE',
          entityType: 'Order',
          entityId: params.id,
          metadata: { previousStatus: existing.status, newStatus: status, note },
        },
      });

      return order;
    });

    return NextResponse.json(mapOrder(updated));
  } catch (err) {
    console.error('Admin order override error:', err);
    return NextResponse.json({ message: 'Failed to update order status' }, { status: 500 });
  }
}
