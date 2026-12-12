import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Calendar,
  CloudUpload,
  Crown,
  ExternalLink,
  FolderOpen,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Tag,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  adminData,
  adminLogout,
  adminReadAllNotifications,
  adminSession,
  getStore,
} from '../lib/api.js';
import { ADMIN_TABS, ADMIN_TAB_META } from '../lib/constants.js';
import {
  bn,
  cx,
  timeAgoBn,
  todayBn,
} from './adminUtils.js';
import { ConfirmDialog, PageSkeleton, Toast } from './AdminUI.jsx';
import AdminLogin from './AdminLogin.jsx';
import { useDebouncedValue } from '../lib/hooks.js';

const AdminDashboard = lazy(() => import('./AdminDashboard.jsx'));
const AdminProducts = lazy(() => import('./AdminProducts.jsx'));
const AdminOrders = lazy(() => import('./AdminOrders.jsx'));
const AdminCategories = lazy(() => import('./AdminCategories.jsx'));
const AdminCoupons = lazy(() => import('./AdminCoupons.jsx'));
const AdminUsers = lazy(() => import('./AdminUsers.jsx'));
const AdminSettings = lazy(() => import('./AdminSettings.jsx'));
const AdminBanners = lazy(() => import('./AdminBanners.jsx'));
const AdminVisitors = lazy(() => import('./AdminVisitors.jsx'));
const AdminSecurity = lazy(() => import('./AdminSecurity.jsx'));

const TAB_ICONS = {
  dashboard: LayoutDashboard,
  products: CloudUpload,
  orders: ShoppingCart,
  categories: FolderOpen,
  coupons: Tag,
  users: Users,
  settings: Settings,
  banners: Image,
  visitors: BarChart3,
  security: Shield,
};

const PAGE_ICONS = {
  ...TAB_ICONS,
};

const PAGE_COMPONENTS = {
  dashboard: AdminDashboard,
  products: AdminProducts,
  orders: AdminOrders,
  categories: AdminCategories,
  coupons: AdminCoupons,
  users: AdminUsers,
  settings: AdminSettings,
  banners: AdminBanners,
  visitors: AdminVisitors,
  security: AdminSecurity,
};

export default function AdminApp() {
  const [phase, setPhase] = useState('checking');
  const [bootstrap, setBootstrap] = useState(null);
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 220);
  const filterQuery = query.trim() ? debouncedQuery : '';
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [live, setLive] = useState(false);
  const [version, setVersion] = useState(0);
  const [initialError, setInitialError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const confirmResolver = useRef(null);
  const toastTimer = useRef(null);
  const sseTimer = useRef(null);
  const bellRef = useRef(null);

  const showToast = useCallback((message, tone = 'success') => {
    if (!message) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, tone, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (sseTimer.current) clearTimeout(sseTimer.current);
    },
    [],
  );

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setRefreshing(true);
      try {
        const result = await adminData();
        setData(result);
        setPhase('ready');
        setInitialError('');
        setVersion((value) => value + 1);
        return true;
      } catch (error) {
        if (error?.status === 401) {
          setData(null);
          setPhase('login');
        } else {
          setInitialError(error?.message || 'এডমিন ডাটা লোড করা যায়নি।');
          setPhase((current) => (current === 'checking' ? 'error' : current));
          if (!silent) showToast(error?.message || 'এডমিন ডাটা লোড করা যায়নি।', 'error');
        }
        return false;
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [showToast],
  );

  const checkSession = useCallback(async () => {
    setPhase('checking');
    setInitialError('');
    try {
      const session = await adminSession();
      if (session?.authenticated) {
        await loadData();
      } else {
        setPhase('login');
      }
    } catch (error) {
      setInitialError(error?.message || 'সার্ভারে সংযোগ করা যায়নি।');
      setPhase('error');
    }
  }, [loadData]);

  useEffect(() => {
    let alive = true;
    getStore()
      .then((store) => {
        if (alive) setBootstrap(store);
      })
      .catch(() => {});
    adminSession()
      .then((session) => {
        if (!alive) return;
        if (session?.authenticated) loadData();
        else setPhase('login');
      })
      .catch((error) => {
        if (!alive) return;
        setInitialError(error?.message || 'সার্ভারে সংযোগ করা যায়নি।');
        setPhase('error');
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== 'ready') return undefined;
    const source = new EventSource('/api/events');
    source.onopen = () => setLive(true);
    source.onerror = () => setLive(false);
    const onMessage = () => {
      if (sseTimer.current) clearTimeout(sseTimer.current);
      sseTimer.current = setTimeout(() => {
        loadData({ silent: true });
      }, 450);
    };
    source.addEventListener('message', onMessage);
    return () => {
      source.removeEventListener('message', onMessage);
      source.close();
      setLive(false);
      if (sseTimer.current) clearTimeout(sseTimer.current);
    };
  }, [phase, loadData]);

  // SSE normally keeps the panel in step with the storefront, but mobile
  // browsers can silently drop the stream after sleeping. A light periodic
  // refresh keeps stock, orders and settings current even when the badge is
  // reconnecting.
  useEffect(() => {
    if (phase !== 'ready') return undefined;
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') loadData({ silent: true });
    };
    const timer = setInterval(refreshWhenVisible, 60000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [phase, loadData]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setBellOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (phase === 'ready' && data?.settings) {
      document.title = `${data.settings.brandPrimary} ${data.settings.brandSecondary} — Admin Panel`;
    }
  }, [phase, data?.settings]);

  const run = useCallback(
    async (fn, successMessage) => {
      try {
        const value = await fn();
        if (successMessage) showToast(successMessage, 'success');
        return { ok: true, value };
      } catch (error) {
        if (error?.status === 401) {
          setData(null);
          setPhase('login');
          showToast('আপনার সেশন শেষ হয়েছে। আবার পিন দিয়ে প্রবেশ করুন।', 'error');
        } else {
          showToast(error?.message || 'অনুরোধ সম্পন্ন করা যায়নি।', 'error');
        }
        return { ok: false, error };
      }
    },
    [showToast],
  );

  const confirmAction = useCallback((options) => {
    if (confirmResolver.current) confirmResolver.current(false);
    return new Promise((resolve) => {
      confirmResolver.current = resolve;
      setConfirmState({
        title: 'নিশ্চিত করুন',
        cancelLabel: 'বাতিল',
        confirmLabel: 'নিশ্চিত করুন',
        ...options,
      });
    });
  }, []);

  const resolveConfirm = (value) => {
    const resolver = confirmResolver.current;
    confirmResolver.current = null;
    setConfirmState(null);
    resolver?.(value);
  };

  const reload = useCallback(() => loadData({ silent: true }), [loadData]);

  const handleLoginSuccess = async () => {
    setRefreshing(true);
    const ok = await loadData();
    setRefreshing(false);
    if (!ok) {
      setPhase('login');
    }
  };

  const goStore = () => {
    window.location.hash = '#home';
  };

  const logout = async () => {
    try {
      await adminLogout();
    } catch {
      /* session may already be gone */
    }
    setData(null);
    setPhase('login');
    setQuery('');
    setBellOpen(false);
    goStore();
  };

  const navigate = useCallback((nextTab) => {
    setTab(nextTab);
    setMenuOpen(false);
    setBellOpen(false);
    setQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openBell = async () => {
    const next = !bellOpen;
    setBellOpen(next);
    if (next && data?.notifications?.some((notification) => !notification.read)) {
      try {
        await adminReadAllNotifications();
        setData((current) =>
          current
            ? {
                ...current,
                notifications: current.notifications.map((notification) => ({
                  ...notification,
                  read: true,
                })),
              }
            : current,
        );
      } catch {
        /* reading notifications is non-critical */
      }
    }
  };

  const pageProps = useMemo(
    () => ({
      data,
      query: filterQuery,
      run,
      reload,
      confirmAction,
      notify: showToast,
      version,
      onNavigate: navigate,
    }),
    [data, filterQuery, run, reload, confirmAction, showToast, version, navigate],
  );

  const page = useMemo(() => {
    if (!data) return null;
    const Component = PAGE_COMPONENTS[tab] || AdminDashboard;
    return <Component {...pageProps} />;
  }, [data, tab, pageProps]);

  if (phase === 'checking') {
    return (
      <div className="min-h-dvh bg-[#0c0d10] text-white p-4 sm:p-6">
        <div className="max-w-[1600px] mx-auto">
          <PageSkeleton dark />
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="min-h-dvh bg-[#0c0d10] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-[#14161b] border border-[#f4c41c]/35 rounded-3xl p-6 text-center space-y-4">
          <h1 className="font-display text-lg font-bold text-[#f4c41c]">
            এডমিন প্যানেলে সংযোগ করা যায়নি
          </h1>
          <p className="text-xs leading-relaxed text-neutral-400">
            {initialError || 'সার্ভার চালু আছে কিনা যাচাই করুন এবং আবার চেষ্টা করুন।'}
          </p>
          <button
            type="button"
            onClick={checkSession}
            className="w-full h-11 rounded-xl bg-[#f4c41c] hover:bg-[#ffd542] text-[#111317] font-extrabold text-sm"
          >
            আবার চেষ্টা করুন
          </button>
          <button
            type="button"
            onClick={goStore}
            className="w-full text-xs text-neutral-400 hover:text-white py-1"
          >
            ← স্টোরে ফিরে যান
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'login') {
    return (
      <AdminLogin
        settings={data?.settings || bootstrap?.settings}
        onSuccess={handleLoginSuccess}
        onBack={goStore}
      />
    );
  }

  if (!data) {
    return (
      <div className="min-h-dvh bg-[#0c0d10] p-4 sm:p-6">
        <div className="max-w-[1600px] mx-auto">
          <PageSkeleton dark />
        </div>
      </div>
    );
  }

  const settings = data.settings;
  const meta = ADMIN_TAB_META[tab] || ADMIN_TAB_META.dashboard;
  const PageIcon = PAGE_ICONS[tab] || LayoutDashboard;
  const unread = data.notifications?.filter((notification) => !notification.read).length || 0;
  return (
    <div className="min-h-dvh bg-[#0c0d10] text-white flex flex-col lg:flex-row">
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={cx(
          'fixed lg:sticky top-0 left-0 z-50 h-dvh w-[256px] shrink-0 bg-[#111317] border-r border-white/10 flex flex-col justify-between transition-transform duration-200',
          menuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="p-4 overflow-y-auto thin-scroll flex-1">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-12 h-12 rounded-full overflow-hidden border-2 border-[#f4c41c] shrink-0 bg-[#141518]">
                <img
                  src={settings.logoUrl || '/assets/brand/logo.jpg'}
                  alt="এডমিন লোগো"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover scale-[1.08]"
                  decoding="async"
                />
              </span>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold leading-tight truncate">
                  <span className="text-[#f4c41c]">{settings.brandPrimary} </span>
                  <span className="text-white">{settings.brandSecondary}</span>
                </div>
                <div className="text-[11px] text-neutral-400">Admin Panel</div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Online</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="সাইডবার বন্ধ করুন"
              className="lg:hidden p-1.5 rounded-lg text-neutral-400 hover:text-white shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="mt-4 space-y-1">
            {ADMIN_TABS.map((item) => {
              const Icon = TAB_ICONS[item.id] || LayoutDashboard;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={cx(
                    'w-full px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    active
                      ? 'bg-[#f4c41c] text-[#111317] shadow-sm'
                      : 'text-neutral-300 hover:bg-white/5 hover:text-white',
                  )}
                >
                  <Icon
                    className={cx(
                      'w-4 h-4 shrink-0',
                      active ? 'text-[#111317]' : 'text-neutral-400',
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={logout}
              className="w-full px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold text-neutral-300 hover:bg-red-500/15 hover:text-red-300 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>লগআউট (স্টোর দেখুন)</span>
            </button>
          </nav>
        </div>

        <div className="p-4 pt-2">
          <div className="rounded-2xl border border-[#f4c41c]/55 bg-[#171a21] p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#f4c41c]/15 text-[#f4c41c] flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#f4c41c] truncate">
                {settings.brandPrimary} {settings.brandSecondary}
              </div>
              <div className="text-[11px] text-neutral-300 truncate">Admin Control Panel</div>
              <div className="text-[10px] text-neutral-400 font-mono-num">v1.0.0</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#111317]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="মেনু খুলুন"
              className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 text-white flex items-center justify-center lg:hidden shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 bg-[#1a1d24] border border-white/10 rounded-full px-3.5 h-10 flex-1 min-w-0 focus-within:border-[#f4c41c] transition-colors">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="যেকোনো কিছু খুঁজুন..."
                className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-neutral-400 outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="সার্চ মুছুন"
                  className="text-neutral-400 hover:text-white shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span
              className={cx(
                'hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border',
                live
                  ? 'bg-[#dcfce7]/15 text-[#4ade80] border-[#4ade80]/30'
                  : 'bg-white/5 text-neutral-400 border-white/10',
              )}
            >
              {live ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>{live ? 'লাইভ কানেক্টেড' : 'অটো-সিঙ্ক চলছে'}</span>
            </span>
            <button
              type="button"
              onClick={goStore}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-[#f4c41c] hover:text-[#111317] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>সাইট দেখুন</span>
            </button>

            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={openBell}
                aria-label="নোটিফিকেশন"
                className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center relative cursor-pointer"
              >
                <Bell className="w-5 h-5 text-neutral-200" />
                {unread > 0 && (
                  <span className="font-mono-num absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                    {bn(unread)}
                  </span>
                )}
              </button>
              {bellOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setBellOpen(false)} />
                  <div className="absolute right-0 mt-2 w-[320px] max-w-[calc(100vw-24px)] bg-white text-[#141518] rounded-2xl shadow-2xl border border-neutral-200 p-3 z-30">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                      <span className="text-xs font-bold">
                        লাইভ নোটিফিকেশন ({bn(unread)})
                      </span>
                      <button
                        type="button"
                        onClick={() => setBellOpen(false)}
                        className="text-neutral-400 hover:text-neutral-700"
                        aria-label="বন্ধ করুন"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 text-xs mt-1 thin-scroll">
                      {(data.notifications || []).slice(0, 8).map((notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          onClick={() => {
                            setTab(notification.type === 'complaint' ? 'users' : 'orders');
                            setBellOpen(false);
                          }}
                          className="w-full text-left py-2 px-1.5 hover:bg-neutral-50 rounded"
                        >
                          <div className="flex items-start gap-1.5">
                            <span
                              className={cx(
                                'w-1.5 h-1.5 rounded-full mt-1.5 shrink-0',
                                notification.read ? 'bg-neutral-300' : 'bg-emerald-500',
                              )}
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-[11px] leading-snug">
                                {notification.title}
                              </div>
                              {notification.message && (
                                <div className="text-[10px] text-neutral-500 mt-0.5 leading-relaxed">
                                  {notification.message}
                                </div>
                              )}
                              <div className="text-[9px] text-neutral-400 mt-0.5">
                                {timeAgoBn(notification.createdAt)}
                              </div>
                            </div>
                          </div>
                        </button>
                      ))}
                      {!data.notifications?.length && (
                        <div className="py-8 text-center text-[11px] text-neutral-400">
                          এখনও কোনো নোটিফিকেশন নেই।
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2 pl-1">
              <span className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#f4c41c] bg-[#141518]">
                <img
                  src={settings.logoUrl || '/assets/brand/logo.jpg'}
                  alt="Admin"
                  className="w-full h-full object-cover"
                  decoding="async"
                />
              </span>
              <span className="text-xs font-bold text-neutral-200">Admin</span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-5">
          <div className="w-full max-w-[1600px] mx-auto">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4 lg:mb-5">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl bg-[#f4c41c] text-[#111317] flex items-center justify-center shrink-0 shadow-sm">
                  <PageIcon className="w-5 h-5" />
                </span>
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                    {meta.title}
                  </h1>
                  <p className="mt-0.5 text-[11px] sm:text-xs text-neutral-400">
                    {meta.description}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] text-neutral-300">
                <Calendar className="w-3.5 h-3.5 text-[#f4c41c]" />
                <span>আজ: {todayBn()}</span>
              </div>
            </div>

            {refreshing ? (
              <PageSkeleton dark />
            ) : (
              <Suspense fallback={<PageSkeleton dark />}>{page}</Suspense>
            )}
          </div>
        </main>

        <footer className="border-t border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-neutral-500">
          <span>
            © ২০২৬ {settings.brandPrimary} {settings.brandSecondary} | সকল অধিকার সংরক্ষিত
          </span>
          <span>
            {settings.brandPrimary} Admin Control Panel
          </span>
        </footer>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDialog state={confirmState} onResolve={resolveConfirm} />
    </div>
  );
}
