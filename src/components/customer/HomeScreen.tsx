import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { CATEGORIES } from '../../data/mockData';
import { ItemDetailModal } from './ItemDetailModal';
import { LocationSelectorModal } from './LocationSelectorModal';
import { Search, ChevronDown, Plus, ShoppingBag, ArrowRight, X, Loader2, Moon } from 'lucide-react';
import { sizedImage, onFoodImageError } from '../../utils/image';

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
    activeOrder,
    isDemo,
    menuStatus,
    reloadMenu,
    storeConfig,
    orderFor,
    setOrderFor
  } = useApp();

  // Demo uses the fixed design categories; live builds them from whatever the kitchen sells.
  const categories: string[] = isDemo
    ? [...CATEGORIES]
    : ['All', ...Array.from(new Set(products.filter((p) => p.isAvailable).map((p) => p.category)))];
  const kitchenClosed = !isDemo && storeConfig?.kitchenOpen === false;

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
    if (!addr) return isDemo ? 'Oxford St, Osu' : 'Set delivery address';
    const parts = addr
      .split(',')
      .map((s) => s.trim())
      // Drop "House 14" / "Hse 3" style prefixes so the street + area shows
      .filter((p) => p && !/^(house|hse|plot|apt|flat|no\.?)\s*\d+[a-z]?$/i.test(p));
    return parts.slice(0, 2).join(', ') || 'Oxford St, Osu';
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FBFBFC] overflow-hidden">
      {/* Apple Glass Frosted Header */}
      <div className="px-4 pt-3 pb-2.5 apple-glass border-b border-black/[0.04] shrink-0 space-y-2.5 z-20">
        <div className="flex items-center justify-between gap-3">
          {/* Location Selector */}
          <button
            type="button"
            onClick={() => setShowLocationModal(true)}
            aria-label={`Delivering to ${getShortAddress(user.defaultAddress)}. Change delivery address`}
            className="flex flex-col text-left group min-w-0 flex-1 min-h-[44px] justify-center hover:opacity-80 transition-opacity apple-press"
          >
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-[#8E8E93] uppercase tracking-wider">
                Delivering to
              </span>
              <ChevronDown className="w-3 h-3 text-[#8E8E93] group-hover:translate-y-0.5 transition-transform" />
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#34C759] shrink-0" />
              <span className="text-sm font-black text-[#0B0B0C] tracking-tight truncate">
                {getShortAddress(user.defaultAddress)}
              </span>
            </div>
          </button>

          {/* Right Actions: Live Order & Cart */}
          <div className="flex items-center gap-2 shrink-0">
            {activeOrder && !['delivered', 'declined'].includes(activeOrder.status) && (
              <button
                type="button"
                onClick={onOpenTracking}
                className="bg-black text-white text-xs font-bold px-3 min-h-[40px] rounded-full flex items-center gap-1.5 shadow-sm apple-press whitespace-nowrap shrink-0 border border-white/10"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] animate-pulse" />
                <span>Track Order</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={cartCount > 0 ? `View cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : 'View cart'}
              className="relative w-10 h-10 flex items-center justify-center rounded-full bg-black/[0.04] hover:bg-black/[0.08] text-black transition-colors apple-press shrink-0"
            >
              <ShoppingBag className="w-[18px] h-[18px]" aria-hidden />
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
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8E93] pointer-events-none" aria-hidden />
          <input
            type="search"
            enterKeyHint="search"
            aria-label="Search dishes"
            autoComplete="off"
            placeholder="Search freshly made dishes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-10 py-2.5 rounded-[12px] bg-black/[0.04] border border-black/[0.03] text-sm font-medium [&::-webkit-search-cancel-button]:hidden placeholder:text-[#8E8E93] text-black focus:outline-none focus:bg-white focus:border-black/20 focus:ring-2 focus:ring-black/5 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#8E8E93] hover:text-black"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          )}
        </div>
      </div>

      {/* Category Pills Bar */}
      <div
        role="group"
        aria-label="Menu categories"
        className="px-4 py-2 bg-transparent shrink-0 overflow-x-auto no-scrollbar flex items-center gap-2 z-10 snap-x scroll-px-4"
      >
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={selectedCategory === cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 min-h-[36px] snap-start rounded-full text-[13px] font-semibold whitespace-nowrap transition-all duration-200 apple-press ${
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
      <div className="flex-1 scroll-area px-4 pb-4 space-y-3 no-scrollbar">
        {orderFor && (
          <div role="status" className="flex items-center justify-between gap-3 rounded-[18px] bg-black text-white px-4 py-3">
            <span className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-white/60">Ordering for</span>
              <span className="block text-sm font-extrabold truncate">{orderFor.label}</span>
            </span>
            <button
              type="button"
              onClick={() => setOrderFor(null)}
              className="px-3 min-h-[36px] rounded-full bg-white/15 text-xs font-bold shrink-0"
            >
              Cancel
            </button>
          </div>
        )}
        {kitchenClosed && (
          <div role="status" className="flex items-start gap-3 rounded-[18px] bg-[#1C1C1E] text-white p-4">
            <Moon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden />
            <div>
              <p className="text-sm font-bold">The kitchen is closed right now</p>
              <p className="text-xs text-white/70 mt-0.5">Have a look at the menu. Ordering opens again when the kitchen does.</p>
            </div>
          </div>
        )}
        {/* Apple Editorial Feature Hero Banner */}
        <div className="relative rounded-[24px] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.12)] border border-black/[0.06] bg-black group select-none">
          {/* High-Resolution Background Photography */}
          <div className="relative h-48 w-full overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=70"
              alt=""
              width={800}
              height={384}
              {...{ fetchpriority: 'high' }} /* React 18 has no camelCase prop for this yet */
              decoding="async"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            {/* Deep Multi-Layer Scrim for Flawless Text Legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0C] via-[#0B0B0C]/65 to-black/20" />

            {/* Top Floating Glass Badges */}
            <div className="absolute top-3 inset-x-3.5 flex items-center justify-between z-10">
              <span className="bg-[#34C759] text-black text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm whitespace-nowrap">
                Ghost Kitchen • Osu
              </span>
              <div className="bg-black/50 backdrop-blur-xl border border-white/20 text-white text-[10px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-sm whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] animate-pulse" />
                <span>20–30 min delivery</span>
              </div>
            </div>

            {/* Bottom Content Area */}
            <div className="absolute bottom-3 inset-x-3.5 z-10 space-y-1.5">
              <div>
                <h2 className="text-[17px] font-black text-white tracking-tight leading-tight drop-shadow-xs">
                  Artisanal Smash Burgers & Craft Bowls
                </h2>
                <p className="text-xs text-white/80 font-normal leading-tight mt-0.5">
                  Made fresh to order with local ingredients & sealed in warm thermal bags.
                </p>
              </div>

              {/* Promo Banner Strip */}
              <div className="flex items-center justify-between bg-white/10 backdrop-blur-xl border border-white/20 p-2 rounded-[14px] shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-white/70 font-medium">Promo code:</span>
                  <span className="text-xs font-mono font-black text-white bg-black/40 px-2 py-0.5 rounded-[6px] border border-white/10 select-all">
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
        <div>
        <h2 className="sr-only">Menu</h2>
        <ul className="space-y-2.5">
          {filteredProducts.map((product, index) => (
            <li key={product.id}>
              <button
                type="button"
                onClick={() => setSelectedProduct(product)}
                aria-label={`${product.name}, GHS ${product.price.toFixed(2)}. Customize and add to order`}
                className="w-full text-left apple-glass-card rounded-[20px] p-3 flex gap-3 cursor-pointer hover:border-black/10 transition-all duration-200 apple-press group"
              >
                {/* Product Image */}
                <div className="relative w-24 h-24 rounded-[14px] overflow-hidden bg-black/[0.03] shrink-0 border border-black/[0.04]">
                  <img
                    src={sizedImage(product.imageUrl, 200)}
                    alt=""
                    width={96}
                    height={96}
                    loading={index < 3 ? 'eager' : 'lazy'}
                    decoding="async"
                    onError={onFoodImageError}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>

                {/* Product Info */}
                <div className="flex-1 flex flex-col justify-between min-w-0" aria-hidden>
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-bold text-[#0B0B0C] truncate tracking-tight">
                      {product.name}
                    </h3>
                    <p className="text-xs text-[#6E6E73] line-clamp-2 leading-relaxed">
                      {product.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-extrabold text-[#0B0B0C]">
                      GHS {product.price.toFixed(2)}
                    </span>
                    <span className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center shadow-xs group-hover:bg-neutral-800 transition-colors">
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                    </span>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>

          {menuStatus === 'loading' && products.length === 0 && (
            <div role="status" className="py-12 flex flex-col items-center gap-3 text-[#6E6E73]">
              <Loader2 className="w-6 h-6 animate-spin" aria-hidden />
              <p className="text-sm font-semibold">Loading the menu…</p>
            </div>
          )}

          {menuStatus === 'error' && products.length === 0 && (
            <div role="alert" className="py-12 text-center text-[#6E6E73] space-y-3">
              <p className="text-sm font-semibold">We couldn’t load the menu. Check your connection.</p>
              <button
                type="button"
                onClick={reloadMenu}
                className="px-4 min-h-[40px] rounded-full bg-black text-white text-xs font-bold apple-press"
              >
                Try again
              </button>
            </div>
          )}

          {menuStatus === 'ready' && filteredProducts.length === 0 && (
            <div className="py-12 text-center text-[#6E6E73] space-y-3">
              <p className="text-sm font-semibold">
                {searchQuery ? `No dishes match “${searchQuery}”.` : 'No dishes in this category right now.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="px-4 min-h-[40px] rounded-full bg-black text-white text-xs font-bold apple-press"
              >
                Show full menu
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Cart Bar (When Cart Has Items) */}
      {cartCount > 0 && (
        <div className="px-4 pb-2 z-20">
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full bg-black text-white p-3.5 rounded-[18px] text-sm shadow-[0_12px_32px_rgba(0,0,0,0.25)] flex items-center justify-between font-bold apple-press border border-white/10"
          >
            <div className="flex items-center gap-2">
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-[11px]">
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
