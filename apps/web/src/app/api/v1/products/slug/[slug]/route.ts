import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { mapProduct } from '@/lib/server/mappers';

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } },
) {
  try {
    const product = await prisma.product.findUnique({
      where: { slug: params.slug },
      include: {
        vendor: { select: { storeName: true } },
        category: { select: { name: true } },
        inventory: true,
        images: { orderBy: { position: 'asc' } },
        variants: { include: { inventory: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json(mapProduct(product));
  } catch (err) {
    console.error('Get product by slug error:', err);
    return NextResponse.json({ message: 'Failed to load product' }, { status: 500 });
  }
}
