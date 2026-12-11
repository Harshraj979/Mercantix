'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Store, Truck, ShieldCheck } from 'lucide-react';
import { CategoryResponse, ProductListResponse, ProductResponse } from '@mercantix/contracts';
import { apiClient } from '@/lib/api-client';
import { ProductCard } from '@/components/buyer/ProductCard';

export default function HomePage() {
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [spotlightImgFailed, setSpotlightImgFailed] = useState(false);

  useEffect(() => {
    Promise.all([
      apiClient<ProductListResponse>('/products', { params: { limit: 8 } }).catch(() => null),
      apiClient<CategoryResponse[]>('/categories').catch(() => []),
    ]).then(([prodRes, cats]) => {
      if (prodRes?.data) setProducts(prodRes.data);
      if (Array.isArray(cats)) setCategories(cats);
      setLoading(false);
    });
  }, []);

  const spotlight = products[0];

  const topCategories = categories
    .filter((c: any) => !c.parentId)
    .sort((a: any, b: any) => (b.productCount || 0) - (a.productCount || 0))
    .slice(0, 12);

  return (
    <div className="space-y-16 py-4 sm:py-8">
      {/* Storefront Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <h1 className="font-display text-[40px] sm:text-[56px] font-extrabold text-ink leading-[1.03] tracking-tight">
            Goods worth owning, straight from independent stores.
          </h1>

          <p className="text-[16px] text-ink-secondary leading-6 max-w-lg">
            Browse electronics, everyday apparel, footwear, and kitchen essentials from curated shops across India.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-accent hover:bg-accent-hover text-white text-[14px] font-medium transition-colors duration-150 ease-craft"
            >
              <span>Shop all products</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
            <Link
              href="/vendor/apply"
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-edge bg-surface text-[14px] text-ink hover:border-ink/40 transition-colors duration-150 ease-craft"
            >
              Open a store
            </Link>
          </div>
        </div>

        {/* Spotlight real product card */}
        <div className="lg:col-span-5">
          {spotlight ? (
            <Link
              href={`/products/${spotlight.slug}`}
              className="group block bg-surface border border-edge rounded-2xl p-4 hover:border-ink/30 transition-colors duration-200 ease-craft"
            >
              <div className="aspect-[4/3] w-full bg-well rounded-xl overflow-hidden flex items-center justify-center">
                {spotlight.images && spotlight.images.length > 0 && !spotlightImgFailed ? (
                  <img
                    src={spotlight.images[0].storageKey}
                    alt={spotlight.images[0].altText || spotlight.name}
                    onError={() => setSpotlightImgFailed(true)}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-craft"
                  />
                ) : (
                  <span className="text-[13px] font-mono text-ink-muted">Featured item</span>
                )}
              </div>
              <div className="pt-4 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[12px] text-ink-muted">{spotlight.vendorName || spotlight.categoryName}</p>
                  <h2 className="font-display text-[19px] font-bold text-ink truncate group-hover:text-accent transition-colors">
                    {spotlight.name}
                  </h2>
                </div>
                <span className="font-mono text-[16px] font-medium text-ink tabular-nums flex-shrink-0">
                  ₹{Number(spotlight.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </Link>
          ) : (
            <div className="bg-surface border border-edge rounded-2xl p-6 aspect-[4/3] flex flex-col justify-between">
              <div className="flex-1 bg-well rounded-xl animate-pulse" />
              <div className="pt-4 h-6 w-2/3 bg-well rounded animate-pulse" />
            </div>
          )}
        </div>
      </section>

      {/* Category Pills (top-level only) */}
      {topCategories.length > 0 && (
        <section className="flex items-center gap-2 overflow-x-auto pb-1">
          <Link
            href="/products"
            className="px-4 py-2 rounded-full bg-ink text-surface text-[13px] font-medium flex-shrink-0"
          >
            All items
          </Link>
          {topCategories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?categoryId=${cat.id}`}
              className="px-4 py-2 rounded-full bg-surface border border-edge text-ink-secondary hover:text-ink hover:border-ink/40 text-[13px] font-medium flex-shrink-0 transition-colors"
            >
              {cat.name}
            </Link>
          ))}
        </section>
      )}

      {/* Featured Products Grid */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-[26px] sm:text-[30px] font-bold text-ink tracking-tight">
              Featured arrivals
            </h2>
            <p className="text-[14px] text-ink-secondary mt-0.5">
              Freshly listed across our partner stores
            </p>
          </div>
          <Link
            href="/products"
            className="text-[13px] font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1 flex-shrink-0 transition-colors"
          >
            <span>View catalog</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-surface border border-edge rounded-xl p-3.5 space-y-3">
                <div className="aspect-square bg-well rounded-lg animate-pulse" />
                <div className="h-4 w-3/4 bg-well rounded animate-pulse" />
                <div className="h-4 w-1/3 bg-well rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="bg-surface border border-edge rounded-2xl p-10 text-center space-y-3">
            <p className="text-[15px] font-medium text-ink">No products in the catalog yet</p>
            <Link
              href="/vendor/products"
              className="inline-flex items-center gap-2 text-[13px] font-medium text-accent hover:underline"
            >
              Add your first product
            </Link>
          </div>
        )}
      </section>

      {/* Shopper Reassurance Strip */}
      <section className="border-t border-edge pt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="flex items-start gap-3">
          <Store className="h-5 w-5 text-ink-secondary flex-shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <h3 className="text-[14px] font-semibold text-ink">Independent sellers</h3>
            <p className="text-[13px] text-ink-secondary mt-1">
              Shop directly from verified Indian brands and local storefronts.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Truck className="h-5 w-5 text-ink-secondary flex-shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <h3 className="text-[14px] font-semibold text-ink">Pan-India shipping</h3>
            <p className="text-[13px] text-ink-secondary mt-1">
              Tracked dispatch straight from each merchant to your doorstep.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-ink-secondary flex-shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <h3 className="text-[14px] font-semibold text-ink">Safe INR checkout</h3>
            <p className="text-[13px] text-ink-secondary mt-1">
              Pay with UPI, cards, or netbanking with instant order confirmation.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
