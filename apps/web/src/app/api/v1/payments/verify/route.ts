import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { sendEmail } from '@/lib/server/email';
import { verifyRazorpaySignature } from '@/lib/server/razorpay';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const { orderId, providerReference, razorpayPaymentId, signature } = await req.json();
    if (!orderId || !providerReference) {
      return NextResponse.json(
        { message: 'orderId and providerReference are required' },
        { status: 400 },
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        buyer: { select: { email: true } },
        payment: true,
        orderItems: { include: { vendor: { select: { commissionRate: true } } } },
      },
    });
    if (!order || order.buyerId !== auth.user.sub || !order.payment) {
      return NextResponse.json({ message: 'Payment record not found' }, { status: 404 });
    }
    if (order.payment.providerReference !== providerReference) {
      return NextResponse.json({ message: 'Invalid provider reference' }, { status: 400 });
    }

    const razorpaySecret = process.env.RAZORPAY_KEY_SECRET;
    if (razorpaySecret && order.payment.provider === 'RAZORPAY') {
      if (!razorpayPaymentId || !signature) {
        return NextResponse.json({ message: 'Razorpay paymentId and signature are required' }, { status: 400 });
      }
      if (!verifyRazorpaySignature(providerReference, razorpayPaymentId, signature, razorpaySecret)) {
        return NextResponse.json({ message: 'Invalid payment signature' }, { status: 400 });
      }
    }

    if (order.payment.status === 'CAPTURED') {
      return NextResponse.json({
        ...order.payment,
        amount: Number(order.payment.amount),
      });
    }

    const payment = await prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.update({
        where: { id: order.payment!.id },
        data: { status: 'CAPTURED' },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: 'PAID' },
      });

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          previousStatus: order.status,
          newStatus: 'PAID',
          actorId: auth.user.sub,
        },
      });

      for (const item of order.orderItems) {
        await tx.inventory.updateMany({
          where: {
            productId: item.productId,
            reservedQuantity: { gte: item.quantity },
          },
          data: { reservedQuantity: { decrement: item.quantity } },
        });

        const gross = Number(item.unitPrice) * item.quantity;
        const commission = Math.round(((gross * Number(item.vendor.commissionRate)) / 100) * 100) / 100;
        const net = Math.round((gross - commission) * 100) / 100;

        await tx.vendorPayout.create({
          data: {
            orderItemId: item.id,
            vendorId: item.vendorId,
            grossAmount: gross,
            commission,
            netAmount: net,
            status: 'PENDING',
          },
        });
      }

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'Payment',
          aggregateId: updatedPayment.id,
          eventType: 'PAYMENT_CAPTURED',
          payload: { orderId: order.id, paymentId: updatedPayment.id, amount: Number(order.total) },
        },
      });

      return updatedPayment;
    });

    if (order.buyer?.email) {
      await sendEmail({
        to: order.buyer.email,
        subject: `Order Confirmed — Mercantix (${order.id})`,
        html: `<p>Your payment of <strong>₹${Number(order.total).toFixed(2)}</strong> was received. Order ID: <code>${order.id}</code>.</p>`,
      });
    }

    return NextResponse.json({
      ...payment,
      amount: Number(payment.amount),
    });
  } catch (err) {
    console.error('Verify payment error:', err);
    return NextResponse.json({ message: 'Failed to verify payment' }, { status: 500 });
  }
}
