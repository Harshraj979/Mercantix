'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Search } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useCartStore } from '@/store/use-cart-store';
import { useAuthStore } from '@/store/use-auth-store';

export function Navbar() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const itemCount = useCartStore((state) => state.getItemCount());
  const { user, isAuthenticated, logout } = useAuthStore();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/products?search=${encodeURIComponent(trimmed)}` : '/products');
  };

  return (
    <header className="sticky top-0 z-50 bg-canvas/90 backdrop-blur-sm border-b border-edge">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-6">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="h-7 w-7 rounded-lg bg-accent flex items-center justify-center">
              <span className="font-display text-[13px] font-extrabold text-white tracking-tighter">
                M
              </span>
            </span>
            <span className="font-display text-[19px] font-bold tracking-tight text-ink">
              Mercantix
            </span>
          </Link>

          <form onSubmit={handleSearch} className="flex-1 max-w-md hidden md:block">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="w-full h-9 pl-9 pr-3 bg-surface border border-edge text-[13px] text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:border-ink transition-colors duration-150 ease-craft"
              />
            </div>
          </form>

          <nav className="flex items-center gap-5 text-[14px]">
            <Link
              href="/products"
              className="text-ink-secondary hover:text-ink transition-colors duration-150 ease-craft"
            >
              Shop
            </Link>
            {isAuthenticated && (
              <Link
                href="/orders"
                className="text-ink-secondary hover:text-ink transition-colors duration-150 ease-craft"
              >
                Orders
              </Link>
            )}
            <Link
              href="/vendor/dashboard"
              className="hidden sm:inline text-ink-secondary hover:text-ink transition-colors duration-150 ease-craft"
            >
              Sell
            </Link>

            <Link
              href="/cart"
              className="flex items-center gap-1.5 text-ink-secondary hover:text-ink transition-colors duration-150 ease-craft"
              aria-label="Cart"
            >
              <ShoppingBag className="h-4 w-4" strokeWidth={1.5} />
              <span className="font-mono text-[12px] tabular-nums text-ink-muted">{itemCount}</span>
            </Link>

            <ThemeToggle />

            {isAuthenticated ? (
              <div className="flex items-center gap-4 pl-4 border-l border-edge">
                <span className="text-[12px] text-ink-muted hidden lg:inline truncate max-w-[140px]">
                  {user?.email}
                </span>
                <button
                  onClick={logout}
                  className="text-[13px] text-ink-secondary hover:text-accent transition-colors duration-150 ease-craft"
                >
                  Log out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 pl-4 border-l border-edge">
                <Link
                  href="/login"
                  className="text-ink-secondary hover:text-ink transition-colors duration-150 ease-craft"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="h-9 px-4 rounded-lg bg-ink text-surface text-[13px] font-medium inline-flex items-center hover:bg-ink/90 transition-colors duration-150 ease-craft"
                >
                  Sign up
                </Link>
              </div>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
