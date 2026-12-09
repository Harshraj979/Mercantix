'use client';

import React, { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { OrderItemResponse, OrderItemStatus, OrderResponse } from '@mercantix/contracts';
import {
  ShoppingBag,
  Truck,
  Search,
  Loader2,
  X,
} from 'lucide-react';

export default function VendorOrdersPage() {
  const { accessToken } = useAuthStore();
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [selectedItem, setSelectedItem] = useState<OrderItemResponse | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderItemStatus>(OrderItemStatus.SHIPPED);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingCarrier, setTrackingCarrier] = useState('Delhivery');
  const [updating, setUpdating] = useState(false);

  const loadOrders = async () => {
    if (!accessToken) return;
    try {
      const res = await apiClient<{ data: OrderResponse[] }>('/orders/vendor/me?limit=50', {
        token: accessToken,
      });
      if (res?.data) {
        setOrders(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load vendor orders', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [accessToken]);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedItem) return;
    setUpdating(true);

    try {
      await apiClient(`/orders/items/${selectedItem.id}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({
          status: nextStatus,
          trackingNumber: trackingNumber || undefined,
          trackingCarrier: trackingCarrier || undefined,
        }),
      });

      setSelectedItem(null);
      setTrackingNumber('');
      await loadOrders();
    } catch (err: any) {
      alert(err?.message || 'Failed to update fulfillment status');
    } finally {
      setUpdating(false);
    }
  };

  const allItems = orders.flatMap((order) =>
    order.orderItems.map((item) => ({
      ...item,
      orderNumber: `ORD-${order.id.slice(0, 8).toUpperCase()}`,
      orderCreatedAt: order.createdAt,
      orderStatus: order.status,
    }))
  );

  const filteredItems = allItems.filter((item) => {
    const matchesSearch =
      item.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.productName || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold text-ink tracking-tight">Orders</h1>
        <p className="text-[13px] text-ink-secondary mt-0.5">
          Review buyer orders, pack items, and submit shipment tracking
        </p>
      </div>

      <div className="bg-surface p-3.5 rounded-xl border border-edge flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search order # or item"
            className="w-full h-9 pl-9 pr-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {['ALL', 'PENDING', 'ACCEPTED', 'PACKED', 'SHIPPED', 'DELIVERED'].map((st) => (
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
          ))}
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-edge overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-16 text-center text-ink-muted text-[13px]">
            <ShoppingBag className="h-9 w-9 mx-auto mb-3 opacity-30" strokeWidth={1.5} />
            <p className="font-medium text-ink">No order items found</p>
            <p className="text-[12px] text-ink-muted mt-1">
              Orders containing your products will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-canvas border-b border-edge text-ink-muted text-[12px] font-medium">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3">Qty & subtotal</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Tracking</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-[12px] font-medium text-ink">{item.orderNumber}</p>
                      <p className="text-[11px] text-ink-muted">
                        {new Date(item.orderCreatedAt).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink line-clamp-1">{item.productName}</p>
                      <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                        ₹{Number(item.unitPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })} each
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-ink-secondary">{item.quantity} unit(s)</p>
                      <p className="font-mono font-medium text-ink tabular-nums">
                        ₹{Number(item.subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono border ${
                          item.status === 'DELIVERED'
                            ? 'bg-ok/10 text-ok border-ok/20'
                            : item.status === 'SHIPPED'
                            ? 'bg-well text-ink border-edge'
                            : item.status === 'CANCELLED'
                            ? 'bg-danger/10 text-danger border-danger/20'
                            : 'bg-warn/10 text-warn border-warn/20'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {item.trackingNumber ? (
                        <div className="font-mono text-[11px]">
                          <p className="font-medium text-ink">{item.trackingNumber}</p>
                          <p className="text-ink-muted">{item.trackingCarrier || 'Courier'}</p>
                        </div>
                      ) : (
                        <span className="text-ink-muted text-[12px]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {item.status !== 'DELIVERED' && item.status !== 'CANCELLED' && (
                        <button
                          onClick={() => {
                            setSelectedItem(item);
                            setNextStatus(
                              item.status === OrderItemStatus.PENDING
                                ? OrderItemStatus.ACCEPTED
                                : item.status === OrderItemStatus.ACCEPTED
                                ? OrderItemStatus.PACKED
                                : item.status === OrderItemStatus.PACKED
                                ? OrderItemStatus.SHIPPED
                                : OrderItemStatus.DELIVERED
                            );
                          }}
                          className="px-3 h-8 bg-well hover:bg-ink hover:text-surface text-ink rounded-lg text-[12px] font-medium transition-colors inline-flex items-center gap-1.5"
                        >
                          <Truck className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Update</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl max-w-md w-full p-6 border border-edge">
            <div className="flex items-center justify-between pb-3 border-b border-edge">
              <h2 className="font-display text-[17px] font-bold text-ink">Update fulfillment</h2>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-1 text-ink-muted hover:text-ink rounded-lg"
                aria-label="Close"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleUpdateStatus} className="space-y-4 pt-4">
              <div>
                <p className="text-[12px] text-ink-muted">Item</p>
                <p className="text-[14px] font-medium text-ink">{selectedItem.productName || 'Order item'}</p>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">New status *</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as OrderItemStatus)}
                  className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                >
                  <option value="ACCEPTED">ACCEPTED (Acknowledge order)</option>
                  <option value="PACKED">PACKED (Ready for pickup)</option>
                  <option value="SHIPPED">SHIPPED (Handed to courier)</option>
                  <option value="DELIVERED">DELIVERED (Customer received)</option>
                  <option value="CANCELLED">CANCELLED (Out of stock)</option>
                </select>
              </div>

              {nextStatus === 'SHIPPED' && (
                <>
                  <div>
                    <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Courier carrier</label>
                    <input
                      type="text"
                      value={trackingCarrier}
                      onChange={(e) => setTrackingCarrier(e.target.value)}
                      placeholder="Delhivery / BlueDart / FedEx"
                      className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Tracking number</label>
                    <input
                      type="text"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="DEL1234567890"
                      className="w-full h-9 px-3 text-[13px] font-mono bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-edge">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="px-4 h-9 text-[13px] font-medium text-ink-secondary hover:bg-well rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-5 h-9 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium rounded-lg transition-colors"
                >
                  {updating ? 'Saving...' : 'Save status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
