import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { adminLogin } from '../lib/api.js';
import { digitsToEn } from '../lib/utils.js';

export default function AdminLogin({ settings, onSuccess, onBack }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  const brandPrimary = settings?.brandPrimary || 'আপনজন';
  const brandSecondary = settings?.brandSecondary || 'ই-শপ';
  const logoUrl = settings?.logoUrl || '/assets/brand/logo.jpg';

  useEffect(() => {
    document.title = `${brandPrimary} ${brandSecondary} — Admin Panel`;
    inputRef.current?.focus();
  }, [brandPrimary, brandSecondary]);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (pin.trim().length < 4) {
      setError('কমপক্ষে ৪ সংখ্যার পিন দিন।');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await adminLogin(pin.trim());
      onSuccess();
    } catch (err) {
      setError(err?.message || 'পিন যাচাই করা যায়নি। আবার চেষ্টা করুন।');
      setPin('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#0c0d10] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[#14161b] border border-[#f4c41c]/35 rounded-3xl p-6 shadow-2xl space-y-5">
        <div className="flex flex-col items-center text-center">
          <span className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#f4c41c] mb-3 bg-[#141518]">
            <img
              src={logoUrl}
              alt="এডমিন লোগো"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.08]"
              decoding="async"
            />
          </span>
          <h1 className="font-display text-xl font-bold text-[#f4c41c]">
            {brandPrimary} {brandSecondary} Admin
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            এডমিন প্যানেলে প্রবেশ করতে নিরাপত্তা পিন দিন
          </p>
        </div>

        {error && (
          <div className="text-xs text-red-300 bg-red-950/60 border border-red-500/40 rounded-xl px-3 py-2 text-center leading-relaxed">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          <div className="flex items-center border border-white/15 bg-[#0c0d10] rounded-xl px-3.5 h-12 focus-within:border-[#f4c41c] transition-colors">
            <Lock className="w-4 h-4 text-[#f4c41c] mr-2.5 shrink-0" />
            <input
              ref={inputRef}
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              autoComplete="current-password"
              value={pin}
              onChange={(event) =>
                setPin(digitsToEn(event.target.value).replace(/[^\d]/g, '').slice(0, 12))
              }
              placeholder="পিন লিখুন"
              className="w-full bg-transparent text-white text-sm outline-none font-mono-num tracking-[0.2em] placeholder:tracking-normal placeholder:font-sans"
            />
            <button
              type="button"
              onClick={() => setShowPin((value) => !value)}
              className="ml-2 text-neutral-400 hover:text-white shrink-0"
              aria-label={showPin ? 'পিন লুকান' : 'পিন দেখান'}
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl bg-[#f4c41c] hover:bg-[#ffd542] disabled:opacity-60 text-[#111317] font-extrabold text-sm cursor-pointer inline-flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            প্রবেশ করুন
          </button>
        </form>

        <button
          type="button"
          onClick={onBack}
          className="w-full text-xs text-neutral-400 hover:text-white py-2"
        >
          ← স্টোরে ফিরে যান
        </button>
      </div>
    </div>
  );
}
