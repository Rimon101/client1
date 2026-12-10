import React, { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Home,
  LayoutGrid,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { webpSrcSet } from '../lib/images.js';
import { whatsappLink } from '../lib/utils.js';

function FacebookIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
    </svg>
  );
}

export function Logo({ settings, size = 'md', showText = true, onClick }) {
  const dims = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11 sm:w-12 sm:h-12';
  const logoSrc = settings.logoUrl || '/assets/brand/logo.jpg';
  const logoWebp = webpSrcSet(logoSrc, [96, 192]);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c98e0b] rounded-xl min-w-0"
    >
      <span
        className={`${dims} rounded-full overflow-hidden border-2 border-[#d49b1a] bg-[#121316] shrink-0 shadow-xs flex items-center justify-center`}
      >
        <picture className="block w-full h-full">
          {logoWebp && (
            <source type="image/webp" srcSet={logoWebp} sizes="56px" />
          )}
          <img
            alt={`${settings.brandPrimary} ${settings.brandSecondary} লোগো`}
            referrerPolicy="no-referrer"
            width={48}
            height={48}
            className="w-full h-full object-cover object-center scale-[1.06]"
            decoding="async"
            src={logoSrc}
          />
        </picture>
      </span>
      {showText && (
        <span className="min-w-0">
          <span className="font-display text-[20px] sm:text-[26px] font-extrabold leading-none block whitespace-nowrap">
            <span className="text-[#b87e06]">{settings.brandPrimary} </span>
            <span className="text-[#141518]">{settings.brandSecondary}</span>
          </span>
          <span className="block text-[9px] sm:text-[10px] tracking-[0.06em] text-neutral-500 font-semibold mt-1 whitespace-nowrap">
            {settings.tagline}
          </span>
        </span>
      )}
    </button>
  );
}

export function NoticeBar() {
  const { settings, storeLoading } = useApp();
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  if (storeLoading && !settings.noticeText) {
    return <div className="h-10 bg-[#121316]" aria-hidden="true" />;
  }
  if (!settings.noticeEnabled || !settings.noticeText) return null;
  return (
    <div
      role="region"
      aria-label="বিশেষ নোটিশ"
      className="h-10 bg-[#121316] text-white flex items-center overflow-hidden text-[13px] relative select-none"
    >
      <div className="h-full bg-gradient-to-r from-[#e0ab2b] to-[#c98e0b] text-[#121316] px-3.5 sm:px-5 flex items-center gap-1.5 font-extrabold tracking-wide text-xs sm:text-[13px] shrink-0 notice-ribbon-clip z-10">
        <Zap className="w-3.5 h-3.5 fill-[#121316] text-[#121316] shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">বিশেষ নোটিশ</span>
      </div>
      <div className="flex-1 overflow-hidden relative h-full flex items-center">
        <div className="sb-ticker-track text-neutral-100 text-xs sm:text-[13px] font-medium">
          <span className="px-6 whitespace-nowrap">{settings.noticeText} •</span>
          <span className="px-6 whitespace-nowrap" aria-hidden="true">
            {settings.noticeText} •
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setClosed(true)}
        aria-label="নোটিশ বন্ধ করুন"
        className="min-w-[40px] h-10 flex items-center justify-center text-neutral-300 hover:text-white transition-colors shrink-0 z-10 bg-[#121316]"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function Header() {
  const {
    settings,
    categories,
    cartCount,
    user,
    view,
    navigate,
    search,
    setSearch,
    setMenuOpen,
    setTrackOpen,
    setCategory,
  } = useApp();
  const [query, setQuery] = useState(search);

  useEffect(() => {
    setQuery(search);
  }, [search]);

  const submitSearch = (e) => {
    e.preventDefault();
    setSearch(query.trim());
    setCategory('সব পণ্য');
    navigate('shop');
    setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const goCategory = (cat) => {
    setCategory(cat);
    setSearch('');
    if (view !== 'home' && view !== 'shop') navigate('home');
    setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const navItems = [
    { label: 'সব পণ্য', action: () => goCategory('সব পণ্য'), active: (view === 'home' || view === 'shop') && !search },
    ...categories.map((cat) => ({
      label: cat.name,
      action: () => goCategory(cat.name),
      active: false,
    })),
    { label: 'অর্ডার ট্র্যাক', action: () => setTrackOpen(true), active: false },
  ];

  return (
    <header className="bg-white border-b border-[#e8e3d6] shadow-[0_3px_14px_rgba(18,19,22,0.05)] md:sticky md:top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 pb-3">
        <div className="flex items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
            <button
              type="button"
              aria-label="মেনু খুলুন"
              onClick={() => setMenuOpen(true)}
              className="w-11 h-11 rounded-[14px] bg-[#f4f1ea] hover:bg-[#eae4d6] text-[#141518] flex items-center justify-center transition-colors lg:hidden shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <Logo settings={settings} onClick={() => navigate('home')} />
          </div>

          <nav className="hidden lg:flex items-center gap-1 self-stretch" aria-label="প্রধান মেনু">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={`h-full px-3 text-sm font-semibold transition-colors whitespace-nowrap border-b-2 ${
                  item.active
                    ? 'text-[#141518] border-[#c98e0b]'
                    : 'text-neutral-600 hover:text-[#141518] border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate(user ? 'account' : 'login')}
              className="hidden sm:inline-flex items-center justify-center gap-2 h-11 px-3.5 rounded-xl border border-[#dfd8c5] bg-white hover:bg-[#faf8f3] text-sm font-semibold text-[#141518] transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4 text-[#b87e06]" aria-hidden="true" />
              <span>{user ? user.name?.split(' ')[0] || 'অ্যাকাউন্ট' : 'লগইন'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('cart')}
              aria-label={`কার্টে ${cartCount} টি পণ্য রয়েছে`}
              className="w-12 h-12 rounded-full bg-[#141518] hover:bg-[#24262b] text-white flex items-center justify-center relative transition-colors shrink-0 shadow-sm"
            >
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 bg-[#f0be4d] text-[#141518] text-[11px] font-extrabold rounded-full flex items-center justify-center border-2 border-white font-mono-num">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        <form onSubmit={submitSearch} className="mt-3">
          <div className="flex items-center border border-[#dfd8c5] rounded-xl bg-white overflow-hidden h-12 focus-within:border-[#c98e0b] transition-colors">
            <label htmlFor="site-search" className="sr-only">
              পণ্য খুঁজুন
            </label>
            <input
              id="site-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="পণ্য খুঁজুন..."
              className="flex-1 h-full px-4 text-sm outline-none bg-transparent placeholder:text-neutral-400"
            />
            {query && (
              <button
                type="button"
                aria-label="সার্চ মুছুন"
                onClick={() => {
                  setQuery('');
                  setSearch('');
                }}
                className="w-8 h-8 rounded-full hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700 flex items-center justify-center mr-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="পণ্য সার্চ করুন"
              className="w-10 h-10 mr-1 rounded-lg bg-[#141518] hover:bg-[#b87e06] text-white flex items-center justify-center transition-colors shrink-0"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </header>
  );
}

export function QuickNav() {
  const { view, navigate, cartCount, user } = useApp();
  const scroller = useRef(null);
  const items = [
    { key: 'home', label: 'হোম', onClick: () => navigate('home') },
    { key: 'shop', label: 'শপ', onClick: () => navigate('shop') },
    { key: 'cart', label: `কার্ট${cartCount ? ` (${cartCount})` : ''}`, onClick: () => navigate('cart') },
    {
      key: 'login',
      label: user ? 'অ্যাকাউন্ট' : 'লগইন',
      onClick: () => navigate(user ? 'account' : 'login'),
    },
  ];
  const activeKey = view === 'shop' ? 'shop' : view === 'cart' ? 'cart' : view === 'login' || view === 'account' ? 'login' : 'home';

  const scrollBy = (delta) => {
    scroller.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
      <div className="bg-white border border-[#e8e3d6] rounded-2xl shadow-[0_4px_18px_rgba(18,19,22,0.04)] h-12 flex items-center px-2 gap-2">
        <button
          type="button"
          aria-label="বাম দিকে স্লাইড করুন"
          onClick={() => scrollBy(-130)}
          className="w-9 h-9 rounded-xl bg-[#f6f5f1] hover:bg-[#eae4d6] text-[#141518] flex items-center justify-center transition-colors shrink-0"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <div
          ref={scroller}
          className="flex-1 flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto thin-scroll"
          data-no-swipe="true"
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                activeKey === item.key
                  ? 'bg-[#141518] text-[#f0be4d]'
                  : 'text-neutral-600 hover:text-[#141518] hover:bg-[#f6f5f1]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="ডান দিকে স্লাইড করুন"
          onClick={() => scrollBy(130)}
          className="w-9 h-9 rounded-xl bg-[#f6f5f1] hover:bg-[#eae4d6] text-[#141518] flex items-center justify-center transition-colors shrink-0"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function Footer() {
  const { settings, navigate, user, setTrackOpen, setComplaintOpen, setAboutOpen } = useApp();
  return (
    <footer className="mt-10 sm:mt-14 pb-4 text-center">
      <button
        type="button"
        onClick={() => navigate('home')}
        className="inline-flex items-center gap-2 bg-[#141518] hover:bg-[#24262b] text-[#f0be4d] rounded-full px-5 py-2.5 font-display font-bold text-sm tracking-wide transition-colors shadow-sm"
      >
        {settings.brandPrimary} {settings.brandSecondary}
      </button>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-neutral-600">
        <button type="button" onClick={() => setTrackOpen(true)} className="hover:text-[#141518] transition-colors">
          অর্ডার ট্র্যাক
        </button>
        <span className="text-neutral-300" aria-hidden="true">
          ·
        </span>
        <button type="button" onClick={() => setComplaintOpen(true)} className="hover:text-[#141518] transition-colors">
          অভিযোগ কেন্দ্র
        </button>
        <span className="text-neutral-300" aria-hidden="true">
          ·
        </span>
        <button type="button" onClick={() => setAboutOpen(true)} className="hover:text-[#141518] transition-colors">
          আমাদের সম্পর্কে জানুন
        </button>
        <span className="text-neutral-300" aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          onClick={() => navigate(user ? 'account' : 'login')}
          className="hover:text-[#141518] transition-colors"
        >
          কাস্টমার অ্যাকাউন্ট
        </button>
      </div>
      <p className="mt-3 text-[10px] text-neutral-600">
        © ২০২৬ {settings.brandPrimary} {settings.brandSecondary} · সকল অধিকার সংরক্ষিত
      </p>
    </footer>
  );
}

export function MobileNav() {
  const { view, navigate, cartCount, user } = useApp();
  const active = (key) => {
    if (key === 'home') return view === 'home';
    if (key === 'shop') return view === 'shop';
    if (key === 'cart') return view === 'cart';
    return view === 'login' || view === 'account';
  };
  const items = [
    { key: 'home', label: 'হোম', icon: Home, onClick: () => navigate('home') },
    { key: 'shop', label: 'শপ', icon: LayoutGrid, onClick: () => navigate('shop') },
    { key: 'cart', label: 'কার্ট', icon: ShoppingBag, onClick: () => navigate('cart'), badge: cartCount },
    {
      key: 'login',
      label: user ? 'অ্যাকাউন্ট' : 'লগইন',
      icon: User,
      onClick: () => navigate(user ? 'account' : 'login'),
    },
  ];
  return (
    <nav
      aria-label="মোবাইল নেভিগেশন"
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#e8e3d6] shadow-[0_-4px_18px_rgba(0,0,0,0.06)] md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="h-16 grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const on = active(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                on ? 'text-[#141518]' : 'text-neutral-500'
              }`}
            >
              <span className={`relative w-8 h-8 rounded-xl flex items-center justify-center ${on ? 'bg-[#f4f1ea]' : ''}`}>
                <Icon className="w-5 h-5" aria-hidden="true" />
                {item.badge > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-[#c98e0b] text-white text-[10px] font-bold rounded-full flex items-center justify-center border border-white font-mono-num">
                    {item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

const MOBILE_CAT_ICONS = { লাইটিং: Sparkles, গ্যাজেট: Zap, 'সিরামিক আইটেম': ShoppingBasket };

export function MobileMenu() {
  const {
    settings,
    categories,
    menuOpen,
    setMenuOpen,
    navigate,
    setCategory,
    setTrackOpen,
    setComplaintOpen,
    setAboutOpen,
    user,
  } = useApp();
  if (!menuOpen) return null;

  const goCategory = (cat) => {
    setCategory(cat);
    navigate('home');
    setMenuOpen(false);
    setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
    }, 120);
  };

  const actions = [
    {
      label: 'অর্ডার ট্র্যাক',
      icon: ShoppingBag,
      onClick: () => {
        setMenuOpen(false);
        setTrackOpen(true);
      },
    },
    {
      label: 'লগইন / অ্যাকাউন্ট',
      icon: User,
      onClick: () => {
        setMenuOpen(false);
        navigate(user ? 'account' : 'login');
      },
    },
    {
      label: 'অভিযোগ / সাপোর্ট',
      icon: CircleAlert,
      onClick: () => {
        setMenuOpen(false);
        setComplaintOpen(true);
      },
    },
    {
      label: 'আমাদের সম্পর্কে জানুন',
      icon: Sparkles,
      onClick: () => {
        setMenuOpen(false);
        setAboutOpen(true);
      },
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="মোবাইল মেনু"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex animate-fade-in"
      onClick={() => setMenuOpen(false)}
    >
      <aside
        className="w-[min(82%,340px)] bg-white h-full flex flex-col shadow-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[#ebe6da] flex items-center justify-between gap-3">
          <Logo settings={settings} onClick={() => { setMenuOpen(false); navigate('home'); }} />
          <button
            type="button"
            aria-label="মেনু বন্ধ করুন"
            onClick={() => setMenuOpen(false)}
            className="w-10 h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-[#141518] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex-1">
          <div className="text-[11px] font-bold text-neutral-400 mb-2 tracking-wide">প্রধান ক্যাটাগরি</div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => goCategory('সব পণ্য')}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-[#faf8f3] text-sm font-semibold text-[#141518] text-left"
            >
              <span className="w-9 h-9 rounded-xl bg-[#f4f1ea] flex items-center justify-center text-[#b87e06]">
                <LayoutGrid className="w-4 h-4" />
              </span>
              সব পণ্য
            </button>
            {categories.map((cat) => {
              const Icon = MOBILE_CAT_ICONS[cat.name] || ShoppingBasket;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => goCategory(cat.name)}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-[#faf8f3] text-sm font-semibold text-[#141518] text-left"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#f4f1ea] flex items-center justify-center text-[#b87e06]">
                    <Icon className="w-4 h-4" />
                  </span>
                  {cat.name}
                </button>
              );
            })}
          </div>

          <div className="h-px bg-[#ebe6da] my-4" />
          <div className="space-y-1">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={action.onClick}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#faf8f3] text-sm font-medium text-neutral-700 text-left"
                >
                  <Icon className="w-4 h-4 text-neutral-500" />
                  {action.label}
                </button>
              );
            })}
            {settings.facebookUrl && (
              <a
                href={settings.facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#faf8f3] text-sm font-medium text-neutral-700 text-left"
              >
                <FacebookIcon className="w-4 h-4 text-[#1877F2]" />
                অফিশিয়াল ফেসবুক পেজ
              </a>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-[#ebe6da]">
          <a
            href={whatsappLink(settings)}
            target="_blank"
            rel="noreferrer"
            className="w-full h-11 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-sm flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            হোয়াটসঅ্যাপে মেসেজ করুন
          </a>
          <p className="text-[10px] text-neutral-400 mt-3 text-center">
            {settings.tagline}
          </p>
        </div>
      </aside>
    </div>
  );
}

export function WhatsappButton() {
  const { settings } = useApp();
  if (!settings.whatsappNumber) return null;
  return (
    <a
      href={whatsappLink(settings)}
      target="_blank"
      rel="noreferrer"
      aria-label="আপনজন ই-শপ হোয়াটসঅ্যাপে যোগাযোগ করুন"
      className="fixed z-40 right-4 md:right-6 bottom-[84px] md:bottom-6 w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white flex items-center justify-center shadow-[0_6px_22px_rgba(37,211,102,0.42)] transition-colors"
    >
      <svg viewBox="0 0 32 32" className="w-7 h-7 fill-current" aria-hidden="true">
        <path d="M16.04 3.2c-7.06 0-12.8 5.73-12.8 12.79 0 2.25.59 4.45 1.71 6.39L3.2 28.8l6.6-1.73a12.76 12.76 0 0 0 6.24 1.6h.01c7.05 0 12.79-5.74 12.79-12.8 0-3.42-1.33-6.63-3.75-9.04a12.7 12.7 0 0 0-9.05-3.63Zm0 23.38h-.01a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-4.02 1.05 1.07-3.92-.25-.4a10.58 10.58 0 0 1-1.62-5.61c0-5.86 4.77-10.63 10.63-10.63 2.84 0 5.5 1.11 7.5 3.12a10.55 10.55 0 0 1 3.11 7.52c0 5.86-4.77 10.58-10.62 10.58Zm5.83-7.95c-.32-.16-1.9-.94-2.2-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.22-.37.24-.69.08-.32-.16-1.36-.5-2.58-1.6-.95-.85-1.6-1.9-1.78-2.22-.19-.32-.02-.5.14-.66.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.22.05-.4-.03-.56-.08-.16-.72-1.74-.98-2.38-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.67 0 1.57 1.14 3.09 1.3 3.3.16.22 2.24 3.42 5.43 4.8.76.33 1.35.52 1.81.66.76.24 1.46.21 2.01.13.61-.09 1.9-.78 2.17-1.53.27-.75.27-1.4.19-1.53-.08-.14-.29-.22-.61-.38Z" />
      </svg>
    </a>
  );
}

const BUYERS = [
  'সাইমন',
  'শিরিন',
  'নুসরাত',
  'রফিক',
  'তানভীর',
  'তাসনিম',
  'আরিফ',
  'সাদিয়া',
  'মেহেদী',
  'ফারহানা',
  'রায়হান',
  'জান্নাত',
];
const LIVE_TOAST_INITIAL_DELAY_MS = 4000;
const LIVE_TOAST_FALLBACK_INTERVAL_SEC = 5;

const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

export function LiveToast() {
  const { settings, products, navigate } = useApp();
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState(null);
  const interval =
    Math.max(5, Number(settings.liveToastIntervalSec) || LIVE_TOAST_FALLBACK_INTERVAL_SEC) *
    1000;

  useEffect(() => {
    if (!settings.liveToastEnabled || products.length === 0) {
      setVisible(false);
      setCurrent(null);
      return undefined;
    }

    const pick = () => {
      setCurrent((previous) => {
        let product = randomItem(products);
        let buyer = randomItem(BUYERS);

        if (products.length > 1 && previous?.product?.id === product.id) {
          product = randomItem(products.filter((item) => item.id !== previous.product.id));
        }
        if (BUYERS.length > 1 && previous?.buyer === buyer) {
          buyer = randomItem(BUYERS.filter((name) => name !== previous.buyer));
        }

        return { product, buyer };
      });
      setVisible(true);
    };

    const initial = setTimeout(pick, LIVE_TOAST_INITIAL_DELAY_MS);
    const timer = setInterval(pick, interval);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [settings.liveToastEnabled, interval, products]);

  const product = current?.product;
  const buyer = current?.buyer;
  if (!settings.liveToastEnabled || !visible || !product || !buyer) return null;

  return (
    <div className="fixed z-40 left-3 bottom-[84px] md:bottom-6 md:left-6 w-[270px] sm:w-[290px] bg-[#141518] text-white rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.35)] border border-[#c98e0b]/35 p-2.5 pr-8 flex items-center gap-2.5 animate-toast-in">
      <button
        type="button"
        onClick={() => navigate('home')}
        className="flex items-center gap-2.5 text-left min-w-0 flex-1"
        aria-label={`${buyer} এইমাত্র কিনেছেন ${product.name} এইমাত্র · ভেরিফাইড অর্ডার`}
      >
        <img
          src={product.image}
          alt={product.name}
          width={56}
          height={56}
          className="w-14 h-14 rounded-xl object-cover bg-[#22242a] ring-1 ring-white/10 shrink-0"
          loading="lazy"
          decoding="async"
        />
        <span className="min-w-0">
          <span className="block text-[10px] font-bold">
            <span className="text-[#f0be4d]">{buyer}</span>
            <span className="text-white/85"> এইমাত্র কিনেছেন</span>
          </span>
          <span className="block text-[11px] text-white/90 truncate">{product.name}</span>
          <span className="flex items-center gap-1 mt-0.5 text-[9px] text-neutral-400">
            এইমাত্র <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-0.5 text-[#4ade80] font-bold">
              <BadgeCheck className="w-3 h-3" /> ভেরিফাইড অর্ডার
            </span>
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-label="লাইভ নোটিফিকেশন বন্ধ করুন"
        onClick={() => setVisible(false)}
        className="absolute right-1.5 top-1.5 w-6 h-6 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white flex items-center justify-center"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  const error = toast.type === 'error';
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed z-[80] left-1/2 -translate-x-1/2 bottom-[150px] md:bottom-8 max-w-[92vw] px-4 py-2.5 rounded-xl bg-[#141518] text-white shadow-2xl border border-[#c98e0b]/40 flex items-center gap-2 animate-toast-in"
    >
      {error ? (
        <CircleAlert className="w-4 h-4 text-red-400 shrink-0" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0" />
      )}
      <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
    </div>
  );
}
