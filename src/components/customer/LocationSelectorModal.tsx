import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { LiveLocationPicker } from './LiveLocationPicker';
import {
  X,
  Search,
  Navigation,
  MapPin,
  Home,
  Briefcase,
  Plus,
  Check,
  Building,
  Sparkles
} from 'lucide-react';

interface LocationSelectorModalProps {
  onClose: () => void;
  /** Live only: choose a pin for one order without changing the saved address. */
  onPicked?: (p: { address: string; location: { lat: number; lng: number } }) => void;
  initial?: { address?: string; location?: { lat: number; lng: number } | null };
}

const POPULAR_ACCRA_AREAS = [
  {
    title: 'Oxford Street, Osu',
    subtitle: 'Osu Commercial District, Accra',
    area: 'Osu',
    distance: '0.4 km away'
  },
  {
    title: 'Stanbic Heights, Airport City',
    subtitle: 'North Airport Road, Accra',
    area: 'Airport City',
    distance: '3.2 km away'
  },
  {
    title: '8 Cantonments Crescent',
    subtitle: 'Near US Embassy, Cantonments, Accra',
    area: 'Cantonments',
    distance: '2.1 km away'
  },
  {
    title: 'A&C Mall, East Legon',
    subtitle: 'Lagos Avenue, East Legon, Accra',
    area: 'East Legon',
    distance: '6.5 km away'
  },
  {
    title: 'Labone Coffee Road',
    subtitle: 'Near Bistro 22, Labone, Accra',
    area: 'Labone',
    distance: '1.5 km away'
  },
  {
    title: 'Danquah Circle',
    subtitle: 'Ring Road East, Osu, Accra',
    area: 'Osu',
    distance: '0.8 km away'
  }
];

/** Live: real OpenStreetMap picker. Demo: the scripted investor picker below. */
export const LocationSelectorModal: React.FC<LocationSelectorModalProps> = ({ onClose, onPicked, initial }) => {
  const { isDemo } = useApp();
  return isDemo ? <DemoLocationSelector onClose={onClose} /> : <LiveLocationPicker onClose={onClose} onPicked={onPicked} initial={initial} />;
};

const DemoLocationSelector: React.FC<LocationSelectorModalProps> = ({ onClose }) => {
  const { customerProfile, updateCustomerProfile, isDemo } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedAddress, setSelectedAddress] = useState<string>(customerProfile.defaultAddress);
  const [landmark, setLandmark] = useState<string>('');
  const [isAddingNew, setIsAddingNew] = useState<boolean>(false);
  const [newLabel, setNewLabel] = useState<string>('Other');
  const [newAddressText, setNewAddressText] = useState<string>('');
  const [isDetectingGps, setIsDetectingGps] = useState<boolean>(false);

  const filteredAreas = POPULAR_ACCRA_AREAS.filter(
    (a) =>
      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.area.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSelectAddress = (addressStr: string) => {
    setSelectedAddress(addressStr);
    updateCustomerProfile({
      defaultAddress: addressStr
    });
    setTimeout(() => {
      onClose();
    }, 200);
  };

  const handleUseCurrentGps = () => {
    setIsDetectingGps(true);
    setTimeout(() => {
      const gpsLocation = 'Current Location (Oxford St, Osu, Accra)';
      setSelectedAddress(gpsLocation);
      updateCustomerProfile({
        defaultAddress: gpsLocation
      });
      setIsDetectingGps(false);
      onClose();
    }, 700);
  };

  const handleSaveNewAddress = () => {
    if (!newAddressText.trim()) return;
    const newAddrObj = {
      id: `addr-${Date.now()}`,
      label: newLabel,
      address: newAddressText.trim(),
      isDefault: true
    };

    updateCustomerProfile({
      defaultAddress: newAddressText.trim(),
      savedAddresses: [...customerProfile.savedAddresses, newAddrObj]
    });
    setSelectedAddress(newAddressText.trim());
    setIsAddingNew(false);
    setNewAddressText('');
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
        aria-labelledby="location-title"
        className="bg-white rounded-t-[24px] w-full max-h-[92%] flex flex-col overflow-hidden shadow-2xl border-t border-[#F0F0F0] animate-slideUp">
        {/* Header */}
        <div className="p-4 border-b border-[#F0F0F0] flex items-center justify-between shrink-0 bg-white">
          <div>
            <h2 id="location-title" className="text-base font-extrabold text-[#000000]">Choose Delivery Location</h2>
            <p className="text-xs text-[#545454]">Fresh food delivered across Greater Accra</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 shrink-0 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black hover:bg-[#EAEAEA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & GPS Section */}
        <div className="p-4 border-b border-[#F0F0F0] space-y-3 bg-[#FFFFFF] shrink-0">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none" aria-hidden />
            <input
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Search area, street, or landmark"
              placeholder="Search area, street, or landmark in Accra..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-16 py-3 bg-[#F6F6F6] border border-[#F0F0F0] rounded-[8px] text-sm font-semibold [&::-webkit-search-cancel-button]:hidden text-black placeholder:text-[#6E6E73] focus:outline-none focus:border-forest"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-1 top-1/2 -translate-y-1/2 px-3 min-h-[40px] text-xs font-semibold text-[#6E6E73] hover:text-black"
              >
                Clear
              </button>
            )}
          </div>

          {/* Current GPS Button (demo only until real geolocation + address lookup lands) */}
          {isDemo && (
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={isDetectingGps}
            className="w-full p-3 bg-[#F6F6F6] hover:bg-[#EFEFEF] rounded-[10px] border border-[#F0F0F0] flex items-center justify-between transition-colors text-left"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-forest text-white flex items-center justify-center shrink-0">
                <Navigation className={`w-4 h-4 text-[#06C167] ${isDetectingGps ? 'animate-spin' : ''}`} />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-[#000000]">
                    {isDetectingGps ? 'Detecting GPS coordinates...' : 'Use Current Location'}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#06C167] animate-pulse" />
                </div>
                <p className="text-[10px] text-[#545454]">Osu Oxford St, Accra (Within 25-35 min delivery)</p>
              </div>
            </div>
            <span className="text-[10px] font-extrabold bg-white border border-[#E0E0E0] px-2 py-0.5 rounded-full text-black">
              GPS
            </span>
          </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 scroll-area p-4 space-y-4 no-scrollbar">
          {/* 1. SAVED ADDRESSES */}
          {!searchQuery && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#000000] uppercase tracking-wider">
                  Saved Addresses
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddingNew(!isAddingNew)}
                  aria-expanded={isAddingNew}
                  className="text-xs font-bold text-black hover:underline flex items-center gap-1 px-2 min-h-[36px]"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAddingNew ? 'Cancel' : 'Add New'}</span>
                </button>
              </div>

              {/* Add New Form */}
              {isAddingNew && (
                <div className="p-3 bg-[#F6F6F6] rounded-[12px] border border-[#E0E0E0] space-y-2.5 animate-fadeIn">
                  <div className="flex gap-2">
                    {['Home', 'Work', 'Partner', 'Gym'].map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setNewLabel(lbl)}
                        aria-pressed={newLabel === lbl}
                        className={`text-xs font-bold px-3 min-h-[36px] rounded-[6px] border transition-all ${
                          newLabel === lbl
                            ? 'bg-forest text-white border-forest'
                            : 'bg-white text-[#545454] border-[#E0E0E0]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    aria-label="New address"
                    autoComplete="street-address"
                    enterKeyHint="done"
                    placeholder="Enter street, house number, or building..."
                    value={newAddressText}
                    onChange={(e) => setNewAddressText(e.target.value)}
                    className="w-full text-sm bg-white px-3 py-2.5 rounded-[6px] border border-[#F0F0F0] focus:outline-none focus:border-forest"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNewAddress}
                    disabled={!newAddressText.trim()}
                    className="w-full bg-forest text-white text-sm font-bold py-3 rounded-[6px] hover:bg-neutral-800 disabled:opacity-40"
                  >
                    Save & Deliver Here
                  </button>
                </div>
              )}

              {/* Saved Address Cards */}
              <div className="space-y-2">
                {customerProfile.savedAddresses.map((item) => {
                  const isSelected = selectedAddress === item.address;
                  const Icon =
                    item.label.toLowerCase() === 'home'
                      ? Home
                      : item.label.toLowerCase() === 'work'
                      ? Briefcase
                      : MapPin;

                  return (
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      key={item.id}
                      onClick={() => handleSelectAddress(item.address)}
                      className={`w-full text-left p-3 rounded-[10px] border flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? 'border-forest bg-[#F6F6F6] shadow-xs'
                          : 'border-[#F0F0F0] bg-white hover:border-[#E0E0E0]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-forest text-white' : 'bg-[#F6F6F6] text-[#545454]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-bold text-[#000000]">{item.label}</span>
                            {item.isDefault && (
                              <span className="text-[9px] font-bold bg-[#EAEAEA] text-[#545454] px-1.5 py-0.2 rounded">
                                Default
                              </span>
                            )}
                          </div>
                          <span className="block text-xs text-[#545454] truncate mt-0.5">
                            {item.address}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-forest bg-forest text-white' : 'border-[#CCCCCC]'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. POPULAR ACCRA DISTRICTS / SEARCH RESULTS */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold text-[#000000] uppercase tracking-wider">
              {searchQuery ? 'Search Results' : 'Popular Delivery Destinations'}
            </h3>

            <div className="space-y-1.5">
              {filteredAreas.map((area, idx) => {
                const isSelected = selectedAddress === area.title;
                return (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => handleSelectAddress(area.title)}
                    className="w-full text-left p-3 bg-white hover:bg-[#F6F6F6] rounded-[8px] border border-[#F0F0F0] flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black shrink-0">
                        <Building className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="block text-[13px] font-bold text-[#000000]">{area.title}</span>
                        <span className="block text-[11px] text-[#545454]">{area.subtitle}</span>
                      </div>
                    </div>

                    <span className="text-[10px] font-semibold text-[#545454] shrink-0">
                      {area.distance}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="px-3 pt-3 pb-safe-3 bg-[#F6F6F6] border-t border-[#F0F0F0] text-center text-[11px] text-[#545454] shrink-0">
          Estimated average preparation & dispatch time from Osu Kitchen: <strong>25 - 35 mins</strong>
        </div>
      </div>
    </div>
  );
};
