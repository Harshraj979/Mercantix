import React from 'react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-edge bg-surface mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-6 w-6 rounded-md bg-accent flex items-center justify-center">
                <span className="font-display text-[11px] font-extrabold text-white">M</span>
              </span>
              <span className="font-display text-[17px] font-bold tracking-tight text-ink">
                Mercantix
              </span>
            </div>
            <p className="text-[13px] leading-5 text-ink-secondary max-w-xs">
              Independent Indian stores bringing together electronics, apparel, and everyday home goods.
            </p>
          </div>

          <div>
            <h3 className="text-[13px] font-semibold text-ink mb-3">Shop</h3>
            <ul className="space-y-2 text-[13px] text-ink-secondary">
              <li><Link href="/products" className="hover:text-ink transition-colors duration-150 ease-craft">All products</Link></li>
              <li><Link href="/orders" className="hover:text-ink transition-colors duration-150 ease-craft">Track orders</Link></li>
              <li><Link href="/cart" className="hover:text-ink transition-colors duration-150 ease-craft">Your bag</Link></li>
              <li><Link href="/checkout" className="hover:text-ink transition-colors duration-150 ease-craft">Checkout</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-semibold text-ink mb-3">Sell</h3>
            <ul className="space-y-2 text-[13px] text-ink-secondary">
              <li><Link href="/vendor/apply" className="hover:text-ink transition-colors duration-150 ease-craft">Open a store</Link></li>
              <li><Link href="/vendor/dashboard" className="hover:text-ink transition-colors duration-150 ease-craft">Seller dashboard</Link></li>
              <li><Link href="/vendor/products" className="hover:text-ink transition-colors duration-150 ease-craft">Manage products</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-semibold text-ink mb-3">Account</h3>
            <ul className="space-y-2 text-[13px] text-ink-secondary">
              <li><Link href="/login" className="hover:text-ink transition-colors duration-150 ease-craft">Sign in</Link></li>
              <li><Link href="/register" className="hover:text-ink transition-colors duration-150 ease-craft">Create account</Link></li>
              <li><Link href="/admin/dashboard" className="hover:text-ink transition-colors duration-150 ease-craft">Store admin</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-edge flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-ink-muted">
          <span>© {new Date().getFullYear()} Mercantix</span>
          <span className="font-mono">INR · India</span>
        </div>
      </div>
    </footer>
  );
}
