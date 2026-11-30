import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { validateCouponForSubtotal } from '@/lib/server/commerce';
import { mapOrder } from '@/lib/server/mappers';

const orderInclude = {
  orderItems: {
    include: {
      vendor: { select: { storeName: true } },
      product: { select: { name: true, slug: true } },
    },
  },
  payment: true,
};

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const { shippingAddressId, couponCode, idempotencyKey } = await req.json();
    if (!shippingAddressId || !idempotencyKey) {
      return NextResponse.json(
        { message: 'shippingAddressId and idempotencyKey are required' },
        { status: 400 },
      );
    }

    // Idempotency check
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey: String(idempotencyKey) },
      include: orderInclude,
    });
    if (existingOrder) {
      if (existingOrder.buyerId !== auth.user.sub) {
        return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
      }
      return NextResponse.json(mapOrder(existingOrder));
    }

    const address = await prisma.address.findFirst({
      where: { id: shippingAddressId, userId: auth.user.sub },
    });
    if (!address) {
      return NextResponse.json({ message: 'Shipping address not found' }, { status: 404 });
    }

    const order = await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { buyerId: auth.user.sub },
        include: {
          items: {
            include: {
              product: {
                include: {
                  vendor: { select: { id: true, commissionRate: true } },
                  inventory: true,
                },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new Error('EMPTY_CART');
      }

      let subtotal = 0;
      let platformFee = 0;

      for (const item of cart.items) {
        if (item.product.status !== 'ACTIVE' || !item.product.inventory) {
          throw new Error(`PRODUCT_UNAVAILABLE:${item.product.name}`);
        }

        const updatedInv = await tx.inventory.updateMany({
          where: {
            productId: item.productId,
            availableQuantity: { gte: item.quantity },
            version: item.product.inventory.version,
          },
          data: {
            availableQuantity: { decrement: item.quantity },
            reservedQuantity: { increment: item.quantity },
            version: { increment: 1 },
          },
        });

        if (updatedInv.count === 0) {
          throw new Error(`OUT_OF_STOCK:${item.product.name}`);
        }

        const lineTotal = Number(item.product.price) * item.quantity;
        subtotal += lineTotal;
        platformFee += (lineTotal * Number(item.product.vendor.commissionRate)) / 100;
      }

      subtotal = Math.round(subtotal * 100) / 100;
      platformFee = Math.round(platformFee * 100) / 100;

      let couponId: string | null = null;
      let couponDiscount = 0;
      if (couponCode) {
        const couponRes = await validateCouponForSubtotal(String(couponCode), subtotal);
        if (!couponRes.isValid || !couponRes.couponId) {
          throw new Error(`INVALID_COUPON:${couponRes.message}`);
        }
        couponId = couponRes.couponId;
        couponDiscount = couponRes.discountAmount;

        await tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      const taxableSubtotal = Math.max(0, subtotal - couponDiscount);
      const tax = Math.round(taxableSubtotal * 0.18 * 100) / 100;
      const total = Math.round((taxableSubtotal + tax) * 100) / 100;

      const created = await tx.order.create({
        data: {
          buyerId: auth.user.sub,
          shippingAddressId,
          couponId,
          couponDiscount,
          status: 'PENDING_PAYMENT',
          subtotal,
          tax,
          shippingFee: 0,
          platformFee,
          total,
          idempotencyKey: String(idempotencyKey),
          orderItems: {
            create: cart.items.map((item) => ({
              vendorId: item.product.vendorId,
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.product.price,
              status: 'PENDING',
            })),
          },
          events: {
            create: {
              newStatus: 'PENDING_PAYMENT',
              actorId: auth.user.sub,
            },
          },
        },
        include: orderInclude,
      });

      if (couponId) {
        await tx.couponUsage.create({
          data: {
            couponId,
            userId: auth.user.sub,
            orderId: created.id,
          },
        });
      }

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'Order',
          aggregateId: created.id,
          eventType: 'ORDER_CREATED',
          payload: { orderId: created.id, buyerId: auth.user.sub, total },
        },
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return created;
    });

    return NextResponse.json(mapOrder(order), { status: 201 });
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg === 'EMPTY_CART') {
      return NextResponse.json({ message: 'Your cart is empty' }, { status: 400 });
    }
    if (msg.startsWith('OUT_OF_STOCK:') || msg.startsWith('PRODUCT_UNAVAILABLE:')) {
      return NextResponse.json(
        { message: `Insufficient stock for ${msg.split(':')[1]}` },
        { status: 409 },
      );
    }
    if (msg.startsWith('INVALID_COUPON:')) {
      return NextResponse.json({ message: msg.slice('INVALID_COUPON:'.length) }, { status: 400 });
    }
    console.error('Checkout error:', err);
    return NextResponse.json({ message: 'Failed to place order' }, { status: 500 });
  }
}
