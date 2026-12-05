import React, { useMemo, useState } from 'react';
import { Check, FolderOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  adminCreateCategory,
  adminDeleteCategory,
  adminUpdateCategory,
} from '../lib/api.js';
import { bn, filterByQuery } from './adminUtils.js';
import {
  Button,
  Card,
  EmptyState,
  Field,
  SectionTitle,
  Spinner,
  inputClass,
} from './AdminUI.jsx';

export default function AdminCategories({ data, query, run, reload, confirmAction }) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const categories = useMemo(
    () =>
      (data.categories || []).filter((category) =>
        filterByQuery(query, [category.name]),
      ),
    [data.categories, query],
  );

  const add = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) return;
    setSaving(true);
    const result = await run(
      () => adminCreateCategory(name.trim()),
      `"${name.trim()}" ক্যাটাগরি যোগ হয়েছে।`,
    );
    setSaving(false);
    if (result.ok) {
      setName('');
      await reload();
    }
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    if (!editing || editSaving) return;
    if (!editName.trim()) return;
    setEditSaving(true);
    const result = await run(
      () => adminUpdateCategory(editing.id, editName.trim()),
      'ক্যাটাগরির নাম আপডেট হয়েছে।',
    );
    setEditSaving(false);
    if (result.ok) {
      setEditing(null);
      setEditName('');
      await reload();
    }
  };

  const remove = async (category) => {
    const confirmed = await confirmAction({
      title: 'ক্যাটাগরিটি মুছে ফেলবেন?',
      message: `"${category.name}" ক্যাটাগরি মুছে ফেলতে চান? এই ক্যাটাগরিতে পণ্য থাকলে মুছে ফেলা যাবে না।`,
      confirmLabel: 'মুছে ফেলুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(
      () => adminDeleteCategory(category.id),
      'ক্যাটাগরি মুছে ফেলা হয়েছে।',
    );
    if (result.ok) await reload();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
      <Card className="lg:col-span-5 p-4 sm:p-5">
        <SectionTitle icon={FolderOpen} iconTone="soft" title="নতুন ক্যাটাগরি যোগ করুন" />
        <form onSubmit={add} className="mt-4 space-y-3">
          <Field label="ক্যাটাগরির নাম" required>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="যেমন: গিফট বক্স, হোম ডেকোর"
              className={inputClass}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? <Spinner className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            ক্যাটাগরি যোগ করুন
          </Button>
        </form>
      </Card>

      <Card className="lg:col-span-7 p-4 sm:p-5">
        <SectionTitle
          icon={FolderOpen}
          iconTone="soft"
          title={`বর্তমান ক্যাটাগরিসমূহ (${bn(categories.length)})`}
        />
        {categories.length === 0 ? (
          <EmptyState>
            {query ? 'খোঁজার সাথে মিলে এমন ক্যাটাগরি নেই।' : 'এখনও কোনো ক্যাটাগরি নেই।'}
          </EmptyState>
        ) : (
          <div className="mt-4 space-y-2.5">
            {categories.map((category) => {
              const count = (data.products || []).filter(
                (product) => product.category === category.name,
              ).length;
              const isEditing = editing?.id === category.id;
              return (
                <div
                  key={category.id}
                  className="p-3.5 rounded-2xl border border-neutral-200 flex items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <form onSubmit={saveEdit} className="flex-1 flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        autoFocus
                        className="flex-1 min-w-[140px] h-9 px-3 rounded-lg border border-neutral-300 text-sm outline-none focus:border-[#c98e0b]"
                      />
                      <button
                        type="submit"
                        disabled={editSaving}
                        className="px-3 h-9 rounded-lg bg-[#141518] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        {editSaving ? <Spinner className="w-3 h-3" /> : <Check className="w-3.5 h-3.5" />}
                        সেভ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="px-2.5 h-9 rounded-lg bg-neutral-100 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> বাতিল
                      </button>
                    </form>
                  ) : (
                    <>
                      <div>
                        <div className="text-sm font-bold">{category.name}</div>
                        <div className="text-xs text-neutral-500">মোট {bn(count)} টি পণ্য</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(category);
                            setEditName(category.name);
                          }}
                          aria-label="ক্যাটাগরি এডিট"
                          className="w-9 h-9 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-600 flex items-center justify-center"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(category)}
                          aria-label="ক্যাটাগরি মুছুন"
                          className="w-9 h-9 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
