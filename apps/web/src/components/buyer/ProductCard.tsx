'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShoppingBag, Check } from 'lucide-react';
import { ProductResponse } from '@mercantix/contracts';
import { useCartStore } from '@/store/use-cart-store';
import { useAuthStore } from '@/store/use-auth-store';

interface ProductCardProps {
  product: ProductResponse;
}

export function ProductCard({ product }: ProductCardProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const accessToken = useAuthStore((state) => state.accessToken);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!accessToken) {
      alert('Please sign in to add items to your bag.');
      return;
    }

    try {
      setIsAdding(true);
      await addItem(accessToken, product.id, 1);
      setIsAdded(true);
      setTimeout(() => setIsAdded(false), 1500);
    } catch (err: any) {
      alert(err?.message || 'Failed to add item to bag');
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="group bg-linen border border-ink/[0.09] rounded-xl p-3 hover:border-ink/20 transition-colors duration-150 ease-craft flex flex-col justify-between">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="aspect-square w-full bg-sand/60 rounded-lg flex items-center justify-center overflow-hidden">
          {product.images && product.images.length > 0 ? (
            <img
              src={product.images[0].storageKey}
              alt={product.images[0].altText || product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-ink-muted text-[12px] font-mono">No image</span>
          )}
        </div>

        <div className="pt-3 pb-4 px-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[12px] text-ink-muted">
            <span className="truncate">{product.categoryName || 'General'}</span>
            {product.vendorName && (
              <span className="truncate max-w-[120px] font-mono text-[11px]">
                {product.vendorName}
              </span>
            )}
          </div>

          <h3 className="text-[14px] font-medium text-ink leading-5 line-clamp-2 group-hover:text-ember transition-colors duration-150 ease-craft">
            {product.name}
          </h3>

          <div className="pt-1 font-mono text-[15px] font-medium text-ink tabular-nums">
            ₹{Number(product.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
        </div>
      </Link>

      <button
        onClick={handleAddToCart}
        disabled={isAdding}
        className={`w-full h-9 px-3 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 transition-colors duration-150 ease-craft ${
          isAdded
            ? 'bg-emerald-700 text-linen'
            : 'bg-sand/80 hover:bg-ink hover:text-linen text-ink border border-ink/[0.08]'
        }`}
      >
        {isAdded ? (
          <>
            <Check className="h-4 w-4" strokeWidth={1.5} />
            <span>Added</span>
          </>
        ) : (
          <>
            <ShoppingBag className="h-4 w-4" strokeWidth={1.5} />
            <span>Add to bag</span>
          </>
        )}
      </button>
    </div>
  );
}
