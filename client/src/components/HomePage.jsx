import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  PackageSearch,
  ShoppingBasket,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { webpSrcSet } from '../lib/images.js';
import { bn, discountLabel, taka } from '../lib/utils.js';

function useCountdown(endAt) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!endAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endAt]);
  const end = endAt ? new Date(endAt).getTime() : 0;
  const diff = Math.max(0, end - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { days, hours, minutes, seconds, expired: end === 0 || diff <= 0 };
}

function CountdownDisplay({ endAt }) {
  const { days, hours, minutes, seconds, expired } = useCountdown(endAt);
  const cells = [
    { value: days, label: 'দিন' },
    { value: String(hours).padStart(2, '0'), label: 'ঘণ্টা' },
    { value: String(minutes).padStart(2, '0'), label: 'মিনিট' },
    { value: String(seconds).padStart(2, '0'), label: 'সেকেন্ড' },
  ];
  return (
    <div>
      <div className="text-sm font-semibold text-[#e7dfc9] mb-2">
        {expired ? 'অফার শেষ হয়েছে' : 'সময় বাকি'}
      </div>
      <div className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2">
        {cells.map((cell, index) => (
          <React.Fragment key={cell.label}>
            <div className="bg-[#fffdf8] text-[#141518] rounded-[13px] min-w-[60px] sm:min-w-[66px] px-2 py-2 text-center shadow-sm">
              <span className="font-mono-num block text-xl sm:text-[22px] font-bold leading-none">
                {cell.value}
              </span>
              <small className="block text-[11px] text-neutral-500 mt-1 font-medium">{cell.label}</small>
            </div>
            {index < cells.length - 1 && (
              <span className="text-xl font-bold text-[#e0ab2b] select-none" aria-hidden="true">
                :
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function BannerCarousel({ banners }) {
  const [index, setIndex] = useState(0);
  const timer = useRef(null);

  useEffect(() => {
    if (banners.length <= 1) return undefined;
    timer.current = setInterval(() => setIndex((i) => (i + 1) % banners.length), 5500);
    return () => clearInterval(timer.current);
  }, [banners.length]);

  if (!banners.length) return null;
  const banner = banners[index % banners.length];
  const bannerWebp = webpSrcSet(banner.src, [800, 1200, 1600]);

  const scrollToProducts = () => {
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const move = (delta) => {
    setIndex((i) => (i + delta + banners.length) % banners.length);
    clearInterval(timer.current);
    timer.current = setInterval(() => setIndex((i) => (i + 1) % banners.length), 5500);
  };

  return (
    <div className="relative w-full overflow-hidden bg-[#111216] border-b border-[#c98e0b]/25 select-none">
      <button type="button" className="block w-full text-left cursor-pointer" onClick={scrollToProducts} aria-label="সব পণ্য দেখতে ক্লিক করুন">
        <picture className="block">
          {bannerWebp && (
            <source
              type="image/webp"
              srcSet={bannerWebp}
              sizes="(min-width: 1024px) 1102px, 100vw"
            />
          )}
          <img
            key={banner.id}
            alt={banner.alt || 'আপনজন ই-শপ ব্যানার'}
            referrerPolicy="no-referrer"
            width={1600}
            height={900}
            className="w-full aspect-[16/9] block object-cover animate-fade-in"
            loading="eager"
            decoding="async"
            fetchPriority="high"
            src={banner.src}
          />
        </picture>
      </button>
      {banners.length > 1 && (
        <>
          <button
            type="button"
            aria-label="পূর্ববর্তী ছবি"
            onClick={() => move(-1)}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-[#f0be4d] border border-[#f0be4d]/30 flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="পরবর্তী ছবি"
            onClick={() => move(1)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-[#f0be4d] border border-[#f0be4d]/30 flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/45 px-2.5 py-1 rounded-full backdrop-blur-xs">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`ব্যানার ${i + 1}`}
                onClick={() => setIndex(i)}
                className="w-6 h-6 flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${
                    i === index ? 'w-5 bg-[#e0ab2b]' : 'w-1.5 bg-white/50'
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function readHeroHint() {
  const match = document.cookie.match(/(?:^|; )aponjon_hero=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function FlashSaleSkeleton({ withBanner = true }) {
  return (
    <section
      aria-label="ফ্ল্যাশ সেল লোড হচ্ছে"
      className="rounded-3xl overflow-hidden mb-6 border border-[#c98e0b]/30 bg-[#111216] animate-pulse"
    >
      {withBanner && <div className="w-full aspect-[16/9] bg-[#1b1c20]" />}
      <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/5 shrink-0" />
          <div className="space-y-2">
            <div className="h-7 w-40 rounded bg-white/5" />
            <div className="h-4 w-56 rounded bg-white/5" />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:gap-6">
          <div className="flex items-center gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-[54px] w-[60px] rounded-[13px] bg-white/5" />
            ))}
          </div>
          <div className="h-[52px] w-32 rounded-xl bg-white/5 shrink-0" />
        </div>
      </div>
    </section>
  );
}

function FlashSale({ banners }) {
  const { settings, setCategory, setSearch, navigate } = useApp();
  const hasFlash = settings.flashSaleEnabled;
  const hasBanner = banners.length > 0;
  if (!hasFlash && !hasBanner) return null;

  const showAll = () => {
    setCategory('সব পণ্য');
    setSearch('');
    if (window.location.hash && window.location.hash !== '#home') {
      navigate('home');
    }
    setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  return (
    <section
      aria-label="ফ্ল্যাশ সেল"
      className="rounded-3xl overflow-hidden text-white mb-6 shadow-[0_14px_34px_rgba(18,19,22,0.16)] border border-[#c98e0b]/30"
      style={
        hasFlash
          ? { background: 'linear-gradient(115deg, rgb(17, 18, 22) 56%, rgb(75, 52, 7) 100%)' }
          : undefined
      }
    >
      <BannerCarousel banners={banners} />
      {hasFlash && (
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#c98e0b]/20 border border-[#e0ab2b]/40 flex items-center justify-center shrink-0">
              <Zap className="w-7 h-7 fill-[#f0be4d] text-[#f0be4d]" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide leading-tight text-[#fffdf7]">
                {settings.flashSaleTitle}
              </h1>
              <p className="text-[#e7dfc9] text-sm sm:text-base mt-0.5">{settings.flashSaleSubtitle}</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:gap-6">
            {settings.flashSaleTimerEnabled && (
              <CountdownDisplay endAt={settings.flashSaleEndAt} />
            )}
            <button
              type="button"
              onClick={showAll}
              className="min-h-[52px] rounded-xl bg-gradient-to-r from-[#ebc04e] to-[#c98e0b] hover:from-[#f4cc62] hover:to-[#d99b12] active:scale-[0.99] text-[#121316] font-extrabold text-[17px] px-6 py-4 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-md"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const ProductCard = React.memo(function ProductCard({ product, priority = false }) {
  const { setProductModal, addToCart } = useApp();
  const badge = product.isFlashBadge ? discountLabel(product) : '';
  const soldOut = Number(product.left) <= 0;
  const imageWebp = webpSrcSet(product.image, [400, 800]);

  return (
    <article className="bg-white rounded-[22px] overflow-hidden border border-[#ebe6da] shadow-[0_4px_18px_rgba(18,19,22,0.05)] hover:shadow-[0_10px_28px_rgba(18,19,22,0.09)] hover:-translate-y-0.5 transition-all duration-150 flex flex-col relative">
      {badge && (
        <span className="absolute top-3 left-3 z-10 bg-[#141518] text-white rounded-full px-3 py-1.5 text-xs font-bold flex items-center gap-1 shadow-sm border border-[#c98e0b]/40">
          <Zap className="w-3 h-3 fill-[#f0be4d] text-[#f0be4d]" />
          <span>{badge}</span>
        </span>
      )}
      <button
        type="button"
        onClick={() => setProductModal(product)}
        aria-label={`${product.name} দেখুন`}
        className="w-full aspect-[4/3] bg-[#faf8f4] overflow-hidden block text-left focus-visible:outline-2 focus-visible:outline-[#c98e0b]"
      >
        <picture className="block w-full h-full">
          {imageWebp && (
            <source
              type="image/webp"
              srcSet={imageWebp}
              sizes="(min-width: 1024px) 354px, (min-width: 640px) 50vw, 50vw"
            />
          )}
          <img
            alt={product.name}
            referrerPolicy="no-referrer"
            width={900}
            height={672}
            className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            src={product.image}
          />
        </picture>
      </button>
      <div className="p-3.5 sm:p-4 flex flex-col flex-1">
        <div className="text-[11px] font-medium text-neutral-500 mb-1">
          {product.category}
          {product.freeDelivery && <span className="text-[#0f7a00] font-bold"> · ফ্রি হোম ডেলিভারি</span>}
        </div>
        <button
          type="button"
          onClick={() => setProductModal(product)}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#c98e0b] rounded"
        >
          <h3 className="text-[15px] sm:text-base font-semibold text-[#141518] leading-snug line-clamp-2 min-h-[42px] hover:text-[#b87e06] transition-colors">
            {product.name}
          </h3>
        </button>
        <div
          className={`mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold font-mono-num self-start border ${
            soldOut
              ? 'bg-[#fef2f2] text-[#dc2626] border-red-200'
              : 'bg-[#ecfdf3] text-[#15803d] border-[#bbf7d0]'
          }`}
        >
          <span>✓ {product.sold} জন কিনেছে</span>
          <span aria-hidden="true">·</span>
          <span>{soldOut ? 'স্টক শেষ' : `স্টকে আছে ${product.left} পিস`}</span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2 font-mono-num">
          <span className="text-[17px] sm:text-lg font-bold text-[#141518]">{taka(product.price)}</span>
          {product.oldPrice > product.price && (
            <span className="text-[13px] text-neutral-500 line-through">{taka(product.oldPrice)}</span>
          )}
        </div>
        <div className="mt-auto pt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setProductModal(product)}
            className="flex-1 min-h-[44px] bg-[#141518] hover:bg-[#b87e06] text-white rounded-[10px] px-3 py-2.5 text-xs sm:text-[13px] font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
          >
            অর্ডার করুন
          </button>
          <button
            type="button"
            onClick={() => addToCart(product, 1, product.colors?.[0])}
            disabled={soldOut}
            aria-label={`${product.name} কার্টে যোগ করুন`}
            className="w-11 h-11 rounded-[10px] border-[1.5px] flex items-center justify-center transition-colors shrink-0 cursor-pointer bg-white border-[#141518] text-[#141518] hover:bg-[#faf6eb] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShoppingBasket className="w-5 h-5" />
          </button>
        </div>
      </div>
    </article>
  );
});

export default function HomePage({ shopOnly = false }) {
  const {
    products,
    categories,
    search,
    setSearch,
    setCategory,
    category,
    storeLoading,
    banners,
    settings,
  } = useApp();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === 'সব পণ্য' || product.category === category;
      if (!matchesCategory) return false;
      if (!q) return true;
      return [product.name, product.category, product.shortDesc]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [products, category, search]);

  const catNames = useMemo(
    () => ['সব পণ্য', ...categories.map((c) => c.name)],
    [categories],
  );
  const showHero = !shopOnly;
  const heroHint = readHeroHint();

  return (
    <div className={showHero ? 'pt-4 sm:pt-6' : 'pt-4'}>
      {showHero &&
        (storeLoading && !banners.length && !settings.flashSaleEnabled ? (
          heroHint === 'none' ? null : <FlashSaleSkeleton withBanner={heroHint !== 'text'} />
        ) : (
          <FlashSale banners={banners} />
        ))}
      {!showHero && (
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-neutral-500">
          <Sparkles className="w-4 h-4 text-[#b87e06]" />
          আমাদের সব পণ্য
        </div>
      )}
      <section id="products" aria-label="পণ্যের তালিকা">
        <h2 className="sr-only">আমাদের পণ্য</h2>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 thin-scroll" data-no-swipe="true">
            {catNames.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setSearch('');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                  category === cat
                    ? 'bg-[#141518] text-[#f0be4d] border-[#141518]'
                    : 'bg-white text-neutral-600 hover:text-[#141518] border-[#e6e0d2]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="text-xs font-medium text-neutral-600 font-mono-num shrink-0">
            {search
              ? `"${search}" এর জন্য ${bn(filtered.length)} টি পণ্য পাওয়া গেছে`
              : `মোট ${bn(filtered.length)} টি পণ্য দেখানো হচ্ছে`}
          </div>
        </div>

        {storeLoading && products.length === 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5" aria-label="পণ্য লোড হচ্ছে">
            {Array.from({ length: 8 }).map((_, i) => (
              <article
                key={i}
                className="bg-white rounded-[22px] border border-[#ebe6da] overflow-hidden flex flex-col animate-pulse"
                aria-hidden="true"
              >
                <div className="w-full aspect-[4/3] bg-[#f1ede4]" />
                <div className="p-3.5 sm:p-4 flex flex-col flex-1">
                  <div className="h-3 w-16 rounded bg-[#f1ede4] mb-1" />
                  <div className="h-[42px] w-full rounded bg-[#f1ede4]" />
                  <div className="mt-1.5 h-[26px] w-40 rounded-lg bg-[#f1ede4]" />
                  <div className="mt-2.5 h-[26px] w-24 rounded bg-[#f1ede4]" />
                  <div className="mt-auto pt-3 flex items-center gap-2">
                    <div className="h-11 flex-1 rounded-[10px] bg-[#f1ede4]" />
                    <div className="w-11 h-11 rounded-[10px] bg-[#f1ede4]" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#ebe6da] rounded-3xl p-10 sm:p-16 text-center">
            <PackageSearch className="w-12 h-12 text-neutral-300 mx-auto" />
            <h3 className="font-display font-bold text-lg mt-3">কোনো পণ্য পাওয়া যায়নি</h3>
            <p className="text-sm text-neutral-500 mt-1">অন্য ক্যাটাগরি বেছে নিন অথবা সার্চ শব্দ পরিবর্তন করুন।</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('সব পণ্য');
              }}
              className="mt-4 h-10 px-4 rounded-xl bg-[#141518] hover:bg-[#b87e06] text-white text-xs font-bold"
            >
              সব পণ্য দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {filtered.map((product, index) => (
              <ProductCard key={product.id} product={product} priority={index === 0} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
