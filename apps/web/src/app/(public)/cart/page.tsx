'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCartStore } from '@/store/use-cart-store';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { CouponValidationResponse } from '@mercantix/contracts';
import {
  Trash2,
  ArrowRight,
  ShoppingBag,
  Tag,
  CheckCircle,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export default function CartPage() {
  const { cart, isLoading, fetchCart, updateQuantity, removeItem } =
    useCartStore();
  const accessToken = useAuthStore((state) => state.accessToken);

  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] =
    useState<CouponValidationResponse | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  useEffect(() => {
    if (accessToken) {
      fetchCart(accessToken);
    }
  }, [accessToken, fetchCart]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim() || !cart) return;
    if (!accessToken) {
      alert('Please sign in to apply promotional coupons.');
      return;
    }

    setIsValidatingCoupon(true);
    setCouponError(null);

    try {
      const res = await apiClient<CouponValidationResponse>(
        '/coupons/validate',
        {
          method: 'POST',
          token: accessToken,
          body: JSON.stringify({
            code: couponCode,
            subtotal: cart.subtotal,
          }),
        },
      );

      if (res.isValid) {
        setCouponResult(res);
      } else {
        setCouponError(res.message || 'Invalid coupon code');
        setCouponResult(null);
      }
    } catch (err: any) {
      setCouponError(err?.message || 'Failed to validate coupon');
      setCouponResult(null);
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  if (!accessToken) {
    return (
      <div className="text-center py-16 bg-surface border border-edge rounded-2xl p-8 max-w-md mx-auto space-y-4">
        <ShoppingBag className="h-10 w-10 text-ink-muted mx-auto" strokeWidth={1.5} />
        <h2 className="font-display text-[22px] font-bold text-ink">Your bag is waiting</h2>
        <p className="text-[13px] text-ink-secondary">
          Sign in to view your saved items and check out.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center h-10 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium px-6 rounded-lg transition-colors"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (isLoading && !cart) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-ink-secondary">
        <Loader2 className="h-7 w-7 animate-spin text-accent" />
        <p className="text-[13px]">Loading your bag</p>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="text-center py-16 bg-surface border border-edge rounded-2xl p-8 max-w-md mx-auto space-y-4">
        <ShoppingBag className="h-10 w-10 text-ink-muted mx-auto" strokeWidth={1.5} />
        <h2 className="font-display text-[22px] font-bold text-ink">Your bag is empty</h2>
        <p className="text-[13px] text-ink-secondary">
          Browse the catalog to find something you like.
        </p>
        <Link
          href="/products"
          className="inline-flex items-center justify-center h-10 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium px-6 rounded-lg transition-colors"
        >
          Shop catalog
        </Link>
      </div>
    );
  }

  const subtotal = cart.subtotal;
  const discountAmount = couponResult ? couponResult.discountAmount : 0;
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const tax = Math.round(taxableSubtotal * 0.18 * 100) / 100;
  const finalTotal = Math.round((taxableSubtotal + tax) * 100) / 100;

  return (
    <div className="space-y-8">
      <h1 className="font-display text-[30px] font-bold text-ink tracking-tight">
        Shopping bag ({cart.items.length} item{cart.items.length > 1 ? 's' : ''})
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 bg-surface rounded-2xl border border-edge p-6 divide-y divide-edge">
          {cart.items.map((item) => (
            <div
              key={item.id}
              className="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 bg-well rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center">
                  {item.productImage ? (
                    <img
                      src={item.productImage}
                      alt={item.productName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] font-mono text-ink-muted">No image</span>
                  )}
                </div>
                <div>
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="font-medium text-[15px] text-ink hover:text-accent transition-colors line-clamp-1"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-[12px] text-ink-muted mt-0.5">
                    {item.vendorName || 'Partner store'}
                  </p>
                  <p className="font-mono text-[14px] font-medium text-ink tabular-nums mt-2">
                    ₹{Number(item.productPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center">
                <div className="flex items-center border border-edge rounded-lg bg-canvas">
                  <button
                    onClick={() =>
                      updateQuantity(accessToken, item.productId, item.quantity - 1)
                    }
                    className="px-2.5 py-1 text-ink-secondary hover:bg-well"
                  >
                    -
                  </button>
                  <span className="px-3 py-1 font-mono text-[13px] font-medium text-ink tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() =>
                      updateQuantity(accessToken, item.productId, item.quantity + 1)
                    }
                    className="px-2.5 py-1 text-ink-secondary hover:bg-well"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={() => removeItem(accessToken, item.productId)}
                  className="p-2 text-ink-muted hover:text-danger transition-colors"
                  aria-label="Remove item"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-surface rounded-2xl border border-edge p-6 space-y-6">
          <h2 className="font-display text-[18px] font-bold text-ink">Order summary</h2>

          <form onSubmit={handleApplyCoupon} className="space-y-2">
            <label className="text-[12px] font-medium text-ink-secondary flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} /> Promo code
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="SUMMER20"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                className="flex-1 uppercase text-[13px] font-mono px-3 h-9 bg-canvas border border-edge rounded-lg focus:outline-none focus:border-ink"
              />
              <button
                type="submit"
                disabled={isValidatingCoupon}
                className="bg-ink hover:bg-ink/90 text-surface text-[12px] font-medium px-4 h-9 rounded-lg transition-colors"
              >
                Apply
              </button>
            </div>

            {couponResult && (
              <div className="flex items-center gap-1.5 text-[12px] text-ok bg-ok/10 border border-ok/20 p-2 rounded-lg">
                <CheckCircle className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
                <span>{couponResult.message}</span>
              </div>
            )}

            {couponError && (
              <div className="flex items-center gap-1.5 text-[12px] text-danger bg-danger/10 border border-danger/20 p-2 rounded-lg">
                <AlertCircle className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
                <span>{couponError}</span>
              </div>
            )}
          </form>

          <div className="space-y-2.5 pt-4 border-t border-edge text-[13px]">
            <div className="flex justify-between text-ink-secondary">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>

            {discountAmount > 0 && (
              <div className="flex justify-between text-ok font-medium">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-₹{discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            )}

            <div className="flex justify-between text-ink-secondary">
              <span>Estimated GST (18%)</span>
              <span className="font-mono tabular-nums">₹{tax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>

            <div className="flex justify-between text-ink-secondary">
              <span>Shipping</span>
              <span className="text-ok font-medium">Free</span>
            </div>

            <div className="flex justify-between text-[15px] font-semibold text-ink pt-3 border-t border-edge">
              <span>Total</span>
              <span className="font-mono tabular-nums">₹{finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <Link
            href={`/checkout${couponResult ? `?coupon=${couponResult.code}` : ''}`}
            className="w-full h-11 px-4 bg-accent hover:bg-accent-hover text-white text-[14px] font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            Checkout <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>
      </div>
    </div>
  );
}
