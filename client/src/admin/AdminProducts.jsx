import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CloudUpload,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { COLOR_IDS, COLOR_OPTIONS } from '../lib/constants.js';
import { adminCreateProduct, adminDeleteProduct, adminUpdateProduct } from '../lib/api.js';
import {
  bn,
  compressImage,
  cx,
  filterByQuery,
  money,
} from './adminUtils.js';
import {
  Button,
  Card,
  EmptyState,
  Field,
  SectionTitle,
  Spinner,
  Switch,
  inputClass,
  selectClass,
  textareaClass,
} from './AdminUI.jsx';

const blankForm = (categories) => ({
  name: '',
  category: categories[0]?.name || '',
  sold: '0',
  left: '50',
  price: '',
  oldPrice: '',
  discountLabel: '',
  image: '',
  gallery: '',
  shortDesc: '',
  specs: '',
  colors: [...COLOR_IDS],
  isFlashBadge: true,
  freeDelivery: false,
});

export default function AdminProducts({ data, query, run, reload, confirmAction, notify }) {
  const categories = data.categories || [];
  const [form, setForm] = useState(() => blankForm(categories));
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const products = useMemo(
    () =>
      (data.products || []).filter((product) =>
        filterByQuery(query, [product.name, product.category, product.id]),
      ),
    [data.products, query],
  );

  const resetForm = () => {
    setEditingId(null);
    setForm(blankForm(categories));
    if (fileRef.current) fileRef.current.value = '';
  };

  const startEdit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      sold: String(product.sold ?? 0),
      left: String(product.left ?? 0),
      price: String(product.price ?? ''),
      oldPrice: String(product.oldPrice ?? ''),
      discountLabel: product.discountLabel || '',
      image: product.image || '',
      gallery: (product.galleryImages || []).join('\n'),
      shortDesc: product.shortDesc || '',
      specs: (product.specs || []).join('\n'),
      colors: product.colors?.length ? product.colors : [...COLOR_IDS],
      isFlashBadge: !!product.isFlashBadge,
      freeDelivery: !!product.freeDelivery,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleColor = (color) => {
    setForm((current) => {
      const exists = current.colors.includes(color);
      const next = exists
        ? current.colors.filter((item) => item !== color)
        : [...current.colors, color];
      return { ...current, colors: next.length ? next : [color] };
    });
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImage(file, 1400, 0.82);
      set('image', dataUrl);
      notify('ছবি আপলোড হয়েছে।', 'success');
    } catch (error) {
      notify(error.message || 'ছবি আপলোড করা যায়নি।', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.name.trim()) {
      notify('পণ্যের নাম দিন।', 'error');
      return;
    }
    if (!Number(form.price)) {
      notify('বিক্রয় মূল্য ০ এর বেশি হতে হবে।', 'error');
      return;
    }
    if (!form.colors.length) {
      notify('কমপক্ষে একটি কালার অপশন নির্বাচন করুন।', 'error');
      return;
    }
    const payload = {
      name: form.name.trim(),
      category: form.category || categories[0]?.name,
      price: Number(form.price) || 0,
      oldPrice: Number(form.oldPrice) || 0,
      discountLabel: form.discountLabel.trim(),
      image: form.image.trim(),
      galleryImages: form.gallery
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      sold: Math.max(0, Number(form.sold) || 0),
      left: Math.max(0, Number(form.left) || 0),
      colors: form.colors,
      shortDesc: form.shortDesc.trim(),
      specs: form.specs
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      isFlashBadge: !!form.isFlashBadge,
      freeDelivery: !!form.freeDelivery,
    };
    setSaving(true);
    const result = editingId
      ? await run(
          () => adminUpdateProduct(editingId, payload),
          'প্রোডাক্ট সফলভাবে আপডেট হয়েছে!',
        )
      : await run(() => adminCreateProduct(payload), 'নতুন প্রোডাক্ট সফলভাবে যোগ হয়েছে!');
    setSaving(false);
    if (result.ok) {
      resetForm();
      await reload();
    }
  };

  const removeProduct = async (product) => {
    const confirmed = await confirmAction({
      title: 'পণ্যটি মুছে ফেলবেন?',
      message: `"${product.name}" স্থায়ীভাবে মুছে যাবে। এই কাজটি ফিরিয়ে আনা যাবে না।`,
      confirmLabel: 'মুছে ফেলুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(
      () => adminDeleteProduct(product.id),
      'প্রোডাক্ট মুছে ফেলা হয়েছে।',
    );
    if (result.ok) await reload();
  };

  const toggleFreeDelivery = async (product) => {
    const result = await run(
      () => adminUpdateProduct(product.id, { freeDelivery: !product.freeDelivery }),
      product.freeDelivery ? 'ফ্রি ডেলিভারি বন্ধ হয়েছে।' : 'ফ্রি ডেলিভারি চালু হয়েছে।',
    );
    if (result.ok) await reload();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 items-start">
      <Card className="xl:col-span-5 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <SectionTitle
            icon={editingId ? Pencil : CloudUpload}
            iconTone="yellow"
            title={editingId ? 'প্রোডাক্ট এডিট করুন' : 'নতুন প্রোডাক্ট আপলোড'}
          />
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-neutral-500 hover:text-neutral-800"
            >
              বাতিল
            </button>
          )}
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3.5">
          <Field label="পণ্যের নাম" required>
            <input
              type="text"
              value={form.name}
              onChange={(event) => set('name', event.target.value)}
              placeholder="যেমন: অ্যাসাইন গ্যালাক্সি ল্যাম্প"
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-3 gap-2">
            <Field label="ক্যাটাগরি">
              <select
                value={form.category}
                onChange={(event) => set('category', event.target.value)}
                className={cx(selectClass, 'w-full px-2.5 text-xs')}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="কতজন কিনেছে">
              <input
                type="number"
                min="0"
                value={form.sold}
                onChange={(event) => set('sold', event.target.value)}
                className={cx(inputClass, 'bg-[#f0fdf4] border-emerald-200 px-2.5')}
              />
            </Field>
            <Field label="স্টক (কয় পিস)">
              <input
                type="number"
                min="0"
                value={form.left}
                onChange={(event) => set('left', event.target.value)}
                className={cx(inputClass, 'bg-[#f0fdf4] border-emerald-200 px-2.5')}
              />
            </Field>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-neutral-700">
              কালার অপশনসমূহ{' '}
              <span className="font-normal text-neutral-400">
                (ইউজার অর্ডারের সময় বেছে নিতে পারবে)
              </span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map((color) => {
                const active = form.colors.includes(color.id);
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => toggleColor(color.id)}
                    className={cx(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border bg-white text-[11px] font-semibold transition-all',
                      active
                        ? 'border-2 text-neutral-800'
                        : 'border-neutral-200 text-neutral-400 hover:border-neutral-300',
                    )}
                    style={active ? { borderColor: color.hex } : undefined}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-neutral-300 shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    {color.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Field label="বিক্রয় মূল্য (৳)" required>
              <input
                type="number"
                min="0"
                value={form.price}
                onChange={(event) => set('price', event.target.value)}
                placeholder="1250"
                className={cx(inputClass, 'px-2.5')}
              />
            </Field>
            <Field label="আগের মূল্য (৳)">
              <input
                type="number"
                min="0"
                value={form.oldPrice}
                onChange={(event) => set('oldPrice', event.target.value)}
                placeholder="1650"
                className={cx(inputClass, 'px-2.5')}
              />
            </Field>
            <Field label="ছাড় লেবেল">
              <input
                type="text"
                value={form.discountLabel}
                onChange={(event) => set('discountLabel', event.target.value)}
                placeholder="যেমন: ৩০% ছাড়"
                className={cx(inputClass, 'px-2.5')}
              />
            </Field>
          </div>

          <Field label="পণ্যের ছবি (ফাইল আপলোড বা লিংক)">
            <div className="flex gap-2">
              <input
                type="text"
                value={form.image}
                onChange={(event) => set('image', event.target.value)}
                placeholder="/assets/... বা ইমেজ URL"
                className={cx(inputClass, 'min-w-0 text-xs')}
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={uploadImage}
                className="hidden"
              />
              <Button
                type="button"
                variant="dark"
                size="md"
                className="shrink-0 px-3 text-xs"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <Spinner className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                আপলোড
              </Button>
            </div>
            {form.image && (
              <div className="mt-2 flex items-center gap-2">
                <img
                  src={form.image}
                  alt="প্রোডাক্ট প্রিভিউ"
                  className="w-14 h-14 rounded-xl object-cover border border-neutral-200 bg-neutral-50"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
                <button
                  type="button"
                  onClick={() => set('image', '')}
                  className="text-[11px] font-semibold text-red-500 hover:text-red-700"
                >
                  ছবি সরান
                </button>
              </div>
            )}
          </Field>

          <Field label="গ্যালারি অতিরিক্ত ছবি (ঐচ্ছিক, প্রতি লাইনে একটি URL)">
            <textarea
              rows={2}
              value={form.gallery}
              onChange={(event) => set('gallery', event.target.value)}
              placeholder="একাধিক ছবির লিংক দিন (থাম্বনেইল গ্যালারির জন্য)"
              className={cx(textareaClass, 'text-xs')}
            />
          </Field>

          <Field label="সংক্ষিপ্ত বিবরণ">
            <textarea
              rows={2}
              value={form.shortDesc}
              onChange={(event) => set('shortDesc', event.target.value)}
              placeholder="পণ্যের আকর্ষণীয় বিবরণ লিখুন..."
              className={textareaClass}
            />
          </Field>

          <Field label="স্পেসিফিকেশন (প্রতি লাইনে একটি)">
            <textarea
              rows={3}
              value={form.specs}
              onChange={(event) => set('specs', event.target.value)}
              placeholder={'যেমন:\nপ্রিমিয়াম মেটাল বডি\n৮ ওয়াটের LED'}
              className={cx(textareaClass, 'text-xs')}
            />
          </Field>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFlashBadge}
                onChange={(event) => set('isFlashBadge', event.target.checked)}
                className="w-4 h-4 accent-[#f4c41c]"
              />
              <span className="text-xs font-semibold text-neutral-700">
                ফ্ল্যাশ সেল ব্যাজ (⚡) দেখান
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.freeDelivery}
                onChange={(event) => set('freeDelivery', event.target.checked)}
                className="w-4 h-4 accent-[#f4c41c]"
              />
              <span className="text-xs font-semibold text-neutral-700">
                ফ্রি হোম ডেলিভারি চালু করুন (শুধু এই প্রোডাক্টে দেখাবে)
              </span>
            </label>
          </div>

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? <Spinner className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'পরিবর্তন সেভ করুন' : 'প্রোডাক্ট আপলোড করুন'}
          </Button>
        </form>
      </Card>

      <Card className="xl:col-span-7 p-4 sm:p-5">
        <SectionTitle
          icon={ImagePlus}
          iconTone="soft"
          title={`সকল প্রোডাক্ট (${bn(products.length)})`}
        />
        {products.length === 0 ? (
          <EmptyState>
            {query
              ? 'আপনার খোঁজার সাথে মিলে এমন কোনো প্রোডাক্ট পাওয়া যায়নি।'
              : 'এখনও কোনো প্রোডাক্ট যোগ করা হয়নি।'}
          </EmptyState>
        ) : (
          <div className="mt-3 divide-y divide-neutral-100">
            {products.map((product) => (
              <div key={product.id} className="py-3 flex items-start gap-3">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200 shrink-0">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.style.visibility = 'hidden';
                      }}
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold leading-tight truncate">
                        {product.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                        <span className="font-semibold text-emerald-600">
                          ✓ {bn(product.sold)} জন কিনেছে
                        </span>
                        <span className="text-neutral-300">·</span>
                        <span className="text-emerald-600">
                          স্টকে আছে {bn(product.left)} পিস
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-neutral-500">{product.category}</span>
                        <span className="font-mono-num text-sm font-extrabold text-[#c98e0b]">
                          {money(product.price)}
                        </span>
                        {!!product.oldPrice && (
                          <span className="font-mono-num text-[11px] text-neutral-400 line-through">
                            {money(product.oldPrice)}
                          </span>
                        )}
                        {!product.active && (
                          <span className="text-[10px] font-bold text-red-500 bg-red-50 px-1.5 py-0.5 rounded">
                            নিষ্ক্রিয়
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFreeDelivery(product)}
                        title="ফ্রি ডেলিভারি চালু/বন্ধ"
                        className={cx(
                          'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[10px] font-bold border transition-colors',
                          product.freeDelivery
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-neutral-50 text-neutral-500 border-neutral-200 hover:bg-neutral-100',
                        )}
                      >
                        {product.freeDelivery && <Check className="w-3 h-3" />}
                        ফ্রি ডেলিভারি
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(product)}
                        aria-label="প্রোডাক্ট এডিট"
                        className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-600 flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeProduct(product)}
                        aria-label="প্রোডাক্ট মুছুন"
                        className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
