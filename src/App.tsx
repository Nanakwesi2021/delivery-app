import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { DeviceFrame } from './components/common/DeviceFrame';
import { AppPortalLauncher } from './components/common/AppPortalLauncher';
import { OnboardingAuthModal } from './components/customer/OnboardingAuthModal';
import { BottomNav, CustomerTab } from './components/customer/BottomNav';
import { HomeScreen } from './components/customer/HomeScreen';
import { SearchScreen } from './components/customer/SearchScreen';
import { OrdersHistoryScreen } from './components/customer/OrdersHistoryScreen';
import { ProfileScreen } from './components/customer/ProfileScreen';
import { CartCheckoutView } from './components/customer/CartCheckoutView';
import { OrderTrackingView } from './components/customer/OrderTrackingView';
import { VendorKitchenApp } from './components/vendor/VendorKitchenApp';
import { DriverApp } from './components/driver/DriverApp';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { Order } from './types';

const MainAppContent: React.FC = () => {
  const { role, isOnboarded, setActiveOrder } = useApp();
  const [customerTab, setCustomerTab] = useState<CustomerTab>('home');
  const [activeSubView, setActiveSubView] = useState<'none' | 'cart' | 'tracking'>('none');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(!isOnboarded);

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
                  {customerTab === 'profile' && <ProfileScreen />}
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

        {/* ROLE 2: PURE KITCHEN TABLET APP */}
        {role === 'vendor' && <VendorKitchenApp />}

        {/* ROLE 3: PURE DRIVER MOBILE APP */}
        {role === 'driver' && <DriverApp />}

        {/* ROLE 4: PURE ADMIN DESKTOP DASHBOARD */}
        {role === 'admin' && <AdminDashboard />}
      </DeviceFrame>

      {/* Floating Multi-App Switcher / Launcher Portal */}
      <AppPortalLauncher />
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
