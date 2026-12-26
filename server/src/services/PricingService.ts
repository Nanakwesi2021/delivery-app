import { getSetting } from '../database/db';
import { MenuService } from './MenuService';

export const PROMO_CODES: Record<string, { type: 'amount' | 'free_delivery'; value: number }> = {
  FRESHBITE10: { type: 'amount', value: 10 },
  OSUFIRST: { type: 'amount', value: 15 },
  FREEDELIVERY: { type: 'free_delivery', value: 0 }
};

/** What customers read on a voucher. */
export const VOUCHER_TEXT: Record<string, { title: string; body: string }> = {
  FRESHBITE10: { title: 'GHS 10 off your order', body: 'Taken off the price of your food.' },
  OSUFIRST: { title: 'GHS 15 off your order', body: 'A welcome from our Osu kitchen.' },
  FREEDELIVERY: { title: 'Free delivery', body: 'We cover the delivery fee on one order.' }
};

export async function getDeliveryFee(): Promise<number> {
  // Set in the admin app; the environment variable is the starting value.
  const saved = await getSetting<number | undefined>('delivery_fee_ghs', undefined);
  if (typeof saved === 'number' && saved >= 0) return saved;
  const fee = Number(process.env.DELIVERY_FEE_GHS);
  return Number.isFinite(fee) && fee >= 0 ? fee : 10;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface OrderItemRequest {
  productId: string;
  sizeId?: string;
  addonIds?: string[];
  quantity: number;
  specialInstructions?: string;
}

export class PricingError extends Error {}

/** Prices a cart from the live menu. Throws PricingError for anything the
 *  customer should be told about (item sold out, unknown option, bad promo). */
export async function priceOrder(items: OrderItemRequest[], promoCode?: string) {
  const menu = await MenuService.getAllProducts();

  const lineItems = items.map((req, index) => {
    const product = menu.find((p) => p.id === req.productId);
    if (!product) throw new PricingError('An item in your cart is no longer on the menu.');
    if (!product.isAvailable) throw new PricingError(`${product.name} is sold out right now.`);

    const sizes: any[] = product.sizes || [];
    let size = sizes[0] || null;
    if (req.sizeId) {
      size = sizes.find((s) => s.id === req.sizeId || s.name === req.sizeId);
      if (!size) throw new PricingError(`That size of ${product.name} is no longer offered.`);
    }

    const addonsAll: any[] = product.addons || [];
    const addons = (req.addonIds || []).map((id) => {
      const a = addonsAll.find((x) => x.id === id);
      if (!a) throw new PricingError(`An extra for ${product.name} is no longer offered.`);
      return a;
    });

    const unitPrice = round2(
      Number(product.basePrice) + Number(size?.priceModifier || 0) + addons.reduce((s, a) => s + Number(a.price || 0), 0)
    );

    return {
      cartItemId: `line_${index}`,
      product: {
        id: product.id,
        name: product.name,
        description: product.description,
        category: product.category,
        price: product.basePrice,
        imageUrl: product.imageUrl
      },
      selectedSize: size ? { id: size.id, name: size.name, priceDelta: Number(size.priceModifier || 0) } : { name: 'Regular', priceDelta: 0 },
      selectedAddons: addons.map((a) => ({ id: a.id, name: a.name, price: Number(a.price) })),
      quantity: req.quantity,
      specialInstructions: req.specialInstructions || undefined,
      unitPrice,
      lineTotal: round2(unitPrice * req.quantity)
    };
  });

  const subtotal = round2(lineItems.reduce((s, l) => s + l.lineTotal, 0));
  let deliveryFee = await getDeliveryFee();
  let discount = 0;
  let appliedPromo: string | undefined;

  if (promoCode && promoCode.trim()) {
    const code = promoCode.trim().toUpperCase();
    const promo = PROMO_CODES[code];
    if (!promo) throw new PricingError('That promo code is not valid.');
    appliedPromo = code;
    if (promo.type === 'free_delivery') deliveryFee = 0;
    else discount = Math.min(promo.value, subtotal);
  }

  const total = round2(Math.max(0, subtotal + deliveryFee - discount));
  return { lineItems, subtotal, deliveryFee, discount: round2(discount), tax: 0, total, promoCode: appliedPromo };
}
