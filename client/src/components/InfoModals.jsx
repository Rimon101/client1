import React, { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Globe2,
  Loader2,
  MapPin,
  PackageCheck,
  PackageSearch,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { submitComplaint, trackOrder } from '../lib/api.js';
import { ORDER_STATUSES, paymentLabel } from '../lib/constants.js';
import { taka } from '../lib/utils.js';

function useModalBehavior(open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
}

function ModalShell({ label, children, onClose, wide = false }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={`bg-white w-full ${
          wide ? 'sm:max-w-lg' : 'sm:max-w-md'
        } rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col animate-modal-pop`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function TrackOrderModal() {
  const {
    trackOpen,
    setTrackOpen,
    trackId,
    myOrders,
  } = useApp();
  const [query, setQuery] = useState(trackId || '');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const requestRef = useRef(0);

  const close = () => setTrackOpen(false);

  useModalBehavior(trackOpen, close);

  const lookup = async (id) => {
    const value = String(id || '').trim().toUpperCase();
    if (!value) {
      setError('অর্ডার আইডি লিখুন।');
      return;
    }
    const request = ++requestRef.current;
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const data = await trackOrder(value);
      if (requestRef.current !== request) return;
      setOrder(data.order);
    } catch (err) {
      if (requestRef.current !== request) return;
      setError(err?.message || 'অর্ডারটি খুঁজে পাওয়া যায়নি।');
    } finally {
      if (requestRef.current === request) setLoading(false);
    }
  };

  useEffect(() => {
    if (!trackOpen) {
      requestRef.current += 1;
      return;
    }
    setQuery(trackId || '');
    setError('');
    setOrder(null);
    if (trackId) lookup(trackId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackOpen, trackId]);

  if (!trackOpen) return null;

  const submit = (event) => {
    event.preventDefault();
    lookup(query);
    setQuery(query.trim().toUpperCase());
  };

  const statusIndex = order ? Math.max(0, ORDER_STATUSES.indexOf(order.status)) : -1;

  return (
    <ModalShell label="অর্ডার ট্র্যাক" onClose={close}>
      <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PackageSearch className="w-5 h-5 text-[#b87e06]" />
          <h2 className="font-display text-lg font-bold text-[#141518]">অর্ডার ট্র্যাক করুন</h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="অর্ডার ট্র্যাক বন্ধ করুন"
          className="w-10 h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-[#141518]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-5 overflow-y-auto space-y-4">
        <form onSubmit={submit} className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value.toUpperCase())}
            placeholder="অর্ডার আইডি লিখুন (যেমন: AJ-7K4M9PQ2)"
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-neutral-300 focus:border-[#c98e0b] outline-none text-sm font-mono-num"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 h-11 rounded-xl bg-[#141518] hover:bg-[#b87e06] disabled:opacity-60 text-white text-sm font-bold transition-colors shrink-0"
          >
            {loading ? 'খুঁজছি...' : 'খুঁজুন'}
          </button>
        </form>

        {myOrders.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-neutral-500 mb-2">সাম্প্রতিক অর্ডার</div>
            <div className="flex flex-wrap gap-2">
              {myOrders.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setQuery(item.id);
                    lookup(item.id);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 font-mono-num text-xs font-bold text-[#141518]"
                >
                  #{item.id}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-neutral-200 p-8 flex flex-col items-center justify-center text-neutral-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#b87e06]" />
            <p className="text-xs font-medium mt-2">অর্ডারের সর্বশেষ অবস্থা দেখা হচ্ছে...</p>
          </div>
        ) : order ? (
          <div className="rounded-2xl border border-neutral-200 p-4 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono-num text-sm font-bold text-[#141518]">#{order.id}</div>
                <div className="text-xs text-neutral-500 truncate">
                  {order.customerName} · {order.phone}
                </div>
                <div className="text-[11px] text-neutral-400 mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {order.address}
                </div>
              </div>
              <div className="font-mono-num text-sm font-bold text-[#b87e06] shrink-0">
                {taka(order.total)}
              </div>
            </div>

            <div className="rounded-xl bg-[#faf8f2] border border-[#e6dfc9] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-500">পেমেন্ট মাধ্যম</span>
                <span className="font-semibold text-[#141518]">
                  {paymentLabel(order.paymentMethod)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-500">পেমেন্ট অবস্থা</span>
                <span
                  className={`font-semibold ${
                    order.paymentStatus === 'pending' ? 'text-amber-700' : 'text-[#15803d]'
                  }`}
                >
                  {order.paymentStatus === 'pending'
                    ? 'যাচাই অপেক্ষমাণ'
                    : order.paymentStatus === 'cod'
                      ? 'ক্যাশ অন ডেলিভারি'
                      : 'পরিশোধিত'}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-neutral-100">
              {ORDER_STATUSES.map((status, index) => {
                const done = index <= statusIndex;
                return (
                  <div key={status} className="flex items-center gap-3 text-sm">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${done ? 'text-[#0f7a00]' : 'text-neutral-300'}`}
                    />
                    <span className={done ? 'font-semibold text-[#141518]' : 'text-neutral-400'}>
                      {status}
                    </span>
                  </div>
                );
              })}
            </div>

            {order.items?.length > 0 && (
              <div className="pt-3 border-t border-neutral-100 space-y-2">
                <div className="text-xs font-bold text-[#141518]">অর্ডারকৃত পণ্য</div>
                {order.items.map((item, index) => (
                  <div
                    key={`${item.name}-${index}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-neutral-600 truncate">
                      {item.name} × {item.quantity}
                      {item.color ? ` · ${item.color}` : ''}
                    </span>
                    <span className="font-mono-num font-semibold shrink-0">
                      {taka(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-5 text-center">
            <CircleAlert className="w-7 h-7 text-red-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-[#141518]">অর্ডারটি পাওয়া যায়নি</p>
            <p className="text-xs text-neutral-500 mt-1">{error}</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-5 text-center">
            <Clock3 className="w-7 h-7 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-[#141518]">লাইভ অবস্থা দেখুন</p>
            <p className="text-xs text-neutral-500 mt-1">
              আপনার অর্ডার আইডি দিন এবং ডেলিভারির সর্বশেষ অবস্থা দেখুন।
            </p>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export function ComplaintModal() {
  const { complaintOpen, setComplaintOpen, showToast } = useApp();
  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [ticket, setTicket] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const close = () => {
    setComplaintOpen(false);
    setOrderId('');
    setPhone('');
    setMessage('');
    setTicket('');
    setError('');
    setSubmitting(false);
  };

  useModalBehavior(complaintOpen, close);

  if (!complaintOpen) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (!/^01[3-9]\d{8}$/.test(phone.trim().replace(/\s+/g, ''))) {
      setError('সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।');
      return;
    }
    if (message.trim().length < 5) {
      setError('অনুগ্রহ করে আপনার সমস্যাটি বিস্তারিত লিখুন।');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const data = await submitComplaint({
        orderId: orderId.trim(),
        phone: phone.trim().replace(/\s+/g, ''),
        message: message.trim(),
      });
      setTicket(data?.complaint?.id || '');
      showToast('আপনার অভিযোগ সফলভাবে জমা হয়েছে');
    } catch (err) {
      setError(err?.message || 'অভিযোগ জমা করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell label="অভিযোগ ও সাপোর্ট" onClose={close}>
      <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CircleAlert className="w-5 h-5 text-[#b87e06]" />
          <h2 className="font-display text-lg font-bold text-[#141518]">অভিযোগ ও সাপোর্ট কেন্দ্র</h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="অভিযোগ ফর্ম বন্ধ করুন"
          className="w-10 h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-[#141518]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {ticket ? (
        <div className="p-6 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-[#0f7a00] mx-auto" />
          <h3 className="font-display text-lg font-bold text-[#141518]">অভিযোগ গৃহীত হয়েছে</h3>
          <p className="text-xs font-mono-num text-neutral-500 break-all">#{ticket}</p>
          <p className="text-sm text-neutral-600">
            আমাদের আপনজন ই-শপ টিম ২ কর্মঘণ্টার মধ্যে{' '}
            <span className="font-mono-num">{phone}</span> নম্বরে যোগাযোগ করবে।
          </p>
          <button
            type="button"
            onClick={close}
            className="w-full min-h-[44px] rounded-xl bg-[#141518] text-white font-bold text-sm"
          >
            বন্ধ করুন
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="p-5 space-y-3.5">
          {error && (
            <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              অর্ডার আইডি (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}
              placeholder="AJ-XXXXXXXX"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 focus:border-[#c98e0b] outline-none text-sm font-mono-num uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">মোবাইল নম্বর</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 focus:border-[#c98e0b] outline-none text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">বিস্তারিত লিখুন</label>
            <textarea
              required
              rows={3}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="পণ্য বা ডেলিভারি সংক্রান্ত আপনার মতামত বা সমস্যা লিখুন..."
              className="w-full p-3.5 rounded-xl border border-neutral-300 focus:border-[#c98e0b] outline-none text-sm resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#141518] hover:bg-[#b87e06] disabled:opacity-70 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                জমা হচ্ছে...
              </>
            ) : (
              'জমা দিন'
            )}
          </button>
        </form>
      )}
    </ModalShell>
  );
}

const FEATURES = [
  {
    icon: Globe2,
    title: 'দেশের বাইরে থেকে সরাসরি অর্ডার',
    body: 'চায়নাসহ আন্তর্জাতিক নির্ভরযোগ্য সাপ্লায়ারদের কাছ থেকে সরাসরি পণ্য আনা হয়।',
  },
  {
    icon: PackageCheck,
    title: 'একদম ফ্রেশ কন্ডিশন',
    body: 'প্রতিটি প্রোডাক্ট ইনট্যাক্ট বক্স ও একদম ফ্রেশ কন্ডিশনে ডেলিভারি করা হয়।',
  },
  {
    icon: BadgeCheck,
    title: '১০০% কোয়ালিটি নিশ্চয়তা',
    body: 'প্যাকেট করার আগে প্রতিটি পণ্যের মান ও কার্যকারিতা যাচাই করা হয়।',
  },
  {
    icon: Truck,
    title: 'সারা দেশে দ্রুত ডেলিভারি',
    body: 'ক্যাশ অন ডেলিভারি, বিকাশ, নগদ, রকেট ও কার্ড পেমেন্টের সহজ সুবিধা।',
  },
];

export function AboutModal() {
  const { aboutOpen, setAboutOpen, settings } = useApp();
  const close = () => setAboutOpen(false);
  useModalBehavior(aboutOpen, close);
  if (!aboutOpen) return null;

  return (
    <ModalShell label="আমাদের সম্পর্কে জানুন" onClose={close} wide>
      <div className="px-5 py-4 border-b border-[#ebe6da] bg-[#141518] text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-[#f0be4d]" />
          <h2 className="font-display text-lg font-bold text-[#fffdf7]">আমাদের সম্পর্কে জানুন</h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="বন্ধ করুন"
          className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
        <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#faf8f2] border border-[#e6dfc9]">
          <span className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#d49b1a] bg-[#121316] shrink-0 shadow-sm flex items-center justify-center">
            <img
              src={settings.logoUrl || '/assets/brand/logo.jpg'}
              alt={`${settings.brandPrimary} ${settings.brandSecondary} লোগো`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center scale-[1.08]"
              loading="lazy"
              decoding="async"
            />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-xl font-extrabold text-[#141518]">
              <span className="text-[#b87e06]">{settings.brandPrimary} </span>
              {settings.brandSecondary}
            </h3>
            <p className="text-xs font-semibold text-neutral-600 mt-0.5">
              {settings.aboutSubTagline || 'Your Trust • Our Promiss'}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              সরাসরি আমদানিকৃত লাইটিং, গ্যাজেট ও সিরামিক আইটেম
            </p>
          </div>
        </div>

        <div className="space-y-3 text-sm text-neutral-700 leading-relaxed bg-[#faf8f2] border border-[#e6dfc9] rounded-2xl p-4">
          <p>{settings.aboutBodyOne}</p>
          <p>{settings.aboutBodyTwo}</p>
          <div className="pt-2 border-t border-[#e6dfc9]">
            <p className="font-display font-extrabold text-[#141518] text-base">
              {settings.brandPrimary} E-Shop
            </p>
            <p className="text-xs font-bold text-[#b87e06] mt-0.5">
              {settings.aboutSubTagline || 'Your Trust • Our Promiss'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="p-3.5 rounded-2xl border border-[#ebe6da] bg-[#faf9f6] flex items-start gap-3"
              >
                <Icon className="w-5 h-5 text-[#b87e06] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#141518]">{feature.title}</div>
                  <p className="text-xs text-neutral-600 mt-0.5">{feature.body}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#e6dfc9] bg-[#faf8f2] p-4 space-y-2 text-xs text-neutral-700">
          <div className="flex items-center gap-2 font-bold text-[#141518]">
            <CheckCircle2 className="w-4 h-4 text-[#0f7a00]" />
            <span>
              হেল্পলাইন ও হোয়াটসঅ্যাপ:{' '}
              <span className="font-mono-num">{settings.aboutHelpline || '01619502669'}</span>
            </span>
          </div>
          <p className="text-neutral-600">
            যেকোনো পণ্যের বিস্তারিত জানতে বা প্রি-অর্ডার করতে সরাসরি হোয়াটসঅ্যাপে যোগাযোগ করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={close}
          className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#e2ae32] to-[#c98e0b] hover:from-[#ecc04c] hover:to-[#d99b12] text-[#141518] font-extrabold text-sm transition-colors"
        >
          ঠিক আছে
        </button>
      </div>
    </ModalShell>
  );
}

export default function InfoModals() {
  return (
    <>
      <TrackOrderModal />
      <ComplaintModal />
      <AboutModal />
    </>
  );
}
