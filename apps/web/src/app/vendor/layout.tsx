'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { VendorResponse } from '@mercantix/contracts';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  FileCheck2,
  Store,
  ChevronRight,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

export default function VendorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, accessToken, isAuthenticated, hasHydrated } = useAuthStore();
  const [vendor, setVendor] = useState<VendorResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!isAuthenticated && !accessToken) {
      router.push('/login');
      return;
    }

    async function loadVendorProfile() {
      try {
        if (!accessToken) return;
        const profile = await apiClient<VendorResponse>('/vendors/me/profile', {
          token: accessToken,
        });
        setVendor(profile);
      } catch {
        setVendor(null);
      } finally {
        setLoading(false);
      }
    }

    loadVendorProfile();
  }, [hasHydrated, isAuthenticated, accessToken, router]);

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center">
        <div className="flex items-center gap-3 text-ink-secondary text-[13px]">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
          <span>Loading seller workspace...</span>
        </div>
      </div>
    );
  }

  const navItems = [
    { label: 'Overview', href: '/vendor/dashboard', icon: LayoutDashboard },
    { label: 'Products & stock', href: '/vendor/products', icon: Package },
    { label: 'Orders', href: '/vendor/orders', icon: ShoppingBag },
    { label: 'Store & KYC', href: '/vendor/apply', icon: FileCheck2 },
  ];

  return (
    <div className="flex flex-col md:flex-row gap-8 items-start">
      <aside className="w-full md:w-64 bg-surface border border-edge rounded-2xl flex-shrink-0 overflow-hidden">
        <div className="p-5 border-b border-edge flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-accent flex items-center justify-center text-white flex-shrink-0">
            <Store className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-ink truncate">
              Seller portal
            </h2>
            <p className="text-[12px] text-ink-muted truncate">
              {vendor?.storeName || user?.email || 'Store'}
            </p>
          </div>
        </div>

        <div className="p-4 space-y-5">
          {vendor ? (
            <div className="p-3 rounded-xl bg-canvas border border-edge space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-ink-muted">Status</span>
                <span
                  className={`px-2 py-0.5 rounded-md font-mono font-medium text-[10px] border ${
                    vendor.status === 'APPROVED'
                      ? 'bg-ok/10 text-ok border-ok/20'
                      : vendor.status === 'UNDER_REVIEW'
                      ? 'bg-warn/10 text-warn border-warn/20'
                      : vendor.status === 'REJECTED'
                      ? 'bg-danger/10 text-danger border-danger/20'
                      : 'bg-well text-ink-secondary border-edge'
                  }`}
                >
                  {vendor.status}
                </span>
              </div>
              <p className="text-[11px] text-ink-secondary font-mono">
                Commission: {vendor.commissionRate}%
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-warn/10 border border-warn/20 text-warn text-[12px] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>Complete store setup & KYC to start selling.</span>
            </div>
          )}

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors duration-150 ease-craft ${
                    isActive
                      ? 'bg-ink text-surface'
                      : 'text-ink-secondary hover:bg-well hover:text-ink'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </div>
                  {isActive && <ChevronRight className="h-3.5 w-3.5 opacity-80" strokeWidth={1.75} />}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="px-4 py-3 border-t border-edge text-[11px] text-ink-muted flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-ok" strokeWidth={1.75} />
          <span>Mercantix seller</span>
        </div>
      </aside>

      <div className="flex-1 min-w-0 w-full">
        {children}
      </div>
    </div>
  );
}
