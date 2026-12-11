'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CategoryResponse, ProductListResponse, ProductResponse } from '@mercantix/contracts';
import { ProductCard } from '@/components/buyer/ProductCard';
import { apiClient } from '@/lib/api-client';
import { Loader2, AlertCircle, Search, X } from 'lucide-react';

function ProductsCatalog() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const search = searchParams.get('search') || '';
  const categoryId = searchParams.get('categoryId') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [minPriceInput, setMinPriceInput] = useState(minPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(maxPrice);

  useEffect(() => {
    setSearchInput(search);
    setMinPriceInput(minPrice);
    setMaxPriceInput(maxPrice);
  }, [search, minPrice, maxPrice]);

  useEffect(() => {
    apiClient<CategoryResponse[]>('/categories')
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    async function loadProducts() {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient<ProductListResponse>('/products', {
          params: {
            search: search || undefined,
            categoryId: categoryId || undefined,
            minPrice: minPrice || undefined,
            maxPrice: maxPrice || undefined,
            sort: sort !== 'newest' ? sort : undefined,
            page,
            limit: 12,
          },
        });
        setProducts(response.data);
        setTotalPages(response.meta?.totalPages || 1);
        setTotal(response.meta?.total || response.data.length);
      } catch (err: any) {
        setError(err?.message || 'Failed to load products');
      } finally {
        setIsLoading(false);
      }
    }

    loadProducts();
  }, [search, categoryId, minPrice, maxPrice, sort, page]);

  const updateParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v) next.set(k, v);
      else next.delete(k);
    });
    if (!('page' in updates)) next.delete('page');
    const qs = next.toString();
    router.push(qs ? `/products?${qs}` : '/products');
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({
      search: searchInput.trim(),
      minPrice: minPriceInput.trim(),
      maxPrice: maxPriceInput.trim(),
    });
  };

  const hasFilters = Boolean(search || categoryId || minPrice || maxPrice || sort !== 'newest');

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-[30px] font-bold text-ink tracking-tight">Catalog</h1>
          <p className="text-[14px] text-ink-secondary mt-0.5">
            Browse items from independent stores
          </p>
        </div>
        {!isLoading && (
          <p className="font-mono text-[12px] text-ink-muted">{total} items</p>
        )}
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={handleFilterSubmit}
        className="bg-surface border border-edge rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center"
      >
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products"
            className="w-full h-9 pl-9 pr-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
          />
        </div>

        <select
          value={categoryId}
          onChange={(e) => updateParams({ categoryId: e.target.value })}
          className="h-9 px-3 text-[13px] rounded-lg border border-edge bg-canvas text-ink focus:outline-none focus:border-ink"
        >
          <option value="">All categories</option>
          {categories
            .filter((c: any) => !c.parentId)
            .map((parent: any) => {
              const children = categories.filter((c: any) => c.parentId === parent.id);
              return (
                <React.Fragment key={parent.id}>
                  <option value={parent.id}>
                    {parent.name}{parent.productCount ? ` (${parent.productCount})` : ''}
                  </option>
                  {children.map((child: any) => (
                    <option key={child.id} value={child.id}>
                      &nbsp;&nbsp;— {child.name}{child.productCount ? ` (${child.productCount})` : ''}
                    </option>
                  ))}
                </React.Fragment>
              );
            })}
        </select>

        <div className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            value={minPriceInput}
            onChange={(e) => setMinPriceInput(e.target.value)}
            placeholder="Min ₹"
            className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
          />
          <input
            type="number"
            min="0"
            value={maxPriceInput}
            onChange={(e) => setMaxPriceInput(e.target.value)}
            placeholder="Max ₹"
            className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
          />
        </div>

        <select
          value={sort}
          onChange={(e) => updateParams({ sort: e.target.value })}
          className="h-9 px-3 text-[13px] rounded-lg border border-edge bg-canvas text-ink focus:outline-none focus:border-ink"
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Price: Low to high</option>
          <option value="price_desc">Price: High to low</option>
        </select>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 h-9 px-4 bg-ink hover:bg-ink/90 text-surface text-[13px] font-medium rounded-lg transition-colors"
          >
            Apply
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={() => router.push('/products')}
              className="h-9 w-9 flex items-center justify-center text-ink-secondary hover:text-ink border border-edge rounded-lg"
              title="Clear filters"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </form>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-ink-secondary">
          <Loader2 className="h-7 w-7 animate-spin text-accent" />
          <p className="text-[13px]">Loading products</p>
        </div>
      ) : error ? (
        <div className="bg-danger/10 border border-danger/20 rounded-xl p-5 text-danger flex items-center gap-3">
          <AlertCircle className="h-5 w-5 flex-shrink-0" strokeWidth={1.5} />
          <p className="text-[13px]">{error}</p>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-16 bg-surface border border-edge rounded-2xl p-8">
          <p className="text-ink font-medium">No products match your filters</p>
          <p className="text-[13px] text-ink-muted mt-1">
            {hasFilters ? 'Try clearing or adjusting your filters.' : 'Check back soon.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                disabled={page <= 1}
                onClick={() => updateParams({ page: String(page - 1) })}
                className="px-4 h-9 text-[13px] font-medium rounded-lg border border-edge bg-surface disabled:opacity-40 hover:border-ink/40"
              >
                Previous
              </button>
              <span className="font-mono text-[12px] text-ink-secondary">
                {page} / {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: String(page + 1) })}
                className="px-4 h-9 text-[13px] font-medium rounded-lg border border-edge bg-surface disabled:opacity-40 hover:border-ink/40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-ink-secondary">
          <Loader2 className="h-7 w-7 animate-spin text-accent" />
          <p className="text-[13px]">Loading products</p>
        </div>
      }
    >
      <ProductsCatalog />
    </Suspense>
  );
}
