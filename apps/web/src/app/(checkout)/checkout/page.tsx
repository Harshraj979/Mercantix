'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/use-auth-store';
import { useCartStore } from '@/store/use-cart-store';
import { apiClient } from '@/lib/api-client';
import {
  AddressResponse,
  CouponValidationResponse,
  OrderResponse,
  PaymentInitiationResponse,
  PaymentDetailsResponse,
} from '@mercantix/contracts';
import {
  ShieldCheck,
  CreditCard,
  Smartphone,
  Building2,
  Banknote,
  Truck,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Plus,
  X,
  ArrowRight,
} from 'lucide-react';

type PaymentMethod = 'UPI' | 'CARD' | 'NETBANKING' | 'COD';

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCoupon = searchParams.get('coupon') || '';
  const resumeOrderId = searchParams.get('orderId') || '';

  const { accessToken, hasHydrated } = useAuthStore();
  const { cart, fetchCart, clearCart } = useCartStore();
  const [resumedOrder, setResumedOrder] = useState<OrderResponse | null>(null);

  const [addresses, setAddresses] = useState<AddressResponse[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [couponCode] = useState(initialCoupon);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<{
    order: OrderResponse;
    paymentRef: string;
    method: PaymentMethod;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Payment method state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [netbank, setNetbank] = useState('HDFC Bank');

  // Interactive test gateway modal (when live Razorpay keys are not configured)
  const [gatewaySession, setGatewaySession] = useState<{
    order: OrderResponse;
    initiation: PaymentInitiationResponse;
  } | null>(null);
  const [verifyingGateway, setVerifyingGateway] = useState(false);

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
    if (!hasHydrated) return;
    if (!accessToken) {
      router.push('/login');
      return;
    }

    if (resumeOrderId) {
      apiClient<{ data: OrderResponse[] }>('/orders/me', { token: accessToken })
        .then((res) => {
          const found = res.data?.find(
            (o) => o.id === resumeOrderId && o.status === 'PENDING_PAYMENT',
          );
          if (found) setResumedOrder(found);
          else setError('Order not found or already paid.');
        })
        .catch(() => setError('Failed to load pending order.'));
    } else {
      fetchCart(accessToken);
    }

    apiClient<AddressResponse[]>('/users/addresses', { token: accessToken })
      .then((res) => {
        setAddresses(res);
        const defaultAddr = res.find((a) => a.isDefault) || res[0];
        if (defaultAddr) setSelectedAddressId(defaultAddr.id);
      })
      .catch(() => {});
  }, [hasHydrated, accessToken, fetchCart, router, resumeOrderId]);

  useEffect(() => {
    if (!accessToken || !couponCode || !cart) return;
    apiClient<CouponValidationResponse>('/coupons/validate', {
      method: 'POST',
      token: accessToken,
      body: JSON.stringify({ code: couponCode, subtotal: cart.subtotal }),
    })
      .then((res) => {
        if (res.isValid) setCouponDiscount(res.discountAmount);
      })
      .catch(() => {});
  }, [accessToken, couponCode, cart]);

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

  const finalizePayment = async (
    order: OrderResponse,
    providerReference: string,
    razorpayPaymentId?: string,
    signature?: string,
  ) => {
    if (!accessToken) return;
    await apiClient<PaymentDetailsResponse>('/payments/verify', {
      method: 'POST',
      token: accessToken,
      body: JSON.stringify({
        orderId: order.id,
        providerReference,
        ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
        ...(signature ? { signature } : {}),
      }),
    });
    await clearCart(accessToken);
    setGatewaySession(null);
    setCompletedOrder({ order, paymentRef: providerReference, method: paymentMethod });
  };

  const handlePlaceOrder = async () => {
    if (!resumedOrder) {
      if (!selectedAddressId) {
        setError('Please select or add a delivery address.');
        return;
      }
      if (!cart || cart.items.length === 0) {
        setError('Your shopping bag is empty.');
        return;
      }
    }
    if (paymentMethod === 'UPI' && !upiId.trim().includes('@')) {
      setError('Enter a valid UPI ID (e.g. name@upi).');
      return;
    }
    if (paymentMethod === 'CARD' && cardNumber.replace(/\s+/g, '').length < 12) {
      setError('Enter a valid card number.');
      return;
    }
    if (!accessToken) return;

    setIsProcessing(true);
    setError(null);

    try {
      const order =
        resumedOrder ||
        (await apiClient<OrderResponse>('/orders/checkout', {
          method: 'POST',
          token: accessToken,
          body: JSON.stringify({
            shippingAddressId: selectedAddressId,
            couponCode: couponCode ? couponCode.trim().toUpperCase() : undefined,
            idempotencyKey: crypto.randomUUID(),
          }),
        }));

      const initiation = await apiClient<PaymentInitiationResponse>('/payments/initiate', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          orderId: order.id,
          provider: paymentMethod === 'COD' ? 'COD' : 'RAZORPAY',
          idempotencyKey: crypto.randomUUID(),
        }),
      });

      if (paymentMethod === 'COD') {
        await finalizePayment(order, initiation.providerReference, undefined, 'cod_confirmed');
        return;
      }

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
                  await finalizePayment(
                    order,
                    resp.razorpay_order_id,
                    resp.razorpay_payment_id,
                    resp.razorpay_signature,
                  );
                  resolve();
                } catch (err) {
                  reject(err);
                }
              },
              modal: { ondismiss: () => reject(new Error('Payment cancelled. Your order is saved in Orders.')) },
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
        // Open interactive gateway authorization modal instead of silently auto-approving
        setGatewaySession({ order, initiation });
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to complete order and payment');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmGateway = async () => {
    if (!gatewaySession) return;
    setVerifyingGateway(true);
    setError(null);
    try {
      await finalizePayment(
        gatewaySession.order,
        gatewaySession.initiation.providerReference,
        undefined,
        'gateway_authorized',
      );
    } catch (err: any) {
      setError(err?.message || 'Payment authorization failed');
      setGatewaySession(null);
    } finally {
      setVerifyingGateway(false);
    }
  };

  const handleCancelGateway = () => {
    setGatewaySession(null);
    setError('Payment cancelled. Your order is saved under Orders if you want to check its status.');
  };

  if (completedOrder) {
    const { order, paymentRef, method } = completedOrder;
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-6 bg-surface p-8 sm:p-10 rounded-2xl border border-edge">
        <div className="h-14 w-14 bg-ok/10 text-ok rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-8 w-8" strokeWidth={1.5} />
        </div>
        <h1 className="font-display text-[28px] font-bold text-ink">Order confirmed</h1>
        <p className="text-[14px] text-ink-secondary">
          Your order has been placed and sent to the seller for packing and dispatch.
        </p>

        <div className="p-4 bg-canvas rounded-xl border border-edge text-left space-y-2 text-[13px]">
          <div className="flex justify-between">
            <span className="text-ink-muted">Order ID</span>
            <span className="font-medium text-ink font-mono">ORD-{order.id.slice(0, 8).toUpperCase()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Payment method</span>
            <span className="font-medium text-ink">{method}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Transaction ref</span>
            <span className="font-mono text-[12px] text-ink-secondary">{paymentRef}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Status</span>
            <span className="font-medium text-ok">Paid</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-edge">
            <span className="text-ink-muted">Total paid</span>
            <span className="font-mono font-medium text-ink tabular-nums">
              ₹{Number(order.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/orders"
            className="w-full sm:w-auto h-10 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium px-6 rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>Track order</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
          <Link
            href="/products"
            className="w-full sm:w-auto h-10 border border-edge bg-canvas hover:bg-well text-ink text-[13px] font-medium px-6 rounded-lg inline-flex items-center justify-center transition-colors"
          >
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  const subtotal = resumedOrder ? Number(resumedOrder.subtotal) : cart?.subtotal || 0;
  const activeDiscount = resumedOrder ? Number(resumedOrder.couponDiscount) : couponDiscount;
  const taxableSubtotal = Math.max(0, subtotal - activeDiscount);
  const tax = resumedOrder ? Number(resumedOrder.tax) : Math.round(taxableSubtotal * 0.18 * 100) / 100;
  const finalTotal = resumedOrder ? Number(resumedOrder.total) : Math.round((taxableSubtotal + tax) * 100) / 100;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="font-display text-[30px] font-bold text-ink tracking-tight">Checkout</h1>
        <p className="text-ink-secondary text-[14px] mt-0.5">
          Choose a delivery address and payment method
        </p>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 text-[13px] text-danger bg-danger/10 border border-danger/20 p-4 rounded-xl">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
          <Link href="/orders" className="text-ink underline text-[12px] flex-shrink-0">
            View orders
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Delivery Address */}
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

          {/* Payment Gateway Selector */}
          <div className="bg-surface p-6 rounded-2xl border border-edge space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[18px] font-bold text-ink flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} /> Payment method
              </h2>
              <span className="text-[11px] font-mono text-ink-muted">Razorpay Gateway · INR</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { id: 'UPI', label: 'UPI', icon: Smartphone },
                  { id: 'CARD', label: 'Card', icon: CreditCard },
                  { id: 'NETBANKING', label: 'Netbanking', icon: Building2 },
                  { id: 'COD', label: 'Pay on delivery', icon: Banknote },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`p-3 rounded-xl border text-left flex flex-col gap-1.5 transition-colors ${
                    paymentMethod === id
                      ? 'border-ink bg-ink text-surface'
                      : 'border-edge bg-canvas text-ink-secondary hover:border-ink/40'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  <span className="text-[12px] font-medium">{label}</span>
                </button>
              ))}
            </div>

            {paymentMethod === 'UPI' && (
              <div className="p-4 rounded-xl bg-canvas border border-edge space-y-2">
                <label className="block text-[12px] font-medium text-ink-secondary">
                  UPI ID (GPay, PhonePe, Paytm)
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="w-full h-9 px-3 text-[13px] font-mono bg-surface border border-edge rounded-lg text-ink focus:outline-none focus:border-ink"
                />
              </div>
            )}

            {paymentMethod === 'CARD' && (
              <div className="p-4 rounded-xl bg-canvas border border-edge space-y-3">
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1">Card number</label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4242 4242 4242 4242"
                    className="w-full h-9 px-3 text-[13px] font-mono bg-surface border border-edge rounded-lg text-ink focus:outline-none focus:border-ink"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-ink-secondary mb-1">Expiry</label>
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="12/28"
                      className="w-full h-9 px-3 text-[13px] font-mono bg-surface border border-edge rounded-lg text-ink focus:outline-none focus:border-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-ink-secondary mb-1">CVV</label>
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      placeholder="123"
                      className="w-full h-9 px-3 text-[13px] font-mono bg-surface border border-edge rounded-lg text-ink focus:outline-none focus:border-ink"
                    />
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'NETBANKING' && (
              <div className="p-4 rounded-xl bg-canvas border border-edge space-y-2">
                <label className="block text-[12px] font-medium text-ink-secondary">Select bank</label>
                <select
                  value={netbank}
                  onChange={(e) => setNetbank(e.target.value)}
                  className="w-full h-9 px-3 text-[13px] bg-surface border border-edge rounded-lg text-ink focus:outline-none focus:border-ink"
                >
                  <option>HDFC Bank</option>
                  <option>ICICI Bank</option>
                  <option>State Bank of India</option>
                  <option>Axis Bank</option>
                  <option>Kotak Mahindra Bank</option>
                </select>
              </div>
            )}

            {paymentMethod === 'COD' && (
              <div className="p-4 rounded-xl bg-canvas border border-edge text-[13px] text-ink-secondary">
                Pay with cash or UPI when your order arrives at your doorstep.
              </div>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-surface p-6 rounded-2xl border border-edge space-y-5">
          <h2 className="font-display text-[18px] font-bold text-ink">Items</h2>

          {(resumedOrder?.orderItems || cart?.items) && (
            <div className="space-y-3 divide-y divide-edge max-h-60 overflow-y-auto">
              {(resumedOrder ? resumedOrder.orderItems : cart!.items).map((item: any) => (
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
              <span className="font-mono tabular-nums">₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            {activeDiscount > 0 && (
              <div className="flex justify-between text-ok font-medium">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-₹{activeDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Estimated GST (18%)</span>
              <span className="font-mono tabular-nums">₹{tax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between text-ink text-[15px] font-semibold pt-2 border-t border-edge">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                ₹{finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                <Loader2 className="h-4 w-4 animate-spin" /> Creating order...
              </>
            ) : paymentMethod === 'COD' ? (
              'Place order'
            ) : (
              `Proceed to pay ₹${finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
            )}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[12px] text-ink-muted">
            <ShieldCheck className="h-4 w-4 text-ok" strokeWidth={1.5} />
            <span>Encrypted INR payment</span>
          </div>
        </div>
      </div>

      {/* Interactive Gateway Authorization Modal (Sandbox / Test Mode) */}
      {gatewaySession && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl max-w-md w-full p-6 border border-edge space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-edge">
              <div>
                <h2 className="font-display text-[18px] font-bold text-ink">Mercantix Payment Gateway</h2>
                <p className="text-[12px] font-mono text-ink-muted">
                  Ref: {gatewaySession.initiation.providerReference}
                </p>
              </div>
              <button
                onClick={handleCancelGateway}
                className="p-1 text-ink-muted hover:text-ink rounded-lg"
                aria-label="Cancel payment"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-4 bg-canvas rounded-xl border border-edge space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-ink-muted">Order</span>
                <span className="font-mono text-ink">
                  ORD-{gatewaySession.order.id.slice(0, 8).toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Method</span>
                <span className="font-medium text-ink">
                  {paymentMethod === 'UPI'
                    ? `UPI (${upiId})`
                    : paymentMethod === 'CARD'
                    ? `Card •••• ${cardNumber.replace(/\s+/g, '').slice(-4)}`
                    : netbank}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-edge">
                <span className="text-ink-muted">Payable amount</span>
                <span className="font-mono text-[16px] font-semibold text-ink tabular-nums">
                  ₹{Number(gatewaySession.initiation.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleConfirmGateway}
                disabled={verifyingGateway}
                className="w-full h-11 bg-accent hover:bg-accent-hover text-white text-[14px] font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                {verifyingGateway ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Authorizing payment...
                  </>
                ) : (
                  `Authorize & pay ₹${Number(gatewaySession.initiation.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                )}
              </button>
              <button
                onClick={handleCancelGateway}
                disabled={verifyingGateway}
                className="w-full h-9 border border-edge bg-canvas hover:bg-well text-ink-secondary text-[13px] font-medium rounded-lg transition-colors"
              >
                Cancel payment
              </button>
            </div>
          </div>
        </div>
      )}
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
