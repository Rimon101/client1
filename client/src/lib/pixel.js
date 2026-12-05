let pixelId = null;
let initializedId = null;

function ensureFbq() {
  if (typeof window === 'undefined') return null;
  if (window.fbq) return window.fbq;
  const fbq = function fbq(...args) {
    fbq.callMethod ? fbq.callMethod.apply(fbq, args) : fbq.queue.push(args);
  };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
  return fbq;
}

export function initMetaPixel(id) {
  const clean = String(id || '').trim();
  if (!/^\d{6,20}$/.test(clean)) {
    pixelId = null;
    return;
  }
  pixelId = clean;
  if (initializedId === clean) return;
  const fbq = ensureFbq();
  if (!fbq) return;
  fbq('init', clean);
  initializedId = clean;
  fbq('track', 'PageView');
}

export function pixelTrack(event, params = {}) {
  if (!pixelId || !window.fbq) return;
  try {
    window.fbq('track', event, params);
  } catch {
    /* pixel must never break the store */
  }
}
