import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';

export async function GET(
  _req: NextRequest,
  { params }: { params: { productId: string } },
) {
  try {
    const reviews = await prisma.review.findMany({
      where: { productId: params.productId },
      select: { rating: true },
    });

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<1 | 2 | 3 | 4 | 5, number>;
    let sum = 0;
    for (const r of reviews) {
      sum += r.rating;
      if (r.rating >= 1 && r.rating <= 5) {
        distribution[r.rating as 1 | 2 | 3 | 4 | 5] += 1;
      }
    }

    const totalReviews = reviews.length;
    const averageRating = totalReviews > 0 ? Math.round((sum / totalReviews) * 10) / 10 : 0;

    return NextResponse.json({
      productId: params.productId,
      averageRating,
      totalReviews,
      ratingDistribution: distribution,
    });
  } catch (err) {
    console.error('Review summary error:', err);
    return NextResponse.json({ message: 'Failed to load rating summary' }, { status: 500 });
  }
}
