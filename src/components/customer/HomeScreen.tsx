import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { CATEGORIES } from '../../data/mockData';
import { ItemDetailModal } from './ItemDetailModal';
import { LocationSelectorModal } from './LocationSelectorModal';
import { Search, ChevronDown, Plus, ShoppingBag, ArrowRight } from 'lucide-react';

interface HomeScreenProps {
  onOpenCart: () => void;
  onOpenTracking: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onOpenCart, onOpenTracking }) => {
  const {
    products,
    user,
    cartCount,
    cartSubtotal,
    activeOrder
  } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showLocationModal, setShowLocationModal] = useState<boolean>(false);

  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesQuery =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery && p.isAvailable;
  });

  // Helper to format short clean address for top bar
  const getShortAddress = (addr: string) => {
    if (!addr) return 'Oxford St, Osu';
    const parts = addr.split(',').map((s) => s.trim());
    if (parts.length >= 2) {
      return `${parts[0].replace(/^House \d+,?\s*/i, '')}, ${parts[1]}`;
    }
    return parts[0] || 'Oxford St, Osu';
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FBFBFC] overflow-hidden relative select-none">
      {/* Apple Glass Frosted Header */}
      <div className="px-4 pt-3 pb-2.5 apple-glass border-b border-black/[0.04] shrink-0 space-y-2.5 z-20">
        <div className="flex items-center justify-between gap-3">
          {/* Location Selector */}
          <button
            onClick={() => setShowLocationModal(true)}
            className="flex flex-col text-left group min-w-0 flex-1 hover:opacity-80 transition-opacity apple-press"
          >
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-[#8E8E93] uppercase tracking-wider">
                Delivering to
              </span>
              <ChevronDown className="w-3 h-3 text-[#8E8E93] group-hover:translate-y-0.5 transition-transform" />
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#34C759] shrink-0" />
              <span className="text-xs font-black text-[#0B0B0C] tracking-tight truncate">
                {getShortAddress(user.defaultAddress)}
              </span>
            </div>
          </button>

          {/* Right Actions: Live Order & Cart */}
          <div className="flex items-center gap-2 shrink-0">
            {activeOrder && activeOrder.status !== 'delivered' && (
              <button
                onClick={onOpenTracking}
                className="bg-black text-white text-[11px] font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm apple-press whitespace-nowrap shrink-0 border border-white/10"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] animate-pulse" />
                <span>Track Order</span>
              </button>
            )}

            <button
              onClick={onOpenCart}
              className="relative p-2 rounded-full bg-black/[0.04] hover:bg-black/[0.08] text-black transition-colors apple-press shrink-0"
              title="View Cart"
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-black text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-white shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Apple Style Search Field */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#8E8E93]" />
          <input
            type="text"
            placeholder="Search freshly made dishes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-[12px] bg-black/[0.04] border border-black/[0.03] text-xs font-medium placeholder:text-[#8E8E93] text-black focus:outline-none focus:bg-white focus:border-black/20 focus:ring-2 focus:ring-black/5 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2 text-[11px] font-semibold text-[#8E8E93] hover:text-black"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Category Pills Bar */}
      <div className="px-4 py-2 bg-transparent shrink-0 overflow-x-auto no-scrollbar flex items-center gap-2 z-10">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 apple-press ${
              selectedCategory === cat
                ? 'bg-black text-white shadow-xs'
                : 'bg-white/80 backdrop-blur-md text-[#6E6E73] border border-black/[0.04] hover:bg-white hover:text-black'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Scrollable Food Menu Items List */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3 no-scrollbar">
        {/* Apple Editorial Feature Hero Banner */}
        <div className="relative rounded-[24px] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.12)] border border-black/[0.06] bg-black group select-none">
          {/* High-Resolution Background Photography */}
          <div className="relative h-48 w-full overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80"
              alt="FreshBite Artisanal Burgers & Bowls"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            {/* Deep Multi-Layer Scrim for Flawless Text Legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0C] via-[#0B0B0C]/65 to-black/20" />

            {/* Top Floating Glass Badges */}
            <div className="absolute top-3 inset-x-3.5 flex items-center justify-between z-10">
              <span className="bg-[#34C759] text-black text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                Ghost Kitchen • Osu
              </span>
              <div className="bg-black/50 backdrop-blur-xl border border-white/20 text-white text-[10px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] animate-pulse" />
                <span>20–30 min delivery</span>
              </div>
            </div>

            {/* Bottom Content Area */}
            <div className="absolute bottom-3 inset-x-3.5 z-10 space-y-1.5">
              <div>
                <h3 className="text-[15px] font-black text-white tracking-tight leading-tight drop-shadow-xs">
                  Artisanal Smash Burgers & Craft Bowls
                </h3>
                <p className="text-[11px] text-white/80 font-normal leading-tight mt-0.5">
                  Made fresh to order with local ingredients & sealed in warm thermal bags.
                </p>
              </div>

              {/* Promo Banner Strip */}
              <div className="flex items-center justify-between bg-white/10 backdrop-blur-xl border border-white/20 p-2 rounded-[14px] shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-white/70 font-medium">Promo code:</span>
                  <span className="text-xs font-mono font-black text-white bg-black/40 px-2 py-0.5 rounded-[6px] border border-white/10">
                    OSUFIRST
                  </span>
                </div>
                <span className="text-[11px] font-black text-[#34C759] tracking-tight">
                  GHS 15 OFF
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Product Cards Grid / List */}
        <div className="space-y-2.5">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              onClick={() => setSelectedProduct(product)}
              className="apple-glass-card rounded-[20px] p-3 flex gap-3 cursor-pointer hover:border-black/10 transition-all duration-200 apple-press group"
            >
              {/* Product Image */}
              <div className="relative w-24 h-24 rounded-[14px] overflow-hidden bg-black/[0.03] shrink-0 border border-black/[0.04]">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80';
                  }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              {/* Product Info */}
              <div className="flex-1 flex flex-col justify-between min-w-0">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[#0B0B0C] truncate tracking-tight">
                      {product.name}
                    </h4>
                  </div>
                  <p className="text-[11px] text-[#6E6E73] line-clamp-2 leading-relaxed">
                    {product.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-extrabold text-[#0B0B0C]">
                    GHS {product.price.toFixed(2)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedProduct(product);
                    }}
                    className="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center shadow-xs group-hover:bg-neutral-800 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {filteredProducts.length === 0 && (
            <div className="py-12 text-center text-[#8E8E93] space-y-2">
              <p className="text-xs font-semibold">No dishes found in this category.</p>
            </div>
          )}
        </div>
      </div>

      {/* Floating Cart Bar (When Cart Has Items) */}
      {cartCount > 0 && (
        <div className="px-4 pb-2 z-20">
          <button
            onClick={onOpenCart}
            className="w-full bg-black text-white p-3 rounded-[18px] shadow-[0_12px_32px_rgba(0,0,0,0.25)] flex items-center justify-between font-bold text-xs apple-press border border-white/10"
          >
            <div className="flex items-center gap-2">
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px]">
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </span>
              <span>View Order</span>
            </div>
            <div className="flex items-center gap-1">
              <span>GHS {cartSubtotal.toFixed(2)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>
        </div>
      )}

      {/* Item Detail Customization Modal */}
      {selectedProduct && (
        <ItemDetailModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}

      {/* Location Selector Modal */}
      {showLocationModal && (
        <LocationSelectorModal onClose={() => setShowLocationModal(false)} />
      )}
    </div>
  );
};
