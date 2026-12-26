import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Briefcase, ChevronDown, House, Loader2, MapPin, Moon, SlidersHorizontal, TicketPercent } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useT } from '../../i18n';
import { Product } from '../../types';
import { onFoodImageError, sizedImage } from '../../utils/image';
import type { AccountView } from './account/types';
import { Button, Sheet, Toggle } from './account/ui';
import { BagArt, BowlArt, TileArt } from './Art';
import { DishRow, HeartButton, useFavourites } from './DishRow';
import { ItemDetailModal } from './ItemDetailModal';
import { LocationSelectorModal } from './LocationSelectorModal';

interface HomeScreenProps {
  onOpenCart: () => void;
  onOpenTracking: () => void;
  onOpenProfile: (view: AccountView) => void;
}

interface Browse {
  category: string;
  sort: 'menu' | 'low' | 'high';
  maxPrice: number | null;
  favourites: boolean;
}
const EVERYTHING: Browse = { category: 'All', sort: 'menu', maxPrice: null, favourites: false };

const TILE_COLOURS: Record<string, string> = {
  burgers: 'bg-[#FFF3E0]',
  wraps: 'bg-[#EFEFFF]',
  sides: 'bg-[#FFF9DF]',
  drinks: 'bg-[#EAF5FF]',
  smoothies: 'bg-[#FFEDF3]'
};

const Tile: React.FC<{ label: string; art: string; colour: string; isNew?: boolean; span?: string; onClick: () => void }> = ({ label, art, colour, isNew, span = '', onClick }) => {
  const t = useT();
  return (
    <button type="button" onClick={onClick} className={`relative h-[104px] rounded-[14px] ${colour} ${span} flex flex-col items-center justify-end pb-3 gap-2 apple-press`}>
      <TileArt kind={art} className="h-[50px]" />
      <span className="max-w-full px-2 truncate text-[14px] font-medium text-black leading-tight">{t(label)}</span>
      {isNew && (
        <span className="absolute -top-1 -left-1.5 -rotate-[20deg] px-2 py-0.5 rounded-full bg-[#0B7A4B] text-white text-[11px] font-semibold leading-tight flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-white" aria-hidden />
          New
        </span>
      )}
    </button>
  );
};

/** Last tile fills whatever is left of its row of three. */
const lastSpan = (tiles: number) => ['', 'col-span-3', 'col-span-2'][tiles % 3];

export const HomeScreen: React.FC<HomeScreenProps> = ({ onOpenCart, onOpenTracking, onOpenProfile }) => {
  const {
    products,
    user,
    cartCount,
    cartSubtotal,
    activeOrder,
    isDemo,
    authStatus,
    requestSignIn,
    menuStatus,
    reloadMenu,
    storeConfig,
    orderFor,
    setOrderFor,
    groupTask,
    setGroupTask
  } = useApp();
  const t = useT();
  const { ids: favourites } = useFavourites();
  // Null: the home page. Otherwise a list of dishes, by category or filter.
  const [browse, setBrowse] = useState<Browse | null>(null);
  const [filtering, setFiltering] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showLocationModal, setShowLocationModal] = useState(false);

  const menu = products.filter((p) => p.isAvailable);
  const categories = [...new Set(menu.map((p) => p.category))];
  const kitchenClosed = !isDemo && storeConfig?.kitchenOpen === false;
  const featured = [...menu].sort((a, b) => b.orderCount - a.orderCount || b.rating - a.rating).slice(0, 6);

  const matching = (b: Browse) => {
    const list = menu.filter(
      (p) => (b.category === 'All' || p.category === b.category) && (b.maxPrice === null || p.price <= b.maxPrice) && (!b.favourites || favourites.includes(p.id))
    );
    return b.sort === 'menu' ? list : list.sort((x, y) => (b.sort === 'low' ? x.price - y.price : y.price - x.price));
  };

  const openAccount = (view: AccountView) => (isDemo || authStatus === 'signedIn' ? onOpenProfile(view) : requestSignIn());

  const place = user.savedAddresses.find((a) => a.address === user.defaultAddress);
  const placeLabel = place?.label || (user.defaultAddress ? 'Delivering to' : 'Where to?');
  const PlaceIcon = /home/i.test(placeLabel) ? House : /work|office/i.test(placeLabel) ? Briefcase : MapPin;
  const tracking = activeOrder && !['delivered', 'declined'].includes(activeOrder.status) ? activeOrder : null;

  const notices = (
    <>
      {tracking && (
        <button type="button" onClick={onOpenTracking} className="w-full min-h-[56px] px-4 rounded-[14px] bg-[#E3F4EB] flex items-center justify-between gap-3 text-left apple-press">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-forest">Your order is in progress</span>
            <span className="block text-[13px] text-[#3A3A3C]">{tracking.orderNumber}</span>
          </span>
          <span className="flex items-center gap-1 text-[14px] font-semibold text-forest shrink-0">
            Track <ArrowRight className="w-4 h-4" aria-hidden />
          </span>
        </button>
      )}
      {groupTask?.step === 'adding' && <Doing title="Choosing for the group" name={groupTask.name} onCancel={() => setGroupTask(null)} />}
      {orderFor && <Doing title="Ordering for" name={orderFor.label} onCancel={() => setOrderFor(null)} />}
      {kitchenClosed && (
        <div role="status" className="rounded-[14px] bg-[#FFF6D9] p-4 flex items-start gap-3">
          <Moon className="w-5 h-5 shrink-0 mt-0.5 text-[#7A5200]" aria-hidden />
          <div>
            <p className="text-[15px] font-semibold text-black">The kitchen is closed right now</p>
            <p className="text-[13px] text-[#3A3A3C] mt-0.5">Have a look at the menu. Ordering opens again when the kitchen does.</p>
          </div>
        </div>
      )}
    </>
  );

  const menuState =
    menuStatus === 'loading' && !products.length ? (
      <div role="status" className="py-12 flex flex-col items-center gap-3 text-[#6E6E73]">
        <Loader2 className="w-6 h-6 animate-spin" aria-hidden />
        <p className="text-[14px] font-medium">Loading the menu…</p>
      </div>
    ) : menuStatus === 'error' && !products.length ? (
      <div role="alert" className="py-12 text-center space-y-3">
        <p className="text-[14px] font-medium text-[#6E6E73]">We couldn’t load the menu. Check your connection.</p>
        <button type="button" onClick={reloadMenu} className="px-5 min-h-[44px] rounded-full bg-forest text-white text-[14px] font-semibold apple-press">
          Try again
        </button>
      </div>
    ) : null;

  const filterButton = (
    <button type="button" onClick={() => setFiltering(true)} className="shrink-0 min-h-[44px] px-4 rounded-full bg-forest text-white text-[15px] font-medium flex items-center gap-2 apple-press">
      {t('Filter')} <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden />
    </button>
  );

  return (
    <div className="relative flex-1 flex flex-col bg-white overflow-hidden">
      {browse ? (
        <DishList
          browse={browse}
          dishes={matching(browse)}
          categories={categories}
          filterButton={filterButton}
          notices={notices}
          menuState={menuState}
          onChange={setBrowse}
          onBack={() => setBrowse(null)}
          onOpen={setSelectedProduct}
        />
      ) : (
        <>
          <header className="shrink-0 px-4 pt-4 pb-3 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowLocationModal(true)}
              aria-label={`${placeLabel}: ${user.defaultAddress || 'no address yet'}. Change delivery address`}
              className="flex-1 min-w-0 min-h-[44px] text-left apple-press"
            >
              <span className="flex items-center gap-1.5 text-[17px] font-semibold text-[#2563B8]">
                <PlaceIcon className="w-5 h-5 shrink-0" aria-hidden />
                <span className="truncate">{placeLabel}</span>
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden />
              </span>
              <span className="block truncate text-[14px] text-[#6E6E73]">{user.defaultAddress || 'Set your delivery address'}</span>
            </button>
            <button
              type="button"
              onClick={() => openAccount('vouchers')}
              aria-label="Vouchers"
              className="w-11 h-11 shrink-0 rounded-full bg-[#FFF3CC] text-[#7A5200] flex items-center justify-center apple-press"
            >
              <TicketPercent className="w-5 h-5" aria-hidden />
            </button>
            {filterButton}
          </header>

          <div className="flex-1 scroll-area no-scrollbar">
            <div className="px-4 pt-2 pb-6 space-y-5">
              {notices}

              <button type="button" onClick={() => openAccount('vouchers')} className="relative w-full h-[84px] rounded-[10px] bg-[#6B1238] overflow-hidden text-left apple-press">
                <span className="absolute inset-y-0 left-4 w-[56%] flex flex-col justify-center items-start gap-1.5">
                  <span className="text-[16px] font-semibold text-white leading-[1.15]">A little something off your next meal</span>
                  <span className="px-2 py-0.5 rounded-full bg-sun text-black text-[13px] font-bold leading-tight">Up to GHS 15 off</span>
                </span>
                <BagArt className="absolute right-0 bottom-0 h-full max-[359px]:h-[58px]" />
              </button>

              <div className="grid grid-cols-3 gap-x-3 gap-y-3">
                {categories.map((c) => (
                  <Tile key={c} label={c} art={c} colour={TILE_COLOURS[c.toLowerCase()] || 'bg-[#EAF6EF]'} onClick={() => setBrowse({ ...EVERYTHING, category: c })} />
                ))}
                <Tile label="Vouchers" art="vouchers" colour="bg-[#FFEDE5]" isNew onClick={() => openAccount('vouchers')} />
                <Tile label="Group order" art="group" colour="bg-[#F6F3DF]" isNew span={lastSpan(categories.length + 2)} onClick={() => openAccount('group_checkout')} />
              </div>

              <button type="button" onClick={() => setBrowse(EVERYTHING)} className="relative w-full h-[84px] rounded-[10px] bg-forest overflow-hidden text-left apple-press">
                <span className="absolute inset-y-0 left-4 flex flex-col justify-center text-[16px] font-semibold text-white leading-[1.2]">
                  <span>Cooked fresh</span>
                  <span className="text-sun">in our kitchen</span>
                  <span>for you</span>
                </span>
                <BowlArt className="max-[359px]:hidden absolute right-[72px] top-1 h-[96px]" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-full bg-sun text-black text-[13px] font-bold">Order now</span>
              </button>
            </div>

            <div className="h-2 bg-[#F4F4F5]" />

            {featured.length > 0 && (
              <section className="pt-6 pb-2">
                <h2 className="px-4 text-[20px] font-semibold text-black">{t('Featured')}</h2>
                <ul className="mt-3 px-4 pb-3 flex gap-4 overflow-x-auto no-scrollbar snap-x scroll-px-4">
                  {featured.map((p, i) => (
                    <li key={p.id} className="w-[72%] max-w-[300px] shrink-0 snap-start">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(p)}
                        aria-label={`${p.name}, GHS ${p.price.toFixed(2)}. Customize and add to order`}
                        className="block w-full apple-press"
                      >
                        <img
                          src={sizedImage(p.imageUrl, 640)}
                          alt=""
                          loading={i < 2 ? 'eager' : 'lazy'}
                          decoding="async"
                          onError={onFoodImageError}
                          className="w-full aspect-[1.95] rounded-[12px] object-cover bg-black/[0.04]"
                        />
                      </button>
                      <div className="mt-1.5 flex items-start justify-between gap-2">
                        <div className="min-w-0 pt-1" aria-hidden>
                          <p className="truncate text-[16px] font-semibold text-black">{p.name}</p>
                          <p className="text-[14px] text-[#6E6E73]">GHS {p.price.toFixed(2)}</p>
                        </div>
                        <HeartButton product={p} className="-mr-2" />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="px-4 pt-4 pb-6">
              {menu.length > 0 && <h2 className="text-[20px] font-semibold text-black">{t('Full menu')}</h2>}
              <ul className="divide-y divide-black/[0.06]">
                {menu.map((p) => (
                  <DishRow key={p.id} product={p} onOpen={() => setSelectedProduct(p)} />
                ))}
              </ul>
              {menuState}
            </section>
          </div>
        </>
      )}

      {cartCount > 0 && (
        <div className="px-4 py-2 bg-white">
          <button type="button" onClick={onOpenCart} className="w-full min-h-[54px] px-5 rounded-full bg-forest text-white text-[15px] font-semibold flex items-center justify-between apple-press">
            <span className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[13px]">
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </span>
              View Order
            </span>
            <span className="flex items-center gap-1.5">
              GHS {cartSubtotal.toFixed(2)} <ArrowRight className="w-4 h-4" aria-hidden />
            </span>
          </button>
        </div>
      )}

      {filtering && (
        <FilterSheet
          start={browse || EVERYTHING}
          categories={categories}
          count={(b) => matching(b).length}
          onClose={() => setFiltering(false)}
          onApply={(b) => {
            setBrowse(b);
            setFiltering(false);
          }}
        />
      )}
      {selectedProduct && <ItemDetailModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />}
      {showLocationModal && <LocationSelectorModal onClose={() => setShowLocationModal(false)} />}
    </div>
  );
};

const Doing: React.FC<{ title: string; name: string; onCancel: () => void }> = ({ title, name, onCancel }) => (
  <div role="status" className="rounded-[14px] bg-forest text-white px-4 py-3 flex items-center justify-between gap-3">
    <span className="min-w-0">
      <span className="block text-[13px] text-white/80">{title}</span>
      <span className="block text-[15px] font-semibold truncate">{name}</span>
    </span>
    <button type="button" onClick={onCancel} className="px-3.5 min-h-[40px] rounded-full bg-white/15 text-[13px] font-semibold shrink-0">
      Cancel
    </button>
  </div>
);

const Chip: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={`shrink-0 px-4 min-h-[40px] rounded-full text-[14px] font-medium whitespace-nowrap apple-press ${on ? 'bg-forest text-white' : 'bg-[#F4F4F5] text-black'}`}
  >
    {children}
  </button>
);

const DishList: React.FC<{
  browse: Browse;
  dishes: Product[];
  categories: string[];
  filterButton: React.ReactNode;
  notices: React.ReactNode;
  menuState: React.ReactNode;
  onChange: (b: Browse) => void;
  onBack: () => void;
  onOpen: (p: Product) => void;
}> = ({ browse, dishes, categories, filterButton, notices, menuState, onChange, onBack, onOpen }) => {
  // Keep the chosen category in view when it is far along the row.
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chips.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [browse.category]);
  return (
  <>
    <header className="shrink-0 px-4 pt-4 pb-3 flex items-center gap-2">
      <button type="button" onClick={onBack} aria-label="Back to home" className="-ml-2 w-11 h-11 rounded-full flex items-center justify-center apple-press">
        <ArrowLeft className="w-5 h-5" strokeWidth={2.5} aria-hidden />
      </button>
      <h1 className="flex-1 min-w-0 truncate text-[20px] font-semibold text-black">{browse.favourites ? 'Favourites' : browse.category === 'All' ? 'All dishes' : browse.category}</h1>
      {filterButton}
    </header>
    <div ref={chips} role="group" aria-label="Menu categories" className="shrink-0 px-4 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
      {['All', ...categories].map((c) => (
        <Chip key={c} on={browse.category === c} onClick={() => onChange({ ...browse, category: c })}>
          {c}
        </Chip>
      ))}
    </div>
    <div className="flex-1 scroll-area no-scrollbar px-4 pb-6">
      <div className="space-y-3">{notices}</div>
      <ul className="divide-y divide-black/[0.06]">
        {dishes.map((p, i) => (
          <DishRow key={p.id} product={p} eager={i < 4} onOpen={() => onOpen(p)} />
        ))}
      </ul>
      {menuState ||
        (!dishes.length && (
          <div className="py-14 text-center space-y-3">
            <p className="text-[15px] font-medium text-black">
              {browse.favourites ? 'No favourites here yet. Tap the heart on a dish to keep it.' : 'No dishes match these filters.'}
            </p>
            <button type="button" onClick={() => onChange(EVERYTHING)} className="px-5 min-h-[44px] rounded-full bg-forest text-white text-[14px] font-semibold apple-press">
              Show full menu
            </button>
          </div>
        ))}
    </div>
  </>
  );
};

const PRICES = [20, 30, 40, 50];

const FilterSheet: React.FC<{
  start: Browse;
  categories: string[];
  count: (b: Browse) => number;
  onClose: () => void;
  onApply: (b: Browse) => void;
}> = ({ start, categories, count, onClose, onApply }) => {
  const [b, setB] = useState(start);
  const n = count(b);
  const heading = 'text-[15px] font-semibold text-black mb-2.5';
  return (
    <Sheet
      title="Filter"
      onClose={onClose}
      footer={
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button variant="secondary" className="!px-6" onClick={() => setB(EVERYTHING)}>
            Clear
          </Button>
          <Button onClick={() => onApply(b)}>{n === 1 ? 'Show 1 dish' : `Show ${n} dishes`}</Button>
        </div>
      }
    >
      <div>
        <h4 className={heading}>Kind of food</h4>
        <div className="flex flex-wrap gap-2">
          {['All', ...categories].map((c) => (
            <Chip key={c} on={b.category === c} onClick={() => setB({ ...b, category: c })}>
              {c}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <h4 className={heading}>Price</h4>
        <div className="flex flex-wrap gap-2">
          <Chip on={b.maxPrice === null} onClick={() => setB({ ...b, maxPrice: null })}>
            Any
          </Chip>
          {PRICES.map((p) => (
            <Chip key={p} on={b.maxPrice === p} onClick={() => setB({ ...b, maxPrice: p })}>
              Up to GHS {p}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <h4 className={heading}>Sort by</h4>
        <div className="flex flex-wrap gap-2">
          {([['menu', 'Menu order'], ['low', 'Lowest price'], ['high', 'Highest price']] as const).map(([id, label]) => (
            <Chip key={id} on={b.sort === id} onClick={() => setB({ ...b, sort: id })}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <div className="min-h-[48px] flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold text-black">Only my favourites</span>
        <Toggle label="Only my favourites" checked={b.favourites} onChange={(v) => setB({ ...b, favourites: v })} />
      </div>
    </Sheet>
  );
};
