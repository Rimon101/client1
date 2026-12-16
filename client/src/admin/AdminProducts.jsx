import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CloudUpload,
  ImagePlus,
  Pencil,
  Plus,
  Star,
  Trash2,
  Truck,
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
  Pagination,
  SectionTitle,
  Spinner,
  inputClass,
  selectClass,
  textareaClass,
} from './AdminUI.jsx';
import { usePagination } from '../lib/hooks.js';

const blankForm = (categories) => ({
  name: '',
  category: categories[0]?.name || '',
  sold: '0',
  left: '50',
  price: '',
  oldPrice: '',
  discountLabel: '',
  images: [],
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
  const [imageUrl, setImageUrl] = useState('');
  const fileRef = useRef(null);
  const uploadSessionRef = useRef(0);
  const stockBaselineRef = useRef(null);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const products = useMemo(
    () =>
      (data.products || []).filter((product) =>
        filterByQuery(query, [product.name, product.category, product.id]),
      ),
    [data.products, query],
  );
  const pager = usePagination(products, 20, query);

  const resetForm = () => {
    uploadSessionRef.current += 1;
    stockBaselineRef.current = null;
    setEditingId(null);
    setForm(blankForm(categories));
    setImageUrl('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const startEdit = (product) => {
    const images = [...new Set([product.image, ...(product.galleryImages || [])].filter(Boolean))];
    if (images.length > 5) {
      notify('সর্বোচ্চ ৫টি ছবি দেখানো হয়েছে; বাড়তি ছবি বাদ যাবে।', 'error');
    }
    uploadSessionRef.current += 1;
    // Absolute stock/sold values can be stale when an order arrives during
    // editing. Remember the values the admin actually started from and send
    // deltas, so the server can preserve concurrent order changes.
    stockBaselineRef.current = {
      sold: Math.max(0, Number(product.sold) || 0),
      left: Math.max(0, Number(product.left) || 0),
    };
    setEditingId(product.id);
    setImageUrl('');
    setForm({
      name: product.name,
      category: product.category,
      sold: String(product.sold ?? 0),
      left: String(product.left ?? 0),
      price: String(product.price ?? ''),
      oldPrice: String(product.oldPrice ?? ''),
      discountLabel: product.discountLabel || '',
      images: images.slice(0, 5),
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

  const uploadImages = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const remaining = Math.max(0, 5 - form.images.length);
    if (!remaining) {
      notify('সর্বোচ্চ ৫টি ছবি যোগ করা যাবে।', 'error');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    const selected = files.slice(0, remaining);
    const skipped = files.length - selected.length;
    const session = uploadSessionRef.current;
    setUploading(true);
    try {
      const results = await Promise.allSettled(
        selected.map((file) => compressImage(file, 1200, 0.8)),
      );
      const uploaded = results
        .filter((result) => result.status === 'fulfilled')
        .map((result) => result.value);
      const failed = results.length - uploaded.length;
      if (!uploaded.length) {
        const firstError = results.find((result) => result.status === 'rejected');
        throw new Error(firstError?.reason?.message || 'ছবি আপলোড করা যায়নি।');
      }
      // If the admin switched products or reset the form while compression was
      // running, discard these images instead of attaching them to another item.
      if (uploadSessionRef.current !== session) return;
      setForm((current) => ({
        ...current,
        images: [...new Set([...current.images, ...uploaded])].slice(0, 5),
      }));
      if (skipped) {
        notify(`${uploaded.length}টি ছবি আপলোড হয়েছে। সর্বোচ্চ ৫টি ছবি রাখা যাবে।`, 'success');
      } else if (failed) {
        notify(`${uploaded.length}টি ছবি আপলোড হয়েছে, ${failed}টি বাদ গেছে।`, 'success');
      } else {
        notify(`${uploaded.length}টি ছবি আপলোড হয়েছে।`, 'success');
      }
    } catch (error) {
      notify(error.message || 'ছবি আপলোড করা যায়নি।', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const removeImage = (index) => {
    setForm((current) => ({
      ...current,
      images: current.images.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const makeMainImage = (index) => {
    setForm((current) => {
      if (index <= 0 || index >= current.images.length) return current;
      const images = [...current.images];
      const [picked] = images.splice(index, 1);
      return { ...current, images: [picked, ...images] };
    });
  };

  const addImageUrl = () => {
    const url = imageUrl.trim();
    if (!url) return;
    if (form.images.length >= 5) {
      notify('সর্বোচ্চ ৫টি ছবি যোগ করা যাবে।', 'error');
      return;
    }
    if (!/^(https?:\/\/|\/|data:image\/)/i.test(url)) {
      notify('সঠিক ছবির URL দিন (https://... অথবা /assets/...)।', 'error');
      return;
    }
    if (form.images.includes(url)) {
      notify('এই ছবিটি আগে থেকেই যোগ করা আছে।', 'error');
      return;
    }
    setForm((current) => ({ ...current, images: [...current.images, url] }));
    setImageUrl('');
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
    const sold = Math.max(0, Number(form.sold) || 0);
    const left = Math.max(0, Number(form.left) || 0);
    const payload = {
      name: form.name.trim(),
      category: form.category || categories[0]?.name,
      price: Number(form.price) || 0,
      oldPrice: Number(form.oldPrice) || 0,
      discountLabel: form.discountLabel.trim(),
      image: form.images[0]?.trim() || '',
      galleryImages: form.images.slice(1).map((image) => image.trim()).filter(Boolean),
      sold,
      left,
      colors: form.colors,
      shortDesc: form.shortDesc.trim(),
      specs: form.specs
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      isFlashBadge: !!form.isFlashBadge,
      freeDelivery: !!form.freeDelivery,
    };
    if (editingId && stockBaselineRef.current) {
      payload.soldDelta = sold - stockBaselineRef.current.sold;
      payload.leftDelta = left - stockBaselineRef.current.left;
    }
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
                      style={{ background: color.swatch || color.hex }}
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

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-neutral-700">পণ্যের ছবি</span>
                <span className="ml-1 text-[11px] text-neutral-400">
                  (১–৫টি, প্রথমটি প্রধান ছবি)
                </span>
              </div>
              <span
                className={cx(
                  'text-[11px] font-semibold',
                  form.images.length >= 5 ? 'text-emerald-600' : 'text-neutral-400',
                )}
              >
                {bn(form.images.length)}/৫
              </span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={uploadImages}
              className="hidden"
            />
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {form.images.map((src, index) => (
                <div
                  key={`${src.slice(0, 24)}-${index}`}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50"
                >
                  <img
                    src={src}
                    alt={`পণ্যের ছবি ${index + 1}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  {index === 0 ? (
                    <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-md bg-[#f4c41c] px-1.5 py-0.5 text-[9px] font-bold text-[#141518] shadow-sm">
                      <Star className="h-2.5 w-2.5 fill-current" /> প্রধান
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeMainImage(index)}
                      className="absolute left-1 top-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                    >
                      প্রধান করুন
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    aria-label={`ছবি ${index + 1} সরান`}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {form.images.length < 5 && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 px-1 text-center text-[10px] font-semibold text-neutral-500 transition-colors hover:border-[#c98e0b] hover:bg-[#fff9e6] hover:text-[#8a6200] disabled:cursor-wait disabled:opacity-60"
                >
                  {uploading ? (
                    <Spinner className="h-4 w-4" />
                  ) : (
                    <ImagePlus className="h-5 w-5" />
                  )}
                  <span>
                    {uploading
                      ? 'আপলোড হচ্ছে...'
                      : form.images.length
                        ? 'আরও যোগ করুন'
                        : 'ছবি আপলোড করুন'}
                  </span>
                </button>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addImageUrl();
                  }
                }}
                placeholder="https://... অথবা /assets/... (লিংক দিয়ে যোগ করুন)"
                className={cx(inputClass, 'min-w-0 text-xs')}
                disabled={form.images.length >= 5}
              />
              <Button
                type="button"
                variant="dark"
                size="md"
                className="shrink-0 px-3 text-xs"
                onClick={addImageUrl}
                disabled={form.images.length >= 5 || !imageUrl.trim()}
              >
                যোগ
              </Button>
            </div>
            {form.images.length >= 5 && (
              <p className="mt-1 text-[11px] text-emerald-600">
                সর্বোচ্চ ৫টি ছবি যোগ করা হয়েছে।
              </p>
            )}
          </div>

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
            {pager.pageItems.map((product) => (
              <div key={product.id} className="py-3 flex items-start gap-3">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200 shrink-0">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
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
            <Pagination
              page={pager.page}
              pageCount={pager.pageCount}
              total={pager.total}
              onChange={pager.setPage}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
