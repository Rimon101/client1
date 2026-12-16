import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Copy,
  CreditCard,
  Home,
  MapPin,
  Phone,
  ShieldCheck,
  Smartphone,
  Tag,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { createOrder, validateCoupon } from '../lib/api.js';
import { COLOR_OPTIONS, PAYMENT_METHODS } from '../lib/constants.js';

const money = (value) => `৳${(Number(value) || 0).toLocaleString('en-US')}`;

function GoPayModal({
  open,
  method,
  amount,
  merchantName,
  merchantWallet,
  defaultPhone,
  onClose,
  onVerified,
}) {
  const [sender, setSender] = useState(defaultPhone || '');
  const [trxId, setTrxId] = useState('');
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setSender(defaultPhone || '');
      setTrxId('');
      setError('');
      setVerifying(false);
      setCopied(false);
    }
  }, [open, defaultPhone]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  const isBkash = method === 'bkash';
  const walletLabel = isBkash ? 'বিকাশ (bKash)' : 'নগদ (Nagad)';
  const brandBg = isBkash ? 'bg-[#E2136E]' : 'bg-[#F26522]';
  const brandHover = isBkash ? 'hover:bg-[#c80f60]' : 'hover:bg-[#d95314]';
  const brandText = isBkash ? 'text-[#E2136E]' : 'text-[#F26522]';
  const brandSoft = isBkash ? 'bg-[#fdf2f8]' : 'bg-[#fff7ed]';
  const brandBorder = isBkash ? 'border-[#fbcfe8]' : 'border-[#fed7aa]';

  const copyWallet = async () => {
    try {
      await navigator.clipboard.writeText(merchantWallet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const cleanSender = sender.trim().replace(/\s+/g, '');
    const cleanTrx = trxId.trim().toUpperCase();
    if (!/^01[3-9]\d{8}$/.test(cleanSender)) {
      setError(`সঠিক ১১ সংখ্যার ${walletLabel} নম্বর লিখুন (01XXXXXXXXX)।`);
      return;
    }
    if (!/^[A-Z0-9]{6,16}$/.test(cleanTrx)) {
      setError('সঠিক ট্রানজেকশন আইডি (TrxID) লিখুন — কমপক্ষে ৬ অক্ষর/সংখ্যা হতে হবে।');
      return;
    }
    setError('');
    setVerifying(true);
    try {
      await onVerified({ sender: cleanSender, trxId: cleanTrx });
    } catch (err) {
      setError(err?.message || 'পেমেন্ট যাচাই করা যায়নি। আবার চেষ্টা করুন।');
      setVerifying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="GoPay পেমেন্ট গেটওয়ে"
      className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[94dvh] flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`${brandBg} text-white px-5 py-4 flex items-center justify-between`}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <Smartphone className="w-5 h-5 fill-white text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display font-extrabold text-base tracking-wide">GoPay</span>
                <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">
                  সিকিউর পেমেন্ট
                </span>
              </div>
              <div className="text-xs text-white/90">
                {merchantName} · {walletLabel}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="পেমেন্ট বাতিল করুন"
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 overflow-y-auto space-y-4">
          <div className={`rounded-2xl border ${brandBorder} ${brandSoft} p-4 text-center`}>
            <div className="text-xs font-semibold text-neutral-600">মোট পরিশোধযোগ্য টাকা</div>
            <div className={`font-mono-num text-3xl font-extrabold mt-0.5 ${brandText}`}>
              {money(amount)}
            </div>
            <div className="mt-3 pt-3 border-t border-black/10 flex items-center justify-between gap-2 text-left">
              <div>
                <div className="text-[11px] text-neutral-500 font-medium">
                  মার্চেন্ট / পার্সোনাল {walletLabel} নম্বর
                </div>
                <div className="font-mono-num text-base font-extrabold text-[#141518]">
                  {merchantWallet}
                </div>
              </div>
              <button
                type="button"
                onClick={copyWallet}
                className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-50 text-xs font-bold text-[#141518] flex items-center gap-1.5 shrink-0 shadow-2xs"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0f7a00]" />
                    <span className="text-[#0f7a00]">কপি হয়েছে</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>কপি করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-3.5 text-xs text-neutral-700 space-y-1.5">
            <div className="font-bold text-[#141518] flex items-center gap-1.5">
              <ShieldCheck className={`w-4 h-4 ${brandText}`} />
              <span>পেমেন্ট করার নিয়ম:</span>
            </div>
            <p>১. আপনার {walletLabel} অ্যাপ থেকে &quot;Send Money&quot; অপশনে যান।</p>
            <p>
              ২. উপরের <span className="font-mono-num font-bold">{merchantWallet}</span> নম্বরে{' '}
              <span className="font-mono-num font-bold">{money(amount)}</span> পাঠান।
            </p>
            <p>
              ৩. পেমেন্ট শেষে প্রাপ্ত TrxID নিচে লিখে ভেরিফাই করুন — সাথে সাথে এডমিন
              নোটিফিকেশন পাবেন।
            </p>
          </div>

          {error && (
            <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                যে {walletLabel} নম্বর থেকে টাকা পাঠিয়েছেন
              </label>
              <div className="flex items-center border border-neutral-300 rounded-xl px-3 h-11 focus-within:border-[#141518]">
                <Phone className="w-4 h-4 text-neutral-400 mr-2 shrink-0" />
                <input
                  type="tel"
                  required
                  value={sender}
                  onChange={(event) => setSender(event.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full text-sm font-mono-num outline-none bg-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                সঠিক ট্রানজেকশন আইডি (Transaction ID / TrxID)
              </label>
              <div className="flex items-center border border-neutral-300 rounded-xl px-3 h-11 focus-within:border-[#141518]">
                <Tag className="w-4 h-4 text-neutral-400 mr-2 shrink-0" />
                <input
                  type="text"
                  required
                  value={trxId}
                  onChange={(event) => setTrxId(event.target.value.toUpperCase())}
                  placeholder="যেমন: BKA9X72M1P"
                  className="w-full text-sm font-mono-num uppercase outline-none bg-transparent"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={verifying}
            className={`w-full min-h-[48px] rounded-xl ${brandBg} ${brandHover} disabled:opacity-70 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors shadow-md`}
          >
            {verifying ? (
              <span>GoPay ট্রানজেকশন যাচাই হচ্ছে...</span>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>পেমেন্ট ভেরিফাই ও অর্ডার নিশ্চিত করুন</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function CheckoutModal() {
  const {
    checkoutOpen,
    closeCheckout,
    checkoutItems,
    settings,
    profile,
    user,
    saveProfile,
    completeOrder,
    showToast,
  } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('dhaka');
  const [payment, setPayment] = useState('cod');
  const [colors, setColors] = useState({});
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [rocketSender, setRocketSender] = useState('');
  const [rocketTrx, setRocketTrx] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [goPayOpen, setGoPayOpen] = useState(false);
  const checkoutInitializedRef = useRef(false);

  const enabledMethods = useMemo(
    () => PAYMENT_METHODS.filter((method) => settings.enabledPayments?.[method.id] !== false),
    [settings.enabledPayments],
  );

  useEffect(() => {
    if (!checkoutOpen) {
      checkoutInitializedRef.current = false;
      return;
    }
    // Only initialise once per checkout session. Store refreshes from SSE
    // replace checkoutItems/settings identities and must not wipe a form the
    // customer is already filling in.
    if (checkoutInitializedRef.current) return;
    checkoutInitializedRef.current = true;
    const savedPhone = String(profile.phone || (user?.phone ? `0${user.phone}` : ''))
      .replace(/\D/g, '');
    setName(profile.name || user?.name || '');
    setPhone(savedPhone.length === 10 && savedPhone.startsWith('1') ? `0${savedPhone}` : savedPhone);
    setAddress(profile.address || '');
    setArea('dhaka');
    setCouponInput('');
    setCoupon(null);
    setCouponError('');
    setError('');
    setSubmitting(false);
    setGoPayOpen(false);
    setRocketSender('');
    setRocketTrx('');
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    const nextColors = {};
    checkoutItems.forEach((item, index) => {
      nextColors[index] = item.color || item.product.colors?.[0] || 'White';
    });
    setColors(nextColors);
    const first = enabledMethods[0]?.id || 'cod';
    setPayment(settings.enabledPayments?.cod === false ? first : 'cod');
  }, [checkoutOpen, profile, user, checkoutItems, enabledMethods, settings.enabledPayments]);

  useEffect(() => {
    if (!checkoutOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape' && !goPayOpen) closeCheckout();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [checkoutOpen, goPayOpen, closeCheckout]);

  if (!checkoutOpen) return null;

  const subtotal = checkoutItems.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0,
  );
  const allFreeDelivery =
    checkoutItems.length > 0 && checkoutItems.every((item) => item.product.freeDelivery);
  const dhakaFee = Number(settings.dhakaDeliveryFee) || 0;
  const outsideFee = Number(settings.outsideDeliveryFee) || 0;
  const deliveryFee = allFreeDelivery ? 0 : area === 'dhaka' ? dhakaFee : outsideFee;
  const discount = coupon?.discount || 0;
  const total = Math.max(0, subtotal + deliveryFee - discount);
  const isGoPay = payment === 'bkash' || payment === 'nagad';
  const isRocket = payment === 'rocket';
  const isCard = payment === 'card';
  const walletNumber =
    payment === 'bkash'
      ? settings.merchantWallets?.bkash || '01619502669'
      : settings.merchantWallets?.nagad || '01619502669';

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('কুপন কোড লিখুন।');
      return;
    }
    setCouponLoading(true);
    setCouponError('');
    try {
      const data = await validateCoupon(code, subtotal);
      setCoupon({ code: data.code, discount: Number(data.discount) || 0 });
      setCouponInput(data.code);
      showToast(`কুপন প্রয়োগ হয়েছে — ${money(data.discount)} ছাড়`);
    } catch (err) {
      setCoupon(null);
      setCouponError(err?.message || 'কুপন কোডটি সঠিক নয়।');
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  const create = async (note = '') => {
    if (submitting) return;
    const phoneClean = phone.trim().replace(/\s+/g, '');
    if (!name.trim()) {
      setError('দয়া করে আপনার পুরো নাম লিখুন।');
      return;
    }
    if (!/^01[3-9]\d{8}$/.test(phoneClean)) {
      setError('সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)।');
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setError('দয়া করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const data = await createOrder({
        customerName: name.trim(),
        phone: phoneClean,
        address: address.trim(),
        area,
        paymentMethod: payment,
        note: String(note || '').slice(0, 300),
        couponCode: coupon?.code || '',
        items: checkoutItems.map((item, index) => ({
          productId: item.productId,
          quantity: Math.max(1, Math.min(99, Number(item.quantity) || 1)),
          color: colors[index] || item.color || 'White',
        })),
      });
      saveProfile({ name: name.trim(), phone: phoneClean, address: address.trim() });
      setGoPayOpen(false);
      completeOrder(data.order);
    } catch (err) {
      setGoPayOpen(false);
      setError(err?.message || 'অর্ডারটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('দয়া করে আপনার পুরো নাম লিখুন।');
      return;
    }
    if (!/^01[3-9]\d{8}$/.test(phone.trim().replace(/\s+/g, ''))) {
      setError('সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)।');
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setError('দয়া করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।');
      return;
    }
    setError('');

    if (isGoPay) {
      setGoPayOpen(true);
      return;
    }

    if (isRocket) {
      const sender = rocketSender.trim().replace(/\s+/g, '');
      if (!/^01[3-9]\d{8}$/.test(sender)) {
        setError('আপনার রকেট নম্বর দিন (01XXXXXXXXX)।');
        return;
      }
      if (rocketTrx.trim().length < 4) {
        setError('আপনার রকেট ট্রানজেকশন আইডি (TrxID) দিন।');
        return;
      }
      create(`রকেট · প্রেরক: ${sender} · TrxID: ${rocketTrx.trim().toUpperCase()}`);
      return;
    }

    if (isCard) {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12) {
        setError('দয়া করে সঠিক কার্ড নম্বর লিখুন।');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setError('মেয়াদ MM/YY ফরম্যাটে লিখুন।');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvc.trim())) {
        setError('সঠিক ৩ বা ৪ সংখ্যার CVC দিন।');
        return;
      }
      create(`কার্ড · শেষ ৪ সংখ্যা: ${digits.slice(-4)} · মেয়াদ: ${cardExpiry.trim()}`);
      return;
    }

    create();
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="চেকআউট"
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        onClick={submitting ? undefined : closeCheckout}
      >
        <div
          className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#141518]">দ্রুত অর্ডার চেকআউট</h2>
            <button
              type="button"
              onClick={closeCheckout}
              aria-label="চেকআউট বন্ধ করুন"
              className="w-10 h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-[#141518]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={submit} className="p-5 overflow-y-auto space-y-4">
            <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-200/80 space-y-2.5">
              {checkoutItems.map((item, index) => {
                const available = COLOR_OPTIONS.filter(
                  (color) => !item.product.colors?.length || item.product.colors.includes(color.id),
                );
                const list = available.length ? available : COLOR_OPTIONS;
                const selected = colors[index] || item.color || 'White';
                return (
                  <div key={`${item.productId}-${index}`} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#141518] font-medium truncate pr-2">
                        {item.product.name} × {item.quantity}
                      </span>
                      <span className="font-mono-num font-semibold shrink-0">
                        {money(item.product.price * item.quantity)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-neutral-500">কালার:</span>
                      {list.map((color) => (
                        <button
                          key={color.id}
                          type="button"
                          onClick={() => setColors((current) => ({ ...current, [index]: color.id }))}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 ${
                            selected === color.id
                              ? 'border-[#16a34a] bg-[#ecfdf3] text-[#15803d]'
                              : 'border-neutral-200 bg-white text-neutral-600'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-neutral-300"
                            style={{ background: color.swatch || color.hex }}
                          />
                          <span>{color.id}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between text-xs text-neutral-500 pt-2 border-t border-neutral-200">
                <span>ডেলিভারি চার্জ</span>
                {allFreeDelivery ? (
                  <span className="font-bold text-[#0f7a00]">ফ্রি হোম ডেলিভারি (৳০)</span>
                ) : (
                  <span className="font-mono-num font-semibold">{money(deliveryFee)}</span>
                )}
              </div>

              <div className="pt-2 border-t border-neutral-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#b87e06]" />
                    কুপন কোড
                  </span>
                  {coupon && (
                    <span className="text-[10px] font-bold text-[#15803d] bg-[#ecfdf3] border border-[#bbf7d0] rounded-full px-2 py-0.5">
                      {coupon.code} প্রয়োগ হয়েছে
                    </span>
                  )}
                </div>
                {coupon ? (
                  <div className="flex items-center justify-between gap-2 bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#15803d]">
                        ছাড় {money(coupon.discount)}
                      </div>
                      <div className="text-[10px] text-[#15803d]/80">{coupon.code}</div>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-[11px] font-bold text-red-600 hover:underline shrink-0"
                    >
                      সরান
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(event) => {
                        setCouponInput(event.target.value.toUpperCase());
                        setCouponError('');
                      }}
                      placeholder="কুপন কোড লিখুন"
                      className="flex-1 h-10 px-3 rounded-xl border border-neutral-300 focus:border-[#c98e0b] outline-none text-xs font-mono-num uppercase bg-white"
                    />
                    <button
                      type="button"
                      onClick={applyCoupon}
                      disabled={couponLoading}
                      className="h-10 px-4 rounded-xl bg-[#141518] hover:bg-[#b87e06] disabled:opacity-60 text-white text-xs font-bold shrink-0"
                    >
                      {couponLoading ? 'যাচাই...' : 'প্রয়োগ'}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-[11px] font-semibold text-red-600">{couponError}</p>
                )}
              </div>

              {discount > 0 && (
                <div className="flex items-center justify-between text-xs text-[#15803d]">
                  <span>কুপন ছাড়</span>
                  <span className="font-mono-num font-bold">− {money(discount)}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-sm font-bold text-[#141518]">
                <span>সর্বমোট</span>
                <span className="font-mono-num text-base text-[#b87e06]">{money(total)}</span>
              </div>
            </div>

            {error && (
              <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">পূর্ণ নাম</label>
                <div className="flex items-center border border-neutral-300 rounded-xl px-3 h-11 focus-within:border-[#c98e0b]">
                  <User className="w-4 h-4 text-neutral-400 mr-2.5 shrink-0" />
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="আপনার নাম লিখুন"
                    className="w-full text-sm outline-none bg-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  মোবাইল নম্বর
                </label>
                <div className="flex items-center border border-neutral-300 rounded-xl px-3 h-11 focus-within:border-[#c98e0b]">
                  <Phone className="w-4 h-4 text-neutral-400 mr-2.5 shrink-0" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full text-sm outline-none bg-transparent font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  সম্পূর্ণ ডেলিভারি ঠিকানা
                </label>
                <div className="flex items-start border border-neutral-300 rounded-xl px-3 py-2.5 focus-within:border-[#c98e0b]">
                  <MapPin className="w-4 h-4 text-neutral-400 mr-2.5 mt-0.5 shrink-0" />
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="বাসা, রোড, এলাকা, জেলা"
                    className="w-full text-sm outline-none bg-transparent resize-none"
                  />
                </div>
              </div>
              <div>
                <span className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  ডেলিভারি এলাকা
                </span>
                {allFreeDelivery ? (
                  <div className="min-h-[44px] rounded-xl bg-[#0f7a00] text-white text-xs sm:text-sm font-bold px-4 flex items-center justify-center gap-2 shadow-2xs">
                    <Home className="w-4 h-4 shrink-0" />
                    <span>ফ্রি হোম ডেলিভারি</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setArea('dhaka')}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold px-3 flex items-center justify-center gap-1.5 transition-colors ${
                        area === 'dhaka'
                          ? 'border-[#c98e0b] bg-[#c98e0b]/10 text-[#b87e06]'
                          : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <Home className="w-3.5 h-3.5" />
                      ঢাকার ভেতরে ({money(dhakaFee)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setArea('outside')}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold px-3 flex items-center justify-center gap-1.5 transition-colors ${
                        area === 'outside'
                          ? 'border-[#c98e0b] bg-[#c98e0b]/10 text-[#b87e06]'
                          : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <Home className="w-3.5 h-3.5" />
                      ঢাকার বাইরে ({money(outsideFee)})
                    </button>
                  </div>
                )}
              </div>
              <div>
                <span className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  পেমেন্ট মাধ্যম নির্বাচন করুন
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {enabledMethods.map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => {
                        setPayment(method.id);
                        setError('');
                      }}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold px-2.5 flex items-center justify-center gap-1.5 transition-colors ${
                        payment === method.id
                          ? 'border-[#141518] bg-[#141518] text-white'
                          : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      {method.id === 'card' && <CreditCard className="w-3.5 h-3.5 shrink-0" />}
                      {(method.id === 'bkash' || method.id === 'nagad') && (
                        <Smartphone className="w-3.5 h-3.5 text-[#f0be4d] shrink-0" />
                      )}
                      <span>{method.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {isGoPay && (
                <div
                  className={`rounded-2xl border p-3.5 text-xs space-y-1.5 ${
                    payment === 'bkash'
                      ? 'bg-[#fdf2f8] border-[#fbcfe8] text-[#831843]'
                      : 'bg-[#fff7ed] border-[#fed7aa] text-[#9a3412]'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>GoPay সিকিউর পেমেন্ট গেটওয়ে</span>
                  </div>
                  <p>
                    নিচের বাটনে ক্লিক করলে{' '}
                    <strong>{payment === 'bkash' ? 'বিকাশ' : 'নগদ'} GoPay পেমেন্ট পেজ</strong> ওপেন
                    হবে। সঠিক ট্রানজেকশন আইডি দিলে সাথে সাথে এডমিন প্যানেল ও মোবাইলে
                    নোটিফিকেশন যাবে।
                  </p>
                </div>
              )}

              {isRocket && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#141518]">
                    <Phone className="w-4 h-4 text-[#b87e06]" />
                    <span>
                      রকেট ({settings.merchantWallets?.rocket || '01619502669'}) নম্বরে {money(total)}{' '}
                      পাঠিয়ে তথ্য দিন:
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="tel"
                      value={rocketSender}
                      onChange={(event) => setRocketSender(event.target.value)}
                      placeholder="প্রেরকের নম্বর (01XXXXXXXXX)"
                      className="h-10 px-3 rounded-xl border border-neutral-300 bg-white text-xs sm:text-sm font-mono-num outline-none focus:border-[#c98e0b]"
                    />
                    <input
                      type="text"
                      value={rocketTrx}
                      onChange={(event) => setRocketTrx(event.target.value)}
                      placeholder="ট্রানজেকশন আইডি (TrxID)"
                      className="h-10 px-3 rounded-xl border border-neutral-300 bg-white text-xs sm:text-sm font-mono-num uppercase outline-none focus:border-[#c98e0b]"
                    />
                  </div>
                </div>
              )}

              {isCard && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#141518]">
                    <CreditCard className="w-4 h-4 text-[#b87e06]" />
                    <span>ডেবিট / ক্রেডিট কার্ড (ভিসা, মাস্টারকার্ড, নেক্সাসপে)</span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={19}
                    value={cardNumber}
                    onChange={(event) => setCardNumber(event.target.value)}
                    placeholder="কার্ড নম্বর (যেমন: 4242 •••• •••• 4242)"
                    className="w-full h-10 px-3 rounded-xl border border-neutral-300 bg-white text-xs sm:text-sm font-mono-num outline-none focus:border-[#c98e0b]"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={5}
                      value={cardExpiry}
                      onChange={(event) => setCardExpiry(event.target.value)}
                      placeholder="MM/YY"
                      className="h-10 px-3 rounded-xl border border-neutral-300 bg-white text-xs sm:text-sm font-mono-num outline-none focus:border-[#c98e0b]"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={cardCvc}
                      onChange={(event) => setCardCvc(event.target.value)}
                      placeholder="CVC"
                      className="h-10 px-3 rounded-xl border border-neutral-300 bg-white text-xs sm:text-sm font-mono-num outline-none focus:border-[#c98e0b]"
                    />
                  </div>
                  <p className="text-[10px] leading-relaxed text-neutral-500 flex items-start gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                    আপনার কার্ডের সম্পূর্ণ নম্বর বা CVC সার্ভারে সংরক্ষণ করা হয় না — শুধু শেষ ৪
                    সংখ্যা রেফারেন্স হিসেবে পাঠানো হয়।
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full min-h-[48px] rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-70 ${
                isGoPay
                  ? payment === 'bkash'
                    ? 'bg-[#E2136E] hover:bg-[#c80f60] text-white'
                    : 'bg-[#F26522] hover:bg-[#d95314] text-white'
                  : 'bg-gradient-to-r from-[#e2ae32] to-[#c98e0b] hover:from-[#ecc04c] hover:to-[#d99b12] text-[#141518]'
              }`}
            >
              {isGoPay ? (
                <Smartphone className="w-4 h-4 fill-white text-white" />
              ) : (
                <BadgeCheck className="w-4 h-4" />
              )}
              <span>
                {submitting
                  ? 'অর্ডার প্রসেস হচ্ছে...'
                  : isGoPay
                    ? `GoPay দিয়ে পেমেন্ট করুন (${payment === 'bkash' ? 'বিকাশ' : 'নগদ'}) · ${money(total)}`
                    : `অর্ডার নিশ্চিত করুন · ${money(total)}`}
              </span>
            </button>
          </form>
        </div>
      </div>

      <GoPayModal
        open={goPayOpen && isGoPay}
        method={payment}
        amount={total}
        merchantName={`${settings.brandPrimary} ${settings.brandSecondary}`}
        merchantWallet={walletNumber}
        defaultPhone={phone}
        onClose={() => setGoPayOpen(false)}
        onVerified={async ({ sender, trxId }) => {
          await create(`GoPay Verified · ${sender} · TrxID: ${trxId}`);
        }}
      />
    </>
  );
}
