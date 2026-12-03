import { CheckCircle2, CreditCard, Minus, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { formatInr, type ProductItem } from '../data/catalogData';
import { signInWithGoogle } from '../lib/firebase';
import {
  createNotificationInFirestore,
  createOrderInFirestore,
  logAnalyticsEvent,
  type PaymentGateway,
} from '../lib/firestoreStore';

export interface CartItem {
  product: ProductItem;
  quantity: number;
  finish: string;
}

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, finish: string, nextQty: number) => void;
  onRemoveItem: (productId: string, finish: string) => void;
  onClearCart: () => void;
  user: User | null;
  onOpenPortal: () => void;
}

interface GatewayOption {
  id: PaymentGateway;
  label: string;
  subtitle: string;
}

const DEFAULT_GATEWAYS: GatewayOption[] = [
  { id: 'Stripe', label: 'Stripe', subtitle: 'Cards & Apple Pay' },
  { id: 'Bank Transfer', label: 'Bank Transfer / UPI', subtitle: 'Direct NEFT, Wire & UPI Invoice' },
  { id: 'Corporate Net-30', label: 'Net-30 PO', subtitle: 'Verified Corporate Invoice' },
];

export function CartCheckoutDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  user,
  onOpenPortal,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [companyName, setCompanyName] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentGateway, setPaymentGateway] = useState<PaymentGateway>('Bank Transfer');
  const [gateways, setGateways] = useState<GatewayOption[]>(DEFAULT_GATEWAYS);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch('/api/checkout/gateways')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.gateways) && data.gateways.length > 0) {
          setGateways(data.gateways);
        }
      })
      .catch(() => {
        setGateways(DEFAULT_GATEWAYS);
      });
  }, [open]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    orderNumber: string;
    paymentGateway: string;
    paymentReference: string;
    paymentStatus: string;
    totalAmount: number;
    emailDeliveryStatus: string;
    savedToPortal: boolean;
  } | null>(null);

  const totals = useMemo(() => {
    const totalUnits = items.reduce((acc, i) => acc + i.quantity, 0);
    const subtotal = items.reduce((acc, i) => acc + i.product.unitPrice * i.quantity, 0);
    const rate = totalUnits >= 500 ? 0.18 : totalUnits >= 200 ? 0.12 : totalUnits >= 50 ? 0.05 : 0;
    const discount = Math.round(subtotal * rate * 100) / 100;
    return {
      totalUnits,
      subtotal,
      discountRatePercent: Math.round(rate * 100),
      discount,
      total: Math.round((subtotal - discount) * 100) / 100,
    };
  }, [items]);

  if (!open) return null;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const activeName = (customerName || user?.displayName || '').trim();
    const activeEmail = (customerEmail || user?.email || '').trim();

    if (activeName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(activeEmail)) {
      setErrorMsg('Please provide your full name and a valid email address for automated order updates.');
      return;
    }
    if (shippingAddress.trim().length < 6) {
      setErrorMsg('Please enter a complete shipping address.');
      return;
    }

    setProcessing(true);
    try {
      const catalogPrices: Record<string, { unitPrice: number; name: string }> = {};
      items.forEach((i) => {
        catalogPrices[i.product.id] = { unitPrice: i.product.unitPrice, name: i.product.name };
      });

      const res = await fetch('/api/checkout/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.product.id,
            name: i.product.name,
            quantity: i.quantity,
            finish: i.finish,
          })),
          customerName: activeName,
          customerEmail: activeEmail,
          companyName: companyName.trim(),
          shippingAddress: shippingAddress.trim(),
          paymentGateway,
          catalogPrices,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Checkout authorization failed.');
      }

      let savedToPortal = false;
      if (user && user.emailVerified) {
        const orderId = await createOrderInFirestore({
          orderNumber: data.orderNumber,
          userId: user.uid,
          customerName: activeName,
          customerEmail: activeEmail,
          companyName: companyName.trim(),
          shippingAddress: shippingAddress.trim(),
          paymentGateway: data.paymentGateway,
          paymentReference: data.paymentReference,
          paymentStatus: data.paymentStatus,
          subtotal: data.subtotal,
          discount: data.discount,
          totalAmount: data.totalAmount,
          itemSummary: data.itemSummary,
          itemCount: data.itemCount,
        });

        await createNotificationInFirestore({
          userId: user.uid,
          orderId,
          recipientEmail: data.emailNotification.recipientEmail,
          subject: data.emailNotification.subject,
          bodyPreview: data.emailNotification.bodyPreview,
          channel: 'Email',
          deliveryStatus: data.emailNotification.deliveryStatus,
        });
        savedToPortal = true;
      }

      void logAnalyticsEvent('checkout_complete', paymentGateway, data.totalAmount);

      setReceipt({
        orderNumber: data.orderNumber,
        paymentGateway: data.paymentGateway,
        paymentReference: data.paymentReference,
        paymentStatus: data.paymentStatus,
        totalAmount: data.totalAmount,
        emailDeliveryStatus: data.emailNotification.deliveryStatus,
        savedToPortal,
      });
      onClearCart();
      setStep('confirmed');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete checkout.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and automated checkout"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full border-l border-[#E5E3DC] flex flex-col justify-between overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E3DC] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#18181B]">
              {step === 'bag'
                ? 'Production Bag'
                : step === 'checkout'
                  ? 'Automated Checkout'
                  : 'Order Confirmed'}
            </h2>
            <p className="text-xs text-[#52525B] tabular-nums">
              {step === 'confirmed'
                ? 'Confirmation & automated email receipt issued'
                : `${totals.totalUnits.toLocaleString()} total units`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close bag drawer"
            onClick={() => {
              if (step === 'confirmed') setStep('bag');
              onClose();
            }}
            className="w-9 h-9 rounded-lg border border-[#E5E3DC] flex items-center justify-center text-[#52525B] hover:text-[#18181B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {step === 'confirmed' && receipt ? (
            <div className="space-y-5 py-4">
              <div className="w-11 h-11 rounded-full bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#16A34A]">
                  {receipt.paymentStatus} · {receipt.paymentGateway}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#18181B] tabular-nums">
                  Order {receipt.orderNumber} Confirmed
                </h3>
                <p className="text-sm text-[#52525B]">
                  Preparing Pre-Press & Proofing. Automated confirmation email status:{' '}
                  <strong className="text-[#18181B]">{receipt.emailDeliveryStatus}</strong>.
                </p>
              </div>

              <dl className="p-4 bg-[#FAFAF8] border border-[#E5E3DC] rounded-xl space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#52525B]">Gateway Reference</dt>
                  <dd className="font-mono-tabular text-[#18181B]">{receipt.paymentReference}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#52525B]">Total Charged</dt>
                  <dd className="font-bold text-[#18181B] tabular-nums">
                    {formatInr(receipt.totalAmount, true)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#52525B]">Client Portal Sync</dt>
                  <dd className="font-medium text-[#18181B]">
                    {receipt.savedToPortal ? 'Synced to Live Tracker' : 'Email Receipt Issued'}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep('bag');
                    onClose();
                    onOpenPortal();
                  }}
                  className="flex-1 py-2.5 px-4 bg-[#1E40AF] text-white text-sm font-semibold rounded-lg hover:bg-[#1E3A8A] cursor-pointer"
                >
                  Track in Client Portal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('bag');
                    onClose();
                  }}
                  className="py-2.5 px-4 border border-[#E5E3DC] text-sm font-semibold rounded-lg text-[#18181B] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[#18181B]">
                Your production bag is empty
              </p>
              <p className="text-sm text-[#52525B]">
                Browse our Printing, Branding, and Gifting catalog to configure bulk runs with instant tier discounts.
              </p>
            </div>
          ) : step === 'bag' ? (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={`${item.product.id}-${item.finish}`}
                  className="p-4 bg-[#FAFAF8] border border-[#E5E3DC] rounded-xl flex gap-4"
                >
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    className="w-20 h-20 rounded-lg object-cover shrink-0 bg-[#E5E3DC]"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#18181B] truncate">
                        {item.product.name}
                      </h3>
                      <button
                        type="button"
                        aria-label={`Remove ${item.product.name}`}
                        onClick={() => onRemoveItem(item.product.id, item.finish)}
                        className="text-[#71717A] hover:text-[#DC2626] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#52525B]">
                      {item.finish} · {formatInr(item.product.unitPrice)}/unit
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-[#E5E3DC] bg-white rounded-lg">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() =>
                            onUpdateQty(
                              item.product.id,
                              item.finish,
                              Math.max(item.product.minOrderQty, item.quantity - 10)
                            )
                          }
                          className="w-8 h-8 flex items-center justify-center text-[#52525B] hover:text-[#18181B] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono-tabular text-[#18181B]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() =>
                            onUpdateQty(item.product.id, item.finish, item.quantity + 10)
                          }
                          className="w-8 h-8 flex items-center justify-center text-[#52525B] hover:text-[#18181B] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#18181B] tabular-nums">
                        {formatInr(item.product.unitPrice * item.quantity, true)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {!user && (
                <div className="p-3.5 bg-[#FAFAF8] border border-[#E5E3DC] rounded-xl flex items-center justify-between gap-3">
                  <p className="text-xs text-[#52525B]">
                    Sign in with Google to save real-time tracking to your Client Portal.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-3 py-1.5 bg-[#18181B] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 bg-white border border-[#DC2626]/40 rounded-lg text-xs font-medium text-[#DC2626]">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#18181B]">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName || user?.displayName || ''}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Recipient or Buyer Name"
                  className="w-full h-10 px-3 border border-[#E5E3DC] rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#18181B]">Email *</label>
                  <input
                    type="email"
                    required
                    value={customerEmail || user?.email || ''}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="orders@company.com"
                    className="w-full h-10 px-3 border border-[#E5E3DC] rounded-lg text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#18181B]">Company</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 border border-[#E5E3DC] rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#18181B]">
                  Delivery Address *
                </label>
                <textarea
                  rows={2}
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Street, Suite, City, Postal Code, Country"
                  className="w-full p-3 border border-[#E5E3DC] rounded-lg text-sm"
                />
              </div>

              {/* Multiple Payment Gateway Integrations */}
              <div className="space-y-2 pt-2">
                <span className="block text-xs font-semibold text-[#18181B]">
                  Select Payment Gateway
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {gateways.map((gw) => (
                    <button
                      key={gw.id}
                      type="button"
                      onClick={() => setPaymentGateway(gw.id)}
                      className={`p-3 text-left rounded-xl border transition-colors cursor-pointer ${
                        paymentGateway === gw.id
                          ? 'bg-[#1E40AF]/5 border-[#1E40AF] text-[#18181B]'
                          : 'bg-white border-[#E5E3DC] text-[#52525B] hover:text-[#18181B]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B]">
                        <CreditCard className="w-3.5 h-3.5 text-[#1E40AF]" />
                        <span>{gw.label}</span>
                      </div>
                      <p className="text-[11px] text-[#52525B] mt-0.5">{gw.subtitle}</p>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer Totals & CTA */}
        {items.length > 0 && step !== 'confirmed' && (
          <div className="p-6 border-t border-[#E5E3DC] bg-[#FAFAF8] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#52525B]">
                <span>Subtotal ({totals.totalUnits} units)</span>
                <span className="tabular-nums">{formatInr(totals.subtotal, true)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#16A34A] font-medium">
                  <span>Volume Discount ({totals.discountRatePercent}%)</span>
                  <span className="tabular-nums">-{formatInr(totals.discount, true)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-[#18181B] pt-2 border-t border-[#E5E3DC] text-base">
                <span>Total Due (INR)</span>
                <span className="tabular-nums">{formatInr(totals.total, true)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 bg-[#1E40AF] text-white text-sm font-semibold rounded-lg hover:bg-[#1E3A8A] transition-colors cursor-pointer"
              >
                Proceed to Automated Checkout
              </button>
            ) : (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3 border border-[#E5E3DC] bg-white text-sm font-semibold rounded-lg text-[#18181B] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={processing}
                  className="flex-1 py-3 bg-[#1E40AF] text-white text-sm font-semibold rounded-lg hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {processing ? 'Authorizing...' : `Complete via ${paymentGateway}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
