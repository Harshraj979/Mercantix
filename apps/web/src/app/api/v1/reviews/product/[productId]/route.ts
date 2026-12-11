import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';

export async function GET(
  _req: NextRequest,
  { params }: { params: { productId: string } },
) {
  try {
    const reviews = await prisma.review.findMany({
      where: { productId: params.productId },
      include: { buyer: { select: { email: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      data: reviews.map((r) => ({
        id: r.id,
        buyerId: r.buyerId,
        buyerEmail: r.buyer?.email,
        productId: r.productId,
        orderItemId: r.orderItemId,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    console.error('List reviews error:', err);
    return NextResponse.json({ message: 'Failed to load reviews' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { productId: string } },
) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const body = await req.json();
    const rating = Math.round(Number(body.rating));
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ message: 'Rating must be between 1 and 5' }, { status: 400 });
    }

    const eligibleItem = await prisma.orderItem.findFirst({
      where: {
        productId: params.productId,
        status: { not: 'CANCELLED' },
        review: null,
        order: {
          buyerId: auth.user.sub,
          status: { in: ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'] },
        },
      },
    });

    if (!eligibleItem) {
      return NextResponse.json(
        { message: 'Only verified purchasers with an unreviewed order can leave a review.' },
        { status: 403 },
      );
    }

    const created = await prisma.review.create({
      data: {
        buyerId: auth.user.sub,
        productId: params.productId,
        orderItemId: eligibleItem.id,
        rating,
        comment: comment || null,
      },
      include: { buyer: { select: { email: true } } },
    });

    return NextResponse.json(
      {
        id: created.id,
        buyerId: created.buyerId,
        buyerEmail: created.buyer?.email,
        productId: created.productId,
        orderItemId: created.orderItemId,
        rating: created.rating,
        comment: created.comment,
        createdAt: created.createdAt,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error('Create review error:', err);
    return NextResponse.json({ message: 'Failed to submit review' }, { status: 500 });
  }
}
