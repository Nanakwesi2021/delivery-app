import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { PENDING_GIFT, startOnlinePayment, takePendingPaymentOrderId } from '../../services/payments';
import type { GiftCard } from '../../services/account';
import { Order } from '../../types';

interface Props {
  reference: string;
  onTrackOrder: (order: Order) => void;
  onOpenGiftCards: () => void;
  onClose: () => void;
}

/** Shown when Paystack sends the customer back: confirms the payment with our server. */
export const PaymentReturnScreen: React.FC<Props> = ({ reference, onTrackOrder, onOpenGiftCards, onClose }) => {
  const { upsertOrder, setActiveOrder } = useApp();
  const [state, setState] = useState<'checking' | 'paid' | 'failed'>('checking');
  const [order, setOrder] = useState<Order | null>(null);
  const [message, setMessage] = useState<string>('');
  const [isGift, setIsGift] = useState(false);
  const [giftCard, setGiftCard] = useState<GiftCard | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const pending = takePendingPaymentOrderId();
    if (pending === PENDING_GIFT) setIsGift(true);
    const pendingOrderId = pending === PENDING_GIFT ? null : pending;
    // Mobile money can take a few seconds to confirm, so check a few times.
    const check = async (attempt: number): Promise<void> => {
      try {
        const res = await api.verifyPayment(reference);
        if (cancelled) return;
        if (res.giftCard) {
          setIsGift(true);
          setGiftCard(res.giftCard);
        }
        if (res.order) {
          setOrder(res.order);
          upsertOrder(res.order);
        }
        if (res.verified) {
          setState('paid');
          return;
        }
        if (['pending', 'ongoing', 'processing', 'queued'].includes(res.status) && attempt < 5) {
          setTimeout(() => check(attempt + 1), 3000);
          return;
        }
        setMessage(res.status === 'abandoned' ? 'The payment was not completed.' : 'The payment did not go through.');
        setState('failed');
      } catch (err) {
        if (cancelled) return;
        if (pendingOrderId && attempt === 0) {
          api.getOrder(pendingOrderId).then(setOrder).catch(() => undefined);
        }
        setMessage(err instanceof Error ? err.message : 'We could not confirm the payment.');
        setState('failed');
      }
    };
    check(0);
    return () => {
      cancelled = true;
    };
  }, [reference]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = async () => {
    if (!order) return;
    setRetrying(true);
    try {
      await startOnlinePayment(order.id);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not open checkout.');
      setRetrying(false);
    }
  };

  return (
    <div className="absolute inset-0 z-[70] bg-white flex flex-col items-center justify-center text-center p-8 gap-4 animate-fadeIn" role="status" aria-live="polite">
      {state === 'checking' && (
        <>
          <Loader2 className="w-10 h-10 animate-spin text-neutral-900" aria-hidden />
          <h1 className="text-xl font-extrabold">Confirming your payment…</h1>
          <p className="text-sm text-[#6E6E73] max-w-xs">This usually takes a few seconds. Please keep this page open.</p>
        </>
      )}
      {state === 'paid' && (
        <>
          <CheckCircle2 className="w-14 h-14 text-[#06C167]" aria-hidden />
          <h1 className="text-xl font-extrabold">Payment received</h1>
          <p className="text-sm text-[#6E6E73] max-w-xs">
            {isGift ? `Your ${giftCard ? `GHS ${giftCard.amount.toFixed(2)} ` : ''}gift card is ready to share.` : order ? `Order ${order.orderNumber} is with the kitchen now.` : 'Your order is with the kitchen now.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (isGift) onOpenGiftCards();
              else if (order) {
                setActiveOrder(order);
                onTrackOrder(order);
              } else onClose();
            }}
            className="mt-2 w-full max-w-xs bg-forest text-white font-bold py-3.5 rounded-[12px] text-sm"
          >
            {isGift ? 'See my gift card' : 'Track my order'}
          </button>
        </>
      )}
      {state === 'failed' && (
        <>
          <XCircle className="w-14 h-14 text-red-500" aria-hidden />
          <h1 className="text-xl font-extrabold">Payment not completed</h1>
          <p className="text-sm text-[#6E6E73] max-w-xs">{message}{' '}
            {isGift
              ? 'If money did leave your account, the gift card appears under Profile › Gift Cards once Paystack confirms it.'
              : 'Your order is saved. If money did leave your account, the order updates automatically once Paystack confirms it.'}</p>
          {order && order.paymentStatus !== 'paid' && order.status === 'pending' && (
            <button
              type="button"
              onClick={retry}
              disabled={retrying}
              className="mt-2 w-full max-w-xs bg-forest text-white font-bold py-3.5 rounded-[12px] text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {retrying && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
              Try paying again
            </button>
          )}
          <button type="button" onClick={onClose} className="w-full max-w-xs font-semibold py-3 text-sm text-neutral-900">
            Back to menu
          </button>
        </>
      )}
    </div>
  );
};
