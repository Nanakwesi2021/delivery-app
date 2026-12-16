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
import { IS_DEMO } from './config/mode';
import { toServerRole } from './services/api';
import { readPaymentReturn } from './services/payments';
import { PhoneSignInSheet } from './components/auth/PhoneSignInSheet';
import { StaffLogin } from './components/auth/StaffLogin';
import { NoticeToast } from './components/common/NoticeToast';
import { PaymentReturnScreen } from './components/customer/PaymentReturnScreen';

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
  const { role, isOnboarded, setActiveOrder, authStatus, session, signInPrompt, closeSignIn, customerProfile } = useApp();
  const [customerTab, setCustomerTab] = useState<CustomerTab>('home');
  const [activeSubView, setActiveSubView] = useState<'none' | 'cart' | 'tracking'>('none');
  // The scripted welcome flow is part of the investor demo; live customers browse first.
  const [showOnboarding, setShowOnboarding] = useState<boolean>(IS_DEMO && !isOnboarded);
  const [paymentReference, setPaymentReference] = useState<string | null>(() => (IS_DEMO ? null : readPaymentReturn()));
  const isCompact = useIsCompactDevice();

  const closePaymentReturn = () => {
    setPaymentReference(null);
    window.history.replaceState({}, '', '/');
  };

  // Kitchen, driver and admin need a staff account with the matching role.
  const needsStaffLogin =
    !IS_DEMO && role !== 'customer' && (authStatus !== 'signedIn' || session?.role !== toServerRole(role));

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
          <div className={`flex-1 flex flex-col overflow-hidden relative ${customerProfile.simpleMode ? 'simple-mode' : ''}`}>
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
                      <ProfileScreen
                        onOpenOrder={handleSelectOrderFromHistory}
                        onBrowseMenu={() => setCustomerTab('home')}
                      />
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

            {signInPrompt && <PhoneSignInSheet onClose={closeSignIn} />}

            {paymentReference && (
              <PaymentReturnScreen
                reference={paymentReference}
                onTrackOrder={() => {
                  closePaymentReturn();
                  setActiveSubView('tracking');
                }}
                onClose={closePaymentReturn}
              />
            )}
          </div>
        )}

        {role !== 'customer' && needsStaffLogin && (
          authStatus === 'checking' ? <RoleLoading dark={role === 'driver'} /> : <StaffLogin role={role} />
        )}

        {role !== 'customer' && !needsStaffLogin && (
          <Suspense fallback={<RoleLoading dark={role === 'driver'} />}>
            {/* ROLE 2: PURE KITCHEN TABLET APP */}
            {role === 'vendor' && <VendorKitchenApp />}

            {/* ROLE 3: PURE DRIVER MOBILE APP */}
            {role === 'driver' && <DriverApp />}

            {/* ROLE 4: PURE ADMIN DESKTOP DASHBOARD */}
            {role === 'admin' && <AdminDashboard />}
          </Suspense>
        )}
        {!IS_DEMO && <NoticeToast />}
      </DeviceFrame>

      {/* Demo multi-app switcher: investor demo on desktop only. Real customers never
          see it, and on phones it covered the bottom tab bar. */}
      {IS_DEMO && !isCompact && <AppPortalLauncher />}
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
