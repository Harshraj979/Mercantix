'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  ProductResponse,
  ProductRatingSummaryResponse,
  ReviewResponse,
} from '@mercantix/contracts';
import { apiClient } from '@/lib/api-client';
import { useCartStore } from '@/store/use-cart-store';
import { useAuthStore } from '@/store/use-auth-store';
import {
  ShoppingBag,
  Check,
  Star,
  ShieldCheck,
  Truck,
  Loader2,
  AlertCircle,
} from 'lucide-react';

export default function ProductDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;

  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [ratingSummary, setRatingSummary] =
    useState<ProductRatingSummaryResponse | null>(null);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addItem = useCartStore((state) => state.addItem);
  const accessToken = useAuthStore((state) => state.accessToken);

  useEffect(() => {
    async function loadData() {
      if (!slug) return;
      try {
        setIsLoading(true);
        const prod = await apiClient<ProductResponse>(`/products/slug/${slug}`);
        setProduct(prod);

        try {
          const [summary, reviewRes] = await Promise.all([
            apiClient<ProductRatingSummaryResponse>(
              `/reviews/product/${prod.id}/summary`,
            ),
            apiClient<{ data: ReviewResponse[] }>(
              `/reviews/product/${prod.id}`,
            ),
          ]);
          setRatingSummary(summary);
          setReviews(reviewRes.data || []);
        } catch {
          // Reviews might be empty
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to load product details');
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [slug]);

  const handleAddToCart = async () => {
    if (!product) return;
    if (!accessToken) {
      alert('Please sign in to add items to your bag.');
      return;
    }

    try {
      setIsAdding(true);
      await addItem(accessToken, product.id, quantity);
      setIsAdded(true);
      setTimeout(() => setIsAdded(false), 2000);
    } catch (err: any) {
      alert(err?.message || 'Failed to add item to bag');
    } finally {
      setIsAdding(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-ink-secondary">
        <Loader2 className="h-7 w-7 animate-spin text-accent" />
        <p className="text-[13px]">Loading product</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="bg-danger/10 border border-danger/20 rounded-xl p-5 text-danger flex items-center gap-3">
        <AlertCircle className="h-5 w-5 flex-shrink-0" strokeWidth={1.5} />
        <p className="text-[13px]">{error || 'Product not found'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 bg-surface p-6 sm:p-8 rounded-2xl border border-edge">
        <div>
          <div className="aspect-square bg-well rounded-xl overflow-hidden flex items-center justify-center">
            {product.images && product.images.length > 0 && !imgFailed ? (
              <img
                src={product.images[0].storageKey}
                alt={product.images[0].altText || product.name}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-ink-muted font-mono text-[13px]">No image</span>
            )}
          </div>
        </div>

        <div className="space-y-6 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-[12px]">
              <span className="px-2.5 py-1 bg-well text-ink-secondary rounded-md font-medium">
                {product.categoryName || 'General'}
              </span>
              {product.vendorName && (
                <span className="text-ink-muted">
                  by <span className="font-medium text-ink">{product.vendorName}</span>
                </span>
              )}
            </div>

            <h1 className="font-display text-[28px] sm:text-[34px] font-bold text-ink leading-tight tracking-tight">
              {product.name}
            </h1>

            {ratingSummary && ratingSummary.totalReviews > 0 ? (
              <div className="flex items-center gap-2 text-[13px]">
                <div className="flex text-warn">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < Math.round(ratingSummary.averageRating)
                          ? 'fill-warn text-warn'
                          : 'text-edge'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono font-medium text-ink">
                  {ratingSummary.averageRating}
                </span>
                <span className="text-ink-muted">
                  ({ratingSummary.totalReviews} reviews)
                </span>
              </div>
            ) : (
              <p className="text-[12px] text-ink-muted">No reviews yet</p>
            )}

            <div className="pt-2">
              <span className="font-mono text-[28px] font-medium text-ink tabular-nums">
                ₹{Number(product.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-[12px] text-ink-muted ml-2">Inclusive of taxes</span>
            </div>

            {product.description && (
              <p className="text-[14px] text-ink-secondary leading-relaxed pt-2">
                {product.description}
              </p>
            )}
          </div>

          <div className="space-y-4 pt-6 border-t border-edge">
            <div className="flex items-center gap-3">
              <label className="text-[13px] font-medium text-ink-secondary">Quantity</label>
              <div className="flex items-center border border-edge rounded-lg bg-canvas">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-1.5 hover:bg-well text-ink font-medium"
                >
                  -
                </button>
                <span className="px-4 py-1.5 font-mono text-[13px] font-medium text-ink tabular-nums">
                  {quantity}
                </span>
                <button
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-3 py-1.5 hover:bg-well text-ink font-medium"
                >
                  +
                </button>
              </div>
            </div>

            <button
              onClick={handleAddToCart}
              disabled={isAdding}
              className={`w-full h-11 px-6 rounded-lg font-medium text-[14px] flex items-center justify-center gap-2 transition-colors duration-150 ease-craft ${
                isAdded
                  ? 'bg-ok text-white'
                  : 'bg-accent hover:bg-accent-hover text-white'
              }`}
            >
              {isAdded ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2} /> Added to bag
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" strokeWidth={1.5} /> Add to bag
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-6 pt-1 text-[12px] text-ink-muted">
              <span className="flex items-center gap-1.5">
                <Truck className="h-4 w-4" strokeWidth={1.5} /> Tracked delivery
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-ok" strokeWidth={1.5} /> Direct from seller
              </span>
            </div>
          </div>
        </div>
      </div>

      <section className="bg-surface p-6 sm:p-8 rounded-2xl border border-edge space-y-5">
        <h2 className="font-display text-[20px] font-bold text-ink">Customer reviews</h2>

        {reviews.length === 0 ? (
          <p className="text-[13px] text-ink-muted">
            No reviews on this item yet.
          </p>
        ) : (
          <div className="space-y-4 divide-y divide-edge">
            {reviews.map((rev) => (
              <div key={rev.id} className="pt-4 first:pt-0 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-ink">
                    {rev.buyerEmail || 'Verified buyer'}
                  </span>
                  <div className="flex text-warn">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < rev.rating
                            ? 'fill-warn text-warn'
                            : 'text-edge'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {rev.comment && (
                  <p className="text-[13px] text-ink-secondary">{rev.comment}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
