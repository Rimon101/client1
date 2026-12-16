import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getStore, getMe, recordVisit } from './lib/api.js';
import { initMetaPixel, pixelTrack } from './lib/pixel.js';

const AppContext = createContext(null);

const FALLBACK_SETTINGS = {
  brandPrimary: 'আপনজন',
  brandSecondary: 'ই-শপ',
  tagline: 'আপনার বিশ্বাস • আমাদের অঙ্গীকার',
  logoUrl: '/assets/brand/logo.jpg',
  noticeText: '',
  noticeEnabled: false,
  whatsappNumber: '8801619502669',
  whatsappMessage: 'আসসালামু আলাইকুম!',
  facebookUrl: '',
  dhakaDeliveryFee: 60,
  outsideDeliveryFee: 120,
  flashSaleEnabled: false,
  flashSaleTimerEnabled: false,
  flashSaleEndAt: '',
  flashSaleTitle: 'ফ্ল্যাশ সেল',
  flashSaleSubtitle: '',
  liveToastEnabled: false,
  liveToastIntervalSec: 5,
  enabledPayments: { cod: true, bkash: true, nagad: true, rocket: true, card: true },
  merchantWallets: { bkash: '', nagad: '', rocket: '' },
  aboutSubTagline: '',
  aboutBodyOne: '',
  aboutBodyTwo: '',
  aboutHelpline: '',
  metaPixelId: '',
};

const EMPTY_STORE = {
  settings: FALLBACK_SETTINGS,
  products: [],
  categories: [],
  banners: [],
  coupons: [],
};

function readInitialStore() {
  try {
    const data = window.__APONJON_STORE__;
    if (data && typeof data === 'object') return { ...EMPTY_STORE, ...data };
  } catch {
    // Fall back to the normal /api/store request.
  }
  return EMPTY_STORE;
}

const HAS_INITIAL_STORE =
  typeof window !== 'undefined' && Boolean(window.__APONJON_STORE__);

function parseView() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (raw === 'shop' || raw === 'cart' || raw === 'login' || raw === 'account') return raw;
  return 'home';
}

function readCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem('aponjon_cart_v2') || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && item.productId)
      .map((item) => ({
        productId: String(item.productId),
        quantity: Math.max(1, Math.min(99, Number(item.quantity) || 1)),
        color: String(item.color || 'White'),
      }));
  } catch {
    return [];
  }
}

function readProfile() {
  try {
    return (
      JSON.parse(localStorage.getItem('aponjon_checkout_profile_v1') || 'null') || {
        name: '',
        phone: '',
        address: '',
      }
    );
  } catch {
    return { name: '', phone: '', address: '' };
  }
}

function readMyOrders() {
  try {
    const parsed = JSON.parse(localStorage.getItem('aponjon_my_orders_v2') || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((order) => order && order.id)
      .slice(0, 30)
      .map((order) => ({
        id: String(order.id),
        total: Number(order.total) || 0,
        status: order.status || 'অর্ডার গ্রহণ',
        createdAt: order.createdAt || '',
        items: Array.isArray(order.items) ? order.items : [],
      }));
  } catch {
    return [];
  }
}

const PAGE_LABELS = {
  home: 'হোম স্টোর',
  shop: 'শপ',
  cart: 'কার্ট',
  login: 'লগইন',
  account: 'কাস্টমার অ্যাকাউন্ট',
};

export function AppProvider({ children }) {
  const [store, setStore] = useState(readInitialStore);
  const [storeLoading, setStoreLoading] = useState(!HAS_INITIAL_STORE);
  const [storeError, setStoreError] = useState(null);
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState(readCart);
  const [profile, setProfile] = useState(readProfile);
  const [view, setView] = useState(parseView);
  const [category, setCategory] = useState('সব পণ্য');
  const [search, setSearch] = useState('');
  const [productModal, setProductModal] = useState(null);
  const [trackOpen, setTrackOpen] = useState(false);
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [directItem, setDirectItem] = useState(null);
  const [successOrder, setSuccessOrder] = useState(null);
  const [myOrders, setMyOrders] = useState(readMyOrders);
  const [trackId, setTrackId] = useState('');
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const refreshTimer = useRef(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const refreshStore = useCallback(async ({ silent = false, fresh = false } = {}) => {
    if (!silent) setStoreLoading(true);
    try {
      const data = await getStore({ fresh });
      setStore({ ...EMPTY_STORE, ...data });
      setStoreError(null);
      return data;
    } catch (error) {
      if (!silent) setStoreError(error.message);
      return null;
    } finally {
      if (!silent) setStoreLoading(false);
    }
  }, []);

  useEffect(() => {
    // The server embeds a fresh public store snapshot into the first HTML
    // response. Reusing it avoids a second full render before the page settles;
    // SSE and later refreshes still keep it current.
    if (!HAS_INITIAL_STORE) refreshStore();
    getMe().then((data) => setUser(data?.user || null));
  }, [refreshStore]);

  useEffect(() => {
    localStorage.setItem('aponjon_cart_v2', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('aponjon_checkout_profile_v1', JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem('aponjon_my_orders_v2', JSON.stringify(myOrders.slice(0, 30)));
  }, [myOrders]);

  useEffect(() => {
    const onRouteChange = () => {
      const next = parseView();
      setView(next);
      setMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  useEffect(() => {
    initMetaPixel(store.settings.metaPixelId);
  }, [store.settings.metaPixelId]);

  useEffect(() => {
    pixelTrack('PageView');
  }, [view]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref') || document.referrer || 'সরাসরি ভিজিট';
    const device =
      window.matchMedia('(max-width: 767px)').matches || /Mobi|Android/i.test(navigator.userAgent)
        ? 'মোবাইল'
        : 'ডেস্কটপ';
    recordVisit({
      device,
      page: PAGE_LABELS[viewRef.current] || 'হোম স্টোর',
      referrer: ref,
    });
  }, []);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const source = new EventSource('/api/events');
    source.onmessage = (event) => {
      let payload = null;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!payload?.type) return;
      if (payload.type === 'restore') {
        refreshStore({ silent: true, fresh: true });
        return;
      }
      if (['products', 'settings', 'coupons', 'categories', 'banners', 'orders'].includes(payload.type)) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(
          () => refreshStore({ silent: true, fresh: true }),
          350,
        );
      }
    };
    source.onerror = () => {};
    return () => {
      clearTimeout(refreshTimer.current);
      source.close();
    };
  }, [refreshStore]);

  const showToast = useCallback((message, type = 'success') => {
    clearTimeout(toastTimer.current);
    setToast({ message, type, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const navigate = useCallback((next) => {
    setView(next);
    setMenuOpen(false);
    const hash = next === 'home' ? '' : `#${next}`;
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', `${window.location.pathname}${hash}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const addToCart = useCallback(
    (product, quantity = 1, color) => {
      if (!product) return;
      const chosenColor = color || product.colors?.[0] || 'White';
      const qty = Math.max(1, Math.min(99, Number(quantity) || 1));
      setCart((current) => {
        const index = current.findIndex(
          (item) => item.productId === product.id && item.color === chosenColor,
        );
        if (index >= 0) {
          const next = [...current];
          next[index] = {
            ...next[index],
            quantity: Math.max(1, Math.min(99, next[index].quantity + qty)),
          };
          return next;
        }
        return [...current, { productId: product.id, quantity: qty, color: chosenColor }];
      });
      showToast(`"${product.name}" কার্টে যোগ হয়েছে`);
      pixelTrack('AddToCart', {
        content_ids: [product.id],
        content_name: product.name,
        content_type: 'product',
        value: Number(product.price) * qty,
        currency: 'BDT',
      });
    },
    [showToast],
  );

  const updateCartQuantity = useCallback((index, quantity) => {
    setCart((current) => {
      const next = [...current];
      if (!next[index]) return current;
      next[index] = {
        ...next[index],
        quantity: Math.max(1, Math.min(99, Number(quantity) || 1)),
      };
      return next;
    });
  }, []);

  const updateCartColor = useCallback((index, color) => {
    setCart((current) => {
      const next = [...current];
      if (!next[index]) return current;
      next[index] = { ...next[index], color };
      return next;
    });
  }, []);

  const removeFromCart = useCallback((index) => {
    setCart((current) => current.filter((_, i) => i !== index));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartItems = useMemo(() => {
    return cart
      .map((item, cartIndex) => {
        const product = store.products.find((p) => p.id === item.productId);
        if (!product) return null;
        return { ...item, cartIndex, product };
      })
      .filter(Boolean);
  }, [cart, store.products]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cartItems],
  );

  const allFreeDelivery = useMemo(
    () => cartItems.length > 0 && cartItems.every((item) => item.product.freeDelivery),
    [cartItems],
  );

  const checkoutItems = useMemo(() => {
    if (!directItem) return cartItems;
    const product = store.products.find((p) => p.id === directItem.productId);
    if (!product) return [];
    return [{ ...directItem, product }];
  }, [cartItems, directItem, store.products]);

  const openCheckout = useCallback(() => {
    if (!cartItems.length) {
      showToast('আপনার কার্ট খালি। আগে পণ্য যোগ করুন।', 'error');
      return;
    }
    setDirectItem(null);
    setCheckoutOpen(true);
    pixelTrack('InitiateCheckout', {
      content_ids: cartItems.map((i) => i.productId),
      num_items: cartItems.reduce((sum, i) => sum + i.quantity, 0),
      value: subtotal,
      currency: 'BDT',
    });
  }, [cartItems, showToast, subtotal]);

  const buyNow = useCallback(
    (product, quantity = 1, color) => {
      if (!product) return;
      const chosenColor = color || product.colors?.[0] || 'White';
      const qty = Math.max(1, Math.min(99, Number(quantity) || 1));
      setDirectItem({ productId: product.id, quantity: qty, color: chosenColor });
      setCheckoutOpen(true);
      pixelTrack('InitiateCheckout', {
        content_ids: [product.id],
        num_items: qty,
        value: Number(product.price) * qty,
        currency: 'BDT',
      });
    },
    [],
  );

  const closeCheckout = useCallback(() => {
    setCheckoutOpen(false);
    setDirectItem(null);
  }, []);

  const openTrack = useCallback((orderId = '') => {
    setTrackId(String(orderId || ''));
    setTrackOpen(true);
  }, []);

  const completeOrder = useCallback(
    (order) => {
      setCheckoutOpen(false);
      setSuccessOrder(order);
      if (!directItem) setCart([]);
      setDirectItem(null);
      setView('home');
      window.history.pushState(null, '', window.location.pathname);
      setMyOrders((current) => {
        const summary = {
          id: order.id,
          total: order.total,
          status: order.status,
          createdAt: order.createdAt,
          items: order.items || [],
        };
        return [summary, ...current.filter((item) => item.id !== summary.id)].slice(0, 30);
      });
      pixelTrack('Purchase', {
        value: order.total,
        currency: 'BDT',
        content_ids: order.items?.map((i) => i.productId),
        content_type: 'product',
        num_items: order.items?.reduce((sum, i) => sum + i.quantity, 0),
      });
    },
    [directItem],
  );

  const saveProfile = useCallback((next) => {
    setProfile({
      name: next.name || '',
      phone: next.phone || '',
      address: next.address || '',
    });
  }, []);

  const value = useMemo(
    () => ({
      store,
      settings: store.settings,
      products: store.products,
      categories: store.categories,
      banners: store.banners,
      coupons: store.coupons,
      storeLoading,
      storeError,
      refreshStore,
      user,
      setUser,
      cart,
      cartItems,
      cartCount,
      subtotal,
      allFreeDelivery,
      addToCart,
      updateCartQuantity,
      updateCartColor,
      removeFromCart,
      clearCart,
      profile,
      saveProfile,
      view,
      navigate,
      category,
      setCategory,
      search,
      setSearch,
      productModal,
      setProductModal,
      trackOpen,
      setTrackOpen,
      complaintOpen,
      setComplaintOpen,
      aboutOpen,
      setAboutOpen,
      menuOpen,
      setMenuOpen,
      checkoutOpen,
      setCheckoutOpen,
      openCheckout,
      closeCheckout,
      checkoutItems,
      directItem,
      buyNow,
      successOrder,
      setSuccessOrder,
      completeOrder,
      myOrders,
      trackId,
      setTrackId,
      openTrack,
      toast,
      showToast,
    }),
    [
      store,
      storeLoading,
      storeError,
      refreshStore,
      user,
      cart,
      cartItems,
      cartCount,
      subtotal,
      allFreeDelivery,
      addToCart,
      updateCartQuantity,
      updateCartColor,
      removeFromCart,
      clearCart,
      profile,
      saveProfile,
      view,
      navigate,
      category,
      search,
      productModal,
      trackOpen,
      complaintOpen,
      aboutOpen,
      menuOpen,
      checkoutOpen,
      openCheckout,
      closeCheckout,
      checkoutItems,
      directItem,
      buyNow,
      successOrder,
      completeOrder,
      myOrders,
      trackId,
      openTrack,
      toast,
      showToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
