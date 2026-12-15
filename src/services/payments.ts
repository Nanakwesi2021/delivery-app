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
