import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { Search, Plus } from 'lucide-react';
import { ItemDetailModal } from './ItemDetailModal';

export const SearchScreen: React.FC = () => {
  const { products } = useApp();
  const [query, setQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const results = products.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase()) ||
      p.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden select-none">
      {/* Search Header */}
      <div className="p-4 border-b border-[#F0F0F0] bg-white">
        <h1 className="text-base font-extrabold text-[#000000] mb-2">Search Menu</h1>
        <div className="relative">
          <Search className="w-4 h-4 text-[#ABABAB] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search burgers, kelewele, wraps, smoothies..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full text-xs bg-[#F6F6F6] pl-10 pr-4 py-2.5 rounded-[100px] border-none text-[#000000] placeholder:text-[#ABABAB] focus:outline-none"
            autoFocus
          />
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 no-scrollbar">
        {results.map((prod) => (
          <div
            key={prod.id}
            onClick={() => setSelectedProduct(prod)}
            className="p-3 rounded-[12px] bg-white border border-[#F0F0F0] flex items-center justify-between gap-3 cursor-pointer hover:border-[#E0E0E0]"
          >
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-[#000000]">{prod.name}</h4>
              <p className="text-[11px] text-[#545454] line-clamp-1 mt-0.5">{prod.description}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-xs font-extrabold text-[#000000]">
                  GHS {prod.price.toFixed(2)}
                </span>
                <span className="text-[10px] font-bold bg-[#000000] text-white px-1.5 py-0.2 rounded-[4px]">
                  {prod.rating} ★
                </span>
              </div>
            </div>

            <div className="relative w-16 h-16 rounded-[8px] overflow-hidden shrink-0 bg-[#F6F6F6]">
              <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedProduct(prod);
                }}
                className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#000000] text-white flex items-center justify-center shadow-xs"
              >
                <Plus className="w-3 h-3 stroke-[2.5]" />
              </button>
            </div>
          </div>
        ))}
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
