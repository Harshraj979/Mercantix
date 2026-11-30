import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { getOrCreateCart } from '@/lib/server/commerce';
import { mapCart } from '@/lib/server/mappers';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const cart = await getOrCreateCart(auth.user.sub);
    return NextResponse.json(mapCart(cart));
  } catch (err) {
    console.error('Get cart error:', err);
    return NextResponse.json({ message: 'Failed to load cart' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const cart = await getOrCreateCart(auth.user.sub);
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    const updated = await getOrCreateCart(auth.user.sub);
    return NextResponse.json(mapCart(updated));
  } catch (err) {
    console.error('Clear cart error:', err);
    return NextResponse.json({ message: 'Failed to clear cart' }, { status: 500 });
  }
}
