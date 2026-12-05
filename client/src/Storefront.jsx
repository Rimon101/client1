import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useApp } from './AppContext.jsx';
import HomePage from './components/HomePage.jsx';
import CartPage from './components/CartPage.jsx';
import LoginPage from './components/LoginPage.jsx';
import AccountPage from './components/AccountPage.jsx';
import ProductModal from './components/ProductModal.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import OrderSuccess from './components/OrderSuccess.jsx';
import InfoModals from './components/InfoModals.jsx';
import {
  Footer,
  Header,
  LiveToast,
  MobileMenu,
  MobileNav,
  NoticeBar,
  QuickNav,
  Toast,
  WhatsappButton,
} from './components/StoreChrome.jsx';

function StoreError() {
  const { storeError, refreshStore } = useApp();
  if (!storeError) return null;
  return (
    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-2 text-sm text-amber-900">
        <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{storeError}</span>
      </div>
      <button
        type="button"
        onClick={() => refreshStore()}
        className="self-start sm:self-auto inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#141518] text-white text-xs font-bold shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        আবার চেষ্টা করুন
      </button>
    </div>
  );
}

export default function Storefront() {
  const { view, user } = useApp();

  let content = null;
  if (view === 'home') content = <HomePage />;
  else if (view === 'shop') content = <HomePage shopOnly />;
  else if (view === 'cart') content = <CartPage />;
  else if (view === 'login' || view === 'account') {
    content = (
      <div className="py-2 sm:py-4">
        {user ? <AccountPage /> : <LoginPage />}
      </div>
    );
  } else content = <HomePage />;

  return (
    <div className="min-h-dvh flex flex-col bg-[#f6f5f1] text-[#141518] pb-24 md:pb-12">
      <NoticeBar />
      <Header />
      <QuickNav />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 overflow-x-hidden">
        <StoreError />
        {content}
      </main>
      <Footer />
      <LiveToast />
      <WhatsappButton />
      <MobileNav />
      <MobileMenu />
      <ProductModal />
      <CheckoutModal />
      <OrderSuccess />
      <InfoModals />
      <Toast />
    </div>
  );
}
