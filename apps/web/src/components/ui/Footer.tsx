import React from 'react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-ink/[0.09] bg-paper mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-[3px] bg-ink flex items-center justify-center">
                <span className="h-1.5 w-1.5 rounded-[1px] bg-ember" />
              </span>
              <span className="text-[16px] font-medium tracking-tight text-ink">
                Mercantix
              </span>
            </div>
            <p className="text-[13px] leading-5 text-ink-secondary max-w-xs">
              Curated multi-vendor marketplace for verified Indian merchants, backed by atomic stock reservation and INR settlement.
            </p>
          </div>

          <div>
            <h3 className="text-[13px] font-medium text-ink">Marketplace</h3>
            <ul className="mt-3 space-y-2 text-[13px] text-ink-secondary">
              <li>
                <Link href="/products" className="hover:text-ink transition-colors duration-150 ease-craft">
                  All products
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-ink transition-colors duration-150 ease-craft">
                  Shopping bag
                </Link>
              </li>
              <li>
                <Link href="/checkout" className="hover:text-ink transition-colors duration-150 ease-craft">
                  Checkout
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-medium text-ink">Merchants</h3>
            <ul className="mt-3 space-y-2 text-[13px] text-ink-secondary">
              <li>
                <Link href="/vendor/apply" className="hover:text-ink transition-colors duration-150 ease-craft">
                  Become a seller
                </Link>
              </li>
              <li>
                <Link href="/vendor/dashboard" className="hover:text-ink transition-colors duration-150 ease-craft">
                  Merchant portal
                </Link>
              </li>
              <li>
                <Link href="/vendor/orders" className="hover:text-ink transition-colors duration-150 ease-craft">
                  Fulfillment
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-medium text-ink">Operations</h3>
            <ul className="mt-3 space-y-2 text-[13px] text-ink-secondary">
              <li>
                <Link href="/admin/dashboard" className="hover:text-ink transition-colors duration-150 ease-craft">
                  Admin console
                </Link>
              </li>
              <li>
                <Link href="/admin/vendors" className="hover:text-ink transition-colors duration-150 ease-craft">
                  KYC verification
                </Link>
              </li>
              <li>
                <Link href="/admin/orders" className="hover:text-ink transition-colors duration-150 ease-craft">
                  Order ledger
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-ink/[0.08] flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-ink-muted">
          <span>© {new Date().getFullYear()} Mercantix</span>
          <span className="font-mono">INR · India</span>
        </div>
      </div>
    </footer>
  );
}
