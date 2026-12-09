'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { OrderItemStatus, OrderResponse, ProductResponse, VendorResponse } from '@mercantix/contracts';
import {
  TrendingUp,
  Package,
  ShoppingBag,
  DollarSign,
  ArrowUpRight,
  Plus,
  Clock,
  Truck,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

export default function VendorDashboardPage() {
  const { accessToken } = useAuthStore();
  const [vendor, setVendor] = useState<VendorResponse | null>(null);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;

    async function loadDashboardData() {
      try {
        const [vendorRes, prodRes, ordRes] = await Promise.all([
          apiClient<VendorResponse>('/vendors/me/profile', { token: accessToken! }).catch(() => null),
          apiClient<{ data: ProductResponse[] }>('/products/vendor/me?limit=10', { token: accessToken! }).catch(() => ({ data: [] })),
          apiClient<{ data: OrderResponse[] }>('/orders/vendor/me?limit=10', { token: accessToken! }).catch(() => ({ data: [] })),
        ]);

        if (vendorRes) setVendor(vendorRes);
        if (prodRes?.data) setProducts(prodRes.data);
        if (ordRes?.data) setOrders(ordRes.data);
      } catch (err) {
        console.error('Failed to load vendor dashboard', err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [accessToken]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.status === 'ACTIVE').length;
  const grossSales = orders.reduce((sum, order) => sum + (order.total || 0), 0);

  const pendingFulfillments = orders.flatMap((o) => o.orderItems).filter(
    (item) =>
      item.status === OrderItemStatus.PENDING ||
      item.status === OrderItemStatus.ACCEPTED ||
      item.status === OrderItemStatus.PACKED
  ).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-bold text-ink tracking-tight">
            {vendor?.storeName || 'Seller overview'}
          </h1>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            Sales summary, catalog inventory, and pending shipments
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/vendor/products"
            className="h-9 px-4 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg text-[13px] inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            <span>Add product</span>
          </Link>
          <Link
            href="/vendor/orders"
            className="h-9 px-4 bg-ink hover:bg-ink/90 text-surface font-medium rounded-lg text-[13px] inline-flex items-center gap-1.5 transition-colors"
          >
            <Truck className="h-4 w-4" strokeWidth={1.5} />
            <span>Orders</span>
          </Link>
        </div>
      </div>

      {vendor && vendor.status !== 'APPROVED' && (
        <div className="p-4 rounded-xl bg-warn/10 border border-warn/20 text-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-warn flex-shrink-0 mt-0.5" strokeWidth={1.5} />
            <div>
              <p className="text-[13px] font-semibold">Verification status: {vendor.status}</p>
              <p className="text-[12px] text-ink-secondary mt-0.5">
                {vendor.status === 'UNDER_REVIEW'
                  ? 'Your store is under review. You can draft listings in the meantime.'
                  : 'Complete your store details, bank account, and KYC documents to publish products.'}
              </p>
            </div>
          </div>
          <Link
            href="/vendor/apply"
            className="px-3.5 h-8 bg-warn text-white font-medium text-[12px] rounded-lg inline-flex items-center justify-center flex-shrink-0"
          >
            Open setup
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Total sales</span>
            <div className="h-8 w-8 rounded-lg bg-ok/10 text-ok flex items-center justify-center">
              <DollarSign className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">
              ₹{grossSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[12px] text-ink-muted mt-1">Across all orders</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Active listings</span>
            <div className="h-8 w-8 rounded-lg bg-well text-ink-secondary flex items-center justify-center">
              <Package className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">{activeProducts}</p>
            <p className="text-[12px] text-ink-muted mt-1">{totalProducts} total in catalog</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Pending shipments</span>
            <div className="h-8 w-8 rounded-lg bg-warn/10 text-warn flex items-center justify-center">
              <Clock className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">{pendingFulfillments}</p>
            <p className="text-[12px] text-warn mt-1">Awaiting pack or dispatch</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Commission</span>
            <div className="h-8 w-8 rounded-lg bg-well text-ink-secondary flex items-center justify-center">
              <TrendingUp className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">{vendor?.commissionRate || 10}%</p>
            <p className="text-[12px] text-ink-muted mt-1">Platform fee</p>
          </div>
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-edge overflow-hidden">
        <div className="p-5 border-b border-edge flex items-center justify-between">
          <div>
            <h2 className="font-display text-[17px] font-bold text-ink">Recent orders</h2>
            <p className="text-[12px] text-ink-muted">Customer orders containing your items</p>
          </div>
          <Link
            href="/vendor/orders"
            className="text-[12px] font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1"
          >
            <span>View all</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="p-12 text-center text-ink-muted text-[13px]">
            <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-40" strokeWidth={1.5} />
            <p>No customer orders yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-canvas border-b border-edge text-ink-muted text-[12px] font-medium">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id} className="hover:bg-canvas/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-[12px] font-medium text-ink">
                      ORD-{order.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="px-5 py-3.5 text-ink-secondary">
                      {order.orderItems.length} item(s)
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-ink tabular-nums">
                      ₹{order.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono bg-well text-ink-secondary border border-edge">
                        {order.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-ink-muted text-[12px]">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href="/vendor/orders"
                        className="text-accent hover:text-accent-hover font-medium text-[12px]"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
