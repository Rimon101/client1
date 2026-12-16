import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { PAYMENT_METHODS } from '../lib/constants.js';
import {
  adminResetSettings,
  adminSaveSettings,
  adminTestNotify,
} from '../lib/api.js';
import {
  bn,
  buildTimerValues,
  compressImage,
  cx,
  endAtFromTimer,
} from './adminUtils.js';
import {
  Button,
  Card,
  Field,
  Spinner,
  Switch,
  inputClass,
  textareaClass,
} from './AdminUI.jsx';

export default function AdminSettings({ data, run, reload, confirmAction, notify }) {
  const settings = data.settings;
  const [form, setForm] = useState(settings);
  const [timer, setTimer] = useState(() => buildTimerValues(settings.flashSaleEndAt));
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [browserAlert, setBrowserAlert] = useState(
    () => localStorage.getItem('aponjon_admin_browser_alerts') === '1',
  );
  const logoRef = useRef(null);
  const dirtyRef = useRef(false);

  useEffect(() => {
    // Live refreshes must not overwrite fields the admin is still editing.
    if (dirtyRef.current) return;
    setForm(settings);
    setTimer(buildTimerValues(settings.flashSaleEndAt));
  }, [settings]);

  const set = (key, value) => {
    dirtyRef.current = true;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const setPayment = (id) => {
    dirtyRef.current = true;
    setForm((current) => ({
      ...current,
      enabledPayments: {
        ...current.enabledPayments,
        [id]: !current.enabledPayments?.[id],
      },
    }));
  };

  const setWallet = (key, value) => {
    dirtyRef.current = true;
    setForm((current) => ({
      ...current,
      merchantWallets: { ...current.merchantWallets, [key]: value },
    }));
  };

  const activePaymentCount = useMemo(
    () => Object.values(form.enabledPayments || {}).filter(Boolean).length,
    [form.enabledPayments],
  );

  const uploadLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImage(file, 512, 0.85);
      set('logoUrl', dataUrl);
      notify('লোগো আপলোড হয়েছে। সেভ করতে ভুলবেন না।', 'success');
    } catch (error) {
      notify(error.message || 'লোগো আপলোড করা যায়নি।', 'error');
    } finally {
      setUploading(false);
      if (logoRef.current) logoRef.current.value = '';
    }
  };

  const validate = () => {
    if (!form.brandPrimary?.trim() || !form.brandSecondary?.trim()) {
      notify('ব্র্যান্ড নামের দুই অংশ পূরণ করুন।', 'error');
      return false;
    }
    if (!activePaymentCount) {
      notify('কমপক্ষে একটি পেমেন্ট মাধ্যম চালু রাখুন।', 'error');
      return false;
    }
    const pixel = String(form.metaPixelId || '').trim();
    if (pixel && !/^\d{8,22}$/.test(pixel)) {
      notify('Meta Pixel ID শুধু ৮-২২ সংখ্যার হতে হবে।', 'error');
      return false;
    }
    return true;
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!validate()) return;
    const payload = {
      ...form,
      metaPixelId: String(form.metaPixelId || '').replace(/\D/g, ''),
      dhakaDeliveryFee: Math.max(0, Number(form.dhakaDeliveryFee) || 0),
      outsideDeliveryFee: Math.max(0, Number(form.outsideDeliveryFee) || 0),
      liveToastIntervalSec: Math.max(5, Number(form.liveToastIntervalSec) || 5),
    };
    setSaving(true);
    const result = await run(
      () => adminSaveSettings(payload),
      'সব সেটিংস সফলভাবে সেভ হয়েছে!',
    );
    setSaving(false);
    if (result.ok) {
      dirtyRef.current = false;
      await reload();
    }
  };

  const changeTimer = (key, value) => {
    dirtyRef.current = true;
    setTimer((current) => ({ ...current, [key]: value }));
  };

  const reset = async () => {
    const confirmed = await confirmAction({
      title: 'ডিফল্ট সেটিংসে ফিরবেন?',
      message: 'স্টোরের সব সেটিংস ডিফল্ট অবস্থায় ফিরে যাবে। প্রোডাক্ট, অর্ডার ও কুপন অপরিবর্তিত থাকবে।',
      confirmLabel: 'ডিফল্ট রিসেট',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(() => adminResetSettings(), 'সেটিংস ডিফল্টে রিসেট হয়েছে।');
    if (result.ok) {
      dirtyRef.current = false;
      await reload();
    }
  };

  const saveTimer = async () => {
    const endAt = endAtFromTimer(timer);
    const payload = {
      ...form,
      flashSaleEndAt: endAt,
      flashSaleTimerEnabled: true,
    };
    const result = await run(
      () => adminSaveSettings(payload),
      `ফ্ল্যাশ সেল টাইমার (${bn(timer.days)} দিন) সেভ হয়েছে!`,
    );
    if (result.ok) {
      setForm((current) => ({
        ...current,
        flashSaleEndAt: endAt,
        flashSaleTimerEnabled: true,
      }));
      dirtyRef.current = false;
      await reload();
    }
  };

  const testNotification = async () => {
    if (testing) return;
    setTesting(true);
    const result = await run(
      () => adminTestNotify(),
      'টেস্ট নোটিফিকেশন পাঠানো হয়েছে!',
    );
    setTesting(false);
    if (!result.ok) {
      notify(result.error?.message || 'নোটিফিকেশন পাঠানো যায়নি।', 'error');
    }
  };

  const toggleBrowserAlert = async (next) => {
    if (!next) {
      setBrowserAlert(false);
      localStorage.setItem('aponjon_admin_browser_alerts', '0');
      return;
    }
    if (!('Notification' in window)) {
      notify('এই ব্রাউজারে নোটিফিকেশন সাপোর্ট করে না।', 'error');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setBrowserAlert(true);
      localStorage.setItem('aponjon_admin_browser_alerts', '1');
      notify('ব্রাউজার অ্যালার্ট চালু হয়েছে।', 'success');
    } else {
      notify('ব্রাউজার নোটিফিকেশনের অনুমতি দেওয়া হয়নি।', 'error');
    }
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-xl bg-[#f4c41c] text-[#111317] flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold">
              ওয়েবসাইট সেটিংস (A to Z কাস্টমাইজ)
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-neutral-500">
              এখান থেকে স্টোরের নাম, লোগো, নোটিশ, ডেলিভারি চার্জ, পেমেন্ট, হোয়াটসঅ্যাপ ও আমাদের
              সম্পর্কে সব পরিবর্তন করুন।
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={reset}>
          <RefreshCw className="w-3.5 h-3.5" />
          ডিফল্ট রিসেট
        </Button>
      </div>

      <form onSubmit={save} className="mt-5">
        <div className="divide-y divide-neutral-100">
          <div className="pb-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="ব্র্যান্ড নাম (প্রথম অংশ)" required>
              <input
                type="text"
                value={form.brandPrimary}
                onChange={(event) => set('brandPrimary', event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="ব্র্যান্ড নাম (দ্বিতীয় অংশ)" required>
              <input
                type="text"
                value={form.brandSecondary}
                onChange={(event) => set('brandSecondary', event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="ট্যাগলাইন" className="md:col-span-2">
              <input
                type="text"
                value={form.tagline}
                onChange={(event) => set('tagline', event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="লোগো (আপলোড বা URL)" className="md:col-span-2">
              <div className="flex items-center gap-2">
                <img
                  src={form.logoUrl || '/assets/brand/logo.jpg'}
                  alt="লোগো প্রিভিউ"
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#f4c41c] shrink-0 bg-neutral-100"
                  loading="lazy"
                  decoding="async"
                />
                <input
                  type="text"
                  value={form.logoUrl}
                  onChange={(event) => set('logoUrl', event.target.value)}
                  placeholder="/assets/brand/logo.jpg"
                  className={cx(inputClass, 'min-w-0 text-xs')}
                />
                <input
                  ref={logoRef}
                  type="file"
                  accept="image/*"
                  onChange={uploadLogo}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="dark"
                  size="md"
                  className="shrink-0 px-3 text-xs"
                  onClick={() => logoRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <Spinner className="w-4 h-4" /> : <Upload className="w-3.5 h-3.5" />}
                  আপলোড
                </Button>
              </div>
            </Field>
            <Field label="হোয়াটসঅ্যাপ নম্বর (880 সহ)">
              <input
                type="text"
                value={form.whatsappNumber}
                onChange={(event) => set('whatsappNumber', event.target.value)}
                placeholder="8801XXXXXXXXX"
                className={cx(inputClass, 'font-mono-num')}
              />
            </Field>
            <Field label="অফিশিয়াল ফেসবুক পেজ লিংক">
              <input
                type="text"
                value={form.facebookUrl}
                onChange={(event) => set('facebookUrl', event.target.value)}
                className={cx(inputClass, 'text-xs')}
              />
            </Field>
            <Field label="ঢাকার ভেতরে ডেলিভারি চার্জ (৳)">
              <input
                type="number"
                min="0"
                value={form.dhakaDeliveryFee}
                onChange={(event) => set('dhakaDeliveryFee', event.target.value)}
                className={cx(inputClass, 'font-mono-num')}
              />
            </Field>
            <Field label="ঢাকার বাইরে ডেলিভারি চার্জ (৳)">
              <input
                type="number"
                min="0"
                value={form.outsideDeliveryFee}
                onChange={(event) => set('outsideDeliveryFee', event.target.value)}
                className={cx(inputClass, 'font-mono-num')}
              />
            </Field>
          </div>

          <div className="py-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-700">সক্রিয় পেমেন্ট মাধ্যমসমূহ</span>
              <div className="flex items-center gap-2">
                <Switch
                  checked={!!form.liveToastEnabled}
                  onChange={(next) => set('liveToastEnabled', next)}
                  label={`লাইভ পারচেজ নোটিফিকেশন চালু (${bn(
                    Number(form.liveToastIntervalSec) || 5,
                  )} সেকেন্ড পরপর)`}
                />
                <input
                  type="number"
                  min="5"
                  max="120"
                  value={form.liveToastIntervalSec}
                  onChange={(event) => set('liveToastIntervalSec', event.target.value)}
                  className="w-14 h-8 px-2 rounded-lg border border-neutral-300 text-xs font-mono-num outline-none focus:border-[#c98e0b]"
                  aria-label="লাইভ নোটিফিকেশন ইন্টারভাল"
                />
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {PAYMENT_METHODS.map((method) => {
                const active = !!form.enabledPayments?.[method.id];
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setPayment(method.id)}
                    className={cx(
                      'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[11px] font-bold transition-colors',
                      active
                        ? 'bg-[#141518] text-white border-[#141518]'
                        : 'bg-white text-neutral-500 border-neutral-300 hover:bg-neutral-50',
                    )}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {method.label}: {active ? 'চালু' : 'বন্ধ'}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
              <Field label="বিকাশ মার্চেন্ট/পার্সোনাল নম্বর">
                <input
                  type="text"
                  value={form.merchantWallets?.bkash || ''}
                  onChange={(event) => setWallet('bkash', event.target.value)}
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
              <Field label="নগদ নম্বর">
                <input
                  type="text"
                  value={form.merchantWallets?.nagad || ''}
                  onChange={(event) => setWallet('nagad', event.target.value)}
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
              <Field label="রকেট নম্বর">
                <input
                  type="text"
                  value={form.merchantWallets?.rocket || ''}
                  onChange={(event) => setWallet('rocket', event.target.value)}
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
            </div>
          </div>

          <div className="py-5">
            <div className="flex items-start justify-between gap-3">
              <Field label="টপ নোটিশ বার লেখা" className="flex-1">
                <textarea
                  rows={2}
                  value={form.noticeText}
                  onChange={(event) => set('noticeText', event.target.value)}
                  className={cx(textareaClass, 'text-xs')}
                />
              </Field>
              <div className="pt-6 shrink-0">
                <Switch
                  checked={!!form.noticeEnabled}
                  onChange={(next) => set('noticeEnabled', next)}
                  label="নোটিশ বার দেখান"
                />
              </div>
            </div>
          </div>

          <div className="py-5 space-y-3">
            <Field label="আমাদের সম্পর্কে জানুন (পারা ১)">
              <textarea
                rows={3}
                value={form.aboutBodyOne}
                onChange={(event) => set('aboutBodyOne', event.target.value)}
                className={cx(textareaClass, 'text-xs')}
              />
            </Field>
            <Field label="আমাদের সম্পর্কে জানুন (পারা ২)">
              <textarea
                rows={3}
                value={form.aboutBodyTwo}
                onChange={(event) => set('aboutBodyTwo', event.target.value)}
                className={cx(textareaClass, 'text-xs')}
              />
            </Field>
          </div>

          <div className="py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700">
                <Zap className="w-4 h-4 text-[#b87e06]" />
                ফ্ল্যাশ সেল ও কাউন্টডাউন টাইমার
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Switch
                  checked={!!form.flashSaleEnabled}
                  onChange={(next) => set('flashSaleEnabled', next)}
                  label="ফ্ল্যাশ সেল ব্যানার চালু"
                />
                <Switch
                  checked={!!form.flashSaleTimerEnabled}
                  onChange={(next) => set('flashSaleTimerEnabled', next)}
                  label="টাইমার দেখান"
                />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 md:grid-cols-5 gap-2">
              <Field label="দিন (Days)">
                <input
                  type="number"
                  min="0"
                  value={timer.days}
                  onChange={(event) => changeTimer('days', event.target.value)}
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
              <Field label="ঘণ্টা (0-23)">
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={timer.hours}
                  onChange={(event) => changeTimer('hours', event.target.value)}
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
              <Field label="মিনিট (0-59)">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={timer.mins}
                  onChange={(event) => changeTimer('mins', event.target.value)}
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
              <Field label="সেকেন্ড (0-59)">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={timer.secs}
                  onChange={(event) => changeTimer('secs', event.target.value)}
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
              <div className="flex items-end">
                <Button
                  type="button"
                  variant="dark"
                  className="w-full h-11 px-2 text-[11px]"
                  onClick={saveTimer}
                >
                  টাইমার সেট করুন
                </Button>
              </div>
            </div>
          </div>

          <div className="py-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700">
                <Smartphone className="w-4 h-4 text-[#b87e06]" />
                তাৎক্ষণিক মোবাইল নোটিফিকেশন ও রিয়েল-টাইম
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                রিয়েল-টাইম সার্ভার সংযুক্ত
              </span>
            </div>
            <div className="mt-2.5 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3.5 space-y-3">
              <Switch
                checked={!!form.mobileNotifyEnabled}
                onChange={(next) => set('mobileNotifyEnabled', next)}
                label="অর্ডার বা GoPay পেমেন্ট হলেই সাথে সাথে মোবাইলে নোটিফিকেশন পাঠান"
                description="ntfy.sh অ্যাপে নিচের টপিক সাবস্ক্রাইব করলে ফোনে নোটিফিকেশন পাবেন।"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="মোবাইল পুশ টপিক (ntfy.sh অ্যাপে একই নাম সাবস্ক্রাইব করুন)">
                  <input
                    type="text"
                    value={form.mobileNotifyTopic}
                    onChange={(event) => set('mobileNotifyTopic', event.target.value)}
                    className={cx(inputClass, 'font-mono-num text-xs')}
                  />
                </Field>
                <div className="flex flex-wrap items-end gap-3 pb-0.5">
                  <Switch
                    checked={browserAlert}
                    onChange={toggleBrowserAlert}
                    label="ব্রাউজার অ্যালার্ট চালু"
                  />
                  <button
                    type="button"
                    onClick={testNotification}
                    disabled={testing || !form.mobileNotifyEnabled}
                    className="h-9 px-3 rounded-lg bg-[#16a34a] hover:bg-[#15803d] disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
                  >
                    {testing ? <Spinner className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    টেস্ট নোটিফিকেশন পাঠান
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700">
                <Sparkles className="w-4 h-4 text-[#b87e06]" />
                Meta Pixel (Facebook Pixel) কনফিগারেশন
              </div>
              <span
                className={cx(
                  'inline-flex items-center gap-1 text-[10px] font-bold',
                  form.metaPixelId ? 'text-emerald-600' : 'text-neutral-400',
                )}
              >
                <span
                  className={cx(
                    'w-1.5 h-1.5 rounded-full',
                    form.metaPixelId ? 'bg-emerald-500' : 'bg-neutral-300',
                  )}
                />
                {form.metaPixelId ? 'Pixel কনফিগার করা হয়েছে' : 'Pixel কনফিগার করা হয়নি'}
              </span>
            </div>
            <div className="mt-2.5 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3.5 space-y-2">
              <Field label="Meta Pixel ID (শুধু সংখ্যা, যেমন: 123456789012345)">
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.metaPixelId || ''}
                  onChange={(event) =>
                    set('metaPixelId', event.target.value.replace(/\D/g, '').slice(0, 22))
                  }
                  placeholder="আপনার Meta Pixel ID দিন"
                  className={cx(inputClass, 'font-mono-num')}
                />
              </Field>
              <p className="text-[10px] leading-relaxed text-neutral-400">
                সেভ করলেই ইউজার প্যানেলে অটোমেটিক PageView (SPA Route), ViewContent, AddToCart,
                InitiateCheckout এবং Purchase (BDT) ইভেন্ট ফায়ার হবে।
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <Button type="submit" disabled={saving} className="min-w-[190px]">
            {saving ? <Spinner className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            সব সেটিংস সেভ করুন
          </Button>
        </div>
      </form>
    </Card>
  );
}
