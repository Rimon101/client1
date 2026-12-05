import { ORDER_STATUSES } from '../lib/constants.js';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const bn = (value) =>
  String(value ?? '').replace(/\d/g, (digit) => BN_DIGITS[Number(digit)]);

export const cx = (...classes) => classes.filter(Boolean).join(' ');

export const money = (value) =>
  `৳${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export const moneyBn = (value) => `৳${bn(Number(value || 0).toLocaleString('en-US'))}`;

export const percent = (value) => `${bn(Math.round(Number(value) || 0))}%`;

export const shortDateBn = (value = new Date()) => {
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(value));
  } catch {
    return bn(new Date(value).toISOString().slice(0, 10));
  }
};

export const todayBn = () => shortDateBn(new Date());

export const dateTimeBn = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
};

export const timeAgoBn = (value) => {
  const date = new Date(value);
  const diff = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'এইমাত্র';
  if (minutes < 60) return `${bn(minutes)} মিনিট আগে`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${bn(hours)} ঘণ্টা আগে`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${bn(days)} দিন আগে`;
  return shortDateBn(date);
};

export const statusTone = (status) => {
  if (status === 'ডেলিভারি সম্পন্ন') {
    return 'bg-[#dcfce7] text-[#15803d] border-[#bbf7d0]';
  }
  if (status === 'পাঠানো হয়েছে' || status === 'নিশ্চিত হয়েছে') {
    return 'bg-[#fef3c7] text-[#b45309] border-[#fde68a]';
  }
  return 'bg-[#dbeafe] text-[#1d4ed8] border-[#bfdbfe]';
};

export const statusGroup = (status) => {
  if (status === 'ডেলিভারি সম্পন্ন') return 'completed';
  if (status === 'পাঠানো হয়েছে' || status === 'নিশ্চিত হয়েছে') return 'processing';
  return 'pending';
};

export const PAYMENT_STATUS_LABELS = {
  pending: 'পেমেন্ট বাকি',
  verified: 'পেমেন্ট যাচাইকৃত',
  cod: 'ক্যাশ অন ডেলিভারি',
  refunded: 'রিফান্ড হয়েছে',
};

export const PAYMENT_STATUS_TONE = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cod: 'bg-sky-50 text-sky-700 border-sky-200',
  refunded: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const COMPLAINT_STATUS_LABELS = {
  new: 'নতুন',
  seen: 'দেখা হয়েছে',
  resolved: 'সমাধান হয়েছে',
};

export const COMPLAINT_STATUS_TONE = {
  new: 'bg-amber-50 text-amber-700 border-amber-200',
  seen: 'bg-sky-50 text-sky-700 border-sky-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const ORDER_STATUS_OPTIONS = ORDER_STATUSES;

export const statusCounts = (orders) => {
  const counts = { completed: 0, processing: 0, pending: 0 };
  for (const order of orders) {
    counts[statusGroup(order.status)] += 1;
  }
  return counts;
};

export const sumBy = (items, key) =>
  items.reduce((total, item) => total + Number(item?.[key] || 0), 0);

export const filterByQuery = (query, values) => {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return true;
  return values.some((value) => String(value ?? '').toLowerCase().includes(needle));
};

export const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export function compressImage(file, maxWidth = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('কোনো ছবি নির্বাচন করা হয়নি।'));
      return;
    }
    if (!String(file.type || '').startsWith('image/')) {
      reject(new Error('শুধু ছবি ফাইল আপলোড করুন।'));
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(image.width, 1));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (error) {
        URL.revokeObjectURL(objectUrl);
        reject(error);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ছবিটি পড়া যায়নি। অন্য ছবি দিয়ে চেষ্টা করুন।'));
    };
    image.src = objectUrl;
  });
}

export function readJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(JSON.parse(String(reader.result || '')));
      } catch {
        reject(new Error('ফাইলটি সঠিক JSON ব্যাকআপ নয়।'));
      }
    };
    reader.onerror = () => reject(new Error('ফাইলটি পড়া যায়নি।'));
    reader.readAsText(file);
  });
}

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function buildTimerValues(endAt) {
  const end = new Date(endAt).getTime();
  const diff = Number.isNaN(end) ? 0 : Math.max(0, Math.floor((end - Date.now()) / 1000));
  return {
    days: String(Math.floor(diff / 86400)),
    hours: String(Math.floor((diff % 86400) / 3600)),
    mins: String(Math.floor((diff % 3600) / 60)),
    secs: String(diff % 60),
  };
}

export function endAtFromTimer(values) {
  const days = Math.max(0, Math.floor(Number(values.days) || 0));
  const hours = Math.max(0, Math.min(23, Math.floor(Number(values.hours) || 0)));
  const mins = Math.max(0, Math.min(59, Math.floor(Number(values.mins) || 0)));
  const secs = Math.max(0, Math.min(59, Math.floor(Number(values.secs) || 0)));
  return new Date(Date.now() + (days * 86400 + hours * 3600 + mins * 60 + secs) * 1000).toISOString();
}

export const safeArray = (value) => (Array.isArray(value) ? value : []);
