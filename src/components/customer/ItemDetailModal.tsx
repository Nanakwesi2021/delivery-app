import React, { useEffect, useState } from 'react';
import { Product, SizeOption, AddonOption, SelectedCartItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { X, Plus, Minus, Check } from 'lucide-react';
import { sizedImage, onFoodImageError } from '../../utils/image';

interface ItemDetailModalProps {
  product: Product;
  onClose: () => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({ product, onClose }) => {
  const { addToCart } = useApp();

  const [selectedSize, setSelectedSize] = useState<SizeOption>(
    product.sizes[0] || { name: 'Regular', priceDelta: 0 }
  );
  const [selectedAddons, setSelectedAddons] = useState<AddonOption[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  const toggleAddon = (addon: AddonOption) => {
    if (selectedAddons.some((a) => a.id === addon.id)) {
      setSelectedAddons(selectedAddons.filter((a) => a.id !== addon.id));
    } else {
      setSelectedAddons([...selectedAddons, addon]);
    }
  };

  // Close on Escape (keyboard / desktop users)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const addonsTotal = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const unitPrice = product.price + selectedSize.priceDelta + addonsTotal;
  const lineTotal = unitPrice * quantity;

  const handleAdd = () => {
    const item: SelectedCartItem = {
      cartItemId: `${product.id}-${Date.now()}`,
      product,
      quantity,
      selectedSize,
      selectedAddons,
      specialInstructions: specialInstructions.trim() || undefined,
      unitPrice,
      lineTotal
    };
    addToCart(item);
    onClose();
  };

  return (
    <div
      className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end animate-fadeIn"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-detail-title"
        className="bg-white rounded-t-[28px] max-h-[92%] w-full max-w-xl mx-auto overflow-hidden flex flex-col shadow-[0_-12px_40px_rgba(0,0,0,0.18)] border-t border-white/90 animate-slideUp">
        {/* Apple Sheet Drag Handle */}
        <div className="w-full pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 bg-black/20 rounded-full" />
        </div>

        {/* Hero Image */}
        <div className="relative h-52 w-full shrink-0 bg-black/[0.03]">
          <img
            src={sizedImage(product.imageUrl, 800)}
            alt={product.name}
            decoding="async"
            onError={onFoodImageError}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 w-10 h-10 rounded-full apple-glass flex items-center justify-center text-black hover:bg-white transition-colors shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Configuration */}
        <div className="flex-1 scroll-area p-4 space-y-4 no-scrollbar">
          <div>
            <div className="flex items-center justify-between">
              <h2 id="item-detail-title" className="text-lg font-extrabold text-[#0B0B0C] tracking-tight">{product.name}</h2>
              <span className="text-sm font-extrabold text-[#0B0B0C]">
                GHS {product.price.toFixed(2)}
              </span>
            </div>
            <p className="text-[13px] text-[#6E6E73] mt-1 leading-relaxed">{product.description}</p>
          </div>

          {/* Size Selection */}
          {product.sizes.length > 0 && (
            <div className="space-y-2 border-t border-black/[0.05] pt-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0B0B0C] uppercase tracking-wider">
                  Select Size
                </h3>
                <span className="text-[10px] text-[#8E8E93]">Required</span>
              </div>

              <div className="space-y-1.5" role="radiogroup" aria-label="Size">
                {product.sizes.map((size) => {
                  const isSelected = selectedSize.name === size.name;
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      key={size.name}
                      onClick={() => setSelectedSize(size)}
                      className={`w-full min-h-[48px] p-3 rounded-[14px] flex items-center justify-between cursor-pointer transition-all apple-press ${
                        isSelected
                          ? 'bg-black text-white shadow-xs'
                          : 'bg-black/[0.03] text-black hover:bg-black/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            isSelected ? 'border-white bg-white' : 'border-[#8E8E93]'
                          }`}
                        >
                          {isSelected && <div className="w-2 h-2 rounded-full bg-black" />}
                        </div>
                        <span className="text-[13px] font-semibold">{size.name}</span>
                      </div>
                      <span className="text-xs font-semibold">
                        {size.priceDelta > 0 ? `+GHS ${size.priceDelta.toFixed(2)}` : 'Standard'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {product.addons.length > 0 && (
            <div className="space-y-2 border-t border-black/[0.05] pt-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0B0B0C] uppercase tracking-wider">
                  Extra Toppings & Add-ons
                </h3>
                <span className="text-[10px] text-[#8E8E93]">Optional</span>
              </div>

              <div className="space-y-1.5">
                {product.addons.map((addon) => {
                  const isSelected = selectedAddons.some((a) => a.id === addon.id);
                  return (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      key={addon.id}
                      onClick={() => toggleAddon(addon)}
                      className={`w-full min-h-[48px] p-3 rounded-[14px] flex items-center justify-between cursor-pointer transition-all apple-press ${
                        isSelected
                          ? 'bg-black text-white shadow-xs'
                          : 'bg-black/[0.03] text-black hover:bg-black/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-4 h-4 rounded-[4px] border flex items-center justify-center ${
                            isSelected ? 'border-white bg-white' : 'border-[#8E8E93]'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 text-black stroke-[3]" />}
                        </div>
                        <span className="text-[13px] font-semibold">{addon.name}</span>
                      </div>
                      <span className="text-xs font-semibold">+GHS {addon.price.toFixed(2)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Instructions */}
          <div className="space-y-1.5 border-t border-black/[0.05] pt-3">
            <label htmlFor="item-instructions" className="block text-xs font-bold text-[#0B0B0C] uppercase tracking-wider">
              Special Instructions
            </label>
            <input
              id="item-instructions"
              type="text"
              enterKeyHint="done"
              maxLength={140}
              placeholder="e.g. No pickles, dressing on the side..."
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              className="w-full text-xs bg-black/[0.03] px-3 py-2.5 rounded-[12px] border border-black/[0.04] text-[#0B0B0C] placeholder:text-[#8E8E93] focus:outline-none focus:bg-white focus:border-black/20"
            />
          </div>
        </div>

        {/* Sticky Glass Bottom Action Bar */}
        <div className="px-4 pt-4 pb-safe-4 bg-white border-t border-black/[0.05] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 bg-black/[0.05] px-1.5 py-1.5 rounded-full">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-9 h-9 disabled:opacity-40 rounded-full bg-white flex items-center justify-center text-black shadow-xs apple-press"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-sm font-bold text-[#0B0B0C] w-5 text-center" aria-live="polite" aria-label={`Quantity ${quantity}`}>{quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={quantity >= 20}
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="w-9 h-9 disabled:opacity-40 rounded-full bg-white flex items-center justify-center text-black shadow-xs apple-press"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="flex-1 min-w-0 bg-black text-white font-bold py-3.5 rounded-[16px] text-sm flex items-center justify-between px-4 shadow-[0_8px_20px_rgba(0,0,0,0.2)] apple-press"
          >
            <span>Add to Order</span>
            <span>GHS {lineTotal.toFixed(2)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
