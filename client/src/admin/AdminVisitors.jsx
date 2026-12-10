import React, { useMemo } from 'react';
import { Eye, RotateCcw, Smartphone, TrendingUp } from 'lucide-react';
import { adminClearVisitors } from '../lib/api.js';
import { bn, dateTimeBn, filterByQuery } from './adminUtils.js';
import { Button, Card, EmptyState, Pagination, SectionTitle } from './AdminUI.jsx';
import { usePagination } from '../lib/hooks.js';

export default function AdminVisitors({ data, query, run, reload, confirmAction }) {
  const stats = data.visitorStats || { today: 0, total: 0, mobile: 0, desktop: 0 };
  const visitors = useMemo(
    () =>
      (data.visitors || []).filter((visitor) =>
        filterByQuery(query, [visitor.device, visitor.page, visitor.referrer]),
      ),
    [data.visitors, query],
  );
  const pager = usePagination(visitors, 25, query);

  const reset = async () => {
    const confirmed = await confirmAction({
      title: 'ভিজিটর লগ রিসেট করবেন?',
      message: 'সব ভিজিটর লগ মুছে যাবে। এই কাজটি ফিরিয়ে আনা যাবে না।',
      confirmLabel: 'রিসেট করুন',
      tone: 'danger',
    });
    if (!confirmed) return;
    const result = await run(() => adminClearVisitors(), 'ভিজিটর লগ রিসেট করা হয়েছে।');
    if (result.ok) await reload();
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs text-neutral-500">আজকের মোট ভিজিটর</div>
              <div className="mt-2 font-mono-num text-3xl font-extrabold">{bn(stats.today)}</div>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#fdf1d2] text-[#b87e06] flex items-center justify-center">
              <Eye className="w-5 h-5" />
            </span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs text-neutral-500">সর্বমোট ভিজিট সংখ্যা</div>
              <div className="mt-2 font-mono-num text-3xl font-extrabold">{bn(stats.total)}</div>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#eaf3ff] text-[#2563eb] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs text-neutral-500">মোবাইল বনাম ডেস্কটপ</div>
              <div className="mt-2 text-sm font-extrabold">
                মোবাইল: <span className="font-mono-num">{bn(stats.mobile)}</span>
                <span className="text-neutral-300"> · </span>
                ডেস্কটপ: <span className="font-mono-num">{bn(stats.desktop)}</span>
              </div>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#f5eeff] text-[#7c3aed] flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </span>
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          icon={Eye}
          iconTone="soft"
          title="ভিজিটর লগ (সর্বশেষ ভিজিটসমূহ)"
          action={
            <Button variant="danger" size="sm" onClick={reset}>
              <RotateCcw className="w-3.5 h-3.5" />
              লগ রিসেট করুন
            </Button>
          }
        />
        {visitors.length === 0 ? (
          <EmptyState>
            {query ? 'খোঁজার সাথে মিলে এমন কোনো ভিজিট পাওয়া যায়নি।' : 'এখনও কোনো ভিজিটর লগ নেই।'}
          </EmptyState>
        ) : (
          <div className="mt-4 overflow-x-auto thin-scroll">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="text-neutral-400 border-b border-neutral-100">
                  <th className="py-2.5 pr-3 font-semibold">সময়</th>
                  <th className="py-2.5 px-3 font-semibold">ডিভাইস</th>
                  <th className="py-2.5 px-3 font-semibold">পেইজ</th>
                  <th className="py-2.5 pl-3 font-semibold">উৎস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
                {pager.pageItems.map((visitor) => (
                  <tr key={visitor.id} className="hover:bg-neutral-50/70">
                    <td className="py-3 pr-3 text-neutral-600 whitespace-nowrap">
                      {dateTimeBn(visitor.timestamp)}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          visitor.device === 'মোবাইল'
                            ? 'bg-[#f5eeff] text-[#7c3aed]'
                            : 'bg-[#eaf3ff] text-[#2563eb]'
                        }`}
                      >
                        {visitor.device}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-neutral-600">{visitor.page}</td>
                    <td className="py-3 pl-3 text-neutral-500">{visitor.referrer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={pager.page}
              pageCount={pager.pageCount}
              total={pager.total}
              onChange={pager.setPage}
            />
            <div className="mt-3 text-[10px] text-neutral-400">
              সর্বশেষ {bn(pager.total)} টি ভিজিটের মধ্যে {bn(pager.pageItems.length)} টি দেখানো হচ্ছে।
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
