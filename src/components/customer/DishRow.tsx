import React from 'react';
import { Heart, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Product } from '../../types';
import { onFoodImageError, sizedImage } from '../../utils/image';

/** Dishes the customer has hearted. Kept on their account, so it needs a sign-in. */
export function useFavourites() {
  const { customerProfile, updateCustomerProfile, isDemo, authStatus, requestSignIn } = useApp();
  const ids = customerProfile.favorites || [];
  return {
    ids,
    toggle: (id: string) => {
      if (!isDemo && authStatus !== 'signedIn') return requestSignIn();
      updateCustomerProfile({ favorites: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-200) });
    }
  };
}

export const HeartButton: React.FC<{ product: Product; className?: string }> = ({ product, className = '' }) => {
  const { ids, toggle } = useFavourites();
  const on = ids.includes(product.id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${product.name}: favourite`}
      onClick={() => toggle(product.id)}
      className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center apple-press ${className}`}
    >
      <Heart className={`w-5 h-5 ${on ? 'fill-[#E5452F] text-[#E5452F]' : 'text-[#6E6E73]'}`} aria-hidden />
    </button>
  );
};

export const DishRow: React.FC<{ product: Product; onOpen: () => void; eager?: boolean }> = ({ product, onOpen, eager }) => (
  <li className="relative">
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${product.name}, GHS ${product.price.toFixed(2)}. Customize and add to order`}
      className="w-full py-3.5 flex gap-3.5 text-left apple-press"
    >
      <span className="relative w-[104px] h-[104px] shrink-0">
        <img
          src={sizedImage(product.imageUrl, 240)}
          alt=""
          width={104}
          height={104}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={onFoodImageError}
          className="w-full h-full rounded-[16px] object-cover bg-black/[0.04]"
        />
        <span className="absolute -bottom-1.5 -right-1.5 w-9 h-9 rounded-full bg-forest text-white border-[3px] border-white flex items-center justify-center">
          <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden />
        </span>
      </span>
      <span className="flex-1 min-w-0 py-0.5 flex flex-col" aria-hidden>
        <span className="pr-9 text-[16px] font-semibold text-black leading-snug line-clamp-2">{product.name}</span>
        <span className="mt-0.5 text-[13px] text-[#6E6E73] leading-snug line-clamp-2">{product.description}</span>
        <span className="mt-auto pt-1.5 text-[15px] font-semibold text-black">GHS {product.price.toFixed(2)}</span>
      </span>
    </button>
    <HeartButton product={product} className="absolute top-1.5 -right-2" />
  </li>
);
