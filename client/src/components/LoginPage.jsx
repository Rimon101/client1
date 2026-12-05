import React, { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Phone, User, UserRound } from 'lucide-react';
import { useApp } from '../AppContext.jsx';
import { loginCustomer } from '../lib/api.js';

function sanitizePhone(value) {
  let phone = String(value || '').replace(/\D/g, '');
  if (phone.startsWith('880')) phone = phone.slice(3);
  if (phone.startsWith('0') && phone.length > 1) phone = phone.slice(1);
  return phone.slice(0, 10);
}

export default function LoginPage() {
  const { setUser, navigate, showToast } = useApp();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const cleanPhone = sanitizePhone(phone);
    if (!/^1[3-9]\d{8}$/.test(cleanPhone)) {
      setError('আপনার সঠিক ১০ সংখ্যার বাংলাদেশি মোবাইল নম্বরটি দিন (যেমন: 17XXXXXXXX)।');
      return;
    }
    if (password.length < 6) {
      setError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (password !== confirmPassword) {
      setError('পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি।');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await loginCustomer({
        phone: `0${cleanPhone}`,
        password,
        confirmPassword,
        name: name.trim(),
      });
      if (data?.user) {
        setUser(data.user);
        showToast(data.created ? 'অ্যাকাউন্ট তৈরি হয়েছে — স্বাগতম!' : 'সফলভাবে লগইন হয়েছে');
        navigate('account');
      }
    } catch (err) {
      setError(err?.message || 'লগইন করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-[460px] mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.06)] border border-[#ebe6da]">
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-[#141518] text-[#f0be4d] mx-auto mb-3 flex items-center justify-center">
          <LockKeyhole className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#141518]">মোবাইল নম্বর দিয়ে লগইন</h2>
        <p className="text-xs sm:text-sm text-neutral-500 mt-1">
          শুধু বাংলাদেশি ১০ সংখ্যার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন
        </p>
      </div>

      {error && (
        <div className="mb-4 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
          {error}
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1">
            আপনার নাম (ঐচ্ছিক)
          </label>
          <div className="flex items-center border border-neutral-300 rounded-xl px-3.5 h-11 focus-within:border-[#c98e0b]">
            <User className="w-4 h-4 text-neutral-400 mr-2.5 shrink-0" />
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="আপনার নাম লিখুন"
              className="w-full text-sm outline-none bg-transparent"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#15803d] mb-1">
            আপনার ১০ সংখ্যার মোবাইল নম্বরটি দিন
          </label>
          <div className="flex items-center border border-neutral-300 rounded-xl overflow-hidden h-12 focus-within:border-[#c98e0b]">
            <span className="h-full px-3 bg-neutral-100 border-r border-neutral-200 text-xs font-bold text-[#141518] flex items-center gap-1 shrink-0 font-mono-num">
              <span>🇧🇩</span>
              <span>+880</span>
            </span>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              required
              value={phone}
              onChange={(event) => setPhone(sanitizePhone(event.target.value))}
              placeholder="1XXXXXXXXX"
              className="w-full px-3 text-sm font-mono-num font-semibold outline-none bg-transparent tracking-wider"
            />
            <span className="pr-3 text-[11px] font-mono-num font-bold text-neutral-400 shrink-0">
              {phone.length}/10
            </span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#141518] mb-1.5">পাসওয়ার্ড</label>
          <div className="flex items-center border border-neutral-300 rounded-xl px-3.5 h-12 focus-within:border-[#c98e0b]">
            <LockKeyhole className="w-4 h-4 text-neutral-400 mr-2.5 shrink-0" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="পাসওয়ার্ড দিন"
              className="w-full text-sm outline-none bg-transparent"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              className="text-neutral-400 hover:text-neutral-700 p-1.5"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#141518] mb-1.5">কনফার্ম পাসওয়ার্ড</label>
          <div className="flex items-center border border-neutral-300 rounded-xl px-3.5 h-12 focus-within:border-[#c98e0b]">
            <LockKeyhole className="w-4 h-4 text-neutral-400 mr-2.5 shrink-0" />
            <input
              type={showConfirm ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="পুনরায় পাসওয়ার্ড লিখুন"
              className="w-full text-sm outline-none bg-transparent"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((value) => !value)}
              aria-label={showConfirm ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              className="text-neutral-400 hover:text-neutral-700 p-1.5"
            >
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[48px] rounded-xl bg-[#141518] hover:bg-[#b87e06] disabled:opacity-70 text-white font-bold text-sm transition-colors"
        >
          {loading ? 'লগইন হচ্ছে...' : 'লগইন করুন'}
        </button>
      </form>

      <div className="mt-4 flex items-start gap-2 text-[11px] text-neutral-500 leading-relaxed">
        <UserRound className="w-3.5 h-3.5 text-[#b87e06] shrink-0 mt-0.5" />
        <p>
          প্রথমবার এই নম্বর দিয়ে লগইন করলে আপনার অ্যাকাউন্টটি স্বয়ংক্রিয়ভাবে তৈরি হবে। এরপর
          অর্ডারের অবস্থা ও হিস্ট্রি আপনার অ্যাকাউন্টে দেখা যাবে।
        </p>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-neutral-400">
        <Phone className="w-3.5 h-3.5" />
        <span>সাহায্য প্রয়োজন? হোয়াটসঅ্যাপে যোগাযোগ করুন।</span>
      </div>
    </section>
  );
}
