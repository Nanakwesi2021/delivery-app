import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppFailed, ErrorBoundary } from './components/common/ErrorBoundary';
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
import { pendingGroupCode } from './services/account';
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
const HelpScreen = lazy(() => import('./components/customer/account/HelpScreen').then((m) => ({ default: m.HelpScreen })));

type ProfileStart = React.ComponentProps<typeof ProfileScreen>['start'] | null;

const RoleLoading: React.FC = () => (
  <div role="status" aria-label="Loading" className="flex-1 flex items-center justify-center">
    <span className="w-6 h-6 rounded-full border-2 border-black/10 border-t-forest animate-spin" />
  </div>
);

const MainAppContent: React.FC = () => {
  const { role, isOnboarded, setActiveOrder, authStatus, session, signInPrompt, closeSignIn, requestSignIn, customerProfile } = useApp();
  // A shared group link opens straight on that group.
  const [profileStart, setProfileStart] = useState<ProfileStart>(() => (pendingGroupCode() ? { view: 'group_checkout' } : null));
  const [customerTab, setCustomerTab] = useState<CustomerTab>(profileStart ? 'profile' : 'home');
  const [activeSubView, setActiveSubView] = useState<'none' | 'cart' | 'tracking'>('none');
  // The scripted welcome flow is part of the investor demo; live customers browse first.
  const [showOnboarding, setShowOnboarding] = useState<boolean>(IS_DEMO && !isOnboarded);
  const [paymentReference, setPaymentReference] = useState<string | null>(() => (IS_DEMO ? null : readPaymentReturn()));
  const [homeVisit, setHomeVisit] = useState(0);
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

  useEffect(() => {
    if (pendingGroupCode() && authStatus === 'signedOut') requestSignIn();
  }, [authStatus, requestSignIn]);

  const openProfile = (start: ProfileStart) => {
    setProfileStart(start);
    setActiveSubView('none');
    setCustomerTab('profile');
  };

  const handleSelectOrderFromHistory = (order: Order) => {
    setActiveOrder(order);
    setActiveSubView('tracking');
  };

  return (
    <>
      <DeviceFrame>
        {/* ROLE 1: PURE CUSTOMER APP */}
        {role === 'customer' && (
          <div className={`customer-app flex-1 flex flex-col overflow-hidden relative ${customerProfile.simpleMode ? 'simple-mode' : ''}`}>
            {activeSubView === 'cart' && (
              <CartCheckoutView
                onBack={() => setActiveSubView('none')}
                onOrderCompleted={() => setActiveSubView('tracking')}
                onOpenGroup={(groupId) => openProfile({ view: 'group_checkout', params: { groupId } })}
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
                      key={homeVisit}
                      onOpenCart={() => setActiveSubView('cart')}
                      onOpenTracking={() => setActiveSubView('tracking')}
                      onOpenProfile={(view) => openProfile({ view })}
                    />
                  )}
                  {customerTab === 'search' && <SearchScreen />}
                  {customerTab === 'orders' && (
                    <OrdersHistoryScreen
                      onSelectOrder={handleSelectOrderFromHistory}
                    />
                  )}
                  {customerTab === 'support' && (
                    <Suspense fallback={<RoleLoading />}>
                      <div className="flex-1 flex flex-col overflow-hidden relative min-h-0">
                        <HelpScreen />
                      </div>
                    </Suspense>
                  )}
                  {customerTab === 'profile' && (
                    <Suspense fallback={<RoleLoading />}>
                      <ProfileScreen
                        start={profileStart}
                        onOpenOrder={handleSelectOrderFromHistory}
                        onOpenOrders={() => setCustomerTab('orders')}
                        onOpenCart={() => {
                          setProfileStart(null);
                          setActiveSubView('cart');
                        }}
                        onBrowseMenu={() => setCustomerTab('home')}
                      />
                    </Suspense>
                  )}
                </div>

                <BottomNav
                  activeTab={customerTab}
                  onChangeTab={(t) => {
                    setProfileStart(null);
                    // Tapping Home again goes back to the top of it.
                    if (t === 'home') setHomeVisit((n) => n + 1);
                    setCustomerTab(t);
                  }}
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
                onOpenGiftCards={() => {
                  closePaymentReturn();
                  openProfile({ view: 'gift_cards' });
                }}
                onClose={closePaymentReturn}
              />
            )}
          </div>
        )}

        {role !== 'customer' && needsStaffLogin && (
          authStatus === 'checking' ? <RoleLoading /> : <StaffLogin role={role} />
        )}

        {role !== 'customer' && !needsStaffLogin && (
          <Suspense fallback={<RoleLoading />}>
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
    <ErrorBoundary fallback={<AppFailed />}>
      <AppProvider>
        <MainAppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
