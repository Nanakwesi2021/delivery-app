import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  User,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Check,
  CreditCard,
  Utensils,
  Plus,
  Trash2,
  Bell,
  LogOut,
  UserPlus,
  HelpCircle,
  Wallet,
  Shield,
  Inbox,
  Settings as SettingsIcon,
  Smartphone,
  Users,
  Bike,
  Briefcase,
  Gift,
  FileText,
  ChevronRight,
  Sparkles,
  Share2,
  Copy,
  CheckCircle2,
  X,
  ArrowUpRight,
  Lock,
  ArrowLeft,
  Home,
  Building2,
  Info,
  Layers,
  LifeBuoy
} from 'lucide-react';
import { AuthModal } from '../auth/AuthModal';
import { DriverOnboardingModal } from '../auth/DriverOnboardingModal';

export const ProfileScreen: React.FC = () => {
  const { customerProfile, updateCustomerProfile, setRole, isDemo, authStatus, requestSignIn, signOut } = useApp();
  const signedIn = isDemo || authStatus === 'signedIn';
  
  // Navigation view: 'main' account dashboard vs 'settings' sub-screen vs 'groups' vs 'legal'
  const [currentView, setCurrentView] = useState<'main' | 'settings' | 'manage_account' | 'groups'>('main');

  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');
  const [showDriverOnboarding, setShowDriverOnboarding] = useState<boolean>(false);

  // Active modal sheets
  const [activeModal, setActiveModal] = useState<
    'wallet' | 'help' | 'safety' | 'inbox' | 'refer' | 'business' | 'privacy' | null
  >(null);

  // Profile editable fields
  const [name, setName] = useState<string>(customerProfile.name);
  const [email, setEmail] = useState<string>(customerProfile.email || 'barnabas@freshbite.gh');
  const [favoritePayment, setFavoritePayment] = useState<'momo' | 'card' | 'cash'>(
    customerProfile.favoritePayment || 'momo'
  );
  const [cutlery, setCutlery] = useState<boolean>(customerProfile.cutleryPreference);
  const [dietaryNotes, setDietaryNotes] = useState<string>(customerProfile.dietaryNotes || '');
  const [saved, setSaved] = useState<boolean>(false);
  const [newAddressInput, setNewAddressInput] = useState<string>('');
  const [showAddAddress, setShowAddAddress] = useState<boolean>(false);
  const [copiedReferral, setCopiedReferral] = useState<boolean>(false);
  const [isSimpleMode, setIsSimpleMode] = useState<boolean>(false);

  const handleSave = () => {
    updateCustomerProfile({
      name,
      email,
      favoritePayment,
      cutleryPreference: cutlery,
      dietaryNotes
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAddNewAddress = () => {
    if (!newAddressInput.trim()) return;
    const newAddr = {
      id: `addr-${Date.now()}`,
      label: 'Other',
      address: newAddressInput.trim(),
      isDefault: false
    };
    updateCustomerProfile({
      savedAddresses: [...customerProfile.savedAddresses, newAddr]
    });
    setNewAddressInput('');
    setShowAddAddress(false);
  };

  const handleRemoveAddress = (id: string) => {
    updateCustomerProfile({
      savedAddresses: customerProfile.savedAddresses.filter((a) => a.id !== id)
    });
  };

  const handleSetDefaultAddress = (addressStr: string) => {
    updateCustomerProfile({
      defaultAddress: addressStr,
      savedAddresses: customerProfile.savedAddresses.map((a) => ({
        ...a,
        isDefault: a.address === addressStr
      }))
    });
  };

  const handleCopyReferral = () => {
    navigator.clipboard.writeText('https://freshbite.gh/invite/BARNABAS25');
    setCopiedReferral(true);
    setTimeout(() => setCopiedReferral(false), 2000);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FFFFFF] overflow-hidden select-none font-sans relative">
      {/* ============================================================ */}
      {/* 1. MAIN ACCOUNT DASHBOARD VIEW (UBER STANDARD) */}
      {/* ============================================================ */}
      {currentView === 'main' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          {/* Header Profile Title & Rating */}
          <div className="flex items-center justify-between pt-1 pb-1">
            <div>
              <h1 className="text-3xl font-black text-[#0B0B0C] tracking-tight">{signedIn ? name || customerProfile.name : 'Your account'}</h1>
              {!signedIn && (
                <button
                  type="button"
                  onClick={requestSignIn}
                  className="mt-2 px-4 min-h-[40px] rounded-full bg-black text-white text-xs font-bold"
                >
                  Sign in with your phone
                </button>
              )}
              {isDemo && (
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-xs font-black bg-black text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span>★</span>
                  <span>4.67</span>
                </span>
                <span className="text-[11px] font-bold text-[#8E8E93]">Accra Member</span>
              </div>
              )}
              {!isDemo && signedIn && (
                <p className="text-xs font-semibold text-[#8E8E93] mt-1">{customerProfile.phone}</p>
              )}
            </div>

            {/* Profile Avatar Placeholder (matches Uber circular silhouette) */}
            <button
              onClick={() => setCurrentView('settings')}
              className="w-14 h-14 rounded-full bg-[#F3F3F5] hover:bg-[#EBEBEF] flex items-center justify-center text-[#8E8E93] border border-black/[0.04] apple-press shadow-xs relative"
            >
              <User className="w-8 h-8 stroke-[1.5] text-[#8E8E93]" />
              <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#34C759] rounded-full border-2 border-white" />
            </button>
          </div>

          {/* 2x2 Quick Action Tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Help */}
            <button
              onClick={() => setActiveModal('help')}
              className="p-4 bg-[#F6F6F8] hover:bg-[#EFEFF2] rounded-[16px] flex items-center gap-3 text-left transition-all apple-press border border-black/[0.02]"
            >
              <LifeBuoy className="w-5 h-5 text-[#0B0B0C]" />
              <span className="text-sm font-bold text-[#0B0B0C]">Help</span>
            </button>

            {/* Wallet */}
            <button
              onClick={() => setActiveModal('wallet')}
              className="p-4 bg-[#F6F6F8] hover:bg-[#EFEFF2] rounded-[16px] flex items-center gap-3 text-left transition-all apple-press border border-black/[0.02]"
            >
              <Wallet className="w-5 h-5 text-[#0B0B0C]" />
              <span className="text-sm font-bold text-[#0B0B0C]">Wallet</span>
            </button>

            {/* Safety */}
            <button
              onClick={() => setActiveModal('safety')}
              className="p-4 bg-[#F6F6F8] hover:bg-[#EFEFF2] rounded-[16px] flex items-center gap-3 text-left transition-all apple-press border border-black/[0.02]"
            >
              <Shield className="w-5 h-5 text-[#0B0B0C]" />
              <span className="text-sm font-bold text-[#0B0B0C]">Safety</span>
            </button>

            {/* Inbox */}
            <button
              onClick={() => setActiveModal('inbox')}
              className="p-4 bg-[#F6F6F8] hover:bg-[#EFEFF2] rounded-[16px] flex items-center gap-3 text-left transition-all apple-press border border-black/[0.02]"
            >
              <div className="relative">
                <Inbox className="w-5 h-5 text-[#0B0B0C]" />
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-[#34C759] rounded-full ring-2 ring-white" />
              </div>
              <span className="text-sm font-bold text-[#0B0B0C]">Inbox</span>
            </button>
          </div>

          {/* Privacy Checkup Banner (Matches Uber Screenshot) */}
          <div
            onClick={() => setActiveModal('privacy')}
            className="p-4 rounded-[18px] bg-[#F6F6F8] border border-black/[0.03] flex items-center justify-between cursor-pointer hover:bg-[#EFEFF2] transition-colors apple-press"
          >
            <div className="space-y-0.5 max-w-[70%]">
              <h4 className="text-xs font-black text-[#0B0B0C]">Privacy checkup</h4>
              <p className="text-[11px] text-[#8E8E93] font-medium leading-tight">
                Take an interactive tour of your food allergy & privacy settings
              </p>
            </div>
            <div className="w-12 h-12 rounded-[14px] bg-white text-black flex items-center justify-center shadow-xs border border-black/5">
              <Lock className="w-6 h-6 text-[#007AFF]" />
            </div>
          </div>

          {/* Invite Friends Banner (Matches Uber Screenshot) */}
          <div
            onClick={() => setActiveModal('refer')}
            className="p-4 rounded-[18px] bg-[#F6F6F8] border border-black/[0.03] flex items-center justify-between cursor-pointer hover:bg-[#EFEFF2] transition-colors apple-press"
          >
            <div className="space-y-0.5 max-w-[70%]">
              <h4 className="text-xs font-black text-[#0B0B0C]">Invite friends to FreshBite</h4>
              <p className="text-[11px] text-[#8E8E93] font-medium leading-tight">
                You will get GHS 25 off your next 3 ghost kitchen meals
              </p>
            </div>
            <div className="w-12 h-12 rounded-[14px] bg-[#0B0B0C] text-white flex items-center justify-center shadow-sm">
              <Gift className="w-6 h-6 text-[#34C759]" />
            </div>
          </div>

          {/* List Menu Options (Matches Exact Hierarchy in Uber Screenshot) */}
          <div className="divide-y divide-black/[0.04] pt-1 text-xs">
            {/* Settings */}
            <button
              onClick={() => setCurrentView('settings')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <SettingsIcon className="w-5 h-5 text-[#0B0B0C]" />
                <span className="font-bold text-sm text-[#0B0B0C]">Settings</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* Simple mode (NEW) */}
            <button
              onClick={() => setIsSimpleMode(!isSimpleMode)}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Smartphone className="w-5 h-5 text-[#0B0B0C]" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[#0B0B0C]">Simple mode</span>
                    <span className="bg-[#007AFF] text-white text-[9px] font-black px-2 py-0.5 rounded-full">
                      NEW
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8E8E93] mt-0.5">
                    {isSimpleMode ? 'Enabled: Large accessible touch targets' : 'A simplified app for older adults & effortless ordering'}
                  </p>
                </div>
              </div>
              <div
                className={`w-10 h-6 rounded-full transition-colors flex items-center px-0.5 ${
                  isSimpleMode ? 'bg-[#007AFF]' : 'bg-[#E5E5EA]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform shadow-xs ${
                    isSimpleMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>

            {/* People */}
            <button
              onClick={() => setCurrentView('settings')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Users className="w-5 h-5 text-[#0B0B0C]" />
                <div>
                  <span className="font-bold text-sm text-[#0B0B0C] block">People</span>
                  <p className="text-[11px] text-[#8E8E93] mt-0.5">Manage all your contacts at FreshBite</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* Earn by driving or delivering */}
            <button
              onClick={() => setShowDriverOnboarding(true)}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Bike className="w-5 h-5 text-[#0B0B0C]" />
                <div>
                  <span className="font-bold text-sm text-[#0B0B0C] block">Earn by driving or delivering</span>
                  <p className="text-[11px] text-[#34C759] font-bold mt-0.5">Earn up to GHS 250/day delivering in Accra</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* Saved groups (NEW) */}
            <button
              onClick={() => setCurrentView('groups')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Layers className="w-5 h-5 text-[#0B0B0C]" />
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-[#0B0B0C]">Saved groups</span>
                  <span className="bg-[#007AFF] text-white text-[9px] font-black px-2 py-0.5 rounded-full">
                    NEW
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* Set up your business profile */}
            <button
              onClick={() => setActiveModal('business')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Briefcase className="w-5 h-5 text-[#0B0B0C]" />
                <div>
                  <span className="font-bold text-sm text-[#0B0B0C] block">Set up your business profile</span>
                  <p className="text-[11px] text-[#8E8E93] mt-0.5">Automate work travel & meal expenses</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* FreshBite for Business */}
            <button
              onClick={() => setActiveModal('business')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Building2 className="w-5 h-5 text-[#0B0B0C]" />
                <span className="font-bold text-sm text-[#0B0B0C]">FreshBite for Business</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* Refer friends, unlock deals */}
            <button
              onClick={() => setActiveModal('refer')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Gift className="w-5 h-5 text-[#0B0B0C]" />
                <span className="font-bold text-sm text-[#0B0B0C]">Refer friends, unlock deals</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* Manage FreshBite account */}
            <button
              onClick={() => setCurrentView('manage_account')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <User className="w-5 h-5 text-[#0B0B0C]" />
                <span className="font-bold text-sm text-[#0B0B0C]">Manage FreshBite account</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>

            {/* Legal */}
            <button
              onClick={() => setActiveModal('safety')}
              className="w-full py-4 flex items-center justify-between text-left hover:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-3.5">
                <Info className="w-5 h-5 text-[#0B0B0C]" />
                <span className="font-bold text-sm text-[#0B0B0C]">Legal</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>
          </div>

          {/* Account: sign in / out (live) */}
          {!isDemo && (
            <div className="pt-3">
              {signedIn ? (
                <button
                  type="button"
                  onClick={signOut}
                  className="w-full py-3 rounded-[14px] bg-black/[0.04] hover:bg-black/[0.08] text-black text-xs font-black apple-press"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={requestSignIn}
                  className="w-full py-3 rounded-[14px] bg-black text-white text-xs font-black apple-press"
                >
                  Sign in
                </button>
              )}
            </div>
          )}

          {/* Account Authentication Switcher (demo) */}
          {isDemo && (
          <div className="pt-3 flex gap-2">
            <button
              onClick={() => {
                setAuthMode('signin');
                setShowAuthModal(true);
              }}
              className="w-1/2 py-3 rounded-[14px] bg-black/[0.04] hover:bg-black/[0.08] text-black text-xs font-black apple-press"
            >
              Sign In / Switch
            </button>
            <button
              onClick={() => {
                setAuthMode('signup');
                setShowAuthModal(true);
              }}
              className="w-1/2 py-3 rounded-[14px] bg-black text-white text-xs font-black apple-press flex items-center justify-center gap-1 shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
          </div>
          )}

          {/* Footer Version (Matches Uber Screenshot) */}
          <div className="text-center pt-2 pb-6">
            <p className="text-[11px] text-[#8E8E93] font-medium font-mono">
              v3.736.10002
            </p>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 2. DEDICATED SETTINGS SUB-PAGE (WHAT OPENS WHEN TAPPING SETTINGS) */}
      {/* ============================================================ */}
      {currentView === 'settings' && (
        <div className="flex-1 flex flex-col bg-white overflow-hidden animate-fadeIn">
          {/* Settings Top Bar with Back Button */}
          <div className="p-4 border-b border-[#F0F0F0] flex items-center justify-between shrink-0 bg-white">
            <button
              onClick={() => setCurrentView('main')}
              className="flex items-center gap-2 text-black font-extrabold text-sm apple-press"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span>Settings</span>
            </button>
            <span className="text-xs font-bold text-[#8E8E93]">Accra, Ghana</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5 no-scrollbar">
            {/* User Profile Card */}
            <div className="p-4 rounded-[18px] bg-[#F6F6F8] border border-black/[0.04] flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-black text-white flex items-center justify-center font-black text-sm shadow-xs">
                {name.split(' ').map((n) => n[0]).join('')}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-base font-extrabold text-black truncate">{name}</h4>
                <p className="text-xs text-[#8E8E93] truncate">{email}</p>
                <p className="text-[11px] text-[#34C759] font-bold mt-0.5">MTN MoMo: {customerProfile.phone}</p>
              </div>
            </div>

            {/* Personal Details Edit Form */}
            <div className="space-y-3">
              <h4 className="text-xs font-black text-black uppercase tracking-wider">
                Personal Information
              </h4>

              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs font-semibold px-3.5 py-2.5 rounded-[10px] border border-[#F0F0F0] bg-[#F6F6F8] text-black focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full text-xs font-semibold px-3.5 py-2.5 rounded-[10px] border border-[#F0F0F0] bg-[#F6F6F8] text-black focus:outline-none focus:border-black"
                />
              </div>
            </div>

            {/* Saved Places / Addresses (Home, Work, Custom) */}
            <div className="space-y-3 border-t border-[#F0F0F0] pt-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-black uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-black" />
                  Saved Places
                </h4>
                <button
                  onClick={() => setShowAddAddress(!showAddAddress)}
                  className="text-xs font-bold text-black hover:underline flex items-center gap-0.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Place</span>
                </button>
              </div>

              {showAddAddress && (
                <div className="p-3 bg-[#F6F6F8] rounded-[12px] space-y-2 border border-black/5">
                  <input
                    type="text"
                    placeholder="e.g. Stanbic Heights, Airport City, Accra"
                    value={newAddressInput}
                    onChange={(e) => setNewAddressInput(e.target.value)}
                    className="w-full text-xs bg-white px-3 py-2 rounded-[8px] border border-[#E0E0E0] focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowAddAddress(false)}
                      className="w-1/2 py-2 bg-[#EAEAEA] text-[#545454] rounded-[8px] text-xs font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddNewAddress}
                      className="w-1/2 py-2 bg-black text-white rounded-[8px] text-xs font-bold"
                    >
                      Save Place
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {customerProfile.savedAddresses.map((addr) => {
                  const isDefault = customerProfile.defaultAddress === addr.address;
                  return (
                    <div
                      key={addr.id}
                      onClick={() => handleSetDefaultAddress(addr.address)}
                      className={`p-3.5 rounded-[12px] border flex items-center justify-between cursor-pointer transition-all ${
                        isDefault ? 'border-black bg-[#F6F6F8]' : 'border-[#F0F0F0] bg-white hover:border-[#E0E0E0]'
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0 pr-2">
                        <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-black shadow-xs shrink-0 border border-black/5">
                          {addr.label.toLowerCase().includes('home') ? (
                            <Home className="w-4 h-4" />
                          ) : (
                            <Building2 className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-black">{addr.label}</span>
                            {isDefault && (
                              <span className="text-[9px] font-black bg-black text-white px-1.5 py-0.2 rounded-full">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">{addr.address}</p>
                        </div>
                      </div>

                      {customerProfile.savedAddresses.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveAddress(addr.id);
                          }}
                          className="text-[#ABABAB] hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Food & Dining Preferences */}
            <div className="space-y-3 border-t border-[#F0F0F0] pt-4">
              <h4 className="text-xs font-black text-black uppercase tracking-wider flex items-center gap-1.5">
                <Utensils className="w-4 h-4 text-black" />
                Food & Packaging Preferences
              </h4>

              <div className="flex items-center justify-between p-3.5 rounded-[12px] bg-[#F6F6F8] border border-black/[0.02]">
                <div>
                  <p className="text-xs font-bold text-black">Include Cutlery & Napkins</p>
                  <p className="text-[10px] text-[#8E8E93]">Help reduce plastic waste when dining at home</p>
                </div>
                <button
                  onClick={() => setCutlery(!cutlery)}
                  className={`w-10 h-6 rounded-full transition-colors flex items-center px-0.5 ${
                    cutlery ? 'bg-black' : 'bg-[#ABABAB]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform shadow-xs ${
                      cutlery ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">Dietary / Allergy Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Mild spice only, no peanuts"
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                  className="w-full text-xs font-semibold px-3.5 py-2.5 rounded-[10px] border border-[#F0F0F0] bg-[#F6F6F8] text-black focus:outline-none"
                />
              </div>
            </div>

            {/* Save Settings Button */}
            <button
              onClick={handleSave}
              className="w-full bg-black text-white font-black py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 apple-press shadow-md"
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Settings Saved Live!</span>
                </>
              ) : (
                <span>Save Settings</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 3. MANAGE ACCOUNT SUB-VIEW */}
      {/* ============================================================ */}
      {currentView === 'manage_account' && (
        <div className="flex-1 flex flex-col bg-white overflow-hidden animate-fadeIn">
          <div className="p-4 border-b border-[#F0F0F0] flex items-center justify-between shrink-0">
            <button
              onClick={() => setCurrentView('main')}
              className="flex items-center gap-2 text-black font-extrabold text-sm apple-press"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span>Manage Account</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            <div className="p-4 bg-[#F6F6F8] rounded-[16px] space-y-2">
              <span className="font-bold text-black block">Account Security</span>
              <p className="text-[11px] text-[#8E8E93]">
                Your account is secured via Ghana MTN Mobile Money OTP verification.
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-black/5 text-[11px]">
                <span className="text-[#545454]">Primary Phone:</span>
                <span className="font-mono font-bold text-black">{customerProfile.phone}</span>
              </div>
            </div>

            <div className="p-4 bg-[#F6F6F8] rounded-[16px] space-y-2">
              <span className="font-bold text-black block">Data & Privacy</span>
              <p className="text-[11px] text-[#8E8E93]">
                Download your historical order data or manage communication preferences.
              </p>
            </div>

            <button
              onClick={() => {
                if (!isDemo) {
                  signOut();
                  setCurrentView('main');
                  return;
                }
                setAuthMode('signin');
                setShowAuthModal(true);
              }}
              className="w-full py-3 bg-red-50 text-red-600 font-bold rounded-[14px] border border-red-100 apple-press"
            >
              Log Out of FreshBite
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 4. SAVED GROUPS SUB-VIEW */}
      {/* ============================================================ */}
      {currentView === 'groups' && (
        <div className="flex-1 flex flex-col bg-white overflow-hidden animate-fadeIn">
          <div className="p-4 border-b border-[#F0F0F0] flex items-center justify-between shrink-0">
            <button
              onClick={() => setCurrentView('main')}
              className="flex items-center gap-2 text-black font-extrabold text-sm apple-press"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span>Saved Groups</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            <div className="p-4 bg-[#F6F6F8] rounded-[16px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-black">🏢 Stanbic Heights Lunch Group</span>
                <span className="bg-[#34C759]/15 text-[#34C759] text-[9px] font-black px-2 py-0.5 rounded-full">
                  4 Members
                </span>
              </div>
              <p className="text-[11px] text-[#8E8E93]">
                Auto-split office catering and ghost kitchen burgers at 12:30 PM daily.
              </p>
            </div>

            <div className="p-4 bg-[#F6F6F8] rounded-[16px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-black">🏡 Osu Home Family</span>
                <span className="bg-black/10 text-black text-[9px] font-black px-2 py-0.5 rounded-full">
                  2 Members
                </span>
              </div>
              <p className="text-[11px] text-[#8E8E93]">
                Dinner orders sent straight to House 14, Oxford Street, Osu.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODALS & BOTTOM SHEETS (STRICTLY CONTAINED INSIDE APP FRAME) */}
      {/* ============================================================ */}

      {/* --- MODAL 1: WALLET & MOMO BALANCE --- */}
      {activeModal === 'wallet' && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-card rounded-[28px] p-5 space-y-4 shadow-2xl animate-slideUp bg-white">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-black" />
                <h3 className="text-base font-extrabold text-black">FreshBite Wallet</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F6F8] flex items-center justify-center text-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-black text-white rounded-[20px] space-y-1 shadow-lg">
              <span className="text-[10px] text-white/70 font-semibold uppercase tracking-wider">
                FreshBite Cash Balance
              </span>
              <p className="text-3xl font-black text-white">GHS 45.00</p>
              <p className="text-[10px] text-[#34C759] font-bold">Auto-applies at checkout</p>
            </div>

            <div className="space-y-2 text-xs">
              <span className="font-bold text-black text-[11px] block">Payment Methods</span>
              <div className="p-3 bg-[#F6F6F8] rounded-[12px] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-amber-400 text-black flex items-center justify-center font-black text-[9px]">
                    MTN
                  </div>
                  <div>
                    <span className="font-bold text-black block leading-tight">MTN Mobile Money</span>
                    <span className="text-[10px] text-[#8E8E93]">{customerProfile.phone}</span>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-[#34C759] bg-[#34C759]/10 px-2 py-0.5 rounded-full">
                  Default
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full bg-black text-white font-black py-3.5 rounded-[14px] text-xs apple-press shadow-md"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL 2: HELP & LIVE SUPPORT --- */}
      {activeModal === 'help' && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-card rounded-[28px] p-5 space-y-4 shadow-2xl animate-slideUp bg-white">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-black" />
                <h3 className="text-base font-extrabold text-black">Help & Support Center</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F6F8] flex items-center justify-center text-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <a
                href="https://wa.me/233245550192"
                target="_blank"
                rel="noreferrer"
                className="p-3.5 bg-[#34C759]/10 border border-[#34C759]/20 rounded-[14px] flex items-center justify-between text-black apple-press"
              >
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#34C759]" />
                  <div>
                    <span className="font-extrabold text-black block">Live WhatsApp Helpdesk</span>
                    <span className="text-[10px] text-[#545454]">Instant response from Osu Kitchen team</span>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#34C759]" />
              </a>

              <div className="p-3 bg-[#F6F6F8] rounded-[12px] space-y-1">
                <span className="font-bold text-black block">Where is my order?</span>
                <p className="text-[11px] text-[#8E8E93]">
                  Track your food live with real-time GPS in the Orders tab.
                </p>
              </div>

              <div className="p-3 bg-[#F6F6F8] rounded-[12px] space-y-1">
                <span className="font-bold text-black block">Food allergy or packaging issue?</span>
                <p className="text-[11px] text-[#8E8E93]">
                  All meals are packaged in tamper-evident sealed biodegradable containers.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full bg-black text-white font-black py-3.5 rounded-[14px] text-xs apple-press shadow-md"
            >
              Close Helpdesk
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL 3: SAFETY & GHOST KITCHEN STANDARDS --- */}
      {activeModal === 'safety' && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-card rounded-[28px] p-5 space-y-4 shadow-2xl animate-slideUp bg-white">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#34C759]" />
                <h3 className="text-base font-extrabold text-black">Safety & Kitchen Standards</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F6F8] flex items-center justify-center text-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start gap-3 p-3 bg-[#F6F6F8] rounded-[14px]">
                <Lock className="w-5 h-5 text-black shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-bold text-black">Tamper-Proof Packaging Seals</h5>
                  <p className="text-[10px] text-[#8E8E93] mt-0.5">
                    Every bag is sealed with a serial security sticker at the Osu kitchen before driver pickup.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-[#F6F6F8] rounded-[14px]">
                <ShieldCheck className="w-5 h-5 text-[#34C759] shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-bold text-black">FDA Ghana Certified Ghost Kitchen</h5>
                  <p className="text-[10px] text-[#8E8E93] mt-0.5">
                    Operated under strict temperature logs, commercial sanitization & allergen isolation.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full bg-black text-white font-black py-3.5 rounded-[14px] text-xs apple-press shadow-md"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL 4: PRIVACY CHECKUP --- */}
      {activeModal === 'privacy' && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-card rounded-[28px] p-5 space-y-4 shadow-2xl animate-slideUp bg-white">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#007AFF]" />
                <h3 className="text-base font-extrabold text-black">Privacy Checkup</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F6F8] flex items-center justify-center text-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#F6F6F8] rounded-[12px] space-y-1">
                <span className="font-bold text-black block">Location Accuracy</span>
                <p className="text-[11px] text-[#8E8E93]">
                  Location is shared with couriers only during active order transit.
                </p>
              </div>

              <div className="p-3 bg-[#F6F6F8] rounded-[12px] space-y-1">
                <span className="font-bold text-black block">Encrypted In-App VoIP Calling</span>
                <p className="text-[11px] text-[#8E8E93]">
                  Your real phone number is masked and protected during customer-driver communication.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full bg-black text-white font-black py-3.5 rounded-[14px] text-xs apple-press shadow-md"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL 5: REFERRAL & SHARE --- */}
      {activeModal === 'refer' && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-card rounded-[28px] p-5 space-y-4 shadow-2xl animate-slideUp bg-white text-center">
            <div className="flex justify-end">
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F6F8] flex items-center justify-center text-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-16 h-16 rounded-full bg-[#34C759]/15 text-[#34C759] mx-auto flex items-center justify-center">
              <Gift className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-black text-black">Invite Friends & Get GHS 25</h3>
              <p className="text-xs text-[#8E8E93] mt-1 max-w-xs mx-auto">
                Share your code. Your friend gets GHS 15 off, and you get GHS 25 FreshBite Cash!
              </p>
            </div>

            <div className="p-3 bg-[#F6F6F8] rounded-[14px] flex items-center justify-between border border-black/5">
              <span className="font-mono font-black text-sm text-black">BARNABAS25</span>
              <button
                onClick={handleCopyReferral}
                className="px-3 py-1.5 bg-black text-white text-xs font-bold rounded-[8px] apple-press"
              >
                {copiedReferral ? 'Copied!' : 'Copy Code'}
              </button>
            </div>

            <button
              onClick={handleCopyReferral}
              className="w-full bg-[#34C759] text-black font-black py-3.5 rounded-[16px] text-xs flex items-center justify-center gap-2 shadow-lg apple-press"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Invite Link</span>
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL 6: BUSINESS PROFILE --- */}
      {activeModal === 'business' && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-card rounded-[28px] p-5 space-y-4 shadow-2xl animate-slideUp bg-white">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-black" />
                <h3 className="text-base font-extrabold text-black">FreshBite for Business</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F6F8] flex items-center justify-center text-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#545454]">
              Add your company billing information to receive monthly consolidated VAT receipts for office lunches.
            </p>

            <div className="space-y-2 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">Company / Team Name</label>
                <input
                  type="text"
                  defaultValue="Stanbic Heights Ghana Ltd"
                  className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F8] text-black"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">GRA Taxpayer TIN Number</label>
                <input
                  type="text"
                  defaultValue="C00281920X"
                  className="w-full font-mono text-xs px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black"
                />
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full bg-black text-white font-black py-3.5 rounded-[14px] text-xs apple-press shadow-md"
            >
              Save Business Profile
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL 7: INBOX & PROMO DROPS --- */}
      {activeModal === 'inbox' && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex flex-col justify-end p-4 animate-fadeIn">
          <div className="apple-glass-card rounded-[28px] p-5 space-y-4 shadow-2xl animate-slideUp bg-white max-h-[80vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
              <div className="flex items-center gap-2">
                <Inbox className="w-5 h-5 text-black" />
                <h3 className="text-base font-extrabold text-black">Notifications & Inbox</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F6F8] flex items-center justify-center text-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3.5 bg-[#F6F6F8] rounded-[14px] space-y-1 border border-black/5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-black">🎉 GHS 15 OFF: Code OSUFIRST</span>
                  <span className="text-[10px] text-[#34C759] font-bold">Promo</span>
                </div>
                <p className="text-[11px] text-[#545454]">
                  Use promo code <strong>OSUFIRST</strong> on orders over GHS 50 from Osu Kitchen.
                </p>
              </div>

              <div className="p-3.5 bg-[#F6F6F8] rounded-[14px] space-y-1 border border-black/5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-black">🍔 New Menu Item Added</span>
                  <span className="text-[10px] text-[#8E8E93]">Yesterday</span>
                </div>
                <p className="text-[11px] text-[#545454]">
                  Chef Kwaku added <em>Charcoal Grilled Suya Wrap</em> to the catalog!
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full bg-black text-white font-black py-3.5 rounded-[14px] text-xs apple-press shadow-md"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Auth Modal Sheet */}
      {showAuthModal && (
        <AuthModal
          initialMode={authMode}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Driver Onboarding Modal */}
      {showDriverOnboarding && (
        <DriverOnboardingModal onClose={() => setShowDriverOnboarding(false)} />
      )}
    </div>
  );
};
