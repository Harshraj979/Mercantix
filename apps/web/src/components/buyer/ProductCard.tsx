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
  const [imgFailed, setImgFailed] = useState(false);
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
    <div className="group bg-surface border border-edge rounded-xl overflow-hidden hover:border-ink/30 transition-colors duration-200 ease-craft flex flex-col">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="aspect-square w-full bg-well flex items-center justify-center overflow-hidden">
          {product.images && product.images.length > 0 && !imgFailed ? (
            <img
              src={product.images[0].storageKey}
              alt={product.images[0].altText || product.name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-craft"
            />
          ) : (
            <span className="text-ink-muted text-[12px] font-mono">No image</span>
          )}
        </div>

        <div className="p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
            <span className="truncate">{product.categoryName || 'General'}</span>
            {product.vendorName && (
              <span className="truncate max-w-[110px]">{product.vendorName}</span>
            )}
          </div>

          <h3 className="text-[14px] font-medium text-ink leading-5 line-clamp-2 group-hover:text-accent transition-colors duration-150 ease-craft">
            {product.name}
          </h3>

          <div className="font-mono text-[15px] font-medium text-ink tabular-nums pt-0.5">
            ₹{Number(product.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
        </div>
      </Link>

      <div className="px-3.5 pb-3.5 mt-auto">
        <button
          onClick={handleAddToCart}
          disabled={isAdding}
          className={`w-full h-9 px-3 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 transition-colors duration-150 ease-craft ${
            isAdded
              ? 'bg-ok text-white'
              : 'bg-well text-ink hover:bg-ink hover:text-surface'
          }`}
        >
          {isAdded ? (
            <>
              <Check className="h-4 w-4" strokeWidth={1.75} />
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
    </div>
  );
}
