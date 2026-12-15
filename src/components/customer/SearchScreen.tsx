import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { Search, Plus, X } from 'lucide-react';
import { sizedImage, onFoodImageError } from '../../utils/image';
import { ItemDetailModal } from './ItemDetailModal';

export const SearchScreen: React.FC = () => {
  const { products } = useApp();
  const [query, setQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const q = query.trim().toLowerCase();
  const results = products.filter(
    (p) =>
      p.isAvailable &&
      (!q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q))
  );

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      {/* Search Header */}
      <div className="p-4 border-b border-[#F0F0F0] bg-white">
        <h1 className="text-lg font-extrabold text-[#000000] mb-2">Search Menu</h1>
        <form role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); }} className="relative">
          <Search className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Search the menu"
            placeholder="Burgers, kelewele, wraps, smoothies..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full text-sm bg-[#F6F6F6] pl-10 pr-11 py-3 rounded-[100px] border-none text-[#000000] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-black/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#8E8E93] hover:text-black"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          )}
        </form>
        <p className="sr-only" aria-live="polite">
          {results.length} {results.length === 1 ? 'dish' : 'dishes'} found
        </p>
      </div>

      {/* Results */}
      <div className="flex-1 scroll-area p-4 no-scrollbar">
        <ul className="space-y-2">
          {results.map((prod) => (
            <li key={prod.id}>
              <button
                type="button"
                onClick={() => setSelectedProduct(prod)}
                aria-label={`${prod.name}, GHS ${prod.price.toFixed(2)}, rated ${prod.rating}. Customize and add to order`}
                className="w-full text-left p-3 rounded-[12px] bg-white border border-[#F0F0F0] flex items-center justify-between gap-3 cursor-pointer hover:border-[#E0E0E0] active:bg-[#FAFAFA]"
              >
                <div className="flex-1 min-w-0" aria-hidden>
                  <h2 className="text-sm font-bold text-[#000000]">{prod.name}</h2>
                  <p className="text-xs text-[#545454] line-clamp-1 mt-0.5">{prod.description}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-sm font-extrabold text-[#000000]">
                      GHS {prod.price.toFixed(2)}
                    </span>
                    <span className="text-[10px] font-bold bg-[#000000] text-white px-1.5 py-0.5 rounded-[4px]">
                      {prod.rating} ★
                    </span>
                  </div>
                </div>

                <div className="relative w-16 h-16 rounded-[8px] overflow-hidden shrink-0 bg-[#F6F6F6]" aria-hidden>
                  <img
                    src={sizedImage(prod.imageUrl, 160)}
                    alt=""
                    width={64}
                    height={64}
                    loading="lazy"
                    decoding="async"
                    onError={onFoodImageError}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-[#000000] text-white flex items-center justify-center shadow-xs">
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>

        {results.length === 0 && (
          <div className="py-16 text-center space-y-2">
            <p className="text-sm font-bold text-black">No dishes match “{query.trim()}”</p>
            <p className="text-xs text-[#6E6E73]">Try “burger”, “wrap”, “kelewele” or “smoothie”.</p>
          </div>
        )}
      </div>

      {selectedProduct && (
        <ItemDetailModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
};
