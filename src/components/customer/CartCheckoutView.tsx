import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ArrowLeft,
  Plus,
  Minus,
  Trash2,
  Tag,
  CreditCard,
  Banknote,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Check,
  ChevronRight,
  Smartphone
} from 'lucide-react';

interface CartCheckoutViewProps {
  onBack: () => void;
  onOrderCompleted: () => void;
}

export const CartCheckoutView: React.FC<CartCheckoutViewProps> = ({ onBack, onOrderCompleted }) => {
  const {
    cart,
    removeFromCart,
    updateCartQuantity,
    cartSubtotal,
    deliveryFee,
    promoDiscount,
    grandTotal,
    appliedPromo,
    applyPromoCode,
    removePromoCode,
    placeOrder,
    user
  } = useApp();

  const [paymentMethod, setPaymentMethod] = useState<'momo' | 'card' | 'cash'>('momo');
  const [promoInput, setPromoInput] = useState<string>('');
  const [promoMessage, setPromoMessage] = useState<{ text: string; success: boolean } | null>(null);
  const [deliveryStreet, setDeliveryStreet] = useState<string>(user.defaultAddress || 'House 14, Oxford Street, Osu, Accra');
  const [landmark, setLandmark] = useState<string>('Opposite Danquah Circle, blue gate');
  const [specialInstructions, setSpecialInstructions] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [momoUssdPrompt, setMomoUssdPrompt] = useState<boolean>(false);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    const res = applyPromoCode(promoInput);
    setPromoMessage({ text: res.message, success: res.success });
    if (res.success) setPromoInput('');
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;

    if (paymentMethod === 'momo') {
      setMomoUssdPrompt(true);
      return;
    }

    finalizeOrder();
  };

  const finalizeOrder = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      placeOrder({
        paymentMethod,
        deliveryStreet,
        landmark,
        specialInstructions
      });
      setIsSubmitting(false);
      setMomoUssdPrompt(false);
      onOrderCompleted();
    }, 900);
  };

  if (cart.length === 0) {
    return (
      <div className="flex-1 flex flex-col justify-between p-6 bg-[#FBFBFC] select-none">
        <div className="flex items-center justify-between py-2">
          <button
            onClick={onBack}
            className="w-9 h-9 rounded-full apple-glass flex items-center justify-center text-black apple-press"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-sm font-extrabold text-[#0B0B0C]">Your Order</h2>
          <div className="w-9" />
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl apple-glass flex items-center justify-center text-black shadow-xs">
            <span className="text-2xl">🛍️</span>
          </div>
          <h3 className="text-base font-extrabold text-[#0B0B0C]">Your Bag is Empty</h3>
          <p className="text-xs text-[#6E6E73] max-w-[220px]">
            Explore our chef-crafted menu in Osu and add your favorite dishes!
          </p>
        </div>

        <button
          onClick={onBack}
          className="w-full bg-black text-white font-bold py-3.5 rounded-[16px] text-xs apple-press"
        >
          Explore Menu
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#FBFBFC] overflow-hidden select-none relative">
      {/* Apple Glass Frosted Top Header */}
      <div className="px-4 py-3 apple-glass border-b border-black/[0.04] flex items-center justify-between shrink-0 z-20">
        <button
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-black/[0.04] flex items-center justify-center text-black apple-press hover:bg-black/[0.08]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="text-center">
          <h2 className="text-sm font-extrabold text-[#0B0B0C] tracking-tight">Checkout</h2>
          <p className="text-[10px] text-[#6E6E73]">Osu Ghost Kitchen • 25 min</p>
        </div>
        <div className="w-9" />
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
        {/* 1. CART ITEMS LIST */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-3">
          <h3 className="text-xs font-extrabold text-[#0B0B0C] uppercase tracking-wider">
            Order Items ({cart.length})
          </h3>

          <div className="divide-y divide-black/[0.04]">
            {cart.map((item) => (
              <div key={item.cartItemId} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-[#0B0B0C] truncate">{item.product.name}</h4>
                  <div className="text-[11px] text-[#6E6E73] flex items-center gap-1.5 flex-wrap">
                    <span>{item.selectedSize.name}</span>
                    {item.selectedAddons.map((a) => (
                      <span key={a.id} className="text-black/60">
                        + {a.name}
                      </span>
                    ))}
                  </div>
                  <span className="text-xs font-extrabold text-[#0B0B0C] block mt-0.5">
                    GHS {item.lineTotal.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center gap-2 bg-black/[0.04] px-2 py-1 rounded-full">
                  <button
                    onClick={() => updateCartQuantity(item.cartItemId, -1)}
                    className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-black shadow-2xs apple-press"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-xs font-bold text-black w-4 text-center">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateCartQuantity(item.cartItemId, 1)}
                    className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-black shadow-2xs apple-press"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. DELIVERY LOCATION & LANDMARK */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2.5">
          <h3 className="text-xs font-extrabold text-[#0B0B0C] uppercase tracking-wider">
            Delivery Destination
          </h3>

          <div>
            <label className="block text-[11px] font-bold text-[#6E6E73] mb-1">
              Street Address (Accra)
            </label>
            <input
              type="text"
              value={deliveryStreet}
              onChange={(e) => setDeliveryStreet(e.target.value)}
              className="w-full text-xs font-semibold px-3 py-2 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#6E6E73] mb-1">
              Landmark / Rider Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Opposite Danquah Circle, blue gate"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              className="w-full text-xs font-semibold px-3 py-2 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none focus:bg-white"
            />
          </div>
        </div>

        {/* 3. PROMO CODE */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2">
          <h3 className="text-xs font-extrabold text-[#0B0B0C] uppercase tracking-wider flex items-center gap-1">
            <Tag className="w-3.5 h-3.5 text-black" />
            Promo Code
          </h3>

          {appliedPromo ? (
            <div className="flex items-center justify-between bg-black text-white p-2.5 rounded-[12px]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold font-mono tracking-wider">{appliedPromo}</span>
                <span className="text-[10px] text-[#34C759] font-bold">
                  (-GHS {promoDiscount.toFixed(2)})
                </span>
              </div>
              <button
                onClick={removePromoCode}
                className="text-white/60 hover:text-white text-xs"
              >
                Remove
              </button>
            </div>
          ) : (
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                type="text"
                placeholder="Try FRESHBITE10"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                className="flex-1 text-xs font-semibold px-3 py-2 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none uppercase focus:bg-white"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-black text-white rounded-[12px] text-xs font-bold apple-press"
              >
                Apply
              </button>
            </form>
          )}

          {promoMessage && (
            <p
              className={`text-[10px] font-semibold ${
                promoMessage.success ? 'text-[#34C759]' : 'text-red-500'
              }`}
            >
              {promoMessage.text}
            </p>
          )}
        </div>

        {/* 4. PAYMENT METHOD (APPLE WALLET STYLE) */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2.5">
          <h3 className="text-xs font-extrabold text-[#0B0B0C] uppercase tracking-wider">
            Payment Method
          </h3>

          <div className="space-y-2">
            {[
              {
                id: 'momo',
                title: 'MTN Mobile Money',
                subtitle: user.phone || '024 123 4567',
                icon: <Smartphone className="w-4 h-4 text-[#34C759]" />,
                badge: 'Fast USSD'
              },
              {
                id: 'card',
                title: 'Apple Pay / Debit Card',
                subtitle: 'Visa / Mastercard / Paystack',
                icon: <CreditCard className="w-4 h-4 text-black" />,
                badge: 'Instant'
              },
              {
                id: 'cash',
                title: 'Cash on Delivery',
                subtitle: 'Pay rider on delivery in Accra',
                icon: <Banknote className="w-4 h-4 text-black" />,
                badge: undefined
              }
            ].map((method) => {
              const isSelected = paymentMethod === method.id;
              return (
                <div
                  key={method.id}
                  onClick={() => setPaymentMethod(method.id as any)}
                  className={`p-3 rounded-[14px] border flex items-center justify-between cursor-pointer transition-all apple-press ${
                    isSelected
                      ? 'bg-black text-white border-black shadow-xs'
                      : 'bg-black/[0.02] text-black border-transparent hover:bg-black/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isSelected ? 'bg-white/20' : 'bg-black/[0.04]'
                      }`}
                    >
                      {method.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold">{method.title}</h4>
                        {method.badge && (
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                              isSelected ? 'bg-white/20 text-white' : 'bg-black/[0.06] text-black'
                            }`}
                          >
                            {method.badge}
                          </span>
                        )}
                      </div>
                      <p className={`text-[10px] ${isSelected ? 'text-white/70' : 'text-[#6E6E73]'}`}>
                        {method.subtitle}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      isSelected ? 'border-white bg-white' : 'border-[#8E8E93]'
                    }`}
                  >
                    {isSelected && <div className="w-2 h-2 rounded-full bg-black" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. SUMMARY RECEIPT */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2 text-xs">
          <div className="flex justify-between text-[#6E6E73]">
            <span>Items Subtotal</span>
            <span className="font-semibold text-[#0B0B0C]">GHS {cartSubtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-[#6E6E73]">
            <span>Ghost Kitchen Delivery (Osu)</span>
            <span className="font-semibold text-[#0B0B0C]">
              {deliveryFee === 0 ? 'FREE' : `GHS ${deliveryFee.toFixed(2)}`}
            </span>
          </div>
          {promoDiscount > 0 && (
            <div className="flex justify-between text-[#34C759] font-semibold">
              <span>Promo Savings</span>
              <span>-GHS {promoDiscount.toFixed(2)}</span>
            </div>
          )}
          <div className="border-t border-black/[0.05] pt-2 flex justify-between text-sm font-extrabold text-[#0B0B0C]">
            <span>Total Payable</span>
            <span>GHS {grandTotal.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Glass Checkout Bar */}
      <div className="p-4 apple-glass border-t border-black/[0.05] shrink-0 z-20">
        <button
          onClick={handleCheckout}
          disabled={isSubmitting}
          className="w-full bg-black text-white font-extrabold py-3.5 rounded-[18px] text-xs flex items-center justify-between px-5 shadow-[0_10px_30px_rgba(0,0,0,0.25)] apple-press disabled:opacity-50"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" />
            <span>{isSubmitting ? 'Placing Order...' : 'Place Order'}</span>
          </div>
          <div className="flex items-center gap-1 font-mono">
            <span>GHS {grandTotal.toFixed(2)}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* MTN MoMo USSD Prompt Modal */}
      {momoUssdPrompt && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 select-none animate-fadeIn">
          <div className="bg-white rounded-[24px] max-w-xs w-full p-5 space-y-4 shadow-2xl border border-black/[0.05] text-center animate-scaleIn">
            <div className="w-12 h-12 rounded-2xl bg-[#FFCC00] text-black mx-auto flex items-center justify-center font-black text-lg shadow-sm">
              MoMo
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-[#0B0B0C]">Approve MTN MoMo USSD</h4>
              <p className="text-xs text-[#6E6E73] mt-1">
                Prompt sent to <strong>{user.phone || '024 123 4567'}</strong> for{' '}
                <strong>GHS {grandTotal.toFixed(2)}</strong>.
              </p>
            </div>

            <div className="bg-[#F5F5F7] p-3 rounded-[12px] text-[11px] text-[#0B0B0C] space-y-1">
              <p className="font-mono font-bold">Press 1 to confirm PIN</p>
              <p className="text-[10px] text-[#6E6E73]">GhIPSS Secure Gateway Verified</p>
            </div>

            <button
              onClick={finalizeOrder}
              disabled={isSubmitting}
              className="w-full bg-black text-white font-bold py-3 rounded-[14px] text-xs apple-press shadow-xs"
            >
              {isSubmitting ? 'Verifying Payment...' : 'Simulate USSD Approval'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
