import { NextRequest, NextResponse } from 'next/server';
import { prisma, OrderStatus } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { sendEmail } from '@/lib/server/email';

function deriveOrderStatus(
  itemStatuses: string[],
  currentOrderStatus: OrderStatus,
): OrderStatus {
  if (itemStatuses.every((s) => s === 'CANCELLED')) return 'CANCELLED';
  const active = itemStatuses.filter((s) => s !== 'CANCELLED');
  if (active.every((s) => s === 'DELIVERED')) return 'DELIVERED';
  if (active.every((s) => s === 'SHIPPED' || s === 'DELIVERED')) return 'SHIPPED';
  if (
    (currentOrderStatus === 'PAID' || currentOrderStatus === 'PENDING_PAYMENT') &&
    active.some((s) => s === 'ACCEPTED' || s === 'PACKED' || s === 'SHIPPED' || s === 'DELIVERED')
  ) {
    return 'PROCESSING';
  }
  return currentOrderStatus;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { itemId: string } },
) {
  const auth = requireAuth(req, [RoleName.VENDOR, RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    const item = await prisma.orderItem.findUnique({ where: { id: params.itemId } });
    if (!item) {
      return NextResponse.json({ message: 'Order item not found' }, { status: 404 });
    }
    if (!auth.user.roles.includes(RoleName.ADMIN) && item.vendorId !== vendor?.id) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const { status, trackingNumber, trackingCarrier } = await req.json();

    const updated = await prisma.$transaction(async (tx) => {
      const updatedItem = await tx.orderItem.update({
        where: { id: params.itemId },
        data: {
          status,
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
          ...(trackingCarrier !== undefined ? { trackingCarrier } : {}),
        },
        include: {
          product: { select: { name: true } },
          order: {
            include: {
              buyer: { select: { email: true } },
              orderItems: { select: { status: true } },
            },
          },
        },
      });

      const nextOrderStatus = deriveOrderStatus(
        updatedItem.order.orderItems.map((i) => i.status),
        updatedItem.order.status,
      );

      if (nextOrderStatus !== updatedItem.order.status) {
        await tx.order.update({
          where: { id: updatedItem.orderId },
          data: { status: nextOrderStatus },
        });
        await tx.orderEvent.create({
          data: {
            orderId: updatedItem.orderId,
            previousStatus: updatedItem.order.status,
            newStatus: nextOrderStatus,
            actorId: auth.user.sub,
          },
        });
      }

      return updatedItem;
    });

    if ((status === 'SHIPPED' || status === 'DELIVERED') && updated.order?.buyer?.email) {
      const tracking = updated.trackingNumber ? ` (Tracking: ${updated.trackingNumber})` : '';
      await sendEmail({
        to: updated.order.buyer.email,
        subject: `Order item ${status.toLowerCase()}: ${updated.product.name}`,
        html: `<p>Your item <strong>${updated.product.name}</strong> is now <strong>${status}</strong>${tracking}.</p>`,
      });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error('Update order item status error:', err);
    return NextResponse.json({ message: 'Failed to update order item' }, { status: 500 });
  }
}
