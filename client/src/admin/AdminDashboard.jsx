import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Eye,
  Plus,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { adminDashboard } from '../lib/api.js';
import {
  bn,
  money,
  moneyBn,
  percent,
  shortDateBn,
  statusCounts,
  statusGroup,
  statusTone,
  sumBy,
  dateTimeBn,
} from './adminUtils.js';
import { Card, EmptyState, SectionTitle, StatusBadge } from './AdminUI.jsx';

const PERIODS = [
  { id: 'month', label: 'এই মাস' },
  { id: '7d', label: 'গত ৭ দিন' },
  { id: 'today', label: 'আজ' },
];

const STAT_STYLES = {
  orders: {
    icon: ShoppingCart,
    circle: 'from-[#fff4d2] to-[#fbe3a2]',
    iconColor: 'text-[#b87e06]',
    stroke: '#f0b429',
    spark: [8, 14, 11, 22, 17, 27, 33],
  },
  users: {
    icon: Users,
    circle: 'from-[#eaf3ff] to-[#cfe3ff]',
    iconColor: 'text-[#2563eb]',
    stroke: '#3b82f6',
    spark: [7, 9, 13, 11, 17, 22, 27],
  },
  sales: {
    icon: Wallet,
    circle: 'from-[#fff6d9] to-[#f7e9b6]',
    iconColor: 'text-[#b87e06]',
    stroke: '#16a34a',
    spark: [9, 12, 10, 19, 15, 24, 31],
  },
  visitors: {
    icon: Eye,
    circle: 'from-[#f5eeff] to-[#e4d4ff]',
    iconColor: 'text-[#7c3aed]',
    stroke: '#8b5cf6',
    spark: [10, 7, 16, 12, 21, 17, 23],
  },
};

function smoothPath(points) {
  if (!points.length) return '';
  let path = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const [x0, y0] = points[index];
    const [x1, y1] = points[index + 1];
    const mid = (x0 + x1) / 2;
    path += ` C ${mid.toFixed(2)} ${y0.toFixed(2)}, ${mid.toFixed(2)} ${y1.toFixed(2)}, ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  }
  return path;
}

function xLabels(period, length) {
  if (period === 'today') {
    return Array.from({ length }, (_, index) => (index % 4 === 0 ? `${bn(index)}:০০` : null));
  }
  if (period === '7d') {
    return Array.from({ length }, (_, index) => `${bn(index + 1)} দিন`);
  }
  const preferred = [0, 4, 9, 14, 19, 24, 29];
  return Array.from({ length }, (_, index) => {
    if (index === length - 1) return 'আজ';
    if (index === 0) return '১ দিন';
    return preferred.includes(index) ? `${bn(index + 1)} দিন` : null;
  });
}

function SalesChart({ series, period, loading }) {
  const [hover, setHover] = useState(null);
  const width = 820;
  const height = 300;
  const pad = { left: 46, right: 16, top: 18, bottom: 34 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  const values = series.map((point) => Number(point.value) || 0);
  const maxValue = Math.max(1, ...values);
  const maxTick = Math.max(4000, Math.ceil((maxValue * 1.18) / 1000) * 1000);
  const count = Math.max(2, series.length);
  const points = values.map((value, index) => {
    const x = pad.left + (index / (count - 1)) * chartW;
    const y = pad.top + chartH - (value / maxTick) * chartH;
    return [x, y];
  });
  const line = smoothPath(points);
  const area = `${line} L ${pad.left + chartW} ${pad.top + chartH} L ${pad.left} ${pad.top + chartH} Z`;
  const activeIndex = Math.min(
    Math.max(0, hover ?? series.length - 1),
    Math.max(0, series.length - 1),
  );
  const active = points[activeIndex];
  const activeValue = values[activeIndex] || 0;
  const labels = xLabels(period, series.length);

  const handleMove = (event) => {
    if (!series.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / Math.max(1, rect.width);
    const svgX = ratio * width;
    const relative = Math.min(1, Math.max(0, (svgX - pad.left) / chartW));
    setHover(Math.round(relative * (series.length - 1)));
  };

  if (loading) {
    return (
      <div className="h-[300px] flex items-end gap-2 px-4 pb-6 pt-10" aria-label="চার্ট লোড হচ্ছে">
        {Array.from({ length: 14 }).map((_, index) => (
          <div
            key={index}
            className="flex-1 rounded-t-md bg-neutral-100 animate-pulse"
            style={{ height: `${28 + ((index * 17) % 58)}%` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto thin-scroll">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[560px] h-auto select-none"
        onMouseMove={handleMove}
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label="বিক্রয় পরিসংখ্যান চার্ট"
      >
        <defs>
          <linearGradient id="sales-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f4c41c" stopOpacity="0.34" />
            <stop offset="70%" stopColor="#f4c41c" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#f4c41c" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((step) => {
          const y = pad.top + (step / 4) * chartH;
          const tick = maxTick - (maxTick / 4) * step;
          return (
            <g key={step}>
              <line
                x1={pad.left}
                x2={pad.left + chartW}
                y1={y}
                y2={y}
                stroke="#ececec"
                strokeWidth="1"
              />
              <text
                x={pad.left - 12}
                y={y + 4}
                textAnchor="end"
                fill="#a3a3a3"
                fontSize="11"
                fontFamily="'JetBrains Mono', monospace"
              >
                {Math.round(tick / 1000)}k
              </text>
            </g>
          );
        })}

        <path d={area} fill="url(#sales-area)" />
        <path
          d={line}
          fill="none"
          stroke="#e8b214"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map(([x, y], index) =>
          index % Math.max(1, Math.round(series.length / 12)) === 0 ? (
            <circle
              key={`dot-${index}`}
              cx={x}
              cy={y}
              r="3.4"
              fill={hover === index ? '#141518' : '#f2be25'}
              stroke="#fff"
              strokeWidth="1.4"
            />
          ) : null,
        )}

        {active && (
          <g>
            <line
              x1={active[0]}
              x2={active[0]}
              y1={pad.top}
              y2={pad.top + chartH}
              stroke="#b9b9b9"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <circle cx={active[0]} cy={active[1]} r="6.5" fill="#141518" stroke="#fff" strokeWidth="2" />
            <g transform={`translate(${Math.min(width - 110, Math.max(58, active[0] - 52))}, ${Math.max(2, active[1] - 44)})`}>
              <rect width="104" height="30" rx="8" fill="#141518" />
              <text
                x="52"
                y="19.5"
                textAnchor="middle"
                fill="#fff"
                fontSize="12"
                fontWeight="700"
                fontFamily="'Hind Siliguri', sans-serif"
              >
                {money(activeValue)}
              </text>
            </g>
          </g>
        )}

        {series.map((point, index) => {
          const x = pad.left + (index / (count - 1)) * chartW;
          const label = labels[index];
          if (!label) return null;
          return (
            <text
              key={`label-${index}`}
              x={x}
              y={height - 8}
              textAnchor="middle"
              fill="#9ca3af"
              fontSize="10.5"
              fontFamily="'Hind Siliguri', sans-serif"
            >
              {label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function Donut({ orders, counts }) {
  const total = orders.length;
  const groups = {
    completed: { label: 'সম্পন্ন', color: '#22c55e' },
    processing: { label: 'প্রসেসিং', color: '#f59e0b' },
    pending: { label: 'পেন্ডিং', color: '#3b82f6' },
  };
  const activeCounts = {
    completed: counts.completed || 0,
    processing: counts.processing || 0,
    pending: counts.pending || 0,
  };
  const percentages = {
    completed: total ? Math.round((activeCounts.completed / total) * 100) : 0,
    processing: total ? Math.round((activeCounts.processing / total) * 100) : 0,
    pending: total ? Math.max(0, 100 - Math.round(((activeCounts.completed + activeCounts.processing) / total) * 100)) : 100,
  };

  const radius = 63;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments =
    total > 0
      ? Object.keys(groups).map((key) => {
          const length = (activeCounts[key] / total) * circumference;
          const segment = { key, length, offset };
          offset += length;
          return segment;
        })
      : [{ key: 'pending', length: circumference, offset: 0 }];

  return (
    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-center gap-6 xl:gap-8 py-5">
      <div className="relative w-[180px] h-[180px] shrink-0">
        <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
          <circle cx="90" cy="90" r={radius} fill="none" stroke="#eef2f7" strokeWidth="27" />
          {segments.map((segment) => (
            <circle
              key={segment.key}
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke={groups[segment.key].color}
              strokeWidth="27"
              strokeDasharray={`${Math.max(0, segment.length - 2)} ${circumference}`}
              strokeDashoffset={-segment.offset}
              strokeLinecap="butt"
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono-num text-xl font-extrabold leading-none">{bn(total)}</span>
          <span className="mt-1 text-[10px] text-neutral-500">মোট অর্ডার</span>
        </div>
      </div>
      <div className="w-full max-w-[230px] space-y-3">
        {Object.entries(groups).map(([key, meta]) => (
          <div key={key} className="flex items-center gap-2 text-xs">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: meta.color }}
            />
            <span className="text-neutral-600 flex-1">{meta.label}</span>
            <span className="font-mono-num font-bold text-[#141518]">{percent(percentages[key])}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({ stat, label, value, note, tone }) {
  const style = STAT_STYLES[tone];
  const Icon = style.icon;
  return (
    <Card className="relative p-4 sm:p-5 flex items-center gap-3 overflow-hidden">
      <span
        className={`w-12 h-12 rounded-full bg-gradient-to-br ${style.circle} flex items-center justify-center shrink-0`}
      >
        <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${style.iconColor}`} />
      </span>
      <div className="min-w-0 flex-1 pr-[58px] sm:pr-[66px]">
        <div className="text-[11px] text-neutral-500 truncate">{label}</div>
        <div className="font-mono-num text-xl sm:text-2xl font-extrabold leading-tight truncate">
          {value}
        </div>
        <div className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-emerald-600 truncate">
          {note}
        </div>
      </div>
      <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
        <SparklineMini values={style.spark} stroke={style.stroke} id={`stat-${tone}`} />
      </div>
    </Card>
  );
}

function SparklineMini({ values, stroke, id }) {
  const width = 64;
  const height = 34;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * (width - 4) + 2;
    const y = height - 4 - ((value - min) / span) * (height - 9);
    return [x, y];
  });
  const line = points.map(([x, y], index) => `${index ? 'L' : 'M'}${x},${y}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="w-14 sm:w-16 h-auto opacity-90" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.26" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${width - 2},${height} L2,${height} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export default function AdminDashboard({ data, version, onNavigate }) {
  const [period, setPeriod] = useState('month');
  const [chart, setChart] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    adminDashboard(period)
      .then((result) => {
        if (alive) setChart(result);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [period, version]);

  const orders = data.orders || [];
  const localCounts = useMemo(() => statusCounts(orders), [orders]);
  const counts = chart?.statusCounts
    ? {
        completed: chart.statusCounts['ডেলিভারি সম্পন্ন'] || 0,
        processing:
          (chart.statusCounts['পাঠানো হয়েছে'] || 0) + (chart.statusCounts['নিশ্চিত হয়েছে'] || 0),
        pending:
          (chart.statusCounts['অর্ডার গ্রহণ'] || 0) +
          Math.max(
            0,
            orders.length -
              (chart.statusCounts['ডেলিভারি সম্পন্ন'] || 0) -
              (chart.statusCounts['পাঠানো হয়েছে'] || 0) -
              (chart.statusCounts['নিশ্চিত হয়েছে'] || 0) -
              (chart.statusCounts['অর্ডার গ্রহণ'] || 0),
          ),
      }
    : localCounts;

  const sales = chart?.stats?.totalSales ?? sumBy(orders, 'total');
  const todayVisitors = data.visitorStats?.today ?? 0;
  const totalVisits = data.visitorStats?.total ?? 0;
  const totalOrders = chart?.stats?.totalOrders ?? orders.length;
  const totalUsers = data.users?.length ?? 0;
  const series = chart?.series?.length
    ? chart.series
    : period === 'today'
      ? Array.from({ length: 24 }, (_, hour) => ({ label: `${hour}:00`, value: 0 }))
      : Array.from({ length: period === 'month' ? 30 : 7 }, (_, index) => ({
          label: String(index + 1),
          value: 0,
        }));

  const recentOrders = orders.slice(0, 5);

  const quickActions = [
    { label: 'নতুন প্রোডাক্ট আপলোড', icon: Plus, tab: 'products' },
    { label: 'কুপন কোড তৈরি', icon: Tag, tab: 'coupons' },
    { label: 'সাইট সেটিংস', icon: Settings, tab: 'settings' },
    { label: 'ভিজিটর রিপোর্ট', icon: TrendingUp, tab: 'visitors' },
  ];

  return (
    <div className="space-y-4 lg:space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          tone="orders"
          label="মোট অর্ডার"
          value={bn(totalOrders)}
          note="↑ লাইভ আপডেট"
        />
        <StatCard
          tone="users"
          label="মোট ব্যবহারকারী"
          value={bn(totalUsers)}
          note="↑ সক্রিয় ক্রেতা"
        />
        <StatCard
          tone="sales"
          label="মোট বিক্রয়"
          value={moneyBn(sales)}
          note="↑ মোট আয়"
        />
        <StatCard
          tone="visitors"
          label="আজকের ভিজিটর"
          value={bn(todayVisitors)}
          note={`মোট ভিজিট: ${bn(totalVisits)}`}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 lg:gap-5">
        <Card className="xl:col-span-2 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionTitle
              icon={BarChart3}
              iconTone="soft"
              title="বিক্রয় পরিসংখ্যান"
            />
            <div className="flex items-center gap-1 rounded-xl border border-neutral-200 p-1">
              {PERIODS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    period === item.id
                      ? 'bg-neutral-50 text-[#141518] shadow-sm border border-neutral-200'
                      : 'text-neutral-500 hover:bg-neutral-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <SalesChart series={series} period={period} loading={loading && !chart} />
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionTitle icon={ShoppingBag} iconTone="soft" title="অর্ডার স্ট্যাটাস" />
          <Donut orders={orders} counts={counts} />
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 lg:gap-5">
        <Card className="xl:col-span-2 p-4 sm:p-5">
          <SectionTitle
            icon={ShoppingCart}
            iconTone="soft"
            title="সাম্প্রতিক অর্ডার"
            action={
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#b87e06] hover:text-[#8a5e02]"
              >
                সব দেখুন <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />
          {recentOrders.length === 0 ? (
            <EmptyState className="py-14">
              এখনও কোনো অর্ডার আসেনি। স্টোর থেকে অর্ডার করলে এখানে লাইভ দেখা যাবে।
            </EmptyState>
          ) : (
            <div className="mt-3 divide-y divide-neutral-100">
              {recentOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="w-full flex flex-wrap items-center gap-2 sm:gap-3 py-3 text-left hover:bg-neutral-50/80 rounded-lg px-1.5 transition-colors"
                >
                  <span className="font-mono-num text-xs font-extrabold">#{order.id}</span>
                  <StatusBadge className={statusTone(order.status)}>{order.status}</StatusBadge>
                  <span className="text-xs font-semibold text-neutral-700 truncate max-w-[150px] sm:max-w-[220px]">
                    {order.customerName}
                  </span>
                  <span className="text-[11px] text-neutral-400 hidden md:inline">
                    {dateTimeBn(order.createdAt)}
                  </span>
                  <span className="ml-auto font-mono-num text-sm font-extrabold text-[#b87e06]">
                    {money(order.total)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionTitle icon={Settings} iconTone="soft" title="দ্রুত অ্যাকশন" />
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.tab}
                  type="button"
                  onClick={() => onNavigate(action.tab)}
                  className="rounded-2xl border border-neutral-200 hover:border-[#f4c41c] hover:bg-[#fffdf5] p-3 sm:p-4 flex flex-col items-center text-center gap-2 transition-colors"
                >
                  <span className="w-10 h-10 rounded-full bg-[#fdf1d2] text-[#b87e06] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold leading-snug">{action.label}</span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="hidden">{shortDateBn()}</div>
    </div>
  );
}
