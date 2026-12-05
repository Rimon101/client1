import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, PackageSearch, RefreshCw, ShoppingBag } from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { getAccountOrders, logoutCustomer } from '../lib/api.js';
import { bn, formatDateShortBn, taka } from '../lib/utils.js';

export default function AccountPage() {
  const { user, setUser, navigate, openTrack, showToast } = useApp();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAccountOrders();
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
    } catch (err) {
      setError(err?.message || 'অর্ডার তালিকা লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const logout = async () => {
    try {
      await logoutCustomer();
    } catch {
      /* session may already be expired */
    }
    setUser(null);
    showToast('লগআউট সম্পন্ন হয়েছে');
    navigate('login');
  };

  if (!user) return null;

  const avatar = String(user.name || 'ক').trim().charAt(0).toUpperCase() || 'ক';

  return (
    <section className="max-w-xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-[0_4px_18px_rgba(0,0,0,0.05)] border border-[#ebe6da]">
      <div className="flex items-center justify-between gap-4 pb-5 border-b border-neutral-100">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#c98e0b]/15 text-[#b87e06] flex items-center justify-center font-display font-bold text-lg shrink-0">
            {avatar}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-[#141518] truncate">{user.name}</h2>
            <p className="text-xs text-neutral-500 font-mono-num">+880{user.phone}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="min-h-[40px] px-3.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 flex items-center gap-1.5 shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>লগআউট</span>
        </button>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-[#141518] flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#b87e06]" />
            আপনার সাম্প্রতিক অর্ডারসমূহ ({bn(orders.length)})
          </h3>
          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            aria-label="অর্ডার তালিকা রিফ্রেশ করুন"
            className="w-8 h-8 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-neutral-500 flex items-center justify-center disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {error && (
          <div className="mb-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
            {error}
          </div>
        )}

        {loading && orders.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-[70px] rounded-2xl border border-neutral-200 bg-neutral-50 animate-pulse"
              />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl bg-neutral-50 border border-neutral-200/70 p-5 text-center">
            <PackageSearch className="w-7 h-7 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm text-neutral-600">এখনও কোনো অর্ডার করা হয়নি।</p>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="mt-3 px-5 py-2.5 rounded-xl bg-[#141518] text-white text-xs font-bold hover:bg-[#b87e06] transition-colors"
            >
              ফ্ল্যাশ সেল দেখুন
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {orders.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => openTrack(order.id)}
                className="w-full text-left p-3.5 rounded-2xl border border-neutral-200 hover:border-[#c98e0b] transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono-num text-sm font-bold text-[#141518]">
                    অর্ডার #{order.id}
                  </div>
                  <div className="text-xs text-neutral-500 mt-0.5 truncate">
                    {order.items.length} টি পণ্য · {order.status}
                    {order.createdAt ? ` · ${formatDateShortBn(order.createdAt)}` : ''}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-num text-sm font-bold text-[#b87e06]">
                    {taka(order.total)}
                  </div>
                  <div className="text-[10px] text-neutral-400 mt-0.5">ট্র্যাক করুন</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
