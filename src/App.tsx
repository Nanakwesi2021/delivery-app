import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { DeviceFrame } from './components/common/DeviceFrame';
import { AppPortalLauncher } from './components/common/AppPortalLauncher';
import { OnboardingAuthModal } from './components/customer/OnboardingAuthModal';
import { BottomNav, CustomerTab } from './components/customer/BottomNav';
import { HomeScreen } from './components/customer/HomeScreen';
import { SearchScreen } from './components/customer/SearchScreen';
import { OrdersHistoryScreen } from './components/customer/OrdersHistoryScreen';
import { CartCheckoutView } from './components/customer/CartCheckoutView';
import { OrderTrackingView } from './components/customer/OrderTrackingView';
import { Order } from './types';
import { useIsCompactDevice } from './hooks/useMediaQuery';

// The kitchen, driver and admin apps are separate products; split them out so
// customers on mobile data only download the customer app.
const VendorKitchenApp = lazy(() =>
  import('./components/vendor/VendorKitchenApp').then((m) => ({ default: m.VendorKitchenApp }))
);
const DriverApp = lazy(() =>
  import('./components/driver/DriverApp').then((m) => ({ default: m.DriverApp }))
);
const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

// Account screen is large and rarely the first thing opened; fetch it in the background.
const loadProfileScreen = () => import('./components/customer/ProfileScreen');
const ProfileScreen = lazy(() => loadProfileScreen().then((m) => ({ default: m.ProfileScreen })));

const RoleLoading: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <div
    role="status"
    aria-label="Loading"
    className={`flex-1 flex items-center justify-center ${dark ? 'bg-black' : ''}`}
  >
    <span
      className={`w-6 h-6 rounded-full border-2 animate-spin ${
        dark ? 'border-white/20 border-t-white' : 'border-black/10 border-t-black'
      }`}
    />
  </div>
);

const MainAppContent: React.FC = () => {
  const { role, isOnboarded, setActiveOrder } = useApp();
  const [customerTab, setCustomerTab] = useState<CustomerTab>('home');
  const [activeSubView, setActiveSubView] = useState<'none' | 'cart' | 'tracking'>('none');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(!isOnboarded);
  const isCompact = useIsCompactDevice();

  useEffect(() => {
    if (role !== 'customer') return;
    const idle = (window as any).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1500));
    idle(() => loadProfileScreen());
  }, [role]);

  const handleSelectOrderFromHistory = (order: Order) => {
    setActiveOrder(order);
    setActiveSubView('tracking');
  };

  return (
    <>
      <DeviceFrame>
        {/* ROLE 1: PURE CUSTOMER APP */}
        {role === 'customer' && (
          <div className="flex-1 flex flex-col overflow-hidden relative">
            {activeSubView === 'cart' && (
              <CartCheckoutView
                onBack={() => setActiveSubView('none')}
                onOrderCompleted={() => setActiveSubView('tracking')}
              />
            )}

            {activeSubView === 'tracking' && (
              <OrderTrackingView onBack={() => setActiveSubView('none')} />
            )}

            {activeSubView === 'none' && (
              <>
                <div className="flex-1 flex flex-col overflow-hidden">
                  {customerTab === 'home' && (
                    <HomeScreen
                      onOpenCart={() => setActiveSubView('cart')}
                      onOpenTracking={() => setActiveSubView('tracking')}
                    />
                  )}
                  {customerTab === 'search' && <SearchScreen />}
                  {customerTab === 'orders' && (
                    <OrdersHistoryScreen
                      onSelectOrder={handleSelectOrderFromHistory}
                    />
                  )}
                  {customerTab === 'profile' && (
                    <Suspense fallback={<RoleLoading />}>
                      <ProfileScreen />
                    </Suspense>
                  )}
                </div>

                <BottomNav
                  activeTab={customerTab}
                  onChangeTab={(t) => setCustomerTab(t)}
                />
              </>
            )}

            {showOnboarding && (
              <OnboardingAuthModal onClose={() => setShowOnboarding(false)} />
            )}
          </div>
        )}

        {role !== 'customer' && (
          <Suspense fallback={<RoleLoading dark={role === 'driver'} />}>
            {/* ROLE 2: PURE KITCHEN TABLET APP */}
            {role === 'vendor' && <VendorKitchenApp />}

            {/* ROLE 3: PURE DRIVER MOBILE APP */}
            {role === 'driver' && <DriverApp />}

            {/* ROLE 4: PURE ADMIN DESKTOP DASHBOARD */}
            {role === 'admin' && <AdminDashboard />}
          </Suspense>
        )}
      </DeviceFrame>

      {/* Demo multi-app switcher: desktop showcase only. On phones it covered the
          bottom tab bar and isn't something real customers should see. */}
      {!isCompact && <AppPortalLauncher />}
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
