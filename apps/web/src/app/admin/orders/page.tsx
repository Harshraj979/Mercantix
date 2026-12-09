'use client';

import React, { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { OrderResponse, OrderStatus } from '@mercantix/contracts';
import {
  ShoppingBag,
  Search,
  Sliders,
  Loader2,
  X,
} from 'lucide-react';

export default function AdminOrdersPage() {
  const { accessToken } = useAuthStore();
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [selectedOrder, setSelectedOrder] = useState<OrderResponse | null>(null);
  const [newStatus, setNewStatus] = useState<OrderStatus>(OrderStatus.PROCESSING);
  const [note, setNote] = useState('');
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadOrders = async () => {
    if (!accessToken) return;
    try {
      const res = await apiClient<{ data: OrderResponse[] }>('/orders/admin/all?limit=50', {
        token: accessToken,
      });
      if (res?.data) {
        setOrders(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load platform orders', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [accessToken]);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedOrder) return;
    setUpdating(true);
    setFeedback(null);

    try {
      await apiClient(`/orders/admin/${selectedOrder.id}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({
          status: newStatus,
          note: note || undefined,
        }),
      });

      setFeedback('Order status updated.');
      await loadOrders();
      setSelectedOrder(null);
      setNote('');
    } catch (err: any) {
      setFeedback(err?.message || 'Failed to update order status');
    } finally {
      setUpdating(false);
    }
  };

  const filteredOrders = orders.filter((o) => {
    const orderNumber = `ORD-${o.id.slice(0, 8).toUpperCase()}`;
    const matchesSearch =
      orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.buyerId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold text-ink tracking-tight">All orders</h1>
        <p className="text-[13px] text-ink-secondary mt-0.5">
          Inspect marketplace orders, fees, and status overrides
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-well border border-edge text-[13px] font-medium text-ink">
          {feedback}
        </div>
      )}

      <div className="bg-surface p-3.5 rounded-xl border border-edge flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search order # or buyer"
            className="w-full h-9 pl-9 pr-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {['ALL', 'PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map(
            (st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 h-8 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-ink text-surface'
                    : 'bg-well text-ink-secondary hover:text-ink'
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-edge overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-16 text-center text-ink-muted text-[13px]">
            <ShoppingBag className="h-9 w-9 mx-auto mb-3 opacity-30" strokeWidth={1.5} />
            <p className="font-medium text-ink">No orders found</p>
            <p className="text-[12px] text-ink-muted mt-1">Customer orders will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-canvas border-b border-edge text-ink-muted text-[12px] font-medium">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Buyer</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Subtotal / fee</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-canvas/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-[12px] font-medium text-ink">
                        ORD-{order.id.slice(0, 8).toUpperCase()}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-ink-muted">
                      {order.buyerId.slice(0, 8)}...
                    </td>
                    <td className="px-5 py-3.5 text-ink-secondary">
                      {order.orderItems.length} item(s)
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-ink-secondary tabular-nums">
                      ₹{order.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} /{' '}
                      <span className="text-ok">₹{order.platformFee}</span>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-ink tabular-nums">
                      ₹{order.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono border ${
                          order.status === OrderStatus.DELIVERED
                            ? 'bg-ok/10 text-ok border-ok/20'
                            : order.status === OrderStatus.PAID || order.status === OrderStatus.PROCESSING
                            ? 'bg-well text-ink border-edge'
                            : order.status === OrderStatus.CANCELLED
                            ? 'bg-danger/10 text-danger border-danger/20'
                            : 'bg-warn/10 text-warn border-warn/20'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => {
                          setSelectedOrder(order);
                          setNewStatus(order.status);
                        }}
                        className="px-3 h-8 bg-well hover:bg-ink hover:text-surface text-ink rounded-lg text-[12px] font-medium transition-colors inline-flex items-center gap-1.5"
                      >
                        <Sliders className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>Override</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl max-w-xl w-full p-6 border border-edge max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-edge">
              <div>
                <h2 className="font-display text-[18px] font-bold text-ink">Order status override</h2>
                <p className="text-[12px] text-ink-muted font-mono">ORD-{selectedOrder.id.slice(0, 8).toUpperCase()}</p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-ink-muted hover:text-ink rounded-lg"
                aria-label="Close"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="py-4 border-b border-edge space-y-2">
              <p className="text-[12px] font-medium text-ink-muted">Order items</p>
              <div className="space-y-2">
                {selectedOrder.orderItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-canvas rounded-xl border border-edge flex items-center justify-between text-[12px]"
                  >
                    <div>
                      <p className="font-medium text-ink">{item.productName || 'Product'}</p>
                      <p className="text-[11px] text-ink-muted">
                        {item.vendorName || item.vendorId.slice(0, 8)} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono font-medium text-ink tabular-nums">
                      ₹{Number(item.subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleUpdateStatus} className="pt-4 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">New status *</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                  className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                >
                  <option value={OrderStatus.PENDING_PAYMENT}>PENDING_PAYMENT</option>
                  <option value={OrderStatus.PAID}>PAID</option>
                  <option value={OrderStatus.PROCESSING}>PROCESSING</option>
                  <option value={OrderStatus.SHIPPED}>SHIPPED</option>
                  <option value={OrderStatus.DELIVERED}>DELIVERED</option>
                  <option value={OrderStatus.CANCELLED}>CANCELLED</option>
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Audit note</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Reason for status override"
                  className="w-full p-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-edge">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 h-9 text-[13px] font-medium text-ink-secondary hover:bg-well rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-5 h-9 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium rounded-lg transition-colors"
                >
                  {updating ? 'Updating...' : 'Save override'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
