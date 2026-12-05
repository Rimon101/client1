import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { adminChangePin, adminRestoreBackup } from '../lib/api.js';
import { digitsToEn } from '../lib/utils.js';
import { readJsonFile } from './adminUtils.js';
import {
  Button,
  Card,
  Field,
  SectionTitle,
  Spinner,
  inputClass,
} from './AdminUI.jsx';

export default function AdminSecurity({ run, reload, confirmAction, notify }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const fileRef = useRef(null);

  const changePin = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (currentPin.length < 4 || newPin.length < 4) {
      notify('পিন কমপক্ষে ৪ সংখ্যার হতে হবে।', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      notify('নতুন পিন ও কনফার্ম পিন মিলছে না।', 'error');
      return;
    }
    setSaving(true);
    const result = await run(
      () => adminChangePin({ currentPin, newPin, confirmPin }),
      'এডমিন পিন সফলভাবে পরিবর্তন হয়েছে!',
    );
    setSaving(false);
    if (result.ok) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    }
  };

  const downloadBackup = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch('/api/admin/backup', { credentials: 'same-origin' });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'ব্যাকআপ ডাউনলোড করা যায়নি।');
      }
      const blob = await response.blob();
      const disposition = response.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] || `aponjon-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      notify('ব্যাকআপ ফাইল ডাউনলোড হয়েছে।', 'success');
    } catch (error) {
      notify(error.message || 'ব্যাকআপ ডাউনলোড করা যায়নি।', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const restore = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (fileRef.current) fileRef.current.value = '';
    try {
      const json = await readJsonFile(file);
      if (!Array.isArray(json.products) || !Array.isArray(json.orders)) {
        notify('ব্যাকআপ ফাইলে প্রয়োজনীয় ডাটা নেই।', 'error');
        return;
      }
      const confirmed = await confirmAction({
        title: 'ব্যাকআপ রিস্টোর করবেন?',
        message: `বর্তমান সব ডাটা মুছে ব্যাকআপ থেকে ${json.products.length} টি প্রোডাক্ট, ${json.orders.length} টি অর্ডার ও অন্যান্য তথ্য ফিরিয়ে আনা হবে।`,
        confirmLabel: 'রিস্টোর করুন',
        tone: 'danger',
      });
      if (!confirmed) return;
      setRestoring(true);
      const result = await run(
        () => adminRestoreBackup(json),
        'ব্যাকআপ রিস্টোর সফল হয়েছে!',
      );
      setRestoring(false);
      if (result.ok) await reload();
    } catch (error) {
      notify(error.message || 'ব্যাকআপ রিস্টোর করা যায়নি।', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5 items-start">
      <Card className="p-4 sm:p-5">
        <SectionTitle icon={Lock} iconTone="soft" title="এডমিন পিন নিরাপত্তা" />
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-semibold text-emerald-700">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          এডমিন প্যানেলে প্রবেশে পিন লক সর্বদা চালু থাকে
        </div>
        <form onSubmit={changePin} className="mt-4 space-y-3">
          <Field label="বর্তমান পিন" required>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              value={currentPin}
              onChange={(event) => setCurrentPin(digitsToEn(event.target.value).replace(/\D/g, '').slice(0, 12))}
              placeholder="••••"
              className={`${inputClass} font-mono-num tracking-widest`}
            />
          </Field>
          <Field label="নতুন পিন (কমপক্ষে ৪ সংখ্যা)" required>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={newPin}
              onChange={(event) => setNewPin(digitsToEn(event.target.value).replace(/\D/g, '').slice(0, 12))}
              placeholder="••••"
              className={`${inputClass} font-mono-num tracking-widest`}
            />
          </Field>
          <Field label="নতুন পিন আবার দিন" required>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={confirmPin}
              onChange={(event) => setConfirmPin(digitsToEn(event.target.value).replace(/\D/g, '').slice(0, 12))}
              placeholder="••••"
              className={`${inputClass} font-mono-num tracking-widest`}
            />
          </Field>
          <Button type="submit" disabled={saving}>
            {saving ? <Spinner className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            নিরাপত্তা সেভ করুন
          </Button>
          <p className="text-[10px] leading-relaxed text-neutral-400">
            পিন পরিবর্তনের পর অন্য সব ডিভাইসের এডমিন সেশন স্বয়ংক্রিয়ভাবে বাতিল হয়ে যাবে।
          </p>
        </form>
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle icon={Database} iconTone="soft" title="ডাটা ব্যাকআপ ও রিস্টোর" />
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">
          আপনার সব পণ্য, ক্যাটাগরি, অর্ডার, কুপন, ব্যানার ও সাইট সেটিংস JSON ফাইলে সংরক্ষণ বা
          পুনরুদ্ধার করুন।
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="dark" onClick={downloadBackup} disabled={downloading}>
            {downloading ? <Spinner className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            ব্যাকআপ ডাউনলোড
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={restore}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={restoring}
          >
            {restoring ? <Spinner className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
            ব্যাকআপ রিস্টোর করুন
          </Button>
        </div>
        <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-700">
            <KeyRound className="w-3.5 h-3.5 text-[#b87e06]" />
            সেশন ও নিরাপত্তা
          </div>
          <p className="text-[10px] leading-relaxed text-neutral-500">
            এডমিন সেশন HttpOnly কুকিতে রাখা হয়, পিন হ্যাশ করে সংরক্ষণ করা হয় এবং ভুল পিনে
            রেট-লিমিট প্রযোজ্য। ব্যাকআপ ফাইলে গ্রাহকের তথ্য থাকে — ফাইলটি নিরাপদে সংরক্ষণ করুন।
          </p>
        </div>
        <div className="mt-3 text-[10px] leading-relaxed text-neutral-400">
          রিস্টোর করলে বর্তমান ডাটা সম্পূর্ণ প্রতিস্থাপিত হবে। আগে ব্যাকআপ ডাউনলোড করে নিন।
        </div>
      </Card>
    </div>
  );
}
