import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  MapPin,
  Package,
  Phone,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { ORDER_STATUSES, PAYMENT_LABELS } from '../lib/constants.js';
import { adminDeleteOrder, adminUpdateOrder } from '../lib/api.js';
import {
  bn,
  cx,
  dateTimeBn,
  filterByQuery,
  money,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  statusTone,
} from './adminUtils.js';
import {
  Card,
  EmptyState,
  Pagination,
  Pill,
  SectionTitle,
  StatusBadge,
  selectClass,
} from './AdminUI.jsx';
import { usePagination } from '../lib/hooks.js';

const PAYMENT_STATUS_OPTIONS = ['pending', 'verified', 'cod', 'refunded'];

export default function AdminOrders({ data, query, run, reload, confirmAction, notify }) {
  const [filter, setFilter] = useState('সব');
  const [expanded, setExpanded] = useState(null);
  const [busyId, setBusyId] = useState('');

  const orders = useMemo(
    () =>
      (data.orders || []).filter((order) => {
        const statusMatch = filter === 'সব' || order.status === filter;
        return (
          statusMatch &&
          filterByQuery(query, [
            order.id,
            order.customerName,
            order.phone,
            order.address,
            order.paymentMethod,
            order.couponCode,
          ])
        );
      }),
    [data.orders, filter, query],
  );
  const pager = usePagination(orders, 15, `${query}|${filter}`);

  const update = async (order, payload, message) => {
    if (busyId) return;
    setBusyId(order.id);
    const result = await run(() => adminUpdateOrder(order.id, payload), message);
    setBusyId('');
    if (result.ok) await reload();
  };

  const removeOrder = async (order) => {
    const confirmed = await confirmAction({
      title: 'অর্ডারটি মুছে ফেলবেন?',
      message: `#${order.id} অর্ডারটি স্থায়ীভাবে মুছে যাবে।`,
      confirmLabel: 'মুছে ফেলুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(() => adminDeleteOrder(order.id), 'অর্ডার মুছে ফেলা হয়েছে।');
    if (result.ok) await reload();
  };

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={ShoppingCart}
        iconTone="soft"
        title={`অর্ডার ম্যানেজমেন্ট (${bn(orders.length)})`}
        action={
          <div className="flex flex-wrap gap-1.5">
            {['সব', ...ORDER_STATUSES].map((status) => (
              <Pill
                key={status}
                active={filter === status}
                onClick={() => setFilter(status)}
              >
                {status}
              </Pill>
            ))}
          </div>
        }
      />

      {orders.length === 0 ? (
        <EmptyState>
          {query
            ? 'আপনার খোঁজার সাথে মিলে এমন কোনো অর্ডার পাওয়া যায়নি।'
            : 'এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।'}
        </EmptyState>
      ) : (
        <div className="mt-4 space-y-3">
          {pager.pageItems.map((order) => {
            const isExpanded = expanded === order.id;
            const items = Array.isArray(order.items) ? order.items : [];
            return (
              <article
                key={order.id}
                className={cx(
                  'rounded-2xl border p-3.5 sm:p-4 transition-colors',
                  isExpanded
                    ? 'border-[#c98e0b] bg-[#fffdf5]'
                    : 'border-neutral-200 bg-white',
                )}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-extrabold text-sm">#{order.id}</span>
                      <span className="text-[11px] text-neutral-400">
                        {dateTimeBn(order.createdAt)}
                      </span>
                      <StatusBadge className={statusTone(order.status)}>
                        {order.status}
                      </StatusBadge>
                      <StatusBadge
                        className={PAYMENT_STATUS_TONE[order.paymentStatus] || PAYMENT_STATUS_TONE.pending}
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
                      </StatusBadge>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold">
                      <span>{order.customerName}</span>
                      <span className="text-neutral-300">·</span>
                      <span className="font-mono-num text-neutral-600 inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {order.phone}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-neutral-600 flex items-start gap-1">
                      <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-neutral-400" />
                      <span>
                        {order.address}
                        <span className="text-neutral-400">
                          {' '}
                          · {order.area === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500">
                      <span>
                        পেমেন্ট:{' '}
                        <strong className="text-neutral-700">
                          {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
                        </strong>
                      </span>
                      {order.couponCode && (
                        <>
                          <span className="text-neutral-300">·</span>
                          <span className="font-mono-num text-[10px] bg-[#fdf1d2] text-[#8a5e02] px-1.5 py-0.5 rounded font-bold">
                            {order.couponCode}
                          </span>
                        </>
                      )}
                      {!!order.discount && (
                        <>
                          <span className="text-neutral-300">·</span>
                          <span className="text-emerald-600 font-semibold">
                            ডিসকাউন্ট {money(order.discount)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-2 shrink-0">
                    <span className="font-mono-num font-extrabold text-base text-[#b87e06] mr-auto lg:mr-0">
                      {money(order.total)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={order.status}
                        disabled={busyId === order.id}
                        onChange={(event) =>
                          update(order, { status: event.target.value }, 'অর্ডার স্ট্যাটাস আপডেট হয়েছে।')
                        }
                        className={cx(selectClass, 'h-9 px-2.5 text-xs font-bold')}
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                      <select
                        value={order.paymentStatus}
                        disabled={busyId === order.id}
                        onChange={(event) =>
                          update(
                            order,
                            { paymentStatus: event.target.value },
                            'পেমেন্ট স্ট্যাটাস আপডেট হয়েছে।',
                          )
                        }
                        className={cx(selectClass, 'h-9 px-2 text-[11px] font-bold')}
                        title="পেমেন্ট স্ট্যাটাস"
                      >
                        {PAYMENT_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {PAYMENT_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeOrder(order)}
                        aria-label="অর্ডার মুছুন"
                        className="w-9 h-9 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {!!items.length && (
                  <div className="mt-3 pt-2.5 border-t border-neutral-100 flex flex-wrap gap-1.5 text-[11px]">
                    {items.map((item, index) => (
                      <span
                        key={`${item.productId || item.name}-${index}`}
                        className="px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-700 font-medium"
                      >
                        {item.name} × {bn(item.quantity)}
                        {item.color ? ` · কালার: ${item.color}` : ''} ({money(item.price)})
                      </span>
                    ))}
                  </div>
                )}

                {order.note && (
                  <div className="mt-2.5 rounded-xl bg-[#fffbeb] border border-[#fde68a] px-3 py-2 text-[11px] text-[#92400e]">
                    <strong>নোট / পেমেন্ট রেফারেন্স:</strong> {order.note}
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpanded(isExpanded ? null : order.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 hover:text-[#b87e06]"
                  >
                    {isExpanded ? (
                      <>
                        বিস্তারিত লুকান <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <Package className="w-3.5 h-3.5" /> অর্ডার বিস্তারিত
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                  <span className="text-[10px] text-neutral-400 font-mono-num">
                    আপডেট: {dateTimeBn(order.updatedAt)}
                  </span>
                </div>

                {isExpanded && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-neutral-50 border border-neutral-100 p-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="flex justify-between gap-2">
                        <span className="text-neutral-500">সাবটোটাল</span>
                        <span className="font-mono-num font-semibold">{money(order.subtotal)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-neutral-500">ডেলিভারি চার্জ</span>
                        <span className="font-mono-num font-semibold">{money(order.deliveryFee)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-neutral-500">ডিসকাউন্ট</span>
                        <span className="font-mono-num font-semibold text-emerald-600">
                          -{money(order.discount)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 border-t border-neutral-200 pt-1.5">
                        <span className="font-bold">সর্বমোট</span>
                        <span className="font-mono-num font-extrabold text-[#b87e06]">
                          {money(order.total)}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-neutral-600">পেমেন্ট তথ্য</div>
                      <div className="text-[11px] text-neutral-500 flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5" />
                        {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        স্ট্যাটাস: {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
                      </div>
                      {order.couponCode && (
                        <div className="text-[11px] text-neutral-500">
                          কুপন: <span className="font-mono-num">{order.couponCode}</span>
                        </div>
                      )}
                      <div className="text-[11px] text-neutral-500">
                        অর্ডার সময়: {dateTimeBn(order.createdAt)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-neutral-600 mb-1.5">
                        স্ট্যাটাস ইতিহাস
                      </div>
                      <ol className="space-y-1.5">
                        {(order.history || []).map((entry, index) => (
                          <li
                            key={`${entry.at}-${index}`}
                            className="text-[11px] text-neutral-500 flex gap-1.5"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#f4c41c] mt-1.5 shrink-0" />
                            <span>
                              {entry.status}
                              <span className="block text-[10px] text-neutral-400">
                                {dateTimeBn(entry.at)}
                              </span>
                            </span>
                          </li>
                        ))}
                        {!order.history?.length && (
                          <li className="text-[11px] text-neutral-400">কোনো ইতিহাস নেই।</li>
                        )}
                      </ol>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
          <Pagination
            page={pager.page}
            pageCount={pager.pageCount}
            total={pager.total}
            onChange={pager.setPage}
          />
        </div>
      )}
    </Card>
  );
}
