import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';

async function createRazorpayOrder(amountInMajorUnits: number, currency: string, receipt: string) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(amountInMajorUnits * 100),
      currency,
      receipt: receipt.slice(0, 40),
    }),
  });

  if (!res.ok) {
    throw new Error(`Razorpay order creation failed (${res.status})`);
  }

  const data = await res.json();
  return { orderId: String(data.id), keyId };
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const { orderId, provider = 'RAZORPAY', idempotencyKey } = await req.json();
    if (!orderId || !idempotencyKey) {
      return NextResponse.json(
        { message: 'orderId and idempotencyKey are required' },
        { status: 400 },
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });
    if (!order || order.buyerId !== auth.user.sub) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }

    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    const isRazorpayConfigured = Boolean(razorpayKeyId && process.env.RAZORPAY_KEY_SECRET);

    if (order.payment) {
      return NextResponse.json({
        paymentId: order.payment.id,
        orderId: order.id,
        amount: Number(order.payment.amount),
        currency: order.payment.currency,
        provider: order.payment.provider,
        providerReference: order.payment.providerReference,
        metadata: {
          mode: isRazorpayConfigured ? 'razorpay' : 'simulated',
          ...(isRazorpayConfigured ? { keyId: razorpayKeyId } : {}),
        },
      });
    }

    let providerReference = `pay_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    let mode: 'razorpay' | 'simulated' = 'simulated';

    if (provider === 'RAZORPAY' && isRazorpayConfigured) {
      const rzp = await createRazorpayOrder(Number(order.total), order.currency, order.id);
      if (rzp) {
        providerReference = rzp.orderId;
        mode = 'razorpay';
      }
    }

    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider,
        providerReference,
        amount: order.total,
        currency: order.currency,
        status: 'CREATED',
        idempotencyKey: String(idempotencyKey),
      },
    });

    return NextResponse.json({
      paymentId: payment.id,
      orderId: order.id,
      amount: Number(payment.amount),
      currency: payment.currency,
      provider: payment.provider,
      providerReference: payment.providerReference,
      metadata: {
        mode,
        ...(mode === 'razorpay' ? { keyId: razorpayKeyId } : {}),
      },
    });
  } catch (err) {
    console.error('Initiate payment error:', err);
    return NextResponse.json({ message: 'Failed to initiate payment' }, { status: 500 });
  }
}
