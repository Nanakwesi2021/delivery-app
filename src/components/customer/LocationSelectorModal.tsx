import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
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

export const LocationSelectorModal: React.FC<LocationSelectorModalProps> = ({ onClose }) => {
  const { customerProfile, updateCustomerProfile } = useApp();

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
    <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end select-none animate-fadeIn">
      <div className="bg-white rounded-t-[24px] w-full max-h-[92%] flex flex-col overflow-hidden shadow-2xl border-t border-[#F0F0F0] animate-slideUp">
        {/* Header */}
        <div className="p-4 border-b border-[#F0F0F0] flex items-center justify-between shrink-0 bg-white">
          <div>
            <h3 className="text-base font-extrabold text-[#000000]">Choose Delivery Location</h3>
            <p className="text-xs text-[#545454]">Fresh food delivered across Greater Accra</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black hover:bg-[#EAEAEA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & GPS Section */}
        <div className="p-4 border-b border-[#F0F0F0] space-y-3 bg-[#FFFFFF] shrink-0">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#ABABAB]" />
            <input
              type="text"
              placeholder="Search area, street, or landmark in Accra..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#F6F6F6] border border-[#F0F0F0] rounded-[8px] text-xs font-semibold text-black placeholder:text-[#ABABAB] focus:outline-none focus:border-black"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-xs text-[#ABABAB] hover:text-black"
              >
                Clear
              </button>
            )}
          </div>

          {/* Current GPS Button */}
          <button
            onClick={handleUseCurrentGps}
            disabled={isDetectingGps}
            className="w-full p-3 bg-[#F6F6F6] hover:bg-[#EFEFEF] rounded-[10px] border border-[#F0F0F0] flex items-center justify-between transition-colors text-left"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center shrink-0">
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
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          {/* 1. SAVED ADDRESSES */}
          {!searchQuery && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-[#000000] uppercase tracking-wider">
                  Saved Addresses
                </h4>
                <button
                  onClick={() => setIsAddingNew(!isAddingNew)}
                  className="text-[11px] font-bold text-black hover:underline flex items-center gap-1"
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
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-[6px] border transition-all ${
                          newLabel === lbl
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-[#545454] border-[#E0E0E0]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Enter street, house number, or building..."
                    value={newAddressText}
                    onChange={(e) => setNewAddressText(e.target.value)}
                    className="w-full text-xs bg-white px-3 py-2 rounded-[6px] border border-[#F0F0F0] focus:outline-none"
                  />
                  <button
                    onClick={handleSaveNewAddress}
                    className="w-full bg-black text-white text-xs font-bold py-2 rounded-[6px] hover:bg-neutral-800"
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
                    <div
                      key={item.id}
                      onClick={() => handleSelectAddress(item.address)}
                      className={`p-3 rounded-[10px] border flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? 'border-black bg-[#F6F6F6] shadow-xs'
                          : 'border-[#F0F0F0] bg-white hover:border-[#E0E0E0]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-black text-white' : 'bg-[#F6F6F6] text-[#545454]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h5 className="text-xs font-bold text-[#000000]">{item.label}</h5>
                            {item.isDefault && (
                              <span className="text-[9px] font-bold bg-[#EAEAEA] text-[#545454] px-1.5 py-0.2 rounded">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#545454] truncate mt-0.5">
                            {item.address}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-black bg-black text-white' : 'border-[#CCCCCC]'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. POPULAR ACCRA DISTRICTS / SEARCH RESULTS */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-[#000000] uppercase tracking-wider">
              {searchQuery ? 'Search Results' : 'Popular Delivery Destinations'}
            </h4>

            <div className="space-y-1.5">
              {filteredAreas.map((area, idx) => {
                const isSelected = selectedAddress === area.title;
                return (
                  <div
                    key={idx}
                    onClick={() => handleSelectAddress(area.title)}
                    className="p-3 bg-white hover:bg-[#F6F6F6] rounded-[8px] border border-[#F0F0F0] flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black shrink-0">
                        <Building className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-[#000000]">{area.title}</h5>
                        <p className="text-[10px] text-[#545454]">{area.subtitle}</p>
                      </div>
                    </div>

                    <span className="text-[10px] font-semibold text-[#545454] shrink-0">
                      {area.distance}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="p-3 bg-[#F6F6F6] border-t border-[#F0F0F0] text-center text-[10px] text-[#545454] shrink-0">
          Estimated average preparation & dispatch time from Osu Kitchen: <strong>25 - 35 mins</strong>
        </div>
      </div>
    </div>
  );
};
