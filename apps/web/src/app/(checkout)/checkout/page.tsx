'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/use-auth-store';
import { useCartStore } from '@/store/use-cart-store';
import { apiClient } from '@/lib/api-client';
import {
  AddressResponse,
  OrderResponse,
  PaymentInitiationResponse,
  PaymentDetailsResponse,
} from '@mercantix/contracts';
import {
  ShieldCheck,
  CreditCard,
  Truck,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Plus,
} from 'lucide-react';

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCoupon = searchParams.get('coupon') || '';

  const accessToken = useAuthStore((state) => state.accessToken);
  const { cart, fetchCart, clearCart } = useCartStore();

  const [addresses, setAddresses] = useState<AddressResponse[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [couponCode] = useState(initialCoupon);
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<OrderResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
  });

  useEffect(() => {
    if (!accessToken) {
      router.push('/login');
      return;
    }

    fetchCart(accessToken);

    async function loadAddresses() {
      try {
        const res = await apiClient<AddressResponse[]>('/users/addresses', {
          token: accessToken!,
        });
        setAddresses(res);
        const defaultAddr = res.find((a) => a.isDefault) || res[0];
        if (defaultAddr) {
          setSelectedAddressId(defaultAddr.id);
        }
      } catch {
        // May have no addresses yet
      }
    }

    loadAddresses();
  }, [accessToken, fetchCart, router]);

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    try {
      const created = await apiClient<AddressResponse>('/users/addresses', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ ...newAddress, country: 'IN', isDefault: true }),
      });

      setAddresses((prev) => [...prev, created]);
      setSelectedAddressId(created.id);
      setIsAddingAddress(false);
    } catch (err: any) {
      alert(err?.message || 'Failed to save address');
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      setError('Please select or add a delivery address.');
      return;
    }
    if (!cart || cart.items.length === 0) {
      setError('Your shopping bag is empty.');
      return;
    }
    if (!accessToken) return;

    setIsProcessing(true);
    setError(null);

    try {
      const idempotencyKey = crypto.randomUUID();

      const order = await apiClient<OrderResponse>('/orders/checkout', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          shippingAddressId: selectedAddressId,
          couponCode: couponCode ? couponCode.trim().toUpperCase() : undefined,
          idempotencyKey,
        }),
      });

      const paymentAttemptKey = crypto.randomUUID();
      const initiation = await apiClient<PaymentInitiationResponse>(
        '/payments/initiate',
        {
          method: 'POST',
          token: accessToken,
          body: JSON.stringify({
            orderId: order.id,
            provider: 'RAZORPAY',
            idempotencyKey: paymentAttemptKey,
          }),
        },
      );

      if (initiation.metadata?.mode === 'razorpay' && initiation.metadata?.keyId) {
        await new Promise<void>((resolve, reject) => {
          const openModal = () => {
            const RazorpayCtor = (window as any).Razorpay;
            if (!RazorpayCtor) {
              reject(new Error('Razorpay SDK unavailable'));
              return;
            }
            const rzp = new RazorpayCtor({
              key: initiation.metadata!.keyId,
              amount: Math.round(initiation.amount * 100),
              currency: initiation.currency,
              name: 'Mercantix',
              description: `Order ${order.id}`,
              order_id: initiation.providerReference,
              handler: async (resp: {
                razorpay_order_id: string;
                razorpay_payment_id: string;
                razorpay_signature: string;
              }) => {
                try {
                  await apiClient<PaymentDetailsResponse>('/payments/verify', {
                    method: 'POST',
                    token: accessToken,
                    body: JSON.stringify({
                      orderId: order.id,
                      providerReference: resp.razorpay_order_id,
                      razorpayPaymentId: resp.razorpay_payment_id,
                      signature: resp.razorpay_signature,
                    }),
                  });
                  resolve();
                } catch (err) {
                  reject(err);
                }
              },
              modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
            });
            rzp.open();
          };

          if ((window as any).Razorpay) {
            openModal();
            return;
          }
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = openModal;
          script.onerror = () => reject(new Error('Failed to load Razorpay Checkout'));
          document.body.appendChild(script);
        });
      } else {
        await apiClient<PaymentDetailsResponse>('/payments/verify', {
          method: 'POST',
          token: accessToken,
          body: JSON.stringify({
            orderId: order.id,
            providerReference: initiation.providerReference,
            signature: 'simulated_authorized_signature',
          }),
        });
      }

      await clearCart(accessToken);
      setCompletedOrder(order);
    } catch (err: any) {
      setError(err?.message || 'Failed to complete order and payment');
    } finally {
      setIsProcessing(false);
    }
  };

  if (completedOrder) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-6 bg-surface p-8 sm:p-10 rounded-2xl border border-edge">
        <div className="h-14 w-14 bg-ok/10 text-ok rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-8 w-8" strokeWidth={1.5} />
        </div>
        <h1 className="font-display text-[28px] font-bold text-ink">Order confirmed</h1>
        <p className="text-[14px] text-ink-secondary">
          Your payment went through and the seller is preparing your items for dispatch.
        </p>

        <div className="p-4 bg-canvas rounded-xl border border-edge text-left space-y-2 text-[13px]">
          <div className="flex justify-between">
            <span className="text-ink-muted">Order ID</span>
            <span className="font-medium text-ink font-mono">{completedOrder.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Status</span>
            <span className="font-medium text-ok">Paid</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Total paid</span>
            <span className="font-mono font-medium text-ink tabular-nums">
              ₹{Number(completedOrder.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <button
          onClick={() => router.push('/products')}
          className="h-10 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium px-6 rounded-lg transition-colors"
        >
          Continue shopping
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="font-display text-[30px] font-bold text-ink tracking-tight">Checkout</h1>
        <p className="text-ink-secondary text-[14px] mt-0.5">
          Choose a delivery address and complete your order
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-[13px] text-danger bg-danger/10 border border-danger/20 p-4 rounded-xl">
          <AlertCircle className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface p-6 rounded-2xl border border-edge space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[18px] font-bold text-ink flex items-center gap-2">
                <Truck className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} /> Delivery address
              </h2>
              <button
                onClick={() => setIsAddingAddress(!isAddingAddress)}
                className="text-[12px] font-medium text-accent hover:text-accent-hover flex items-center gap-1"
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} /> Add address
              </button>
            </div>

            {isAddingAddress && (
              <form onSubmit={handleCreateAddress} className="p-4 bg-canvas rounded-xl border border-edge space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Full name"
                    value={newAddress.fullName}
                    onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                    className="text-[13px] h-9 px-3 bg-surface border border-edge rounded-lg focus:outline-none focus:border-ink"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Phone (10 digits)"
                    value={newAddress.phone}
                    onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                    className="text-[13px] h-9 px-3 bg-surface border border-edge rounded-lg focus:outline-none focus:border-ink"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Address line 1"
                  value={newAddress.line1}
                  onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
                  className="w-full text-[13px] h-9 px-3 bg-surface border border-edge rounded-lg focus:outline-none focus:border-ink"
                />
                <div className="grid grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={newAddress.city}
                    onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                    className="text-[13px] h-9 px-3 bg-surface border border-edge rounded-lg focus:outline-none focus:border-ink"
                  />
                  <input
                    type="text"
                    required
                    placeholder="State"
                    value={newAddress.state}
                    onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                    className="text-[13px] h-9 px-3 bg-surface border border-edge rounded-lg focus:outline-none focus:border-ink"
                  />
                  <input
                    type="text"
                    required
                    placeholder="PIN code"
                    value={newAddress.postalCode}
                    onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                    className="text-[13px] h-9 px-3 bg-surface border border-edge rounded-lg focus:outline-none focus:border-ink"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingAddress(false)}
                    className="px-3 h-8 text-[12px] text-ink-secondary font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 h-8 text-[12px] bg-ink text-surface font-medium rounded-lg"
                  >
                    Save address
                  </button>
                </div>
              </form>
            )}

            {addresses.length === 0 && !isAddingAddress ? (
              <p className="text-[13px] text-ink-muted">
                No delivery address saved. Add one above to continue.
              </p>
            ) : (
              <div className="space-y-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`block p-4 rounded-xl border cursor-pointer transition-colors ${
                      selectedAddressId === addr.id
                        ? 'border-ink bg-well/50'
                        : 'border-edge hover:border-ink/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="address"
                        value={addr.id}
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 accent-accent"
                      />
                      <div className="text-[13px] space-y-0.5">
                        <span className="font-semibold text-ink">{addr.fullName}</span>{' '}
                        <span className="text-ink-muted font-mono text-[12px]">({addr.phone})</span>
                        <p className="text-ink-secondary">
                          {addr.line1}, {addr.city}, {addr.state} - {addr.postalCode}
                        </p>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="bg-surface p-6 rounded-2xl border border-edge space-y-3">
            <h2 className="font-display text-[18px] font-bold text-ink flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} /> Payment method
            </h2>
            <div className="p-4 rounded-xl border border-edge bg-canvas flex items-center justify-between">
              <span className="text-[13px] font-medium text-ink">
                Razorpay · UPI, Cards & Netbanking
              </span>
              <span className="text-[11px] font-mono text-ok">INR</span>
            </div>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-edge space-y-5">
          <h2 className="font-display text-[18px] font-bold text-ink">Items</h2>

          {cart && (
            <div className="space-y-3 divide-y divide-edge max-h-60 overflow-y-auto">
              {cart.items.map((item) => (
                <div key={item.id} className="pt-2.5 first:pt-0 flex justify-between gap-3 text-[13px]">
                  <div className="min-w-0">
                    <span className="font-medium text-ink line-clamp-1">
                      {item.productName}
                    </span>
                    <span className="text-[11px] font-mono text-ink-muted">Qty {item.quantity}</span>
                  </div>
                  <span className="font-mono font-medium text-ink tabular-nums flex-shrink-0">
                    ₹{Number(item.subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              ))}
            </div>
          )}

          {couponCode && (
            <div className="p-2.5 bg-well rounded-lg text-[12px] text-ink flex justify-between">
              <span>Promo code</span>
              <span className="font-mono font-medium">{couponCode}</span>
            </div>
          )}

          <div className="pt-4 border-t border-edge space-y-2 text-[13px] text-ink-secondary">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">₹{(cart?.subtotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between">
              <span>Estimated GST (18%)</span>
              <span className="font-mono tabular-nums">₹{Math.round((cart?.subtotal || 0) * 0.18 * 100) / 100}</span>
            </div>
            <div className="flex justify-between text-ink text-[15px] font-semibold pt-2 border-t border-edge">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                ₹{(
                  (cart?.subtotal || 0) +
                  Math.round((cart?.subtotal || 0) * 0.18 * 100) / 100
                ).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <button
            onClick={handlePlaceOrder}
            disabled={isProcessing}
            className="w-full h-11 bg-accent hover:bg-accent-hover text-white text-[14px] font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Placing order...
              </>
            ) : (
              'Pay now'
            )}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[12px] text-ink-muted">
            <ShieldCheck className="h-4 w-4 text-ok" strokeWidth={1.5} />
            <span>Encrypted INR payment</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-canvas">
          <div className="flex items-center gap-2 text-ink-secondary text-[13px]">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
            <span>Loading checkout</span>
          </div>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
