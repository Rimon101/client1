const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function bn(value) {
  return String(value ?? '').replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

/** Convert Bengali numerals (০-৯) to ASCII digits, for numeric inputs. */
export function digitsToEn(value) {
  return String(value ?? '').replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function bnNumber(value, options = {}) {
  const n = Number(value) || 0;
  return bn(
    n.toLocaleString('en-US', {
      maximumFractionDigits: options.maximumFractionDigits ?? 0,
      minimumFractionDigits: options.minimumFractionDigits ?? 0,
    }),
  );
}

/** Original storefront prices use Western digits, e.g. ৳3,600. */
export function taka(value) {
  return `৳${(Number(value) || 0).toLocaleString('en-US')}`;
}

/** Admin panels use Bengali digits, e.g. ৳ ২,৪২৮. */
export function takaBn(value) {
  return `৳ ${bnNumber(value)}`;
}

export function formatDateBn(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const opts = {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  };
  if (withTime) {
    opts.hour = 'numeric';
    opts.minute = '2-digit';
  }
  return new Intl.DateTimeFormat('bn-BD', opts).format(date);
}

export function formatDateShortBn(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(date);
}

export function timeAgoBn(value) {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  if (Number.isNaN(diff)) return '—';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'এইমাত্র';
  if (mins < 60) return `${bn(mins)} মিনিট আগে`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${bn(hours)} ঘণ্টা আগে`;
  const days = Math.floor(hours / 24);
  return `${bn(days)} দিন আগে`;
}

export function discountPercent(price, oldPrice) {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export function discountLabel(product) {
  if (product?.discountLabel) return product.discountLabel;
  const percent = discountPercent(product?.price, product?.oldPrice);
  return percent > 0 ? `${bn(percent)}% ছাড়` : '';
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const el = document.createElement('textarea');
  el.value = text;
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  el.remove();
  return Promise.resolve();
}

export function phoneToLocal(value) {
  let phone = String(value || '').replace(/[^\d]/g, '');
  if (phone.startsWith('880')) phone = phone.slice(3);
  else if (phone.startsWith('88')) phone = phone.slice(2);
  else if (phone.startsWith('0') && phone.length === 11) phone = phone.slice(1);
  return phone;
}

export function localToFullPhone(value) {
  const local = phoneToLocal(value);
  return local ? `+880${local}` : '';
}

export function paymentLabel(method) {
  return (
    {
      cod: 'ক্যাশ অন ডেলিভারি',
      bkash: 'বিকাশ (GoPay)',
      nagad: 'নগদ (GoPay)',
      rocket: 'রকেট',
      card: 'ডেবিট / ক্রেডিট কার্ড',
    }[method] || method
  );
}

export function statusTone(status) {
  switch (status) {
    case 'ডেলিভারি সম্পন্ন':
      return 'green';
    case 'পাঠানো হয়েছে':
      return 'blue';
    case 'নিশ্চিত হয়েছে':
      return 'amber';
    default:
      return 'neutral';
  }
}

export function whatsappLink(settings) {
  const number = String(settings?.whatsappNumber || '').replace(/[^\d]/g, '');
  const message = settings?.whatsappMessage || 'আসসালামু আলাইকুম!';
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function compressImage(file, maxWidth = 1000, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ফাইলটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

export function slugId(prefix = 'prod') {
  return `${prefix}-${Date.now().toString(36)}`;
}
