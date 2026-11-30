import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { getOrCreateCart } from '@/lib/server/commerce';
import { mapCart } from '@/lib/server/mappers';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { productId: string } },
) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const { quantity } = await req.json();
    const qty = parseInt(String(quantity), 10);
    const cart = await getOrCreateCart(auth.user.sub);

    if (!Number.isFinite(qty) || qty <= 0) {
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id, productId: params.productId },
      });
    } else {
      const product = await prisma.product.findUnique({
        where: { id: params.productId },
        include: { inventory: true },
      });
      const available = product?.inventory?.availableQuantity ?? 0;
      if (qty > available) {
        return NextResponse.json(
          { message: `Only ${available} unit(s) available in stock` },
          { status: 400 },
        );
      }

      await prisma.cartItem.update({
        where: { cartId_productId: { cartId: cart.id, productId: params.productId } },
        data: { quantity: qty },
      });
    }

    const updated = await getOrCreateCart(auth.user.sub);
    return NextResponse.json(mapCart(updated));
  } catch (err) {
    console.error('Update cart item error:', err);
    return NextResponse.json({ message: 'Failed to update cart item' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { productId: string } },
) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const cart = await getOrCreateCart(auth.user.sub);
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id, productId: params.productId },
    });
    const updated = await getOrCreateCart(auth.user.sub);
    return NextResponse.json(mapCart(updated));
  } catch (err) {
    console.error('Remove cart item error:', err);
    return NextResponse.json({ message: 'Failed to remove cart item' }, { status: 500 });
  }
}
