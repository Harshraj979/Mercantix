import { prisma } from '@mercantix/database';
import { CouponValidationResponse, DiscountType } from '@mercantix/contracts';

export const cartInclude = {
  items: {
    include: {
      product: {
        include: {
          vendor: { select: { storeName: true } },
          inventory: true,
          images: { orderBy: { position: 'asc' as const }, take: 1 },
        },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
};

export async function getOrCreateCart(buyerId: string) {
  let cart = await prisma.cart.findUnique({
    where: { buyerId },
    include: cartInclude,
  });
  if (!cart) {
    cart = await prisma.cart.create({
      data: { buyerId },
      include: cartInclude,
    });
  }
  return cart;
}

export async function validateCouponForSubtotal(
  code: string,
  subtotal: number,
): Promise<CouponValidationResponse & { couponId?: string }> {
  const normalized = code.trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });

  const invalid = (message: string): CouponValidationResponse => ({
    isValid: false,
    code: normalized,
    discountAmount: 0,
    subtotal,
    finalTotal: subtotal,
    message,
  });

  if (!coupon || !coupon.isActive) {
    return invalid('Invalid or inactive coupon code');
  }
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    return invalid('Coupon has expired');
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return invalid('Coupon usage limit reached');
  }
  if (coupon.minOrderValue !== null && subtotal < Number(coupon.minOrderValue)) {
    return invalid(`Minimum order value of ₹${Number(coupon.minOrderValue)} required`);
  }

  const rawDiscount =
    coupon.discountType === 'PERCENTAGE'
      ? (subtotal * Number(coupon.discountValue)) / 100
      : Number(coupon.discountValue);

  const discountAmount = Math.min(subtotal, Math.round(rawDiscount * 100) / 100);
  const finalTotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);

  return {
    couponId: coupon.id,
    isValid: true,
    code: coupon.code,
    discountType: coupon.discountType as DiscountType,
    discountValue: Number(coupon.discountValue),
    discountAmount,
    subtotal,
    finalTotal,
    message: `Coupon ${coupon.code} applied (-₹${discountAmount.toFixed(2)})`,
  };
}
