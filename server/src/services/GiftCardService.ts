import crypto from 'crypto';
import { insert, many, one, patch, tx } from '../database/db';
import { AccountError, addWalletEntry, notify, walletBalance } from './AccountService';

// No 0/O or 1/I/L, so a code can be read out over the phone. 31^16 possibilities: not guessable.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const randomCode = (length: number) => Array.from({ length }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

/** What people type back: spaces, dashes and lower case do not matter. */
const cleanCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

const toCard = (c: any) => ({
  id: c.id,
  code: c.code.match(/.{4}/g).join('-') as string,
  amount: c.amount as number,
  status: c.status as 'pending' | 'active' | 'redeemed',
  recipientName: c.recipient_name || '',
  message: c.message || '',
  design: c.design || 'classic',
  redeemedAt: c.redeemed_at || null,
  createdAt: c.created_at
});

/** Cards this customer has paid for. */
export async function listGiftCards(userId: string) {
  return (await many(`SELECT * FROM gift_cards WHERE buyer_id = $1 AND status <> 'pending' ORDER BY created_at DESC`, [userId])).map(toCard);
}

/** The buyer's own card for one payment. The code stays hidden until it is paid. */
export async function giftCardByReference(userId: string, reference: string) {
  const c = await one('SELECT * FROM gift_cards WHERE buyer_id = $1 AND payment_reference = $2', [userId, reference]);
  return c ? { ...toCard(c), ...(c.status === 'pending' ? { code: '' } : {}) } : null;
}

export async function createGiftCard(
  buyer: { id: string; name: string },
  data: { amount: number; recipientName: string; message: string; design: string },
  reference: string
): Promise<string> {
  const row = await insert('gift_cards', {
    id: `gft_${crypto.randomUUID()}`,
    code: randomCode(16),
    amount: data.amount,
    buyer_id: buyer.id,
    buyer_name: buyer.name,
    recipient_name: data.recipientName,
    message: data.message,
    design: data.design,
    payment_reference: reference
  });
  return row.id;
}

/** Paystack took the money. Safe to call again. False if the charge does not match a card we sold. */
export function activateGiftCard(charge: { reference: string; amount: number; currency: string }): Promise<boolean> {
  return tx(async () => {
    const card = await one('SELECT * FROM gift_cards WHERE payment_reference = $1', [charge.reference]);
    if (!card || charge.currency !== 'GHS' || Number(charge.amount) < Math.round(card.amount * 100)) {
      console.error(`[Payment] Gift card charge ${charge.reference} does not match: got ${charge.amount} ${charge.currency}`);
      return false;
    }
    if (card.status !== 'pending') return true;
    await patch('gift_cards', card.id, { status: 'active' });
    if (card.buyer_id !== 'deleted') {
      await notify(card.buyer_id, {
        kind: 'wallet',
        title: 'Your gift card is ready',
        body: `GHS ${card.amount.toFixed(2)}${card.recipient_name ? ` for ${card.recipient_name}` : ''}. Open Profile › Gift Cards to share it.`
      });
    }
    return true;
  });
}

export function redeemGiftCard(user: { id: string; name: string }, rawCode: string) {
  return tx(async () => {
    const card = await one(`SELECT * FROM gift_cards WHERE code = $1 AND status <> 'pending'`, [cleanCode(rawCode)]);
    if (!card) throw new AccountError('That gift card code is not valid. Check it and try again.');
    if (card.status === 'redeemed') throw new AccountError('That gift card has already been used.');
    await patch('gift_cards', card.id, { status: 'redeemed', redeemed_by: user.id, redeemed_at: new Date().toISOString() });
    await addWalletEntry(user.id, card.amount, 'gift_card', card.buyer_name && card.buyer_id !== user.id ? `Gift card from ${card.buyer_name}` : 'Gift card');
    if (card.buyer_id !== user.id && card.buyer_id !== 'deleted') {
      await notify(card.buyer_id, { kind: 'wallet', title: 'Your gift card was opened', body: `${user.name} added your GHS ${card.amount.toFixed(2)} gift card to their wallet.` });
    }
    return { amount: card.amount as number, from: (card.buyer_name as string) || '', message: (card.message as string) || '', walletBalance: await walletBalance(user.id) };
  });
}
