'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/use-auth-store';
import { RoleName } from '@mercantix/contracts';
import {
  ShieldAlert,
  LayoutDashboard,
  Store,
  ShoppingBag,
  ChevronRight,
  ShieldCheck,
  Loader2,
  Lock,
} from 'lucide-react';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, accessToken, isAuthenticated, hasRole } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="py-24 flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
      </div>
    );
  }

  if (!isAuthenticated || !accessToken) {
    return (
      <div className="py-16 flex items-center justify-center">
        <div className="max-w-sm w-full bg-surface border border-edge p-8 rounded-2xl text-center space-y-4">
          <Lock className="h-10 w-10 text-accent mx-auto" strokeWidth={1.5} />
          <h2 className="font-display text-[22px] font-bold text-ink">Admin access required</h2>
          <p className="text-[13px] text-ink-secondary">
            Sign in with an administrator account to continue.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center h-10 px-5 bg-accent hover:bg-accent-hover text-white rounded-lg text-[13px] font-medium transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (!hasRole(RoleName.ADMIN)) {
    return (
      <div className="py-16 flex items-center justify-center">
        <div className="max-w-sm w-full bg-surface border border-edge p-8 rounded-2xl text-center space-y-4">
          <ShieldAlert className="h-10 w-10 text-warn mx-auto" strokeWidth={1.5} />
          <h2 className="font-display text-[22px] font-bold text-ink">Access denied</h2>
          <p className="text-[13px] text-ink-secondary">
            <span className="font-medium text-ink">{user?.email}</span> does not have admin permissions.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center h-10 px-5 bg-ink hover:bg-ink/90 text-surface rounded-lg text-[13px] font-medium transition-colors"
          >
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  const navItems = [
    { label: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Seller approvals', href: '/admin/vendors', icon: Store },
    { label: 'All orders', href: '/admin/orders', icon: ShoppingBag },
  ];

  return (
    <div className="flex flex-col md:flex-row gap-8 items-start">
      <aside className="w-full md:w-64 bg-surface border border-edge rounded-2xl flex-shrink-0 overflow-hidden">
        <div className="p-5 border-b border-edge flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-accent flex items-center justify-center text-white flex-shrink-0">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-ink truncate">
              Store admin
            </h2>
            <p className="text-[12px] text-ink-muted truncate">{user?.email}</p>
          </div>
        </div>

        <div className="p-4">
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

        <div className="px-4 py-3 border-t border-edge text-[11px] text-ink-muted font-mono">
          Admin console
        </div>
      </aside>

      <div className="flex-1 min-w-0 w-full">
        {children}
      </div>
    </div>
  );
}
