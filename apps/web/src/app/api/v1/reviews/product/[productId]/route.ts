import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';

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
