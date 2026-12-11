'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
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
  const router = useRouter();
  const slug = params?.slug as string;

  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [ratingSummary, setRatingSummary] =
    useState<ProductRatingSummaryResponse | null>(null);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [imgIdx, setImgIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const addItem = useCartStore((state) => state.addItem);
  const accessToken = useAuthStore((state) => state.accessToken);

  const loadReviews = async (productId: string) => {
    try {
      const [summary, reviewRes] = await Promise.all([
        apiClient<ProductRatingSummaryResponse>(`/reviews/product/${productId}/summary`),
        apiClient<{ data: ReviewResponse[] }>(`/reviews/product/${productId}`),
      ]);
      setRatingSummary(summary);
      setReviews(reviewRes.data || []);
    } catch {
      // Reviews might be empty
    }
  };

  useEffect(() => {
    async function loadData() {
      if (!slug) return;
      try {
        setIsLoading(true);
        const prod = await apiClient<ProductResponse>(`/products/slug/${slug}`);
        setProduct(prod);
        if (prod.variants && prod.variants.length > 0) {
          setSelectedVariantId(prod.variants[0].id);
        }
        await loadReviews(prod.id);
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
      router.push('/login');
      return;
    }

    try {
      setIsAdding(true);
      setCartError(null);
      await addItem(accessToken, product.id, quantity);
      setIsAdded(true);
      setTimeout(() => setIsAdded(false), 2000);
    } catch (err: any) {
      setCartError(err?.message || 'Failed to add item to bag');
    } finally {
      setIsAdding(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !accessToken) return;
    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      await apiClient<ReviewResponse>(`/reviews/product/${product.id}`, {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      setReviewComment('');
      setReviewFeedback({ text: 'Review published.', ok: true });
      await loadReviews(product.id);
    } catch (err: any) {
      setReviewFeedback({ text: err?.message || 'Could not submit review', ok: false });
    } finally {
      setSubmittingReview(false);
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

  const selectedVariant = product.variants?.find((v) => v.id === selectedVariantId) || null;
  const displayPrice = selectedVariant?.price ?? product.price;
  const displayStock = selectedVariant
    ? (selectedVariant.availableQuantity ?? 0)
    : (product.availableQuantity ?? 0);

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 bg-surface p-6 sm:p-8 rounded-2xl border border-edge">
        <div className="space-y-3">
          <div className="aspect-square bg-well rounded-xl overflow-hidden flex items-center justify-center">
            {product.images && imgIdx < product.images.length ? (
              <img
                src={product.images[imgIdx].storageKey}
                alt={product.images[imgIdx].altText || product.name}
                onError={() => setImgIdx((i) => i + 1)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-ink-muted font-mono text-[13px]">No image</span>
            )}
          </div>
          {product.images && product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {product.images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setImgIdx(i)}
                  className={`h-16 w-16 rounded-lg overflow-hidden border flex-shrink-0 ${
                    imgIdx === i ? 'border-ink' : 'border-edge opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.storageKey} alt={img.altText || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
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

            <div className="pt-2 flex items-baseline gap-2.5 flex-wrap">
              <span className="font-mono text-[28px] font-medium text-ink tabular-nums">
                ₹{Number(displayPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-[12px] text-ink-muted">Inclusive of taxes</span>
              <span className={`font-mono text-[11px] ml-auto ${displayStock > 0 ? 'text-ok' : 'text-danger'}`}>
                {displayStock > 0 ? `${displayStock} in stock` : 'Out of stock'}
              </span>
            </div>

            {product.description && (
              <p className="text-[14px] text-ink-secondary leading-relaxed pt-2">
                {product.description}
              </p>
            )}

            {/* Variant Selector */}
            {product.variants && product.variants.length > 0 && (
              <div className="pt-3 space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-ink-secondary">Options</span>
                  {selectedVariant && (
                    <span className="font-mono text-[11px] text-ink-muted">SKU: {selectedVariant.sku}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const label = Object.values(v.attributes || {}).join(' · ') || v.sku;
                    const active = v.id === selectedVariantId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-colors ${
                          active
                            ? 'border-ink bg-ink text-surface'
                            : 'border-edge bg-canvas text-ink-secondary hover:border-ink/40'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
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
              disabled={isAdding || displayStock === 0}
              className={`w-full h-11 px-6 rounded-lg font-medium text-[14px] flex items-center justify-center gap-2 transition-colors duration-150 ease-craft disabled:opacity-50 ${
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

            {cartError && (
              <p className="text-[12px] text-danger text-center">{cartError}</p>
            )}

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

      {/* Customer Reviews + Write Review */}
      <section className="bg-surface p-6 sm:p-8 rounded-2xl border border-edge space-y-6">
        <h2 className="font-display text-[20px] font-bold text-ink">Customer reviews</h2>

        {accessToken && (
          <form onSubmit={handleSubmitReview} className="p-4 bg-canvas rounded-xl border border-edge space-y-3">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[13px] font-medium text-ink">Write a review</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-0.5"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`h-4 w-4 ${
                        star <= reviewRating ? 'fill-warn text-warn' : 'text-edge'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share what you liked or disliked about this item"
              className="w-full p-3 text-[13px] bg-surface border border-edge rounded-lg text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
            />
            <div className="flex items-center justify-between gap-3">
              {reviewFeedback ? (
                <span className={`text-[12px] ${reviewFeedback.ok ? 'text-ok' : 'text-danger'}`}>
                  {reviewFeedback.text}
                </span>
              ) : (
                <span className="text-[11px] text-ink-muted">Available to verified buyers</span>
              )}
              <button
                type="submit"
                disabled={submittingReview}
                className="px-4 h-9 bg-ink hover:bg-ink/90 text-surface text-[12px] font-medium rounded-lg transition-colors"
              >
                {submittingReview ? 'Submitting...' : 'Post review'}
              </button>
            </div>
          </form>
        )}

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
