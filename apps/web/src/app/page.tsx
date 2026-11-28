import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, Layers, Receipt } from 'lucide-react';

const LEDGER_ITEMS = [
  {
    sku: 'APX-014',
    title: 'Galaxy Pro Max 256GB',
    merchant: 'Apex Electronics',
    stock: '95 units',
    price: '₹89,999.00',
  },
  {
    sku: 'STY-007',
    title: 'Classic Fit Oxford Shirt',
    merchant: 'StyleStudio Fashion',
    stock: '280 units',
    price: '₹1,899.00',
  },
  {
    sku: 'APX-029',
    title: 'SoundElite ANC Headphones',
    merchant: 'Apex Electronics',
    stock: '140 units',
    price: '₹12,499.00',
  },
  {
    sku: 'STY-019',
    title: 'Cast Iron Skillet 10"',
    merchant: 'StyleStudio Fashion',
    stock: '140 units',
    price: '₹2,499.00',
  },
];

export default function HomePage() {
  return (
    <div className="space-y-20 py-4 sm:py-8">
      {/* Asymmetric Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-2 text-[12px] font-mono text-ink-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-ember" />
            <span>Verified Indian merchants · INR settlement</span>
          </div>

          <h1 className="font-serif text-[44px] sm:text-[60px] leading-[1.03] tracking-[-0.025em] text-ink font-normal">
            Goods from verified independent merchants
          </h1>

          <p className="text-[18px] leading-[28px] text-ink-secondary max-w-[34rem]">
            Electronics, apparel, and everyday homeware sold directly by KYC-checked Indian stores with live stock reservation at checkout.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/products"
              className="h-11 px-5 rounded-lg bg-ember hover:bg-ember-hover text-linen text-[14px] font-medium inline-flex items-center gap-2 transition-colors duration-150 ease-craft"
            >
              <span>Browse catalog</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
            <Link
              href="/vendor/apply"
              className="h-11 px-5 rounded-lg bg-linen hover:bg-sand/70 text-ink border border-ink/[0.12] text-[14px] font-medium inline-flex items-center transition-colors duration-150 ease-craft"
            >
              Open a store
            </Link>
          </div>
        </div>

        {/* Moment: Tactile Merchant Ledger Preview */}
        <div className="lg:col-span-6">
          <div className="bg-linen border border-ink/[0.1] rounded-2xl p-5 shadow-[0_8px_24px_rgba(31,27,22,0.05)]">
            <div className="flex items-center justify-between pb-4 border-b border-ink/[0.08]">
              <div>
                <p className="text-[13px] font-medium text-ink">Live marketplace ledger</p>
                <p className="text-[12px] text-ink-muted">Active inventory across verified stores</p>
              </div>
              <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                11 listings
              </span>
            </div>

            <div className="divide-y divide-ink/[0.07]">
              {LEDGER_ITEMS.map((item) => (
                <Link
                  key={item.sku}
                  href={`/products?search=${encodeURIComponent(item.title.split(' ')[0])}`}
                  className="py-3.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-4 hover:bg-sand/50 transition-colors duration-150 ease-craft"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-ink-muted">{item.sku}</span>
                      <span className="text-[14px] font-medium text-ink truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[12px] text-ink-muted mt-0.5">{item.merchant}</p>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <p className="font-mono text-[14px] font-medium text-ink tabular-nums">
                      {item.price}
                    </p>
                    <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                      {item.stock}
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            <div className="pt-4 mt-1 border-t border-ink/[0.08] flex items-center justify-between text-[12px] text-ink-muted">
              <span>Optimistic stock lock on checkout</span>
              <Link
                href="/products"
                className="text-ember hover:text-ember-hover font-medium inline-flex items-center gap-1 transition-colors duration-150 ease-craft"
              >
                <span>View full catalog</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Hairline-divided Operational Guarantees */}
      <section className="border-y border-ink/[0.09] py-10 grid grid-cols-1 md:grid-cols-3 gap-8 md:divide-x md:divide-ink/[0.08]">
        <div className="space-y-2 md:pr-6">
          <div className="flex items-center gap-2 text-ink-secondary">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
            <h2 className="text-[15px] font-medium text-ink">KYC-verified sellers</h2>
          </div>
          <p className="text-[14px] leading-5 text-ink-secondary">
            Every merchant submits business registration and payout bank verification before publishing items to the catalog.
          </p>
        </div>

        <div className="space-y-2 md:px-6">
          <div className="flex items-center gap-2 text-ink-secondary">
            <Layers className="h-4 w-4" strokeWidth={1.5} />
            <h2 className="text-[15px] font-medium text-ink">Reserved inventory</h2>
          </div>
          <p className="text-[14px] leading-5 text-ink-secondary">
            Stock is locked inside a database transaction the moment checkout begins, preventing overselling during high demand.
          </p>
        </div>

        <div className="space-y-2 md:pl-6">
          <div className="flex items-center gap-2 text-ink-secondary">
            <Receipt className="h-4 w-4" strokeWidth={1.5} />
            <h2 className="text-[15px] font-medium text-ink">Idempotent INR checkout</h2>
          </div>
          <p className="text-[14px] leading-5 text-ink-secondary">
            Client idempotency keys ensure a dropped connection or retry never creates a duplicate order or double charge.
          </p>
        </div>
      </section>

      {/* Quiet Editorial Closing Band */}
      <section className="bg-linen border border-ink/[0.09] rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <h2 className="font-serif text-[28px] sm:text-[34px] leading-tight text-ink font-normal">
            Browse the current catalog or list your own inventory
          </h2>
          <p className="text-[14px] text-ink-secondary">
            Electronics, apparel, footwear, and kitchenware from verified domestic stores.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <Link
            href="/products"
            className="h-10 px-5 rounded-lg bg-ink hover:bg-ink/90 text-linen text-[14px] font-medium inline-flex items-center gap-2 transition-colors duration-150 ease-craft"
          >
            <span>All products</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </section>
    </div>
  );
}
