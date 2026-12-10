import React, { useEffect } from 'react';
import {
  BadgeCheck,
  Clock3,
  CreditCard,
  MapPin,
  PackageCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { PAYMENT_LABELS } from '../lib/constants.js';
import { taka } from '../lib/utils.js';

export default function OrderSuccess() {
  const { successOrder, setSuccessOrder, openTrack, settings } = useApp();

  useEffect(() => {
    if (!successOrder) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape') setSuccessOrder(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [successOrder, setSuccessOrder]);

  if (!successOrder) return null;

  const order = successOrder;
  const isPending = order.paymentStatus === 'pending';
  const wallet =
    order.paymentMethod === 'bkash' || order.paymentMethod === 'nagad'
      ? settings.merchantWallets?.[order.paymentMethod]
      : order.paymentMethod === 'rocket'
        ? settings.merchantWallets?.rocket
        : '';
  const reference = order.note || '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="অর্ডার নিশ্চিত হয়েছে"
      className="fixed inset-0 z-[65] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={() => setSuccessOrder(null)}
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#141518]">অর্ডার নিশ্চিত হয়েছে</h2>
          <button
            type="button"
            onClick={() => setSuccessOrder(null)}
            aria-label="সফল অর্ডার উইন্ডো বন্ধ করুন"
            className="w-10 h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-[#141518]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#0f7a00]/10 text-[#0f7a00] mx-auto flex items-center justify-center">
            <BadgeCheck className="w-9 h-9" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-[#141518]">
              ধন্যবাদ, {order.customerName}!
            </h3>
            <p className="text-sm text-neutral-600 mt-1">
              আপনার অর্ডার{' '}
              <span className="font-mono-num font-bold text-[#141518]">#{order.id}</span>{' '}
              সফলভাবে গৃহীত হয়েছে এবং ডেলিভারির জন্য প্রস্তুত হচ্ছে।
            </p>
          </div>

          <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 text-left text-sm space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> ঠিকানা
              </span>
              <span className="font-medium text-right truncate max-w-[220px]">{order.address}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" /> পেমেন্ট মাধ্যম
              </span>
              <span className="font-semibold">
                {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
              </span>
            </div>
            {reference && (
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> রেফারেন্স
                </span>
                <span className="font-mono-num text-xs font-semibold text-[#15803d] text-right max-w-[230px] break-words">
                  {reference}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-neutral-500 flex items-center gap-1.5">
                <PackageCheck className="w-3.5 h-3.5" /> ডেলিভারি এলাকা
              </span>
              <span
                className={`font-semibold ${order.deliveryFee === 0 ? 'text-[#0f7a00]' : ''}`}
              >
                {order.deliveryFee === 0
                  ? 'ফ্রি হোম ডেলিভারি'
                  : order.area === 'dhaka'
                    ? 'ঢাকার ভেতরে'
                    : 'ঢাকার বাইরে'}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-neutral-200">
              <span className="font-semibold text-[#141518]">মোট পরিশোধযোগ্য</span>
              <span className="font-mono-num font-bold text-base text-[#b87e06]">
                {taka(order.total)}
              </span>
            </div>
          </div>

          {isPending && (
            <div className="rounded-2xl border border-[#f0dca6] bg-[#fffaf0] p-3.5 text-left text-xs space-y-1.5">
              <div className="font-bold text-[#8a5d00] flex items-center gap-1.5">
                <Clock3 className="w-4 h-4" />
                পেমেন্ট যাচাই অপেক্ষমাণ
              </div>
              {order.paymentMethod === 'card' ? (
                <p className="text-neutral-700 leading-relaxed">
                  আপনার কার্ড পেমেন্ট তথ্য যাচাই করা হচ্ছে। যাচাই শেষ হলে অর্ডারটি নিশ্চিত করা হবে
                  এবং আমাদের টিম আপনার সাথে যোগাযোগ করবে।
                </p>
              ) : (
                <>
                  <p className="text-neutral-700 leading-relaxed">
                    পেমেন্ট যাচাই শেষ হলে অর্ডারটি নিশ্চিত করা হবে। আমাদের টিম প্রয়োজনে আপনার
                    সাথে যোগাযোগ করবে।
                  </p>
                  {wallet && (
                    <p className="text-neutral-700">
                      রেফারেন্স নম্বর: <span className="font-mono-num font-bold">{wallet}</span>
                    </p>
                  )}
                  <p className="text-neutral-500">
                    আপনার দেওয়া পেমেন্ট তথ্য (প্রেরকের নম্বর ও TrxID) এডমিন প্যানেলে সংরক্ষিত হয়েছে।
                  </p>
                </>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                const id = order.id;
                setSuccessOrder(null);
                openTrack(id);
              }}
              className="flex-1 min-h-[46px] rounded-xl bg-[#141518] text-white font-bold text-sm hover:bg-[#b87e06] transition-colors"
            >
              অর্ডার ট্র্যাক #{order.id}
            </button>
            <button
              type="button"
              onClick={() => setSuccessOrder(null)}
              className="px-5 min-h-[46px] rounded-xl border border-neutral-200 font-semibold text-sm text-[#141518] hover:bg-neutral-50"
            >
              সম্পন্ন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
