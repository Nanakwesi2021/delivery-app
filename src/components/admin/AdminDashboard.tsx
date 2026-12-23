import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { API_BASE, api } from '../../services/api';
import { AdminFleetMap } from './AdminFleetMap';
import { AdminSupport } from './AdminSupport';
import { AdminRiders } from './AdminRiders';
import { LiveAnalytics, LiveCustomers, LiveOrderActions, LiveSettings } from './AdminLive';
import { SignOutButton } from '../common/SignOutButton';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Bike,
  TrendingUp,
  Users,
  Settings,
  Search,
  Clock,
  MapPin,
  CheckCircle2,
  DollarSign,
  ChefHat,
  ChevronRight,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Edit2,
  Trash2,
  Plus,
  X,
  Check,
  Image as ImageIcon,
  AlertTriangle,
  Sliders,
  Globe,
  CreditCard,
  MessageSquare,
  Database,
  Copy,
  CheckCircle,
  Save,
  Download,
  Flame,
  Radio,
  Wifi,
  Zap,
  RefreshCw,
  Sparkles,
  LifeBuoy
} from 'lucide-react';
import { OrderStatus, Product } from '../../types';

export const AdminDashboard: React.FC = () => {
  const {
    orders,
    products,
    toggleProductAvailability,
    addProduct,
    editProduct,
    deleteProduct,
    updateOrderStatus,
    isKitchenOnline,
    setIsKitchenOnline,
    adminProfile,
    updateAdminProfile,
    isDemo
  } = useApp();

  const [activeNav, setActiveNav] = useState<
    'operations' | 'menu' | 'drivers' | 'analytics' | 'customers' | 'support' | 'settings'
  >('operations');

  // Menu CRUD State
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>('All');
  const [menuSearchQuery, setMenuSearchQuery] = useState<string>('');

  // Settings State
  const [baseDeliveryFee, setBaseDeliveryFee] = useState<number>(adminProfile?.baseDeliveryFeeGhs || 10.0);
  const [perKmRate, setPerKmRate] = useState<number>(adminProfile?.perKmRateGhs || 2.5);
  const [surgeMultiplier, setSurgeMultiplier] = useState<number>(1.0);
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState<number>(120.0);
  const [driverCommissionPercent, setDriverCommissionPercent] = useState<number>(80);
  const [dispatchStrategy, setDispatchStrategy] = useState<'proximity' | 'batch' | 'roundrobin'>('proximity');
  const [dispatchTimeoutSecs, setDispatchTimeoutSecs] = useState<number>(30);
  const [serviceRadiusKm, setServiceRadiusKm] = useState<number>(8.5);
  const [autoDispatchOnReady, setAutoDispatchOnReady] = useState<boolean>(true);
  const [paystackLiveMode, setPaystackLiveMode] = useState<boolean>(adminProfile?.paystackGatewayLive ?? true);
  const [autoMoMoSettlement, setAutoMoMoSettlement] = useState<boolean>(true);
  const [maxCodLimit, setMaxCodLimit] = useState<number>(200.0);
  const [smsSenderId, setSmsSenderId] = useState<string>('FRESHBITE');
  const [smsTrackingLinks, setSmsTrackingLinks] = useState<boolean>(adminProfile?.smsGatewayLive ?? true);
  const [kitchenSoundAlerts, setKitchenSoundAlerts] = useState<boolean>(true);
  const [isCopiedWebhook, setIsCopiedWebhook] = useState<boolean>(false);
  const [settingsSavedToast, setSettingsSavedToast] = useState<boolean>(false);

  const handleSaveSettings = () => {
    if (updateAdminProfile) {
      updateAdminProfile({
        baseDeliveryFeeGhs: baseDeliveryFee,
        perKmRateGhs: perKmRate,
        paystackGatewayLive: paystackLiveMode,
        smsGatewayLive: smsTrackingLinks
      });
    }
    setSettingsSavedToast(true);
    setTimeout(() => setSettingsSavedToast(false), 3000);
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(`${API_BASE}/payments/webhook`);
    setIsCopiedWebhook(true);
    setTimeout(() => setIsCopiedWebhook(false), 2000);
  };

  const handleDownloadBackup = () => {
    const backupData = {
      timestamp: new Date().toISOString(),
      platform: 'FreshBite Operations Platform Ghana',
      orders,
      products,
      settings: {
        baseDeliveryFee,
        perKmRate,
        surgeMultiplier,
        freeDeliveryThreshold,
        driverCommissionPercent,
        dispatchStrategy,
        serviceRadiusKm
      }
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `freshbite_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Form state
  const [formName, setFormName] = useState<string>('');
  const [formDesc, setFormDesc] = useState<string>('');
  const [formPrice, setFormPrice] = useState<number>(40);
  const [formCategory, setFormCategory] = useState<string>('Burgers');
  const [formImage, setFormImage] = useState<string>('https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80');
  const [formAvailable, setFormAvailable] = useState<boolean>(true);
  // One per line: "Large, 12". Empty add-ons means none.
  const [formSizes, setFormSizes] = useState<string>('Regular, 0');
  const [formAddons, setFormAddons] = useState<string>('');
  const parseOptions = (text: string) =>
    text.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
      const at = line.lastIndexOf(',');
      const price = at === -1 ? NaN : Number(line.slice(at + 1));
      return Number.isFinite(price) ? { name: line.slice(0, at).trim(), price } : { name: line, price: 0 };
    }).filter((o) => o.name);

  const openAddModal = () => {
    setFormName('');
    setFormDesc('');
    setFormPrice(40);
    setFormCategory('Burgers');
    setFormImage('https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80');
    setFormAvailable(true);
    setFormSizes('Regular, 0');
    setFormAddons('');
    setIsAddModalOpen(true);
  };

  const openEditModal = (prod: Product) => {
    setEditingProduct(prod);
    setFormName(prod.name);
    setFormDesc(prod.description);
    setFormPrice(prod.price);
    setFormCategory(prod.category === 'All' ? 'Burgers' : prod.category);
    setFormImage(prod.imageUrl);
    setFormAvailable(prod.isAvailable);
    setFormSizes(prod.sizes.map((s) => `${s.name}, ${s.priceDelta}`).join('\n'));
    setFormAddons(prod.addons.map((a) => `${a.name}, ${a.price}`).join('\n'));
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    // Keep the ids of options that already exist, so open baskets still match.
    const sizes = parseOptions(formSizes).map((o) => ({ id: editingProduct?.sizes.find((s) => s.name === o.name)?.id, name: o.name, priceDelta: o.price }));
    const addons = parseOptions(formAddons).map((o, i) => ({
      id: editingProduct?.addons.find((a) => a.name === o.name)?.id || `add-${Date.now()}-${i}`,
      name: o.name,
      price: Math.max(0, o.price)
    }));
    if (!sizes.length) sizes.push({ id: undefined, name: 'Regular', priceDelta: 0 });

    if (editingProduct) {
      editProduct(editingProduct.id, {
        name: formName.trim(),
        description: formDesc.trim(),
        price: Number(formPrice),
        category: formCategory,
        imageUrl: formImage.trim() || 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
        isAvailable: formAvailable,
        sizes,
        addons
      });
      setEditingProduct(null);
    } else {
      addProduct({
        name: formName.trim(),
        description: formDesc.trim(),
        price: Number(formPrice),
        category: formCategory,
        imageUrl: formImage.trim() || 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
        isAvailable: formAvailable,
        sizes,
        addons
      });
      setIsAddModalOpen(false);
    }
  };

  const handleDeleteProduct = (id: string) => {
    deleteProduct(id);
    setDeleteConfirmId(null);
  };
  const [searchQuery, setSearchQuery] = useState<string>('');

  const needle = searchQuery.trim().toLowerCase();
  const shownOrders = needle
    ? orders.filter((o) => [o.orderNumber, o.customerName, o.customerPhone, o.driver?.name].some((v) => v?.toLowerCase().includes(needle)))
    : orders;
  const activeOrders = orders.filter((o) => o.status !== 'delivered' && o.status !== 'declined');
  const completedOrders = orders.filter((o) => o.status === 'delivered');
  // Demo keeps its showcase numbers; live computes everything from real orders.
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todaysOrders = orders.filter((o) => o.createdAt >= startOfToday.getTime() && o.status !== 'declined');
  const todayRevenue = isDemo
    ? orders.reduce((sum, o) => sum + o.total, 3840.0)
    : todaysOrders
        .filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered')
        .reduce((sum, o) => sum + o.total, 0);

  const prepSamples = orders
    .filter((o) => o.acceptedAt && o.readyAt && o.readyAt > o.acceptedAt)
    .map((o) => (o.readyAt! - o.acceptedAt!) / 60000);
  const avgPrepMins: number | null = isDemo
    ? 16.4
    : prepSamples.length
      ? Math.round((prepSamples.reduce((a, b) => a + b, 0) / prepSamples.length) * 10) / 10
      : null;

  const [onlineDrivers, setOnlineDrivers] = useState<number | null>(null);
  useEffect(() => {
    if (isDemo) return;
    const load = () => api.getAdminOverview().then((o) => setOnlineDrivers(o.onlineDrivers)).catch(() => undefined);
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [isDemo]);
  const ridersDelivering = orders.filter((o) => ['picked_up', 'en_route'].includes(o.status)).length;

  const navItems = [
    { id: 'operations', label: 'Live Operations', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'menu', label: 'Menu Manager', icon: <UtensilsCrossed className="w-4 h-4" /> },
    { id: 'drivers', label: 'Drivers', icon: <Bike className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'support', label: 'Help requests', icon: <LifeBuoy className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> }
  ] as const;

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return <span className="bg-black text-white px-2 py-0.5 rounded-[4px] text-[10px] font-extrabold uppercase">NEW</span>;
      case 'accepted':
      case 'preparing':
        return <span className="bg-black text-white px-2 py-0.5 rounded-[4px] text-[10px] font-extrabold uppercase">PREPARING</span>;
      case 'ready':
        return <span className="bg-black text-white px-2 py-0.5 rounded-[4px] text-[10px] font-extrabold uppercase">{isDemo ? 'DELIVERING' : 'READY'}</span>;
      case 'picked_up':
      case 'en_route':
        return <span className="bg-black text-white px-2 py-0.5 rounded-[4px] text-[10px] font-extrabold uppercase">DELIVERING</span>;
      case 'delivered':
        return <span className="bg-[#F6F6F6] text-[#ABABAB] px-2 py-0.5 rounded-[4px] text-[10px] font-extrabold uppercase">DELIVERED</span>;
      case 'declined':
        return <span className="bg-red-50 text-red-700 px-2 py-0.5 rounded-[4px] text-[10px] font-extrabold uppercase">CANCELLED</span>;
      default:
        return <span className="bg-[#F6F6F6] text-[#545454] px-2 py-0.5 rounded-[4px] text-[10px] font-bold uppercase">{status}</span>;
    }
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row bg-[#F6F6F6] overflow-hidden text-black min-h-0">
      {/* 7.1 BLACK SIDEBAR (220px width) — desktop/tablet only */}
      <nav aria-label="Admin" className="hidden md:flex w-56 bg-[#000000] text-white flex-col justify-between shrink-0 p-4 select-none">
        <div className="space-y-6">
          {/* Logo */}
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="w-7 h-7 bg-white text-black rounded-[6px] flex items-center justify-center font-black text-xs">
              FB
            </div>
            <span className="text-base font-extrabold tracking-tight">FreshBite</span>
          </div>

          {/* Navigation items */}
          <div className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveNav(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-white/10 text-white font-bold'
                      : 'text-[#ABABAB] hover:text-white hover:bg-white/5'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.id === 'operations' && activeOrders.length > 0 && (
                    <span className="ml-auto w-4 h-4 rounded-full bg-white text-black text-[9px] font-bold flex items-center justify-center">
                      {activeOrders.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Admin Profile Footer */}
        <div className="pt-4 border-t border-white/10 flex items-center gap-2.5 px-2">
          <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center font-bold text-xs shrink-0" aria-hidden>
            {adminProfile.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white leading-tight truncate">{adminProfile.name}</p>
            <p className="text-[10px] text-[#ABABAB]">Platform Admin</p>
          </div>
        </div>
      </nav>

      {/* Phone: sidebar becomes a scrollable tab strip */}
      <nav
        aria-label="Admin sections"
        className="md:hidden bg-black text-white shrink-0 flex items-center gap-1.5 px-3 py-2 overflow-x-auto no-scrollbar"
      >
        <div className="w-7 h-7 bg-white text-black rounded-[6px] flex items-center justify-center font-black text-[11px] shrink-0 mr-1" aria-hidden>
          FB
        </div>
        {navItems.map((item) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`shrink-0 flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold whitespace-nowrap ${
                isActive ? 'bg-white text-black font-bold' : 'text-[#CFCFCF] bg-white/10'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.id === 'operations' && activeOrders.length > 0 && (
                <span className={`w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center ${isActive ? 'bg-black text-white' : 'bg-white text-black'}`}>
                  {activeOrders.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Main Operations Area */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#F6F6F6] min-h-0">
        {/* Top Bar */}
        <div className="h-14 bg-white border-b border-[#F0F0F0] px-4 md:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-base font-extrabold text-[#000000] truncate">
              {navItems.find((n) => n.id === activeNav)?.label}
            </h1>
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-black text-white rounded-[100px] text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#06C167] animate-pulse" />
              <span>Live Operations</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeNav === 'operations' && <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-[#ABABAB] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
              <input
                type="search"
                aria-label="Search orders by number, customer, phone or rider"
                placeholder="Order, customer, rider"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-44 lg:w-56 text-xs bg-[#F6F6F6] pl-9 pr-3 py-1.5 rounded-[100px] border border-[#F0F0F0] focus:outline-none"
              />
            </div>}
            <SignOutButton className="w-10 h-10 rounded-full bg-[#F6F6F6] text-black" />
          </div>
        </div>

        {/* 7.2 LIVE OPERATIONS TAB */}
        {activeNav === 'operations' && (
          <div className="flex-1 scroll-area p-4 md:p-6 space-y-6 no-scrollbar">
            {/* KPI Cards (Section 7.2) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              <div className="bg-white p-4 rounded-[12px] border border-[#F0F0F0] shadow-xs">
                <span className="text-xs text-[#ABABAB] block font-medium">Active Orders</span>
                <p className="text-2xl font-black text-[#000000] mt-1">{activeOrders.length}</p>
                <span className="text-[10px] text-[#06C167] font-semibold mt-1 block">
                  Real-time kitchen stream
                </span>
              </div>

              <div className="bg-white p-4 rounded-[12px] border border-[#F0F0F0] shadow-xs">
                <span className="text-xs text-[#ABABAB] block font-medium">Avg. Prep Time</span>
                <p className="text-2xl font-black text-[#000000] mt-1">{avgPrepMins === null ? '—' : `${avgPrepMins} min`}</p>
                <span className="text-[10px] text-[#545454] mt-1 block">
                  Target: &lt; 20 min
                </span>
              </div>

              <div className="bg-white p-4 rounded-[12px] border border-[#F0F0F0] shadow-xs">
                <span className="text-xs text-[#ABABAB] block font-medium">Today's Revenue</span>
                <p className="text-2xl font-black text-[#000000] mt-1">GHS {todayRevenue.toFixed(2)}</p>
                <span className="text-[10px] text-[#06C167] font-semibold mt-1 block">
                  {isDemo ? '+24% vs yesterday' : `${todaysOrders.length} order${todaysOrders.length === 1 ? '' : 's'} today`}
                </span>
              </div>

              <div className="bg-white p-4 rounded-[12px] border border-[#F0F0F0] shadow-xs">
                <span className="text-xs text-[#ABABAB] block font-medium">Online Drivers</span>
                <p className="text-2xl font-black text-[#000000] mt-1">
                  {isDemo ? '12 Riders' : onlineDrivers === null ? '—' : `${onlineDrivers} Rider${onlineDrivers === 1 ? '' : 's'}`}
                </p>
                <span className="text-[10px] text-[#545454] mt-1 block">
                  {isDemo ? '8 delivering • 4 available' : `${ridersDelivering} delivering now`}
                </span>
              </div>
            </div>

            {/* Split layout: Live Map (7.3) & Recent Orders Panel (7.4) */}
            {/* Split layout: Live Map (7.3) & Recent Orders Panel (7.4) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
              {/* 7.3 Live Map: real riders on OpenStreetMap in live mode; illustrated in the demo */}
              {!isDemo ? (
                <div className="lg:col-span-7 bg-white min-w-0 overflow-hidden rounded-[16px] border border-[#F0F0F0] p-4 shadow-xs">
                  <AdminFleetMap />
                </div>
              ) : (
              <div className="lg:col-span-7 bg-white min-w-0 overflow-hidden rounded-[16px] border border-[#F0F0F0] p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-black text-[#000000] uppercase tracking-wider whitespace-nowrap">
                      Accra Live Fleet Command
                    </h3>
                    <span className="flex items-center gap-1 whitespace-nowrap bg-[#34C759]/10 text-[#1F8A3B] text-[9px] font-extrabold px-2 py-0.5 rounded-full border border-[#34C759]/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] animate-pulse" />
                      <span>GPS STREAM LIVE</span>
                    </span>
                  </div>

                  {/* Legend */}
                  <div className="flex items-center gap-3 text-[10px] text-[#545454] whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#34C759]" />
                      <span className="font-semibold text-black">Delivering (3)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#007AFF]" />
                      <span className="font-semibold text-black">Available (1)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#FF9500]" />
                      <span className="font-semibold text-black">Hub (1)</span>
                    </div>
                  </div>
                </div>

                {/* Real-time Accra Dispatch Canvas */}
                <div className="h-80 w-full bg-[#0D0F14] rounded-[12px] relative overflow-hidden border border-black/10 shadow-inner">
                  {/* Detailed Accra Road & Coastline Grid */}
                  <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <pattern id="fleetGrid" width="30" height="30" patternUnits="userSpaceOnUse">
                        <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#181B22" strokeWidth="1" />
                      </pattern>
                      <linearGradient id="oceanGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#0B1A2F" />
                        <stop offset="100%" stopColor="#060D17" />
                      </linearGradient>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#fleetGrid)" />

                    {/* Gulf of Guinea Coastline */}
                    <path
                      d="M 0 290 Q 200 270 400 285 T 800 280 L 800 320 L 0 320 Z"
                      fill="url(#oceanGrad)"
                      opacity="0.8"
                    />
                    <text x="300" y="305" fill="#2E4A6F" fontSize="9" fontWeight="bold" letterSpacing="2">
                      GULF OF GUINEA (ACCRA COAST)
                    </text>

                    {/* Major Arteries / Highways */}
                    {/* Ring Road Central */}
                    <path d="M 0 140 Q 250 170 600 130" stroke="#2A2F3D" strokeWidth="7" fill="none" />
                    <text x="20" y="132" fill="#525B6F" fontSize="8" fontWeight="bold">RING ROAD CENTRAL</text>

                    {/* Liberation Road (To Airport) */}
                    <path d="M 180 0 Q 220 150 250 320" stroke="#323849" strokeWidth="8" fill="none" />
                    <text x="140" y="25" fill="#525B6F" fontSize="8" fontWeight="bold">LIBERATION RD</text>

                    {/* Oxford Street (Osu) */}
                    <path d="M 340 100 Q 320 200 300 320" stroke="#384054" strokeWidth="6" fill="none" />
                    <text x="350" y="190" fill="#34C759" fontSize="8" fontWeight="extrabold">OXFORD ST (OSU)</text>

                    {/* Independence Avenue */}
                    <path d="M 100 20 Q 130 180 160 320" stroke="#262B37" strokeWidth="5" fill="none" />

                    {/* Route Polylines for Active Deliveries */}
                    <path
                      d="M 230 150 Q 280 180 320 240"
                      stroke="#34C759"
                      strokeWidth="3"
                      strokeDasharray="4,4"
                      fill="none"
                      className="animate-pulse"
                    />
                    <path
                      d="M 230 150 Q 200 80 170 50"
                      stroke="#34C759"
                      strokeWidth="2.5"
                      strokeDasharray="4,4"
                      fill="none"
                      className="animate-pulse"
                    />
                  </svg>

                  {/* Rotating Conical Radar Beam from Osu Hub */}
                  <div
                    className="absolute w-72 h-72 pointer-events-none -translate-x-1/2 -translate-y-1/2 animate-radar"
                    style={{
                      left: '230px',
                      top: '150px',
                      background:
                        'conic-gradient(from 0deg, rgba(52, 199, 89, 0.22) 0deg, rgba(52, 199, 89, 0.05) 45deg, transparent 90deg)'
                    }}
                  />

                  {/* 1. FreshBite Osu Ghost Kitchen HQ */}
                  <div className="absolute top-[150px] left-[230px] -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group cursor-pointer">
                    <div className="w-9 h-9 rounded-full bg-black text-[#34C759] border-2 border-[#34C759] flex items-center justify-center font-black shadow-[0_0_20px_rgba(52,199,89,0.5)]">
                      <ChefHat className="w-5 h-5" />
                    </div>
                    <div className="bg-black/90 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full mt-1 border border-white/20 shadow-md whitespace-nowrap">
                      FreshBite Osu Hub (HQ)
                    </div>
                  </div>

                  {/* 2. Kwame Mensah (Delivering Order #1042) */}
                  <div className="absolute top-[240px] left-[320px] -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group cursor-pointer">
                    <div className="relative">
                      <div className="w-8 h-8 rounded-full bg-[#34C759]/30 animate-radar-pulse absolute -inset-0" />
                      <div className="w-7 h-7 rounded-full bg-black text-[#34C759] border-2 border-[#34C759] flex items-center justify-center shadow-lg relative z-10">
                        <Bike className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="bg-black/90 text-[#34C759] text-[9px] font-black px-1.5 py-0.2 rounded-full mt-0.5 border border-[#34C759]/40 shadow-md whitespace-nowrap">
                      Kwame • 34 km/h
                    </div>
                  </div>

                  {/* 3. Kofi Boateng (Available on Standby) */}
                  <div className="absolute top-[120px] left-[370px] -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group cursor-pointer">
                    <div className="w-7 h-7 rounded-full bg-black text-[#007AFF] border-2 border-[#007AFF] flex items-center justify-center shadow-md">
                      <Bike className="w-3.5 h-3.5" />
                    </div>
                    <div className="bg-black/90 text-[#007AFF] text-[9px] font-bold px-1.5 py-0.2 rounded-full mt-0.5 border border-[#007AFF]/40 shadow-md whitespace-nowrap">
                      Kofi (Standby)
                    </div>
                  </div>

                  {/* 4. Ama Darko (En Route to Airport City) */}
                  <div className="absolute top-[50px] left-[170px] -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group cursor-pointer">
                    <div className="w-7 h-7 rounded-full bg-black text-[#34C759] border-2 border-[#34C759] flex items-center justify-center shadow-md">
                      <Bike className="w-3.5 h-3.5" />
                    </div>
                    <div className="bg-black/90 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full mt-0.5 border border-white/20 shadow-md whitespace-nowrap">
                      Ama • Airport City
                    </div>
                  </div>

                  {/* Live Dispatch Telemetry Bottom Bar */}
                  <div className="absolute bottom-2 left-2 right-2 z-20 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-[8px] border border-white/10 flex items-center justify-between text-[10px] text-white/80">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" />
                      <span className="font-mono font-semibold">Cluster: Osu & Airport Zone</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span>4 Active Couriers</span>
                      <span className="text-[#34C759]">98.4% On-Time</span>
                      <span>Latency: 12ms</span>
                    </div>
                  </div>
                </div>
              </div>

              )}

              {/* 7.4 Recent Orders Panel */}
              <div className={`lg:col-span-5 bg-white min-w-0 rounded-[12px] border border-[#F0F0F0] p-4 flex flex-col shadow-xs`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-extrabold text-[#000000] uppercase tracking-wider">
                    Recent Orders ({shownOrders.length})
                  </h3>
                  <span className="text-[10px] text-[#ABABAB] font-bold">Auto-syncing</span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 max-h-80 no-scrollbar">
                  {shownOrders.length === 0 && <p className="text-xs text-[#545454] py-4 text-center">No orders found.</p>}
                  {shownOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className={`p-3 rounded-[8px] border border-[#F0F0F0] space-y-1.5 transition-all ${
                        ord.status === 'delivered' && !ord.refund ? 'opacity-40 bg-[#FAFAFA]' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#000000]">#{ord.orderNumber}</span>
                          <span className="text-[10px] text-[#ABABAB]">({ord.customerName})</span>
                        </div>
                        {getStatusBadge(ord.status)}
                      </div>

                      <p className="text-[11px] text-[#545454] truncate">
                        {ord.items.map((i) => `${i.quantity}x ${i.product.name}`).join(', ')}
                      </p>

                      <div className="flex items-center justify-between pt-1 border-t border-[#F0F0F0] text-[11px]">
                        <span className="font-extrabold text-[#000000]">
                          GHS {ord.total.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-[#ABABAB]">
                          {ord.paymentMethod.toUpperCase()}
                          {!isDemo && ` • ${ord.paymentStatus === 'paid' ? 'paid' : 'not paid'}`}
                        </span>
                      </div>
                      {!isDemo && ord.driver && <p className="text-[11px] text-[#545454]">Rider: {ord.driver.name}</p>}
                      {!isDemo && <LiveOrderActions order={ord} />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MENU MANAGER TAB */}
        {activeNav === 'menu' && (
          <div className="flex-1 scroll-area p-4 md:p-6 space-y-5 no-scrollbar">
            {/* Top Header & Actions */}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#000000]">Ghost Kitchen Menu Manager</h3>
                <p className="text-xs text-[#545454]">Add new dishes, edit pricing, or toggle stock in real-time</p>
              </div>

              <button
                onClick={openAddModal}
                className="bg-black text-white px-4 py-2 rounded-[8px] text-xs font-bold flex items-center gap-1.5 shadow-xs hover:bg-neutral-800 active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Dish</span>
              </button>
            </div>

            {/* Filter Pills & Search */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                {(['All', 'Burgers', 'Wraps', 'Sides', 'Drinks', 'Smoothies'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setMenuCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-[100px] text-xs font-bold transition-all ${
                      menuCategoryFilter === cat
                        ? 'bg-black text-white shadow-xs'
                        : 'bg-white text-[#545454] border border-[#F0F0F0] hover:bg-[#F6F6F6]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#ABABAB]" />
                <input
                  type="text"
                  placeholder="Search dishes..."
                  value={menuSearchQuery}
                  onChange={(e) => setMenuSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#F0F0F0] rounded-[8px] text-xs font-medium focus:outline-none focus:border-black"
                />
              </div>
            </div>

            {/* Products Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {products
                .filter((p) => {
                  const matchCat = menuCategoryFilter === 'All' || p.category === menuCategoryFilter;
                  const matchSearch =
                    p.name.toLowerCase().includes(menuSearchQuery.toLowerCase()) ||
                    p.description.toLowerCase().includes(menuSearchQuery.toLowerCase());
                  return matchCat && matchSearch;
                })
                .map((prod) => (
                  <div
                    key={prod.id}
                    className="p-4 bg-white rounded-[12px] border border-[#F0F0F0] flex items-center justify-between gap-3 shadow-xs hover:border-[#E0E0E0] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-[10px] overflow-hidden bg-[#F6F6F6] shrink-0 border border-[#F0F0F0]">
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80';
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-[#000000] truncate">{prod.name}</h4>
                          <span className="text-[9px] font-bold bg-[#F6F6F6] text-[#545454] px-1.5 py-0.2 rounded shrink-0">
                            {prod.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#545454] truncate max-w-[160px] sm:max-w-[200px] mt-0.5">
                          {prod.description}
                        </p>
                        <span className="text-xs font-extrabold text-[#000000] block mt-1">
                          GHS {prod.price.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* In Stock / Sold Out Toggle */}
                      <button
                        onClick={() => toggleProductAvailability(prod.id)}
                        className={`px-2.5 py-1.5 rounded-[100px] text-[11px] font-bold transition-all ${
                          prod.isAvailable
                            ? 'bg-black text-white hover:bg-neutral-800'
                            : 'bg-[#F6F6F6] text-[#ABABAB] hover:bg-[#EAEAEA]'
                        }`}
                        title={prod.isAvailable ? 'Click to mark Sold Out' : 'Click to mark In Stock'}
                      >
                        {prod.isAvailable ? 'In Stock' : 'Sold Out'}
                      </button>

                      {/* Edit Button */}
                      <button
                        onClick={() => openEditModal(prod)}
                        className="w-8 h-8 rounded-[8px] bg-[#F6F6F6] hover:bg-black hover:text-white text-black flex items-center justify-center transition-colors"
                        title="Edit Dish"
                        aria-label={`Edit ${prod.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete Button */}
                      <button
                        onClick={() => setDeleteConfirmId(prod.id)}
                        className="w-8 h-8 rounded-[8px] bg-[#F6F6F6] hover:bg-red-600 hover:text-white text-[#ABABAB] flex items-center justify-center transition-colors"
                        title="Delete Dish"
                        aria-label={`Delete ${prod.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* DRIVERS TAB */}
        {activeNav === 'support' &&
          (isDemo ? (
            <div className="flex-1 p-6 text-xs text-[#545454]">Customer help requests appear here when the app is connected to the live backend.</div>
          ) : (
            <AdminSupport />
          ))}

        {activeNav === 'drivers' && !isDemo && <AdminRiders />}

        {activeNav === 'drivers' && isDemo && (
          <div className="flex-1 scroll-area p-4 md:p-6 space-y-4 no-scrollbar">
            <h3 className="text-base font-extrabold text-[#000000]">Dedicated Rider Fleet</h3>
            <div className="space-y-3">
              {[
                { name: 'Kwame Mensah', plate: 'GE-4921-23', status: 'Delivering', trips: 8, rating: 4.95 },
                { name: 'Kofi Danquah', plate: 'GW-1823-22', status: 'Available', trips: 6, rating: 4.90 },
                { name: 'Emmanuel Asante', plate: 'GT-9012-24', status: 'Available', trips: 9, rating: 4.88 },
                { name: 'Samuel Owusu', plate: 'GE-3091-23', status: 'Offline', trips: 4, rating: 4.92 }
              ].map((drv, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-white rounded-[12px] border border-[#F0F0F0] flex items-center justify-between shadow-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#F6F6F6] flex items-center justify-center font-bold text-xs">
                      {drv.name.split(' ').map((n) => n[0]).join('')}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#000000]">{drv.name}</h4>
                      <p className="text-[10px] text-[#545454]">{drv.plate} • {drv.trips} deliveries today</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-black">{drv.rating} ★</span>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-[100px] uppercase ${
                        drv.status === 'Delivering'
                          ? 'bg-[#545454] text-white'
                          : drv.status === 'Available'
                          ? 'bg-black text-white'
                          : 'bg-[#F6F6F6] text-[#ABABAB]'
                      }`}
                    >
                      {drv.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {activeNav === 'analytics' && !isDemo && <LiveAnalytics />}
        {activeNav === 'customers' && !isDemo && <LiveCustomers />}
        {activeNav === 'settings' && !isDemo && <LiveSettings />}
        {activeNav === 'analytics' && isDemo && (
          <div className="flex-1 scroll-area p-4 md:p-6 space-y-4 no-scrollbar">
            <h3 className="text-base font-extrabold text-[#000000]">Performance & Revenue Metrics</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
              <div className="bg-white p-4 rounded-[12px] border border-[#F0F0F0]">
                <span className="text-xs text-[#ABABAB] font-bold">Top Selling Item</span>
                <p className="text-sm font-extrabold text-[#000000] mt-1">Crispy Spiced Kelewele</p>
                <p className="text-[10px] text-[#545454] mt-0.5">920 units sold</p>
              </div>
              <div className="bg-white p-4 rounded-[12px] border border-[#F0F0F0]">
                <span className="text-xs text-[#ABABAB] font-bold">Avg Order Value</span>
                <p className="text-sm font-extrabold text-[#000000] mt-1">GHS 64.50</p>
                <p className="text-[10px] text-[#06C167] font-semibold mt-0.5">+12% vs market</p>
              </div>
              <div className="bg-white p-4 rounded-[12px] border border-[#F0F0F0]">
                <span className="text-xs text-[#ABABAB] font-bold">MoMo Payment Share</span>
                <p className="text-sm font-extrabold text-[#000000] mt-1">84.2% MTN MoMo</p>
                <p className="text-[10px] text-[#545454] mt-0.5">11.8% Card, 4.0% Cash</p>
              </div>
            </div>
          </div>
        )}

        {/* CUSTOMERS DIRECTORY TAB */}
        {activeNav === 'customers' && isDemo && (
          <div className="flex-1 scroll-area p-4 md:p-6 space-y-4 no-scrollbar">
            <div>
              <h3 className="text-base font-extrabold text-[#000000]">Registered Customer Directory</h3>
              <p className="text-xs text-[#545454]">Active customers ordering in Greater Accra</p>
            </div>

            <div className="bg-white rounded-[12px] border border-[#F0F0F0] overflow-x-auto shadow-xs">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="bg-[#F6F6F6] text-[#545454] font-bold border-b border-[#F0F0F0]">
                  <tr>
                    <th className="p-3.5">Customer Name</th>
                    <th className="p-3.5">Phone (MoMo)</th>
                    <th className="p-3.5">Primary Location</th>
                    <th className="p-3.5">Total Orders</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0]">
                  {[
                    { name: 'Ama Serwaa', phone: '024 123 4567', loc: '14 Oxford St, Osu', orders: 18, status: 'Active VIP' },
                    { name: 'Kofi Mensah', phone: '050 333 4499', loc: 'Ring Road Central', orders: 12, status: 'Active' },
                    { name: 'Abena Osei', phone: '027 888 1200', loc: 'Airport Residential', orders: 24, status: 'Active VIP' },
                    { name: 'Kwesi Appiah', phone: '024 777 9911', loc: 'Cantonments', orders: 7, status: 'Active' }
                  ].map((cust, idx) => (
                    <tr key={idx} className="hover:bg-[#FAFAFA]">
                      <td className="p-3.5 font-bold text-black flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center text-[10px]">
                          {cust.name[0]}
                        </div>
                        <span>{cust.name}</span>
                      </td>
                      <td className="p-3.5 font-mono text-[#545454]">{cust.phone}</td>
                      <td className="p-3.5 text-[#545454]">{cust.loc}</td>
                      <td className="p-3.5 font-bold text-black">{cust.orders} orders</td>
                      <td className="p-3.5">
                        <span className="bg-[#06C167]/15 text-black px-2 py-0.5 rounded-full text-[10px] font-bold">
                          {cust.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SETTINGS / ADMIN PROFILE TAB */}
        {activeNav === 'settings' && isDemo && (
          <div className="flex-1 scroll-area p-4 md:p-6 space-y-6 no-scrollbar relative">
            {/* Header & Save Confirmation Toast */}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#000000]">Platform Owner & System Settings</h3>
                <p className="text-xs text-[#545454]">Ghana Operations, GhIPSS Payment Gateways, Dispatch & Fleet Routing</p>
              </div>

              {settingsSavedToast && (
                <div className="flex items-center gap-2 bg-[#34C759] text-black px-4 py-2 rounded-[10px] text-xs font-black shadow-lg animate-bounce">
                  <CheckCircle className="w-4 h-4 stroke-[3]" />
                  <span>Platform Settings Saved & Synced Live!</span>
                </div>
              )}
            </div>

            {/* 1. Admin Profile & Ownership Card */}
            <div className="p-5 rounded-[16px] bg-white border border-[#F0F0F0] flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-black text-white flex items-center justify-center font-black text-base shadow-md">
                  BE
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-extrabold text-black">Barnabas Eshun</h4>
                    <span className="bg-black text-white text-[9px] font-black px-2.5 py-0.5 rounded-full">
                      Super Admin
                    </span>
                  </div>
                  <p className="text-xs text-[#545454] mt-0.5">Platform Owner & Operations Director</p>
                  <p className="text-[11px] text-[#8E8E93] mt-0.5">
                    barnabas@freshbite.gh • +233 24 555 0192 • Hub: Osu Oxford St
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-bold text-[#8E8E93] block">OPERATIONS CLUSTER</span>
                <span className="text-xs font-extrabold text-[#34C759] flex items-center gap-1 justify-end mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" />
                  Accra Central (Active)
                </span>
              </div>
            </div>

            {/* 2. Ghana Pricing, Surge & Commission Matrix */}
            <div className="bg-white p-5 rounded-[16px] border border-[#F0F0F0] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-black" />
                  <h4 className="text-xs font-black text-black uppercase tracking-wider">
                    Ghana Delivery Pricing & Surge Matrix (GHS)
                  </h4>
                </div>
                <span className="text-[10px] text-[#8E8E93] font-semibold">Live Algorithm</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">Base Delivery Fee (GHS)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={baseDeliveryFee}
                    onChange={(e) => setBaseDeliveryFee(Number(e.target.value))}
                    className="w-full font-bold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  />
                  <span className="text-[10px] text-[#8E8E93] mt-0.5 block">Default fee for first 2 km</span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">Per-Kilometer Distance Rate (GHS/km)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={perKmRate}
                    onChange={(e) => setPerKmRate(Number(e.target.value))}
                    className="w-full font-bold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  />
                  <span className="text-[10px] text-[#8E8E93] mt-0.5 block">Applied after 2.0 km baseline</span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">Free Delivery Threshold (GHS)</label>
                  <input
                    type="number"
                    value={freeDeliveryThreshold}
                    onChange={(e) => setFreeDeliveryThreshold(Number(e.target.value))}
                    className="w-full font-bold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  />
                  <span className="text-[10px] text-[#8E8E93] mt-0.5 block">Free delivery above this basket size</span>
                </div>
              </div>

              {/* Surge Multiplier Selectors */}
              <div className="pt-2">
                <label className="block text-[11px] font-bold text-[#545454] mb-1.5">
                  Live Dynamic Surge Multiplier (Accra Weather & Demand)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { label: '1.0x Normal', val: 1.0, desc: 'Clear weather & standard flow' },
                    { label: '1.25x Rain / Rush', val: 1.25, desc: 'Evening peak & rain shower' },
                    { label: '1.5x High Demand 🔥', val: 1.5, desc: 'Kitchen backlogged & peak rush' },
                    { label: '2.0x Holiday Surge', val: 2.0, desc: 'Maximum holiday dispatch rate' }
                  ].map((s) => (
                    <button
                      key={s.val}
                      type="button"
                      onClick={() => setSurgeMultiplier(s.val)}
                      className={`p-2.5 rounded-[10px] text-left border transition-all apple-press ${
                        surgeMultiplier === s.val
                          ? 'border-black bg-black text-white shadow-sm'
                          : 'border-[#F0F0F0] bg-[#F6F6F6] text-[#545454] hover:bg-[#EAEAEA]'
                      }`}
                    >
                      <span className="text-xs font-black block">{s.label}</span>
                      <span className={`text-[10px] mt-0.5 block ${surgeMultiplier === s.val ? 'text-white/70' : 'text-[#8E8E93]'}`}>
                        {s.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Dispatch & Fleet Routing Automation */}
            <div className="bg-white p-5 rounded-[16px] border border-[#F0F0F0] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                <div className="flex items-center gap-2">
                  <Bike className="w-4 h-4 text-black" />
                  <h4 className="text-xs font-black text-black uppercase tracking-wider">
                    Dispatch Engine & Rider Matching Strategy
                  </h4>
                </div>
                <span className="text-[10px] text-[#34C759] font-bold">Auto-Dispatch Active</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'proximity',
                    title: 'Smart Proximity (Fastest)',
                    desc: 'Assigns nearest available rider to Osu Kitchen first'
                  },
                  {
                    id: 'batch',
                    title: 'Batch Grouping',
                    desc: 'Combines multiple orders going to same neighborhood (e.g. Cantonments)'
                  },
                  {
                    id: 'roundrobin',
                    title: 'Equal Round-Robin',
                    desc: 'Distributes order offers equally among all online fleet couriers'
                  }
                ].map((strat) => (
                  <button
                    key={strat.id}
                    type="button"
                    onClick={() => setDispatchStrategy(strat.id as any)}
                    className={`p-3 rounded-[12px] text-left border transition-all apple-press ${
                      dispatchStrategy === strat.id
                        ? 'border-black bg-black text-white shadow-sm'
                        : 'border-[#F0F0F0] bg-[#F6F6F6] text-[#545454] hover:bg-[#EAEAEA]'
                    }`}
                  >
                    <span className="text-xs font-black block">{strat.title}</span>
                    <span className={`text-[10px] mt-1 block ${dispatchStrategy === strat.id ? 'text-white/70' : 'text-[#8E8E93]'}`}>
                      {strat.desc}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">
                    Rider Job Offer Acceptance Timeout (Seconds)
                  </label>
                  <input
                    type="number"
                    value={dispatchTimeoutSecs}
                    onChange={(e) => setDispatchTimeoutSecs(Number(e.target.value))}
                    className="w-full font-bold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  />
                  <span className="text-[10px] text-[#8E8E93] mt-0.5 block">Time before offer rolls to next courier (standard 30s)</span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">
                    Maximum Service Radius (Kilometers)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={serviceRadiusKm}
                    onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
                    className="w-full font-bold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  />
                  <span className="text-[10px] text-[#8E8E93] mt-0.5 block">Radius from Osu Ghost Kitchen Hub (covers Accra central)</span>
                </div>
              </div>
            </div>

            {/* 4. Payment Gateways & MoMo Escrow */}
            <div className="bg-white p-5 rounded-[16px] border border-[#F0F0F0] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-black" />
                  <h4 className="text-xs font-black text-black uppercase tracking-wider">
                    GhIPSS, Paystack & Mobile Money Escrow Settings
                  </h4>
                </div>
                <span className="bg-[#34C759]/15 text-[#34C759] text-[10px] font-black px-2 py-0.5 rounded-full border border-[#34C759]/30">
                  Direct GhIPSS Settled
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* Paystack Card */}
                <div className="p-3.5 bg-[#F6F6F6] rounded-[12px] border border-[#F0F0F0] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-black text-xs">Paystack Ghana (Cards & MoMo)</span>
                    <button
                      type="button"
                      onClick={() => setPaystackLiveMode(!paystackLiveMode)}
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        paystackLiveMode
                          ? 'bg-[#34C759] text-black border-[#34C759]'
                          : 'bg-amber-400 text-black border-amber-500'
                      }`}
                    >
                      {paystackLiveMode ? 'LIVE MODE' : 'TEST MODE'}
                    </button>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#545454] mb-1">Webhook Endpoint</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={`${API_BASE}/payments/webhook`}
                        className="w-full font-mono text-[10px] px-2.5 py-1.5 rounded-[6px] bg-white border border-[#E0E0E0] text-black"
                      />
                      <button
                        type="button"
                        onClick={handleCopyWebhook}
                        className="px-2.5 py-1.5 bg-black text-white text-[10px] font-bold rounded-[6px] apple-press whitespace-nowrap"
                      >
                        {isCopiedWebhook ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* MoMo Auto-Settlement Card */}
                <div className="p-3.5 bg-[#F6F6F6] rounded-[12px] border border-[#F0F0F0] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-black text-xs">Daily MoMo Payout Schedule</span>
                    <span className="text-[10px] font-bold text-[#34C759]">23:59 GMT (Daily)</span>
                  </div>
                  <p className="text-[11px] text-[#545454]">
                    Automated batch disbursement to driver wallets (MTN MoMo, Telecel Cash & AT Money).
                  </p>
                  <div>
                    <label className="block text-[10px] font-bold text-[#545454] mb-1">Max Cash on Delivery Limit (GHS)</label>
                    <input
                      type="number"
                      value={maxCodLimit}
                      onChange={(e) => setMaxCodLimit(Number(e.target.value))}
                      className="w-full font-bold px-2.5 py-1.5 rounded-[6px] bg-white border border-[#E0E0E0] text-black focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 5. SMS Gateway & Notifications */}
            <div className="bg-white p-5 rounded-[16px] border border-[#F0F0F0] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-black" />
                  <h4 className="text-xs font-black text-black uppercase tracking-wider">
                    Customer SMS & Live Order Tracking Links
                  </h4>
                </div>
                <span className="bg-[#34C759]/15 text-[#34C759] text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#34C759]/30">
                  Hubtel & Arkesel Connected
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">Registered SMS Sender ID</label>
                  <input
                    type="text"
                    maxLength={11}
                    value={smsSenderId}
                    onChange={(e) => setSmsSenderId(e.target.value.toUpperCase())}
                    className="w-full font-bold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  />
                  <span className="text-[10px] text-[#8E8E93] mt-0.5 block">Approved by National Communications Authority (NCA)</span>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smsTrackingLinks}
                      onChange={(e) => setSmsTrackingLinks(e.target.checked)}
                      className="w-4 h-4 accent-black rounded cursor-pointer"
                    />
                    <span className="font-bold text-black text-xs">Include Live GPS Tracking URL in SMS</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={kitchenSoundAlerts}
                      onChange={(e) => setKitchenSoundAlerts(e.target.checked)}
                      className="w-4 h-4 accent-black rounded cursor-pointer"
                    />
                    <span className="font-bold text-black text-xs">Enable Kitchen KDS Audio Alarm on Incoming Orders</span>
                  </label>
                </div>
              </div>
            </div>

            {/* 6. Database Snapshot & Fleet Maintenance */}
            <div className="bg-white p-5 rounded-[16px] border border-[#F0F0F0] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-black" />
                  <h4 className="text-xs font-black text-black uppercase tracking-wider">
                    Database Health & System Backup
                  </h4>
                </div>
                <span className="text-[10px] font-mono text-[#8E8E93]">Node.js Express 5185 • Database: Persistent</span>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-xs font-extrabold text-black">Export Full System Snapshot</h5>
                  <p className="text-[11px] text-[#545454] mt-0.5">
                    Includes all menu catalog, active/historical orders, driver stats, and platform config as JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="bg-[#F6F6F6] text-black border border-[#E0E0E0] hover:bg-[#EAEAEA] px-3.5 py-2 rounded-[8px] text-xs font-bold flex items-center gap-1.5 apple-press shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Backup (.json)</span>
                </button>
              </div>
            </div>

            {/* Floating Sticky Save Button Bar */}
            <div className="sticky bottom-0 bg-white/90 backdrop-blur-md p-4 rounded-[16px] border border-[#E0E0E0] flex items-center justify-between shadow-lg z-30">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#34C759]" />
                <span className="text-xs font-bold text-black">
                  All changes sync instantly to Customer, Kitchen, and Driver apps.
                </span>
              </div>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="bg-black text-white px-6 py-2.5 rounded-[10px] text-xs font-black flex items-center gap-2 hover:bg-neutral-800 apple-press shadow-md"
              >
                <Save className="w-4 h-4" />
                <span>Save Platform Settings</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ADD / EDIT PRODUCT MODAL */}
      {(isAddModalOpen || editingProduct) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-[20px] max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl border border-neutral-200 animate-scaleIn">
            <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-black">
                  {editingProduct ? 'Edit Menu Dish' : 'Add New Ghost Kitchen Dish'}
                </h3>
                <p className="text-xs text-[#545454]">
                  Updates will instantly reflect on customer & kitchen display
                </p>
              </div>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingProduct(null);
                }}
                className="w-8 h-8 rounded-full bg-[#F6F6F6] flex items-center justify-center text-black hover:bg-[#EAEAEA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">
                  Dish Title / Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Suya Glazed Smash Burger"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">
                    Price (GHS) *
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#545454] mb-1">
                    Category *
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                    className="w-full font-semibold px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                  >
                    <option value="Burgers">Burgers</option>
                    <option value="Wraps">Wraps</option>
                    <option value="Sides">Sides</option>
                    <option value="Drinks">Drinks</option>
                    <option value="Smoothies">Smoothies</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">
                  Description / Ingredients
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Smashed beef patties, Ghanaian spiced pepper sauce, cheddar..."
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full font-medium px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([['Sizes', formSizes, setFormSizes, 'Regular, 0\nLarge, 12'], ['Add-ons', formAddons, setFormAddons, 'Extra sauce, 4']] as const).map(([label, value, set, hint]) => (
                  <label key={label} className="block text-[11px] font-bold text-[#545454]">
                    {label}: name, extra GHS
                    <textarea
                      rows={3}
                      placeholder={hint}
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      className="mt-1 w-full font-medium px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black"
                    />
                  </label>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#545454] mb-1">
                  Food Photo URL
                </label>
                <input
                  type="text"
                  placeholder="https://images.unsplash.com/..."
                  value={formImage}
                  onChange={(e) => setFormImage(e.target.value)}
                  className="w-full font-medium px-3 py-2 rounded-[8px] border border-[#F0F0F0] bg-[#F6F6F6] text-black focus:outline-none focus:border-black text-[11px]"
                />
                {/* Photo Presets */}
                <div className="flex gap-1.5 mt-1.5 overflow-x-auto no-scrollbar">
                  {[
                    { label: '🍔 Burger', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80' },
                    { label: '🌯 Wrap', url: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=600&q=80' },
                    { label: '🍟 Fries', url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80' },
                    { label: '🍌 Kelewele', url: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=600&q=80' },
                    { label: '🍹 Sobolo', url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80' }
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setFormImage(preset.url)}
                      className="px-2 py-1 bg-[#F6F6F6] hover:bg-[#EAEAEA] rounded-[4px] text-[10px] font-bold text-[#545454] shrink-0"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stock toggle */}
              <div className="flex items-center justify-between p-3 rounded-[8px] bg-[#F6F6F6] border border-[#F0F0F0]">
                <div>
                  <p className="font-bold text-black">Available for Online Order</p>
                  <p className="text-[10px] text-[#545454]">Show dish in customer menu right away</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormAvailable(!formAvailable)}
                  className={`w-10 h-6 rounded-full transition-colors flex items-center px-1 ${
                    formAvailable ? 'bg-black' : 'bg-[#ABABAB]'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      formAvailable ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingProduct(null);
                  }}
                  className="w-1/2 py-2.5 bg-[#F6F6F6] text-[#545454] rounded-[8px] font-bold hover:bg-[#EAEAEA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 bg-black text-white rounded-[8px] font-bold hover:bg-neutral-800 flex items-center justify-center gap-1"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingProduct ? 'Save Changes' : 'Create Dish'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-[16px] max-w-sm w-full p-5 space-y-4 shadow-2xl border border-neutral-200 animate-scaleIn">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-black">Delete Dish?</h4>
                <p className="text-xs text-[#545454]">This item will be removed from the menu.</p>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="w-1/2 py-2 bg-[#F6F6F6] text-[#545454] rounded-[8px] text-xs font-bold hover:bg-[#EAEAEA]"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteProduct(deleteConfirmId)}
                className="w-1/2 py-2 bg-red-600 text-white rounded-[8px] text-xs font-bold hover:bg-red-700"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
