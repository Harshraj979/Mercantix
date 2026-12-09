'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { OrderResponse, VendorResponse, VendorStatus } from '@mercantix/contracts';
import {
  DollarSign,
  Store,
  ShoppingBag,
  Activity,
  RotateCw,
  ArrowUpRight,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

interface OutboxStats {
  pending: number;
  deadLetter: number;
  totalProcessed?: number;
}

export default function AdminDashboardPage() {
  const { accessToken } = useAuthStore();
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [vendors, setVendors] = useState<VendorResponse[]>([]);
  const [outboxStats, setOutboxStats] = useState<OutboxStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [flushing, setFlushing] = useState(false);
  const [flushMessage, setFlushMessage] = useState<string | null>(null);

  const loadData = async () => {
    if (!accessToken) return;
    try {
      const [ordRes, venRes, outboxRes] = await Promise.all([
        apiClient<{ data: OrderResponse[]; meta: { total: number } }>('/orders/admin/all?limit=10', {
          token: accessToken,
        }).catch(() => ({ data: [], meta: { total: 0 } })),
        apiClient<{ data: VendorResponse[]; meta: { total: number } }>('/vendors/admin/all?limit=50', {
          token: accessToken,
        }).catch(() => ({ data: [], meta: { total: 0 } })),
        apiClient<OutboxStats>('/admin/outbox/stats', {
          token: accessToken,
        }).catch(() => null),
      ]);

      if (ordRes?.data) setOrders(ordRes.data);
      if (venRes?.data) setVendors(venRes.data);
      if (outboxRes) setOutboxStats(outboxRes);
    } catch (err) {
      console.error('Failed to load admin metrics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [accessToken]);

  const handleFlushOutbox = async () => {
    if (!accessToken) return;
    setFlushing(true);
    setFlushMessage(null);
    try {
      const res = await apiClient<{ processed: number; failed: number }>('/admin/outbox/flush', {
        method: 'POST',
        token: accessToken,
      });
      setFlushMessage(`Flushed: ${res.processed} processed, ${res.failed} failed.`);
      await loadData();
    } catch (err: any) {
      setFlushMessage(err?.message || 'Failed to flush queue');
    } finally {
      setFlushing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  const platformGMV = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const pendingVendors = vendors.filter(
    (v) => v.status === VendorStatus.UNDER_REVIEW || v.status === VendorStatus.SUBMITTED
  ).length;
  const approvedVendors = vendors.filter((v) => v.status === VendorStatus.APPROVED).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-bold text-ink tracking-tight">Store admin</h1>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            Platform sales, seller approvals, and recent orders
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleFlushOutbox}
            disabled={flushing}
            className="h-9 px-4 bg-surface hover:bg-well text-ink rounded-lg text-[13px] font-medium inline-flex items-center gap-2 border border-edge transition-colors"
          >
            <RotateCw className={`h-3.5 w-3.5 ${flushing ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            <span>Process queue</span>
          </button>
          <Link
            href="/admin/vendors"
            className="h-9 px-4 bg-accent hover:bg-accent-hover text-white rounded-lg text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Store className="h-4 w-4" strokeWidth={1.5} />
            <span>Approvals ({pendingVendors})</span>
          </Link>
        </div>
      </div>

      {flushMessage && (
        <div className="p-3 rounded-xl bg-well border border-edge text-[13px] font-medium text-ink">
          {flushMessage}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Gross sales</span>
            <div className="h-8 w-8 rounded-lg bg-ok/10 text-ok flex items-center justify-center">
              <DollarSign className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">
              ₹{platformGMV.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[12px] text-ink-muted mt-1">Recent orders</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Active stores</span>
            <div className="h-8 w-8 rounded-lg bg-well text-ink-secondary flex items-center justify-center">
              <Store className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">{approvedVendors}</p>
            <p className="text-[12px] text-ink-muted mt-1">{vendors.length} total registered</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Pending review</span>
            <div className="h-8 w-8 rounded-lg bg-warn/10 text-warn flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">{pendingVendors}</p>
            <p className="text-[12px] text-warn mt-1">Awaiting approval</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-edge">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink-muted">Notification queue</span>
            <div className="h-8 w-8 rounded-lg bg-well text-ink-secondary flex items-center justify-center">
              <Activity className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[22px] font-medium text-ink tabular-nums">
              {outboxStats?.pending ?? 0} <span className="text-[12px] font-sans font-normal text-ink-muted">pending</span>
            </p>
            <p className="text-[12px] text-ink-muted mt-1">
              {outboxStats?.deadLetter ?? 0} failed retries
            </p>
          </div>
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-edge overflow-hidden">
        <div className="p-5 border-b border-edge flex items-center justify-between">
          <div>
            <h2 className="font-display text-[17px] font-bold text-ink">Recent orders</h2>
            <p className="text-[12px] text-ink-muted">Latest marketplace purchases</p>
          </div>
          <Link
            href="/admin/orders"
            className="text-[12px] font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1"
          >
            <span>View all</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="p-12 text-center text-ink-muted text-[13px]">
            <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-40" strokeWidth={1.5} />
            <p>No orders placed yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-canvas border-b border-edge text-ink-muted text-[12px] font-medium">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Buyer</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Fee</th>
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
                    <td className="px-5 py-3.5 font-mono text-[12px] text-ink-muted">
                      {order.buyerId.slice(0, 8)}...
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-ok tabular-nums">
                      ₹{order.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-ink-muted tabular-nums">
                      ₹{order.platformFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                        href="/admin/orders"
                        className="text-accent hover:text-accent-hover font-medium text-[12px]"
                      >
                        Inspect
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
