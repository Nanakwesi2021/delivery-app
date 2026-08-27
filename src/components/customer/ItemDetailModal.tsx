import React, { useState } from 'react';
import { Product, SizeOption, AddonOption, SelectedCartItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { X, Plus, Minus, Check } from 'lucide-react';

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
    <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end animate-fadeIn select-none">
      <div className="apple-glass-sheet rounded-t-[28px] max-h-[92%] overflow-hidden flex flex-col shadow-[0_-12px_40px_rgba(0,0,0,0.18)] border-t border-white/90 animate-slideUp">
        {/* Apple Sheet Drag Handle */}
        <div className="w-full pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 bg-black/20 rounded-full" />
        </div>

        {/* Hero Image */}
        <div className="relative h-52 w-full shrink-0 bg-black/[0.03]">
          <img
            src={product.imageUrl}
            alt={product.name}
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80';
            }}
            className="w-full h-full object-cover"
          />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 rounded-full apple-glass flex items-center justify-center text-black hover:bg-white transition-colors shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Configuration */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#0B0B0C] tracking-tight">{product.name}</h2>
              <span className="text-sm font-extrabold text-[#0B0B0C]">
                GHS {product.price.toFixed(2)}
              </span>
            </div>
            <p className="text-xs text-[#6E6E73] mt-1 leading-relaxed">{product.description}</p>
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

              <div className="space-y-1.5">
                {product.sizes.map((size) => {
                  const isSelected = selectedSize.name === size.name;
                  return (
                    <div
                      key={size.name}
                      onClick={() => setSelectedSize(size)}
                      className={`p-3 rounded-[14px] flex items-center justify-between cursor-pointer transition-all apple-press ${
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
                        <span className="text-xs font-semibold">{size.name}</span>
                      </div>
                      <span className="text-xs font-semibold">
                        {size.priceDelta > 0 ? `+GHS ${size.priceDelta.toFixed(2)}` : 'Standard'}
                      </span>
                    </div>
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
                    <div
                      key={addon.id}
                      onClick={() => toggleAddon(addon)}
                      className={`p-3 rounded-[14px] flex items-center justify-between cursor-pointer transition-all apple-press ${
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
                        <span className="text-xs font-semibold">{addon.name}</span>
                      </div>
                      <span className="text-xs font-semibold">+GHS {addon.price.toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Instructions */}
          <div className="space-y-1.5 border-t border-black/[0.05] pt-3">
            <h3 className="text-xs font-bold text-[#0B0B0C] uppercase tracking-wider">
              Special Instructions
            </h3>
            <input
              type="text"
              placeholder="e.g. No pickles, dressing on the side..."
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              className="w-full text-xs bg-black/[0.03] px-3 py-2.5 rounded-[12px] border border-black/[0.04] text-[#0B0B0C] placeholder:text-[#8E8E93] focus:outline-none focus:bg-white focus:border-black/20"
            />
          </div>
        </div>

        {/* Sticky Glass Bottom Action Bar */}
        <div className="p-4 apple-glass border-t border-black/[0.05] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 bg-black/[0.05] px-3 py-1.5 rounded-full">
            <button
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-black shadow-xs apple-press"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-bold text-[#0B0B0C] w-4 text-center">{quantity}</span>
            <button
              onClick={() => setQuantity((q) => q + 1)}
              className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-black shadow-xs apple-press"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={handleAdd}
            className="flex-1 bg-black text-white font-bold py-3.5 rounded-[16px] text-xs flex items-center justify-between px-4 shadow-[0_8px_20px_rgba(0,0,0,0.2)] apple-press"
          >
            <span>Add to Order</span>
            <span>GHS {lineTotal.toFixed(2)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
