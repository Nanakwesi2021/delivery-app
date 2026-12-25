import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { startOnlinePayment } from '../../services/payments';
import { LiveMap, MapMarker } from '../map';
import { LocationSelectorModal } from './LocationSelectorModal';
import { DEFAULT_KITCHEN } from '../../config/map';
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
  Smartphone,
  MapPin,
  Wallet,
  Briefcase,
  User as UserIcon,
  X
} from 'lucide-react';
import { toPick } from '../../utils/cart';
import { accountApi, errorText, normalizeGhanaPhone, formatGhanaPhone, Person } from '../../services/account';

interface CartCheckoutViewProps {
  onBack: () => void;
  onOrderCompleted: () => void;
  onOpenGroup: (groupId: string) => void;
}

export const CartCheckoutView: React.FC<CartCheckoutViewProps> = ({ onBack, onOrderCompleted, onOpenGroup }) => {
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
    user,
    isDemo,
    authStatus,
    requestSignIn,
    storeConfig,
    showNotice,
    account,
    orderFor,
    setOrderFor,
    clearCart,
    groupTask,
    setGroupTask
  } = useApp();

  const [addingToGroup, setAddingToGroup] = useState(false);
  /** Moves the bag into the group this person is choosing dishes for. */
  const addBagToGroup = async () => {
    if (!groupTask) return;
    setAddingToGroup(true);
    try {
      const mine = (await accountApi.groupCarts()).find((g) => g.id === groupTask.id)?.members.find((m) => m.isMe);
      if (!mine) throw new Error('This group is no longer open.');
      await accountApi.setGroupPicks(groupTask.id, [...mine.items, ...cart.map(toPick)]);
      clearCart();
      setGroupTask(null);
      onOpenGroup(groupTask.id);
    } catch (err) {
      showNotice(errorText(err));
      setAddingToGroup(false);
    }
  };

  const onlinePayments = isDemo || storeConfig?.onlinePayments !== false;
  const kitchenClosed = !isDemo && storeConfig?.kitchenOpen === false;
  const [paymentMethod, setPaymentMethod] = useState<'momo' | 'card' | 'cash'>(
    onlinePayments ? user.favoritePayment || 'momo' : 'cash'
  );
  const [promoInput, setPromoInput] = useState<string>('');
  const [promoMessage, setPromoMessage] = useState<{ text: string; success: boolean } | null>(null);
  const [deliveryStreet, setDeliveryStreet] = useState<string>(
    orderFor?.place?.address || user.defaultAddress || (isDemo ? 'House 14, Oxford Street, Osu, Accra' : '')
  );
  const [landmark, setLandmark] = useState<string>(isDemo ? 'Opposite Danquah Circle, blue gate' : '');
  const [specialInstructions, setSpecialInstructions] = useState<string>(orderFor?.note || '');

  // FreshBite Cash, business billing and who receives the food.
  const walletBalance = account?.walletBalance || 0;
  const [useWallet, setUseWallet] = useState(false);
  const walletUse = useWallet ? Math.min(walletBalance, grandTotal) : 0;
  const payable = Math.round((grandTotal - walletUse) * 100) / 100;
  const [billToBusiness, setBillToBusiness] = useState(false);
  const [recipient, setRecipient] = useState<{ name: string; phone: string } | null>(orderFor?.recipient || null);
  const [recipientMode, setRecipientMode] = useState<'me' | 'person' | 'new'>(orderFor?.recipient ? 'person' : 'me');
  const [people, setPeople] = useState<Person[] | null>(null);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const signedIn = isDemo || authStatus === 'signedIn';
  useEffect(() => {
    if (signedIn && recipientMode !== 'me' && people === null) {
      accountApi.people().then(setPeople).catch(() => setPeople([]));
    }
  }, [signedIn, recipientMode, people]);
  useEffect(() => {
    if (recipientMode === 'new') {
      const phone = normalizeGhanaPhone(newPhone);
      setRecipient(newName.trim() && phone ? { name: newName.trim(), phone } : null);
    } else if (recipientMode === 'me') {
      setRecipient(null);
    }
  }, [recipientMode, newName, newPhone]);
  const recipientMissing = recipientMode !== 'me' && !recipient;
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [momoUssdPrompt, setMomoUssdPrompt] = useState<boolean>(false);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    const res = applyPromoCode(promoInput);
    setPromoMessage({ text: res.message, success: res.success });
    if (res.success) setPromoInput('');
  };

  // Live: the rider navigates to a map pin, so one is required.
  // A saved group's pinned place wins over the customer's default.
  // A group's place gets its own pin for this order; the customer's saved address is left alone.
  const orderPlace = orderFor?.place || null;
  const [placePin, setPlacePin] = useState<{ lat: number; lng: number } | null>(
    orderPlace?.lat !== undefined && orderPlace.lng !== undefined ? { lat: orderPlace.lat, lng: orderPlace.lng } : null
  );
  const pin = !isDemo ? (orderPlace ? placePin : user.defaultLocation) : null;
  const [pickerOpen, setPickerOpen] = useState(false);
  useEffect(() => {
    if (!isDemo && user.defaultAddress && !orderPlace) setDeliveryStreet(user.defaultAddress);
  }, [isDemo, user.defaultAddress]); // eslint-disable-line react-hooks/exhaustive-deps
  const kitchen = storeConfig?.kitchen || DEFAULT_KITCHEN;
  const pinMarkers = useMemo<MapMarker[]>(
    () =>
      pin
        ? [
            { id: 'kitchen', kind: 'kitchen', lat: kitchen.lat, lng: kitchen.lng },
            { id: 'dropoff', kind: 'dropoff', lat: pin.lat, lng: pin.lng, label: 'You' }
          ]
        : [],
    [pin?.lat, pin?.lng, kitchen.lat, kitchen.lng] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const pinMissing = !isDemo && !pin;
  const addressMissing = deliveryStreet.trim().length < 5 || pinMissing;
  const [showAddressError, setShowAddressError] = useState<boolean>(false);

  const handleCheckout = () => {
    if (cart.length === 0 || isSubmitting) return;
    if (addressMissing) {
      setShowAddressError(true);
      if (pinMissing) setPickerOpen(true);
      else document.getElementById('checkout-street')?.focus();
      return;
    }
    if (recipientMissing) {
      setShowAddressError(true);
      document.getElementById('checkout-recipient')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    if (!isDemo) {
      if (authStatus !== 'signedIn') {
        requestSignIn();
        return;
      }
      if (kitchenClosed) {
        showNotice('The kitchen is closed right now, so orders are paused.', 'info');
        return;
      }
      submitLiveOrder();
      return;
    }

    if (paymentMethod === 'momo' && payable > 0) {
      setMomoUssdPrompt(true);
      return;
    }

    finalizeOrder();
  };

  /** Live: create the order on the server, then hand online payments to Paystack. */
  const submitLiveOrder = async () => {
    setIsSubmitting(true);
    let orderId: string | null = null;
    try {
      const order = await placeOrder({
        paymentMethod,
        deliveryStreet,
        landmark,
        specialInstructions,
        useWalletCredit: useWallet && walletUse > 0,
        billToBusiness,
        recipient: recipient || undefined,
        location: (!isDemo && orderPlace && placePin) || undefined
      });
      orderId = order.id;
      // Cash, or fully covered by FreshBite Cash: nothing to pay online.
      if (paymentMethod === 'cash' || order.total <= 0 || order.paymentStatus === 'paid') {
        setIsSubmitting(false);
        onOrderCompleted();
        return;
      }
      await startOnlinePayment(order.id); // leaves the page on success
    } catch (err) {
      setIsSubmitting(false);
      showNotice(err instanceof Error ? err.message : 'Could not place your order.');
      // The order exists but payment didn't start: show it so they can retry.
      if (orderId) onOrderCompleted();
    }
  };

  const finalizeOrder = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      placeOrder({
        paymentMethod,
        deliveryStreet,
        landmark,
        specialInstructions,
        useWalletCredit: useWallet && walletUse > 0,
        billToBusiness,
        recipient: recipient || undefined,
        location: (!isDemo && orderPlace && placePin) || undefined
      });
      setIsSubmitting(false);
      setMomoUssdPrompt(false);
      onOrderCompleted();
    }, 900);
  };

  if (cart.length === 0) {
    return (
      <div className="flex-1 flex flex-col justify-between p-6 pb-safe-4 bg-[#FBFBFC]">
        <div className="flex items-center justify-between py-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to menu"
            className="w-10 h-10 rounded-full apple-glass flex items-center justify-center text-black apple-press"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden />
          </button>
          <h1 className="text-base font-extrabold text-[#0B0B0C]">Your Order</h1>
          <div className="w-10" />
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl apple-glass flex items-center justify-center text-black shadow-xs">
            <span className="text-2xl" aria-hidden>🛍️</span>
          </div>
          <h2 className="text-lg font-extrabold text-[#0B0B0C]">Your Bag is Empty</h2>
          <p className="text-[13px] text-[#6E6E73] max-w-[240px]">
            Explore our chef-crafted menu in Osu and add your favorite dishes!
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="w-full bg-forest text-white font-bold py-3.5 rounded-[16px] text-sm apple-press"
        >
          Explore Menu
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#FBFBFC] overflow-hidden relative">
      {/* Apple Glass Frosted Top Header */}
      <div className="px-4 py-3 apple-glass border-b border-black/[0.04] flex items-center justify-between shrink-0 z-20">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to menu"
          className="w-10 h-10 rounded-full bg-black/[0.04] flex items-center justify-center text-black apple-press hover:bg-black/[0.08]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden />
        </button>
        <div className="text-center">
          <h1 className="text-base font-extrabold text-[#0B0B0C] tracking-tight">Checkout</h1>
          <p className="text-[11px] text-[#6E6E73]">Osu Ghost Kitchen • 25 min</p>
        </div>
        <div className="w-10" />
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 scroll-area p-4 space-y-4 no-scrollbar">
        {/* 1. CART ITEMS LIST */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-3">
          <h2 className="text-[15px] font-semibold text-[#0B0B0C]">
            Order Items ({cart.length})
          </h2>

          <div className="divide-y divide-black/[0.04]">
            {cart.map((item) => (
              <div key={item.cartItemId} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-[#0B0B0C] truncate">{item.product.name}</h3>
                  <div className="text-[11px] text-[#6E6E73] flex items-center gap-1.5 flex-wrap">
                    <span>{item.selectedSize.name}</span>
                    {item.selectedAddons.map((a) => (
                      <span key={a.id} className="text-black/60">
                        + {a.name}
                      </span>
                    ))}
                    {item.specialInstructions && <span className="text-black/60">{item.specialInstructions}</span>}
                  </div>
                  <span className="text-sm font-extrabold text-[#0B0B0C] block mt-0.5">
                    GHS {item.lineTotal.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 bg-black/[0.04] p-1 rounded-full shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(item.cartItemId, -1)}
                    aria-label={item.quantity === 1 ? `Remove ${item.product.name}` : `Decrease ${item.product.name} quantity`}
                    className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-black shadow-2xs apple-press"
                  >
                    {item.quantity === 1 ? (
                      <Trash2 className="w-3.5 h-3.5" aria-hidden />
                    ) : (
                      <Minus className="w-3.5 h-3.5" aria-hidden />
                    )}
                  </button>
                  <span className="text-sm font-bold text-black w-5 text-center" aria-label={`Quantity ${item.quantity}`}>
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(item.cartItemId, 1)}
                    aria-label={`Increase ${item.product.name} quantity`}
                    disabled={item.quantity >= 20}
                    className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-black shadow-2xs apple-press disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {groupTask && (
          <div className="rounded-[20px] bg-forest text-white p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-white/70">{groupTask.step === 'adding' ? 'Choosing for the group' : 'Paying for the group'}</p>
                <p className="text-sm font-extrabold truncate">{groupTask.name}</p>
              </div>
              {groupTask.step === 'adding' ? (
                <button
                  type="button"
                  onClick={() => setGroupTask(null)}
                  aria-label="Stop choosing for the group"
                  className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden />
                </button>
              ) : (
                <button type="button" onClick={() => onOpenGroup(groupTask.id)} className="px-3 min-h-[36px] rounded-full bg-white/15 text-xs font-bold shrink-0">
                  See group
                </button>
              )}
            </div>
            {groupTask.step === 'adding' && (
              <button
                type="button"
                onClick={addBagToGroup}
                disabled={addingToGroup}
                className="w-full min-h-[44px] rounded-[14px] bg-white text-black text-sm font-bold apple-press disabled:opacity-60"
              >
                Add my bag to the group
              </button>
            )}
          </div>
        )}

        {orderFor && (
          <div className="rounded-[20px] bg-forest text-white p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Ordering for</p>
              <p className="text-sm font-extrabold truncate">{orderFor.label}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOrderFor(null);
                setRecipientMode('me');
                if (orderFor.place) {
                  setDeliveryStreet(user.defaultAddress || '');
                  setPlacePin(null);
                }
              }}
              aria-label="Stop ordering for them"
              className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>
        )}

        {signedIn && (
          <div id="checkout-recipient" className="apple-glass-card rounded-[20px] p-3.5 space-y-2.5">
            <h2 className="text-[15px] font-semibold text-[#0B0B0C]">Who's it for?</h2>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Who receives the order">
              {([
                ['me', 'Me'],
                ['person', 'Saved person'],
                ['new', 'Someone new']
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={recipientMode === id}
                  onClick={() => {
                    setRecipientMode(id);
                    if (id !== 'person') setRecipient(null);
                  }}
                  className={`min-h-[44px] rounded-[12px] text-[13px] font-bold border ${
                    recipientMode === id ? 'bg-forest text-white border-forest' : 'bg-black/[0.02] text-black border-black/[0.06]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {recipientMode === 'person' && (
              people === null ? (
                <p className="text-xs text-[#6E6E73]">Loading your People…</p>
              ) : people.length === 0 && !recipient ? (
                <p className="text-xs text-[#6E6E73]">No saved people yet. Add them in Profile › People, or choose “Someone new”.</p>
              ) : (
                <select
                  aria-label="Choose a person"
                  value={recipient?.phone || ''}
                  onChange={(e) => {
                    const p = people.find((x) => x.phone === e.target.value);
                    setRecipient(p ? { name: p.name, phone: p.phone } : null);
                  }}
                  className="w-full text-sm font-semibold px-3 py-2.5 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none"
                >
                  <option value="">Choose a person</option>
                  {recipient && !people.some((p) => p.phone === recipient.phone) && (
                    <option value={recipient.phone}>{recipient.name}</option>
                  )}
                  {people.map((p) => (
                    <option key={p.id} value={p.phone}>
                      {p.name} • {formatGhanaPhone(p.phone)}
                    </option>
                  ))}
                </select>
              )
            )}
            {recipientMode === 'new' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Their name"
                  placeholder="Their name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full min-w-0 text-sm font-semibold px-3 py-2.5 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none focus:bg-white"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  aria-label="Their phone"
                  placeholder="024 123 4567"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full min-w-0 text-sm font-semibold px-3 py-2.5 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none focus:bg-white"
                />
              </div>
            )}
            {recipient ? (
              <p className="text-xs text-[#545454] flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5" aria-hidden /> The rider will call {recipient.name} on {formatGhanaPhone(recipient.phone)}.
              </p>
            ) : (
              showAddressError &&
              recipientMissing && (
                <p role="alert" className="text-xs font-semibold text-red-600">
                  Choose who's receiving the food, or pick “Me”.
                </p>
              )
            )}
          </div>
        )}

        {/* 2. DELIVERY LOCATION & LANDMARK */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2.5">
          <h2 className="text-[15px] font-semibold text-[#0B0B0C]">
            Delivery Destination
          </h2>

          {!isDemo &&
            (pin ? (
              <div className="rounded-[14px] overflow-hidden border border-black/[0.06]">
                <LiveMap
                  className="h-32 w-full"
                  ariaLabel="Your delivery pin on the map"
                  markers={pinMarkers}
                  initialCenter={pin}
                  fitKey={`${pin.lat},${pin.lng}`}
                  fallbackLineIds={['kitchen', 'dropoff']}
                />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-white text-left"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 shrink-0 text-black" aria-hidden />
                    <span className="text-xs font-semibold text-[#545454] truncate">Pinned on the map</span>
                  </span>
                  <span className="text-xs font-bold text-black underline shrink-0">Move pin</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className={`w-full flex items-center gap-3 p-3 rounded-[14px] border-2 border-dashed text-left ${
                  showAddressError ? 'border-red-500' : 'border-black/20'
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-forest flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-[#06C167]" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm font-bold text-black">Pin your delivery spot</span>
                  <span className="block text-xs text-[#545454]">Riders navigate straight to your pin.</span>
                </span>
              </button>
            ))}

          <div>
            <label htmlFor="checkout-street" className="block text-xs font-bold text-[#6E6E73] mb-1">
              Street Address (Accra)
            </label>
            <input
              id="checkout-street"
              type="text"
              autoComplete="street-address"
              enterKeyHint="next"
              required
              aria-invalid={showAddressError && addressMissing}
              aria-describedby={showAddressError && addressMissing ? 'checkout-street-error' : undefined}
              value={deliveryStreet}
              onChange={(e) => setDeliveryStreet(e.target.value)}
              className={`w-full text-sm font-semibold px-3 py-2.5 rounded-[12px] bg-black/[0.03] border text-black focus:outline-none focus:bg-white ${
                showAddressError && addressMissing ? 'border-red-500' : 'border-black/[0.04]'
              }`}
            />
            {showAddressError && addressMissing && (
              <p id="checkout-street-error" role="alert" className="text-xs font-semibold text-red-600 mt-1">
                {pinMissing ? 'Pin your location on the map so your rider can find you.' : 'Enter a delivery address so your rider can find you.'}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="checkout-landmark" className="block text-xs font-bold text-[#6E6E73] mb-1">
              Landmark / Rider Notes
            </label>
            <input
              id="checkout-landmark"
              type="text"
              enterKeyHint="done"
              placeholder="e.g. Opposite Danquah Circle, blue gate"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              className="w-full text-sm font-semibold px-3 py-2.5 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none focus:bg-white"
            />
          </div>
        </div>

        {/* 3. PROMO CODE */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2">
          <h2 className="text-[15px] font-semibold text-[#0B0B0C] flex items-center gap-1">
            <Tag className="w-3.5 h-3.5 text-black" />
            Promo Code
          </h2>

          {appliedPromo ? (
            <div className="flex items-center justify-between bg-forest text-white p-2.5 rounded-[12px]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold font-mono tracking-wider">{appliedPromo}</span>
                <span className="text-[12px] text-sun font-bold">
                  {promoDiscount > 0 ? `(-GHS ${promoDiscount.toFixed(2)})` : '(Free delivery)'}
                </span>
              </div>
              <button
                type="button"
                onClick={removePromoCode}
                className="text-white/70 hover:text-white text-xs font-semibold px-2 min-h-[36px]"
              >
                Remove
              </button>
            </div>
          ) : (
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                type="text"
                aria-label="Promo code"
                autoCapitalize="characters"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                placeholder="Try FRESHBITE10"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                className="flex-1 min-w-0 text-sm font-semibold px-3 py-2.5 rounded-[12px] bg-black/[0.03] border border-black/[0.04] text-black focus:outline-none uppercase focus:bg-white"
              />
              <button
                type="submit"
                className="px-4 min-h-[44px] bg-forest text-white rounded-[12px] text-sm font-bold apple-press"
              >
                Apply
              </button>
            </form>
          )}

          {promoMessage && (
            <p
              role="status"
              className={`text-xs font-semibold ${
                promoMessage.success ? 'text-[#0B7A4B]' : 'text-red-600'
              }`}
            >
              {promoMessage.text}
            </p>
          )}
        </div>

        {/* 4. PAYMENT METHOD (APPLE WALLET STYLE) */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2.5">
          <h2 className="text-[15px] font-semibold text-[#0B0B0C]">
            Payment Method
          </h2>

          <div className="space-y-2" role="radiogroup" aria-label="Payment method">
            {[
              {
                id: 'momo',
                title: isDemo ? 'MTN Mobile Money' : 'Mobile Money',
                subtitle: isDemo ? user.phone || '024 123 4567' : 'MTN, Telecel or AirtelTigo via Paystack',
                icon: <Smartphone className="w-4 h-4" />,
                badge: isDemo ? 'Fast USSD' : undefined
              },
              {
                id: 'card',
                title: 'Debit / Credit Card',
                subtitle: 'Visa / Mastercard via Paystack',
                icon: <CreditCard className="w-4 h-4" />,
                badge: 'Instant'
              },
              {
                id: 'cash',
                title: 'Cash on Delivery',
                subtitle: 'Pay rider on delivery in Accra',
                icon: <Banknote className="w-4 h-4" />,
                badge: undefined
              }
            ]
              .filter((method) => onlinePayments || method.id === 'cash')
              .map((method) => {
              const isSelected = paymentMethod === method.id;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  key={method.id}
                  onClick={() => setPaymentMethod(method.id as 'momo' | 'card' | 'cash')}
                  className={`w-full text-left p-3 rounded-[14px] border flex items-center justify-between cursor-pointer transition-all apple-press ${
                    isSelected
                      ? 'bg-forest text-white border-forest shadow-xs'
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
                        <span className="text-[13px] font-bold">{method.title}</span>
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
                      <span className={`block text-[11px] ${isSelected ? 'text-white/75' : 'text-[#6E6E73]'}`}>
                        {method.subtitle}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      isSelected ? 'border-white bg-white' : 'border-[#8E8E93]'
                    }`}
                  >
                    {isSelected && <div className="w-2 h-2 rounded-full bg-forest" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {signedIn && (walletBalance > 0 || account?.business) && (
          <div className="apple-glass-card rounded-[20px] p-1.5 divide-y divide-black/[0.04]">
            {walletBalance > 0 && (
              <label className="flex items-center justify-between gap-3 p-2.5 cursor-pointer">
                <span className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-black/[0.04] flex items-center justify-center">
                    <Wallet className="w-4 h-4 text-black" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[13px] font-bold text-black">Use FreshBite Cash</span>
                    <span className="block text-[11px] text-[#6E6E73]">GHS {walletBalance.toFixed(2)} available</span>
                  </span>
                </span>
                <input type="checkbox" className="w-5 h-5 accent-forest" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} />
              </label>
            )}
            {account?.business && (
              <label className="flex items-center justify-between gap-3 p-2.5 cursor-pointer">
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-black/[0.04] flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4 text-black" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-black">Bill to business</span>
                    <span className="block text-[11px] text-[#6E6E73] truncate">{account.business.companyName} on the receipt</span>
                  </span>
                </span>
                <input type="checkbox" className="w-5 h-5 accent-forest" checked={billToBusiness} onChange={(e) => setBillToBusiness(e.target.checked)} />
              </label>
            )}
          </div>
        )}

        {/* 5. SUMMARY RECEIPT */}
        <div className="apple-glass-card rounded-[20px] p-3.5 space-y-2 text-[13px]">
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
            <div className="flex justify-between text-[#0B7A4B] font-semibold">
              <span>Promo Savings</span>
              <span>-GHS {promoDiscount.toFixed(2)}</span>
            </div>
          )}
          {walletUse > 0 && (
            <div className="flex justify-between text-[#0B7A4B] font-semibold">
              <span>FreshBite Cash</span>
              <span>-GHS {walletUse.toFixed(2)}</span>
            </div>
          )}
          <div className="border-t border-black/[0.05] pt-2 flex justify-between text-base font-extrabold text-[#0B0B0C]">
            <span>Total Payable</span>
            <span>GHS {payable.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Glass Checkout Bar */}
      <div className="px-4 pt-3 pb-safe-3 apple-glass border-t border-black/[0.05] shrink-0 z-20 space-y-2">
        {kitchenClosed && (
          <p role="status" className="text-xs font-semibold text-center text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            The kitchen is closed right now. You can keep your bag and order when it reopens.
          </p>
        )}
        {!isDemo && storeConfig?.paymentsTestMode && paymentMethod !== 'cash' && (
          <p className="text-[11px] text-center text-[#6E6E73]">Payments are in test mode: no real money is taken.</p>
        )}
        <button
          type="button"
          onClick={handleCheckout}
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full bg-forest text-white font-extrabold py-4 rounded-[18px] text-sm flex items-center justify-between px-5 shadow-[0_10px_30px_rgba(0,0,0,0.25)] apple-press disabled:opacity-50"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" />
            <span>
              {isSubmitting
                ? 'Placing Order...'
                : !isDemo && authStatus !== 'signedIn'
                  ? 'Sign in to order'
                  : !isDemo && paymentMethod !== 'cash'
                    ? 'Continue to payment'
                    : 'Place Order'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span>GHS {payable.toFixed(2)}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* MTN MoMo USSD Prompt Modal */}
      {momoUssdPrompt && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="momo-title"
            className="bg-white rounded-[24px] max-w-xs w-full p-5 space-y-4 shadow-2xl border border-black/[0.05] text-center animate-scaleIn">
            <div className="w-12 h-12 rounded-2xl bg-[#FFCC00] text-black mx-auto flex items-center justify-center font-black text-lg shadow-sm">
              MoMo
            </div>
            <div>
              <h2 id="momo-title" className="text-base font-extrabold text-[#0B0B0C]">Approve MTN MoMo USSD</h2>
              <p className="text-xs text-[#6E6E73] mt-1">
                Prompt sent to <strong>{user.phone || '024 123 4567'}</strong> for{' '}
                <strong>GHS {payable.toFixed(2)}</strong>.
              </p>
            </div>

            <div className="bg-[#F5F5F7] p-3 rounded-[12px] text-[11px] text-[#0B0B0C] space-y-1">
              <p className="font-mono font-bold">Press 1 to confirm PIN</p>
              <p className="text-[10px] text-[#6E6E73]">GhIPSS Secure Gateway Verified</p>
            </div>

            <button
              type="button"
              onClick={finalizeOrder}
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="w-full bg-forest text-white font-bold py-3.5 rounded-[14px] text-sm apple-press shadow-xs disabled:opacity-60"
            >
              {isSubmitting ? 'Verifying Payment...' : 'Simulate USSD Approval'}
            </button>
            {/* Previously there was no way out of this dialog */}
            <button
              type="button"
              onClick={() => setMomoUssdPrompt(false)}
              disabled={isSubmitting}
              className="w-full min-h-[44px] text-sm font-semibold text-[#6E6E73] hover:text-black disabled:opacity-40"
            >
              Cancel and change payment
            </button>
          </div>
        </div>
      )}
      {pickerOpen && (
        <LocationSelectorModal
          onClose={() => setPickerOpen(false)}
          {...(orderPlace
            ? {
                initial: { address: deliveryStreet, location: placePin },
                onPicked: ({ address, location }) => {
                  setPlacePin(location);
                  setDeliveryStreet(address);
                }
              }
            : {})}
        />
      )}
    </div>
  );
};
