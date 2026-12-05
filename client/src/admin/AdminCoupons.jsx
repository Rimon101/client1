import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import {
  adminCreateCoupon,
  adminDeleteCoupon,
  adminUpdateCoupon,
} from '../lib/api.js';
import { bn, cx, filterByQuery } from './adminUtils.js';
import {
  Button,
  Card,
  EmptyState,
  Field,
  SectionTitle,
  Spinner,
  inputClass,
  selectClass,
} from './AdminUI.jsx';

const emptyForm = () => ({
  code: '',
  discountType: 'percent',
  value: '',
  minOrder: '500',
});

export default function AdminCoupons({ data, query, run, reload, confirmAction }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const coupons = useMemo(
    () =>
      (data.coupons || []).filter((coupon) =>
        filterByQuery(query, [coupon.code, coupon.discountType, coupon.value]),
      ),
    [data.coupons, query],
  );

  const reset = () => {
    setForm(emptyForm());
    setEditingId(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const code = form.code.trim().toUpperCase().replace(/\s+/g, '');
    const value = Number(form.value);
    if (!code) return;
    if (!value || value <= 0) return;
    if (form.discountType === 'percent' && value > 100) return;
    const payload = {
      code,
      discountType: form.discountType,
      value,
      minOrder: Math.max(0, Number(form.minOrder) || 0),
    };
    setSaving(true);
    const result = editingId
      ? await run(
          () => adminUpdateCoupon(editingId, payload),
          `"${code}" কুপন আপডেট হয়েছে।`,
        )
      : await run(
          () => adminCreateCoupon(payload),
          `"${code}" কুপন তৈরি হয়েছে!`,
        );
    setSaving(false);
    if (result.ok) {
      reset();
      await reload();
    }
  };

  const startEdit = (coupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code,
      discountType: coupon.discountType,
      value: String(coupon.value),
      minOrder: String(coupon.minOrder ?? 0),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggle = async (coupon) => {
    const result = await run(
      () => adminUpdateCoupon(coupon.id, { active: !coupon.active }),
      coupon.active ? 'কুপন নিষ্ক্রিয় করা হয়েছে।' : 'কুপন চালু করা হয়েছে।',
    );
    if (result.ok) await reload();
  };

  const remove = async (coupon) => {
    const confirmed = await confirmAction({
      title: 'কুপনটি মুছে ফেলবেন?',
      message: `"${coupon.code}" কুপনটি স্থায়ীভাবে মুছে যাবে।`,
      confirmLabel: 'মুছে ফেলুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(() => adminDeleteCoupon(coupon.id), 'কুপন মুছে ফেলা হয়েছে।');
    if (result.ok) await reload();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
      <Card className="lg:col-span-5 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <SectionTitle
            icon={Tag}
            iconTone="soft"
            title={editingId ? 'কুপন এডিট করুন' : 'নতুন কুপন কোড তৈরি'}
          />
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="text-xs font-bold text-neutral-500 hover:text-neutral-800"
            >
              বাতিল
            </button>
          )}
        </div>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <Field label="কুপন কোড" required>
            <input
              type="text"
              value={form.code}
              onChange={(event) => set('code', event.target.value.toUpperCase())}
              placeholder="যেমন: EID20"
              className={cx(inputClass, 'font-mono-num uppercase tracking-wide')}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="ডিসকাউন্ট ধরন">
              <select
                value={form.discountType}
                onChange={(event) => set('discountType', event.target.value)}
                className={cx(selectClass, 'w-full text-xs')}
              >
                <option value="percent">শতাংশ (%)</option>
                <option value="flat">নির্দিষ্ট টাকা (৳)</option>
              </select>
            </Field>
            <Field label="পরিমাণ" required>
              <input
                type="number"
                min="0"
                max={form.discountType === 'percent' ? 100 : undefined}
                value={form.value}
                onChange={(event) => set('value', event.target.value)}
                placeholder="15"
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="সর্বনিম্ন অর্ডার (৳)">
            <input
              type="number"
              min="0"
              value={form.minOrder}
              onChange={(event) => set('minOrder', event.target.value)}
              placeholder="500"
              className={inputClass}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? <Spinner className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'পরিবর্তন সেভ করুন' : 'কুপন তৈরি করুন'}
          </Button>
          {form.discountType === 'percent' && Number(form.value) > 100 && (
            <p className="text-[11px] font-semibold text-red-500">
              শতাংশ ডিসকাউন্ট ১০০ এর বেশি হতে পারে না।
            </p>
          )}
        </form>
      </Card>

      <Card className="lg:col-span-7 p-4 sm:p-5">
        <SectionTitle
          icon={Tag}
          iconTone="soft"
          title={`সকল কুপন কোড (${bn(coupons.length)})`}
        />
        {coupons.length === 0 ? (
          <EmptyState>
            {query ? 'খোঁজার সাথে মিলে এমন কুপন নেই।' : 'এখনও কোনো কুপন তৈরি করা হয়নি।'}
          </EmptyState>
        ) : (
          <div className="mt-4 space-y-2.5">
            {coupons.map((coupon) => (
              <div
                key={coupon.id}
                className="p-3.5 rounded-2xl border border-neutral-200 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono-num text-sm font-extrabold tracking-wide">
                    {coupon.code}
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500">
                    ছাড়:{' '}
                    {coupon.discountType === 'percent'
                      ? `${bn(coupon.value)}%`
                      : `৳${bn(coupon.value)}`}{' '}
                    · সর্বনিম্ন অর্ডার ৳{bn(coupon.minOrder)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggle(coupon)}
                    className={cx(
                      'h-8 px-3 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border transition-colors',
                      coupon.active
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-neutral-100 text-neutral-500 border-neutral-200 hover:bg-neutral-200',
                    )}
                  >
                    {coupon.active && <Check className="w-3 h-3" />}
                    {coupon.active ? 'চালু' : 'বন্ধ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(coupon)}
                    aria-label="কুপন এডিট"
                    className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-600 flex items-center justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(coupon)}
                    aria-label="কুপন মুছুন"
                    className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
