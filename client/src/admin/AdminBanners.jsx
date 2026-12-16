import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  ImagePlus,
  Plus,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  adminCreateBanner,
  adminDeleteBanner,
  adminReorderBanners,
  adminSaveSettings,
  adminUpdateBanner,
} from '../lib/api.js';
import {
  bn,
  buildTimerValues,
  compressImage,
  cx,
  endAtFromTimer,
  filterByQuery,
} from './adminUtils.js';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Pagination,
  SectionTitle,
  Spinner,
  Switch,
  inputClass,
} from './AdminUI.jsx';
import { usePagination } from '../lib/hooks.js';

export default function AdminBanners({ data, query, run, reload, confirmAction, notify }) {
  const settings = data.settings;
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  const [uploading, setUploading] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);
  const [savingSale, setSavingSale] = useState(false);
  const [flash, setFlash] = useState({
    title: settings.flashSaleTitle,
    subtitle: settings.flashSaleSubtitle,
    enabled: settings.flashSaleEnabled,
    timerEnabled: settings.flashSaleTimerEnabled,
  });
  const [timer, setTimer] = useState(() => buildTimerValues(settings.flashSaleEndAt));
  const fileRef = useRef(null);
  const flashDirtyRef = useRef(false);

  useEffect(() => {
    // SSE refreshes replace `settings`; never discard an in-progress edit.
    if (flashDirtyRef.current) return;
    setFlash({
      title: settings.flashSaleTitle,
      subtitle: settings.flashSaleSubtitle,
      enabled: settings.flashSaleEnabled,
      timerEnabled: settings.flashSaleTimerEnabled,
    });
    setTimer(buildTimerValues(settings.flashSaleEndAt));
  }, [settings]);

  const updateFlash = (key, value) => {
    flashDirtyRef.current = true;
    setFlash((current) => ({ ...current, [key]: value }));
  };

  const changeTimer = (key, value) => {
    flashDirtyRef.current = true;
    setTimer((current) => ({ ...current, [key]: value }));
  };

  const banners = useMemo(
    () =>
      (data.banners || []).filter((banner) =>
        filterByQuery(query, [banner.alt, banner.id]),
      ),
    [data.banners, query],
  );
  const pager = usePagination(banners, 8, query);

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImage(file, 1600, 0.8);
      setSrc(dataUrl);
      notify('ব্যানার ছবি আপলোড হয়েছে।', 'success');
    } catch (error) {
      notify(error.message || 'ব্যানার আপলোড করা যায়নি।', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addBanner = async (event) => {
    event.preventDefault();
    if (savingBanner) return;
    if (!src.trim()) {
      notify('ব্যানার ছবি আপলোড করুন বা URL দিন।', 'error');
      return;
    }
    setSavingBanner(true);
    const result = await run(
      () =>
        adminCreateBanner({
          src: src.trim(),
          alt: alt.trim() || 'আপনজন ই-শপ হোম পেজ ব্যানার',
        }),
      'নতুন ব্যানার সফলভাবে যোগ হয়েছে!',
    );
    setSavingBanner(false);
    if (result.ok) {
      setSrc('');
      setAlt('');
      await reload();
    }
  };

  const reorder = async (banner, direction) => {
    const current = [...(data.banners || [])].sort((a, b) => a.sort - b.sort);
    const index = current.findIndex((item) => item.id === banner.id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= current.length) return;
    const [moved] = current.splice(index, 1);
    current.splice(next, 0, moved);
    const result = await run(
      () => adminReorderBanners(current.map((item) => item.id)),
      'ব্যানারের ক্রম আপডেট হয়েছে।',
    );
    if (result.ok) await reload();
  };

  const toggleActive = async (banner) => {
    const result = await run(
      () => adminUpdateBanner(banner.id, { active: !banner.active }),
      banner.active ? 'ব্যানার নিষ্ক্রিয় হয়েছে।' : 'ব্যানার সক্রিয় হয়েছে।',
    );
    if (result.ok) await reload();
  };

  const removeBanner = async (banner) => {
    const confirmed = await confirmAction({
      title: 'ব্যানারটি মুছে ফেলবেন?',
      message: 'ব্যানারটি হোম পেজ থেকে সরিয়ে ফেলা হবে।',
      confirmLabel: 'মুছে ফেলুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(() => adminDeleteBanner(banner.id), 'ব্যানার মুছে ফেলা হয়েছে।');
    if (result.ok) await reload();
  };

  const saveFlashSale = async () => {
    if (savingSale) return;
    setSavingSale(true);
    const endAt = endAtFromTimer(timer);
    const result = await run(
      () =>
        adminSaveSettings({
          flashSaleTitle: flash.title,
          flashSaleSubtitle: flash.subtitle,
          flashSaleEnabled: flash.enabled,
          flashSaleTimerEnabled: flash.timerEnabled,
          flashSaleEndAt: endAt,
        }),
      'ফ্ল্যাশ সেল ও টাইমার সেভ হয়েছে!',
    );
    setSavingSale(false);
    if (result.ok) {
      flashDirtyRef.current = false;
      await reload();
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 items-start">
      <div className="xl:col-span-5 space-y-4 lg:space-y-5">
        <Card className="p-4 sm:p-5">
          <SectionTitle icon={ImagePlus} iconTone="soft" title="নতুন ব্যানার যোগ করুন" />
          <form onSubmit={addBanner} className="mt-4 space-y-3">
            <Field label="ব্যানার ইমেজ (URL বা আপলোড)">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={src}
                  onChange={(event) => setSrc(event.target.value)}
                  placeholder="ব্যানার ইমেজ URL বা আপলোড করুন"
                  className={cx(inputClass, 'min-w-0 text-xs')}
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={upload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="dark"
                  className="shrink-0 px-3 text-xs"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <Spinner className="w-4 h-4" /> : <Upload className="w-3.5 h-3.5" />}
                  আপলোড
                </Button>
              </div>
            </Field>
            {src && (
              <img
                src={src}
                alt="ব্যানার প্রিভিউ"
                className="w-full max-h-28 object-cover rounded-xl border border-neutral-200"
                loading="lazy"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            )}
            <Field label="ব্যানারের বিবরণ (Alt Text)">
              <input
                type="text"
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
                placeholder="ব্যানারের বিবরণ (Alt Text)"
                className={inputClass}
              />
            </Field>
            <Button type="submit" className="w-full" disabled={savingBanner}>
              {savingBanner ? <Spinner className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              ব্যানার যুক্ত করুন
            </Button>
          </form>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-extrabold">
              <Clock className="w-4 h-4 text-[#b87e06]" />
              ফ্ল্যাশ সেল ও টাইমার কাস্টমাইজ
            </div>
            <span
              className={cx(
                'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                flash.timerEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-neutral-100 text-neutral-500 border-neutral-200',
              )}
            >
              {flash.timerEnabled ? 'টাইমার চালু' : 'টাইমার বন্ধ'}
            </span>
          </div>
          <div className="mt-3 space-y-3">
            <Switch
              checked={flash.enabled}
              onChange={(next) => updateFlash('enabled', next)}
              label="ফ্ল্যাশ সেল সেকশন দেখান"
            />
            <Switch
              checked={flash.timerEnabled}
              onChange={(next) => updateFlash('timerEnabled', next)}
              label="কাউন্টডাউন টাইমার দেখান"
            />
            <p className="text-[11px] text-neutral-400">
              নিজের ইচ্ছামতো টাইমার (দিন / ঘণ্টা / মিনিট / সেকেন্ড) সেট করুন
            </p>
            <Field label="ফ্ল্যাশ সেল টাইটেল">
              <input
                type="text"
                value={flash.title}
                onChange={(event) => updateFlash('title', event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="সাবটাইটেল">
              <input
                type="text"
                value={flash.subtitle}
                onChange={(event) => updateFlash('subtitle', event.target.value)}
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-4 gap-2">
              <Field label="দিন">
                <input
                  type="number"
                  min="0"
                  value={timer.days}
                  onChange={(event) => changeTimer('days', event.target.value)}
                  className={cx(inputClass, 'px-2 text-xs font-mono-num')}
                />
              </Field>
              <Field label="ঘণ্টা">
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={timer.hours}
                  onChange={(event) => changeTimer('hours', event.target.value)}
                  className={cx(inputClass, 'px-2 text-xs font-mono-num')}
                />
              </Field>
              <Field label="মিনিট">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={timer.mins}
                  onChange={(event) => changeTimer('mins', event.target.value)}
                  className={cx(inputClass, 'px-2 text-xs font-mono-num')}
                />
              </Field>
              <Field label="সেকেন্ড">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={timer.secs}
                  onChange={(event) => changeTimer('secs', event.target.value)}
                  className={cx(inputClass, 'px-2 text-xs font-mono-num')}
                />
              </Field>
            </div>
            <Button className="w-full" onClick={saveFlashSale} disabled={savingSale}>
              {savingSale ? <Spinner className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
              টাইমার আপডেট ও সেভ করুন
            </Button>
          </div>
        </Card>
      </div>

      <Card className="xl:col-span-7 p-4 sm:p-5">
        <SectionTitle
          icon={ImagePlus}
          iconTone="soft"
          title={`হোম পেজ ব্যানার (${bn(banners.length)})`}
        />
        {banners.length === 0 ? (
          <EmptyState>
            {query ? 'খোঁজার সাথে মিলে এমন ব্যানার নেই।' : 'এখনও কোনো ব্যানার যোগ করা হয়নি।'}
          </EmptyState>
        ) : (
          <div className="mt-4 space-y-3">
            {pager.pageItems.map((banner, index) => {
              const globalIndex = (pager.page - 1) * pager.pageSize + index;
              return (
              <div
                key={banner.id}
                className="rounded-2xl border border-neutral-200 p-2.5 flex flex-wrap items-center gap-3"
              >
                <div className="w-[140px] h-[62px] rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200 shrink-0">
                  <img
                    src={banner.src}
                    alt={banner.alt}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.style.visibility = 'hidden';
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold leading-snug line-clamp-2">{banner.alt}</div>
                  <div className="mt-1 text-[10px] text-neutral-400 font-mono-num">
                    ক্রম: #{bn(banner.sort || globalIndex + 1)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => reorder(banner, -1)}
                    disabled={globalIndex === 0}
                    aria-label="উপরে সরান"
                    className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 text-neutral-600 flex items-center justify-center"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reorder(banner, 1)}
                    disabled={globalIndex === banners.length - 1}
                    aria-label="নিচে সরান"
                    className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 text-neutral-600 flex items-center justify-center"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(banner)}
                    className={cx(
                      'h-8 px-2.5 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 border',
                      banner.active
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-neutral-100 text-neutral-500 border-neutral-200',
                    )}
                  >
                    {banner.active && <Check className="w-3 h-3" />}
                    {banner.active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBanner(banner)}
                    aria-label="ব্যানার মুছুন"
                    className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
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
    </div>
  );
}
