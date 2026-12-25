import { accountApi } from './account';
import { api } from './api';

const PENDING_KEY = 'freshbite_pending_payment';

export const PAYMENT_CALLBACK_PATH = '/payment/callback';

/** Send the customer to Paystack's secure checkout for this order. */
export async function startOnlinePayment(orderId: string) {
  const callbackUrl = `${window.location.origin}${PAYMENT_CALLBACK_PATH}`;
  const { authorizationUrl } = await api.initializePayment(orderId, callbackUrl);
  try {
    sessionStorage.setItem(PENDING_KEY, orderId);
  } catch {
    // ignore
  }
  window.location.assign(authorizationUrl);
}

/** Pay for a gift card. Marked so the return page can talk about a gift card, not an order. */
export const PENDING_GIFT = 'gift-card';
export async function startGiftCardPayment(g: { amount: number; recipientName: string; message: string; design: string; method: 'momo' | 'card' }): Promise<'paid' | 'redirecting'> {
  const { authorizationUrl } = await accountApi.buyGiftCard({ ...g, callbackUrl: `${window.location.origin}${PAYMENT_CALLBACK_PATH}` });
  if (!authorizationUrl) return 'paid'; // demo
  try {
    sessionStorage.setItem(PENDING_KEY, PENDING_GIFT);
  } catch {
    // ignore
  }
  window.location.assign(authorizationUrl);
  return 'redirecting';
}

export function takePendingPaymentOrderId(): string | null {
  try {
    const id = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    return id;
  } catch {
    return null;
  }
}

/** Paystack sends the customer back with ?reference=… (and ?trxref=…). */
export function readPaymentReturn(): string | null {
  if (window.location.pathname !== PAYMENT_CALLBACK_PATH) return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('reference') || params.get('trxref');
}
