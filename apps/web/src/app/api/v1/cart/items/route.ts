import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { getOrCreateCart } from '@/lib/server/commerce';
import { mapCart } from '@/lib/server/mappers';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const { productId, quantity = 1 } = await req.json();
    const qty = Math.max(1, parseInt(String(quantity), 10) || 1);
    if (!productId) {
      return NextResponse.json({ message: 'productId is required' }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { inventory: true },
    });
    if (!product || product.status !== 'ACTIVE') {
      return NextResponse.json({ message: 'Product is not available' }, { status: 404 });
    }

    const available = product.inventory?.availableQuantity ?? 0;
    const cart = await getOrCreateCart(auth.user.sub);
    const existingItem = cart.items.find((i) => i.productId === productId);
    const nextQty = (existingItem?.quantity || 0) + qty;

    if (nextQty > available) {
      return NextResponse.json(
        { message: `Only ${available} unit(s) available in stock` },
        { status: 400 },
      );
    }

    await prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      update: { quantity: nextQty },
      create: { cartId: cart.id, productId, quantity: nextQty },
    });

    const updated = await getOrCreateCart(auth.user.sub);
    return NextResponse.json(mapCart(updated));
  } catch (err) {
    console.error('Add to cart error:', err);
    return NextResponse.json({ message: 'Failed to add item to cart' }, { status: 500 });
  }
}
