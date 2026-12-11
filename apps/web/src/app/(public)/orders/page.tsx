'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { OrderResponse, OrderStatus } from '@mercantix/contracts';
import { Package, Truck, Loader2, ShoppingBag, CheckCircle2, Clock } from 'lucide-react';

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: OrderStatus.PENDING_PAYMENT, label: 'Placed' },
  { key: OrderStatus.PAID, label: 'Paid' },
  { key: OrderStatus.PROCESSING, label: 'Processing' },
  { key: OrderStatus.SHIPPED, label: 'Shipped' },
  { key: OrderStatus.DELIVERED, label: 'Delivered' },
];

export default function BuyerOrdersPage() {
  const { accessToken, isAuthenticated, hasHydrated } = useAuthStore();
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    apiClient<{ data: OrderResponse[] }>('/orders/me', { token: accessToken })
      .then((res) => setOrders(res.data || []))
      .catch((err: any) => setError(err?.message || 'Failed to load orders'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!hasHydrated) return;
    loadOrders();
  }, [hasHydrated, accessToken]);

  const handleCancelOrder = async (orderId: string) => {
    if (!accessToken) return;
    setCancellingId(orderId);
    setError(null);
    try {
      await apiClient(`/orders/${orderId}/cancel`, {
        method: 'POST',
        token: accessToken,
      });
      loadOrders();
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel order');
    } finally {
      setCancellingId(null);
    }
  };

  if (!hasHydrated || loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-ink-secondary">
        <Loader2 className="h-7 w-7 animate-spin text-accent" />
        <p className="text-[13px]">Loading your orders</p>
      </div>
    );
  }

  if (!isAuthenticated || !accessToken) {
    return (
      <div className="text-center py-16 bg-surface border border-edge rounded-2xl p-8 max-w-md mx-auto space-y-4">
        <Package className="h-10 w-10 text-ink-muted mx-auto" strokeWidth={1.5} />
        <h1 className="font-display text-[22px] font-bold text-ink">Track your orders</h1>
        <p className="text-[13px] text-ink-secondary">
          Sign in to view your purchases, payment status, and delivery tracking.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center h-10 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium px-6 rounded-lg transition-colors"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-[30px] font-bold text-ink tracking-tight">Your orders</h1>
          <p className="text-[14px] text-ink-secondary mt-0.5">
            Track shipment status and courier details
          </p>
        </div>
        <span className="font-mono text-[12px] text-ink-muted">{orders.length} order(s)</span>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-[13px]">
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="text-center py-16 bg-surface border border-edge rounded-2xl p-8 space-y-4">
          <ShoppingBag className="h-10 w-10 text-ink-muted mx-auto" strokeWidth={1.5} />
          <p className="font-medium text-ink">No orders placed yet</p>
          <Link
            href="/products"
            className="inline-flex items-center justify-center h-10 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium px-6 rounded-lg transition-colors"
          >
            Browse catalog
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const stepIndex = STEPS.findIndex((s) => s.key === order.status);
            const isCancelled = order.status === OrderStatus.CANCELLED;

            return (
              <div key={order.id} className="bg-surface border border-edge rounded-2xl overflow-hidden">
                <div className="p-5 border-b border-edge flex flex-wrap items-center justify-between gap-4 bg-canvas/50">
                  <div className="flex flex-wrap items-center gap-6 text-[13px]">
                    <div>
                      <span className="text-[11px] text-ink-muted block">Order</span>
                      <span className="font-mono font-medium text-ink">
                        ORD-{order.id.slice(0, 8).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-ink-muted block">Placed</span>
                      <span className="text-ink">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-ink-muted block">Total</span>
                      <span className="font-mono font-medium text-ink tabular-nums">
                        ₹{Number(order.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    {order.status === OrderStatus.PENDING_PAYMENT && (
                      <>
                        <Link
                          href={`/checkout?orderId=${order.id}`}
                          className="px-3 h-8 bg-accent hover:bg-accent-hover text-white rounded-lg text-[12px] font-medium inline-flex items-center transition-colors"
                        >
                          Complete payment
                        </Link>
                        <button
                          onClick={() => handleCancelOrder(order.id)}
                          disabled={cancellingId === order.id}
                          className="px-3 h-8 border border-edge bg-surface hover:bg-well text-ink-secondary rounded-lg text-[12px] font-medium transition-colors"
                        >
                          {cancellingId === order.id ? 'Cancelling...' : 'Cancel order'}
                        </button>
                      </>
                    )}
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono border ${
                        order.status === OrderStatus.DELIVERED || order.status === OrderStatus.PAID
                          ? 'bg-ok/10 text-ok border-ok/20'
                          : isCancelled
                          ? 'bg-danger/10 text-danger border-danger/20'
                          : 'bg-warn/10 text-warn border-warn/20'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Order Progress Stepper */}
                {!isCancelled && (
                  <div className="px-5 py-4 border-b border-edge grid grid-cols-5 gap-2">
                    {STEPS.map((step, idx) => {
                      const done = stepIndex >= idx;
                      return (
                        <div key={step.key} className="flex flex-col items-center text-center gap-1.5">
                          <div
                            className={`h-6 w-6 rounded-full flex items-center justify-center text-[11px] ${
                              done ? 'bg-ok text-white' : 'bg-well text-ink-muted'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                            ) : (
                              <Clock className="h-3 w-3" strokeWidth={1.5} />
                            )}
                          </div>
                          <span className={`text-[11px] ${done ? 'text-ink font-medium' : 'text-ink-muted'}`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items & Per-item Tracking */}
                <div className="divide-y divide-edge">
                  {order.orderItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        {item.productSlug ? (
                          <Link
                            href={`/products/${item.productSlug}`}
                            className="font-medium text-[14px] text-ink hover:text-accent transition-colors"
                          >
                            {item.productName}
                          </Link>
                        ) : (
                          <p className="font-medium text-[14px] text-ink">{item.productName}</p>
                        )}
                        <p className="text-[12px] text-ink-muted">
                          {item.vendorName || 'Seller'} · Qty {item.quantity} ·{' '}
                          <span className="font-mono text-ink tabular-nums">
                            ₹{Number(item.subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
                        {item.trackingNumber ? (
                          <div className="px-3 py-1.5 rounded-lg bg-canvas border border-edge flex items-center gap-2 text-[12px]">
                            <Truck className="h-3.5 w-3.5 text-ok" strokeWidth={1.5} />
                            <span className="text-ink-secondary">{item.trackingCarrier || 'Courier'}:</span>
                            <span className="font-mono font-medium text-ink">{item.trackingNumber}</span>
                          </div>
                        ) : (
                          <span className="text-[12px] text-ink-muted">Awaiting dispatch</span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono bg-well text-ink-secondary border border-edge">
                          {item.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
