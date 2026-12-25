import type { Pick } from '../services/account';
import type { Product, SelectedCartItem } from '../types';

/** Marks bag lines that came from a group checkout, so they can be recognised and taken out again. */
export const GROUP_LINE = 'group';
export const isGroupLine = (l: SelectedCartItem) => l.cartItemId.startsWith(`${GROUP_LINE}-`);

let n = 0;

/** A bag line from a saved choice at today's price, or null if the dish or an option is no longer sold. */
export function buildLine(menu: Product[], pick: Pick, idPrefix = 'line'): SelectedCartItem | null {
  const product = menu.find((p) => p.id === pick.productId && p.isAvailable);
  if (!product) return null;
  const selectedSize = pick.sizeId
    ? product.sizes.find((s) => s.id === pick.sizeId || s.name === pick.sizeId) || (product.sizes.length ? null : { name: 'Regular', priceDelta: 0 })
    : product.sizes[0] || { name: 'Regular', priceDelta: 0 };
  const selectedAddons = pick.addonIds.flatMap((id) => product.addons.find((a) => a.id === id) || []);
  if (!selectedSize || selectedAddons.length !== pick.addonIds.length) return null;
  const unitPrice = product.price + selectedSize.priceDelta + selectedAddons.reduce((s, a) => s + a.price, 0);
  return {
    cartItemId: `${idPrefix}-${Date.now()}-${n++}`,
    product,
    quantity: pick.quantity,
    selectedSize,
    selectedAddons,
    specialInstructions: pick.specialInstructions,
    unitPrice,
    lineTotal: unitPrice * pick.quantity
  };
}

/** The choice behind a bag line, without its price. */
export const toPick = (line: SelectedCartItem): Pick => ({
  productId: line.product.id,
  sizeId: line.product.sizes?.length === 0 ? undefined : line.selectedSize.id || line.selectedSize.name,
  addonIds: line.selectedAddons.map((a) => a.id),
  quantity: line.quantity,
  specialInstructions: line.specialInstructions || undefined
});

/** "Large, Extra cheese" */
export const optionsText = (line: SelectedCartItem) => [line.selectedSize.name, ...line.selectedAddons.map((a) => a.name)].join(', ');
