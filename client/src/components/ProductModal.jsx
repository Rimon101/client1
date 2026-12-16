import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  ChevronDown,
  Heart,
  Minus,
  PackageSearch,
  Plus,
  RefreshCcw,
  ShoppingBag,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { COLOR_OPTIONS } from '../lib/constants.js';
import { pixelTrack } from '../lib/pixel.js';
import { discountPercent, taka } from '../lib/utils.js';

export default function ProductModal() {
  const {
    productModal,
    setProductModal,
    addToCart,
    buyNow,
    products,
    settings,
  } = useApp();
  const [quantity, setQuantity] = useState(1);
  const [color, setColor] = useState('White');
  const [liked, setLiked] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [activeImage, setActiveImage] = useState('');

  // productModal is the snapshot captured at click time. Prefer the live store
  // product so price, stock, images and colors stay current during SSE refreshes.
  const product = useMemo(() => {
    if (!productModal) return null;
    return products.find((item) => item.id === productModal.id) || productModal;
  }, [productModal, products]);

  useEffect(() => {
    if (!productModal) return;
    setQuantity(1);
    setLiked(false);
    setImageError(false);
    setActiveImage(productModal.image);
    setColor(productModal.colors?.[0] || 'White');
    pixelTrack('ViewContent', {
      content_ids: [productModal.id],
      content_name: productModal.name,
      content_type: 'product',
      content_category: productModal.category,
      value: Number(productModal.price) || 0,
      currency: 'BDT',
    });
  }, [productModal]);

  useEffect(() => {
    if (!product) return;
    if (!product.colors?.length) {
      if (color !== 'White') setColor('White');
      return;
    }
    if (!product.colors.includes(color)) setColor(product.colors[0]);
  }, [product, color]);

  useEffect(() => {
    if (!product) return;
    const gallery = [product.image, ...(product.galleryImages || [])].filter(Boolean);
    setActiveImage((current) =>
      current && gallery.includes(current) ? current : product.image || '',
    );
  }, [product]);

  useEffect(() => {
    if (!productModal) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape') setProductModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [productModal, setProductModal]);

  const colors = useMemo(() => {
    if (!product?.colors?.length) {
      return COLOR_OPTIONS.filter((item) => item.id === 'White');
    }
    return COLOR_OPTIONS.filter((item) => product.colors.includes(item.id));
  }, [product]);

  if (!product) return null;

  const stock = Math.max(0, Number(product.left) || 0);
  const soldOut = stock <= 0;
  const savings = Math.max(0, Number(product.oldPrice) - Number(product.price));
  const percent = discountPercent(product.price, product.oldPrice);
  const gallery = [...new Set([product.image, ...(product.galleryImages || [])].filter(Boolean))];

  const close = () => setProductModal(null);

  const handleAdd = () => {
    addToCart(product, quantity, color);
    close();
  };

  const handleBuy = () => {
    buyNow(product, quantity, color);
    close();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={close}
    >
      <div
        className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[94dvh] flex flex-col animate-modal-pop"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-neutral-100 bg-white sticky top-0 z-10">
          <button
            type="button"
            onClick={close}
            aria-label="বন্ধ করুন"
            className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-[#141518]"
          >
            <X className="w-4 h-4" />
          </button>
          <span className="font-display text-sm font-bold text-[#141518] truncate px-2">
            পণ্যের অর্ডার ও বিস্তারিত
          </span>
          <span className="w-9" aria-hidden="true" />
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 thin-scroll">
          {gallery.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 thin-scroll" data-no-swipe="true">
              {gallery.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  onClick={() => {
                    setActiveImage(image);
                    setImageError(false);
                  }}
                  className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all bg-[#faf8f4] ${
                    activeImage === image
                      ? 'border-[#16a34a] shadow-xs'
                      : 'border-neutral-200 opacity-75 hover:opacity-100'
                  }`}
                  aria-label={`${product.name} ছবি ${index + 1}`}
                >
                  <img
                    src={image}
                    alt={`${product.name} ছবি ${index + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="aspect-[4/3] sm:aspect-[16/10] rounded-2xl overflow-hidden bg-[#faf8f4] relative border border-neutral-100">
            {product.discountLabel && (
              <span className="absolute top-3 left-3 bg-[#141518] text-white text-xs font-bold px-3 py-1 rounded-full z-10">
                {product.discountLabel}
              </span>
            )}
            {imageError ? (
              <div className="w-full h-full flex items-center justify-center text-neutral-400">
                <PackageSearch className="w-10 h-10" />
              </div>
            ) : (
              <img
                src={activeImage || product.image}
                alt={product.name}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
                loading="eager"
                decoding="async"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#e9f7ec] text-[#15803d] text-xs font-bold">
              {product.category}
            </span>
            {product.freeDelivery && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0f7a00] text-white text-xs font-bold">
                <Truck className="w-3.5 h-3.5" />
                ফ্রি হোম ডেলিভারি
              </span>
            )}
          </div>

          <h2
            id="pdp-title"
            className="font-display text-xl sm:text-2xl font-extrabold text-[#141518] leading-snug"
          >
            {product.name}
          </h2>

          <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2 font-mono-num">
                <span className="text-2xl font-extrabold text-[#141518]">{taka(product.price)}</span>
                {product.oldPrice > product.price && (
                  <span className="text-sm text-neutral-400 line-through">{taka(product.oldPrice)}</span>
                )}
                {savings > 0 && (
                  <span className="bg-[#fef2f2] text-[#dc2626] text-xs font-bold px-2.5 py-1 rounded-full">
                    সেভ {taka(savings)} ({percent}%)
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-[#15803d] font-mono-num flex flex-col items-end">
                <span className="flex items-center gap-1">
                  {soldOut ? (
                    <X className="w-3.5 h-3.5 text-red-500" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#15803d]" />
                  )}
                  <span>{soldOut ? 'স্টক শেষ' : `স্টকে আছে: ${product.left} পিস`}</span>
                </span>
                <span className="text-[11px] text-[#16a34a]">✓ {product.sold} জন কিনেছে</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-neutral-100">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#141518]">কালার নির্বাচন করুন:</span>
                <span className="font-bold text-[#15803d]">{color}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {colors.map((item) => {
                  const active = color === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setColor(item.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        active
                          ? 'border-[#16a34a] bg-[#ecfdf3] text-[#15803d] ring-1 ring-[#16a34a]'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0"
                        style={{ background: item.swatch || item.hex }}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center border border-neutral-200 rounded-xl overflow-hidden bg-white h-10">
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  aria-label="পরিমাণ কমান"
                  className="w-10 h-full flex items-center justify-center hover:bg-neutral-100"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-mono-num font-bold text-sm">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.min(Math.max(1, stock), value + 1))}
                  disabled={soldOut}
                  aria-label="পরিমাণ বাড়ান"
                  className="w-10 h-full flex items-center justify-center hover:bg-neutral-100 disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setLiked((value) => !value)}
                aria-label="পছন্দ তালিকা"
                aria-pressed={liked}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors ${
                  liked
                    ? 'border-red-200 bg-red-50 text-red-500'
                    : 'border-neutral-200 bg-white text-neutral-500 hover:bg-neutral-50'
                }`}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-red-500' : ''}`} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleAdd}
                disabled={soldOut}
                className="min-h-[46px] px-3 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-50 text-[#141518] font-bold text-sm flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>কার্টে যোগ করুন</span>
              </button>
              <button
                type="button"
                onClick={handleBuy}
                disabled={soldOut}
                className="min-h-[46px] px-3 rounded-xl bg-[#0f9d58] hover:bg-[#0c8549] disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 transition-colors shadow-sm"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span>এখনই অর্ডার করুন</span>
              </button>
            </div>

            <div className="rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-3.5 py-2.5 flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-bold text-[#141518]">ডেলিভারি সময়: ৩–৫ দিন</div>
                <div className="text-[#15803d] text-[11px] font-medium">
                  ঢাকার ভেতরে ১–৩ দিনের মধ্যে দ্রুত ডেলিভারি
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 px-1 text-xs text-neutral-700">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#15803d] shrink-0" />
              {product.freeDelivery ? (
                <span className="font-bold text-[#0f7a00]">
                  ফ্রি হোম ডেলিভারি (সারা বাংলাদেশ ৳০ ডেলিভারি চার্জ)
                </span>
              ) : (
                <span>
                  ঢাকার ভেতরে {taka(settings.dhakaDeliveryFee)}, ঢাকার বাইরে{' '}
                  {taka(settings.outsideDeliveryFee)}।
                </span>
              )}
            </div>
            <div className="flex items-start gap-2.5">
              <Banknote className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
              <span>
                পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন — ক্যাশ অন ডেলিভারি অথবা বিকাশ / নগদ (GoPay)
                পেমেন্ট সুবিধা।
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <RefreshCcw className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
              <span>
                ডেলিভারির পর কোনো সমস্যা থাকলে সহজেই এক্সচেঞ্জ বা রিটার্ন করতে পারবেন।
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-100 space-y-2.5">
            <h3 className="font-display text-base font-bold text-[#141518]">বিবরণ</h3>
            <p className="text-sm text-neutral-600 leading-relaxed">{product.shortDesc}</p>
            {product.specs?.length > 0 && (
              <ul className="space-y-1.5 text-xs sm:text-[13px] text-neutral-700 pt-1">
                {product.specs.map((spec) => (
                  <li key={spec} className="flex items-start gap-2">
                    <BadgeCheck className="w-4 h-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="sm:hidden px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2 border-t border-neutral-100">
          <button
            type="button"
            onClick={close}
            className="w-full h-10 rounded-xl bg-neutral-100 text-xs font-bold text-neutral-600 flex items-center justify-center gap-1"
          >
            <ChevronDown className="w-4 h-4" /> বিস্তারিত বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
}
