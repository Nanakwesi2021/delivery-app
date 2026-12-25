import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { Search, X } from 'lucide-react';
import { DishRow } from './DishRow';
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
      <div className="px-4 pt-5 pb-2 bg-white">
        <h1 className="text-[22px] font-semibold text-black mb-3">Search</h1>
        <form role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); }} className="relative">
          <Search className="w-4 h-4 text-[#6E6E73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Search the menu"
            placeholder="Burgers, kelewele, wraps, smoothies..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full text-[15px] bg-[#F4F4F5] pl-10 pr-11 py-3 rounded-[100px] border-none text-[#000000] placeholder:text-[#6E6E73] focus:outline-none focus:ring-2 focus:ring-black/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#6E6E73] hover:text-black"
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
      <div className="flex-1 scroll-area px-4 pb-6 no-scrollbar">
        <ul className="divide-y divide-black/[0.06]">
          {results.map((prod) => (
            <DishRow key={prod.id} product={prod} onOpen={() => setSelectedProduct(prod)} />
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
