import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  MessageSquareWarning,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  adminCreateUser,
  adminDeleteComplaint,
  adminDeleteUser,
  adminUpdateComplaint,
  adminUpdateUser,
} from '../lib/api.js';
import {
  bn,
  COMPLAINT_STATUS_LABELS,
  COMPLAINT_STATUS_TONE,
  dateTimeBn,
  filterByQuery,
  money,
} from './adminUtils.js';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  Pagination,
  SectionTitle,
  Spinner,
  StatusBadge,
  inputClass,
  selectClass,
} from './AdminUI.jsx';
import { usePagination } from '../lib/hooks.js';

const COMPLAINT_STATUSES = ['new', 'seen', 'resolved'];

// Customer accounts store the 10-digit national number (1XXXXXXXXX); append the
// local 0 only for display and accept either form in the admin UI.
const normalizeUserPhone = (value) => {
  let phone = String(value || '').replace(/\D/g, '');
  if (phone.startsWith('880')) phone = phone.slice(3);
  else if (phone.startsWith('88')) phone = phone.slice(2);
  else if (phone.startsWith('0')) phone = phone.slice(1);
  return phone.slice(0, 10);
};

const displayUserPhone = (phone) => {
  const digits = normalizeUserPhone(phone);
  return /^1[3-9]\d{8}$/.test(digits) ? `0${digits}` : phone;
};

export default function AdminUsers({ data, query, run, reload, confirmAction }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  const users = useMemo(
    () =>
      (data.users || []).filter((user) =>
        filterByQuery(query, [user.name, user.phone, displayUserPhone(user.phone), user.email]),
      ),
    [data.users, query],
  );

  const complaints = useMemo(
    () =>
      (data.complaints || []).filter((complaint) =>
        filterByQuery(query, [complaint.phone, complaint.orderId, complaint.message]),
      ),
    [data.complaints, query],
  );
  const userPager = usePagination(users, 20, query);
  const complaintPager = usePagination(complaints, 10, query);

  const addUser = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) return;
    const cleanPhone = normalizeUserPhone(phone);
    if (!/^1[3-9]\d{8}$/.test(cleanPhone)) return;
    setSaving(true);
    const result = await run(
      () => adminCreateUser({ name: name.trim(), phone: cleanPhone }),
      'নতুন ব্যবহারকারী যোগ হয়েছে।',
    );
    setSaving(false);
    if (result.ok) {
      setName('');
      setPhone('');
      await reload();
    }
  };

  const openEdit = (user) => {
    setEditing(user);
    setEditForm({
      name: user.name,
      phone: displayUserPhone(user.phone),
      email: user.email || '',
      password: '',
      status: user.status,
    });
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    if (!editing || editSaving) return;
    const cleanPhone = normalizeUserPhone(editForm.phone);
    if (!editForm.name.trim() || !/^1[3-9]\d{8}$/.test(cleanPhone)) return;
    if (editForm.password && editForm.password.length < 6) return;
    setEditSaving(true);
    const payload = {
      name: editForm.name.trim(),
      phone: cleanPhone,
      email: editForm.email.trim(),
      status: editForm.status,
    };
    if (editForm.password) payload.password = editForm.password;
    const result = await run(
      () => adminUpdateUser(editing.id, payload),
      'ব্যবহারকারীর তথ্য আপডেট হয়েছে।',
    );
    setEditSaving(false);
    if (result.ok) {
      setEditing(null);
      setEditForm(null);
      await reload();
    }
  };

  const toggleBlock = async (user) => {
    const result = await run(
      () =>
        adminUpdateUser(user.id, {
          status: user.status === 'blocked' ? 'active' : 'blocked',
        }),
      user.status === 'blocked'
        ? 'ব্যবহারকারীকে আবার সক্রিয় করা হয়েছে।'
        : 'ব্যবহারকারীকে ব্লক করা হয়েছে।',
    );
    if (result.ok) await reload();
  };

  const removeUser = async (user) => {
    const confirmed = await confirmAction({
      title: 'ব্যবহারকারী মুছে ফেলবেন?',
      message: `${user.name} (${displayUserPhone(user.phone)}) এর অ্যাকাউন্ট মুছে ফেলা হবে। তাদের অর্ডারগুলো সংরক্ষিত থাকবে।`,
      confirmLabel: 'মুছে ফেলুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(() => adminDeleteUser(user.id), 'ব্যবহারকারী মুছে ফেলা হয়েছে।');
    if (result.ok) await reload();
  };

  const changeComplaint = async (complaint, status) => {
    const result = await run(
      () => adminUpdateComplaint(complaint.id, status),
      'অভিযোগের স্ট্যাটাস আপডেট হয়েছে।',
    );
    if (result.ok) await reload();
  };

  const removeComplaint = async (complaint) => {
    const confirmed = await confirmAction({
      title: 'অভিযোগটি মুছে ফেলবেন?',
      message: 'এই অভিযোগটি স্থায়ীভাবে মুছে যাবে।',
      confirmLabel: 'মুছে ফেলুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(
      () => adminDeleteComplaint(complaint.id),
      'অভিযোগ মুছে ফেলা হয়েছে।',
    );
    if (result.ok) await reload();
  };

  return (
    <>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 items-start">
        <Card className="xl:col-span-7 p-4 sm:p-5">
          <SectionTitle
            icon={Users}
            iconTone="soft"
            title={`ব্যবহারকারী তালিকা (${bn(users.length)})`}
          />
          <form onSubmit={addUser} className="mt-4 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="ক্রেতার নাম"
              className={inputClass}
              aria-label="ক্রেতার নাম"
            />
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value.replace(/[^\d]/g, '').slice(0, 11))}
              placeholder="01XXXXXXXXX"
              className={inputClass}
              aria-label="মোবাইল নম্বর"
            />
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-4 rounded-xl bg-[#141518] hover:bg-[#25262b] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              {saving ? <Spinner className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              ইউজার যোগ
            </button>
          </form>
          <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
            ক্রেতা প্রথমবার লগইনের সময় নিজের পাসওয়ার্ড সেট করতে পারবেন। ওয়েবসাইট থেকে অর্ডার করলে
            ব্যবহারকারী স্বয়ংক্রিয়ভাবেও যুক্ত হন না — অ্যাকাউন্ট খুললে এখানে দেখা যাবে।
          </p>

          {users.length === 0 ? (
            <EmptyState>
              {query
                ? 'খোঁজার সাথে মিলে এমন ব্যবহারকারী পাওয়া যায়নি।'
                : 'এখনও কোনো ব্যবহারকারী পাওয়া যায়নি। ক্রেতা অর্ডার বা লগইন করলে তালিকা স্বয়ংক্রিয়ভাবে আপডেট হবে।'}
            </EmptyState>
          ) : (
            <div className="mt-4 divide-y divide-neutral-100">
              {userPager.pageItems.map((user) => (
                <div key={user.id} className="py-3 flex flex-wrap items-start gap-3">
                  <span className="w-10 h-10 rounded-full bg-[#fdf1d2] text-[#a97606] flex items-center justify-center font-extrabold shrink-0">
                    {user.name?.trim()?.charAt(0) || 'ই'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-extrabold">{user.name}</span>
                      <StatusBadge
                        className={
                          user.status === 'blocked'
                            ? 'bg-red-50 text-red-600 border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }
                      >
                        {user.status === 'blocked' ? 'ব্লকড' : 'সক্রিয়'}
                      </StatusBadge>
                    </div>
                    <div className="mt-0.5 font-mono-num text-xs text-neutral-600">
                      {displayUserPhone(user.phone)}
                      {user.email ? ` · ${user.email}` : ''}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-500">
                      <span>যোগদান: {dateTimeBn(user.createdAt)}</span>
                      <span>অর্ডার: {bn(user.orderCount || 0)} টি</span>
                      <span>মোট কেনা: {money(user.totalSpent || 0)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleBlock(user)}
                      aria-label={user.status === 'blocked' ? 'আনব্লক করুন' : 'ব্লক করুন'}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        user.status === 'blocked'
                          ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                      }`}
                    >
                      {user.status === 'blocked' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Ban className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(user)}
                      aria-label="ব্যবহারকারী এডিট"
                      className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-600 flex items-center justify-center"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeUser(user)}
                      aria-label="ব্যবহারকারী মুছুন"
                      className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <Pagination
                page={userPager.page}
                pageCount={userPager.pageCount}
                total={userPager.total}
                onChange={userPager.setPage}
              />
            </div>
          )}
        </Card>

        <Card className="xl:col-span-5 p-4 sm:p-5">
          <SectionTitle
            icon={MessageSquareWarning}
            iconTone="soft"
            title={`অভিযোগ ও সাপোর্ট (${bn(complaints.length)})`}
          />
          {complaints.length === 0 ? (
            <EmptyState className="py-14">
              কোনো কাস্টমার অভিযোগ পাওয়া যায়নি।
            </EmptyState>
          ) : (
            <div className="mt-4 space-y-2.5">
              {complaintPager.pageItems.map((complaint) => (
                <div
                  key={complaint.id}
                  className="rounded-2xl border border-neutral-200 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-num text-xs font-bold">{complaint.phone}</div>
                      <div className="text-[10px] text-neutral-400">
                        {dateTimeBn(complaint.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={complaint.status}
                        onChange={(event) => changeComplaint(complaint, event.target.value)}
                        className={`h-8 px-2 rounded-lg border text-[10px] font-bold ${
                          COMPLAINT_STATUS_TONE[complaint.status] || COMPLAINT_STATUS_TONE.new
                        }`}
                      >
                        {COMPLAINT_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {COMPLAINT_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeComplaint(complaint)}
                        aria-label="অভিযোগ মুছুন"
                        className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {complaint.orderId && (
                    <div className="mt-1.5 inline-block font-mono-num text-[10px] bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded">
                      অর্ডার #{complaint.orderId}
                    </div>
                  )}
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600">{complaint.message}</p>
                </div>
              ))}
              <Pagination
                page={complaintPager.page}
                pageCount={complaintPager.pageCount}
                total={complaintPager.total}
                onChange={complaintPager.setPage}
              />
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={!!editing}
        title="ব্যবহারকারীর তথ্য আপডেট"
        subtitle={editing ? `${editing.name} · ${displayUserPhone(editing.phone)}` : ''}
        onClose={() => {
          setEditing(null);
          setEditForm(null);
        }}
        width="max-w-md"
      >
        {editForm && (
          <form onSubmit={saveEdit} className="space-y-3">
            <Field label="নাম" required>
              <input
                type="text"
                value={editForm.name}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, name: event.target.value }))
                }
                className={inputClass}
              />
            </Field>
            <Field label="মোবাইল নম্বর" required>
              <input
                type="tel"
                value={editForm.phone}
                onChange={(event) =>
                  setEditForm((current) => ({
                    ...current,
                    phone: event.target.value.replace(/[^\d]/g, '').slice(0, 11),
                  }))
                }
                className={inputClass}
              />
            </Field>
            <Field label="ইমেইল (ঐচ্ছিক)">
              <input
                type="email"
                value={editForm.email}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, email: event.target.value }))
                }
                className={inputClass}
              />
            </Field>
            <Field
              label="নতুন পাসওয়ার্ড (ঐচ্ছিক)"
              hint="খালি রাখলে আগের পাসওয়ার্ড অপরিবর্তিত থাকবে। কমপক্ষে ৬ অক্ষর।"
            >
              <input
                type="password"
                value={editForm.password}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, password: event.target.value }))
                }
                className={inputClass}
                autoComplete="new-password"
              />
            </Field>
            <Field label="অ্যাকাউন্ট স্ট্যাটাস">
              <select
                value={editForm.status}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, status: event.target.value }))
                }
                className={`${selectClass} w-full`}
              >
                <option value="active">সক্রিয়</option>
                <option value="blocked">ব্লকড</option>
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setEditForm(null);
                }}
              >
                বাতিল
              </Button>
              <Button type="submit" size="sm" variant="dark" disabled={editSaving}>
                {editSaving ? <Spinner className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                সেভ করুন
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
