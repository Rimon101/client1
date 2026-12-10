let pixelId = null;
let initializedId = null;
let scriptScheduled = false;

function scheduleFbeventsScript() {
  if (scriptScheduled || typeof document === 'undefined') return;
  scriptScheduled = true;

  const attach = () => {
    if (document.querySelector('script[data-meta-pixel]')) return;
    const script = document.createElement('script');
    script.async = true;
    script.dataset.metaPixel = '1';
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
  };

  const whenLoaded = () => {
    let fired = false;
    const events = ['pointerdown', 'touchstart', 'keydown', 'scroll'];
    const opts = { passive: true };
    let timer = null;

    const cleanup = () => {
      events.forEach((event) => window.removeEventListener(event, run, opts));
      if (timer) clearTimeout(timer);
    };

    const run = () => {
      if (fired) return;
      fired = true;
      cleanup();
      // Keep Meta work off the critical path. On a normal visit the first
      // scroll/click triggers it; a fallback still records PageView for
      // visitors who never interact.
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(attach, { timeout: 2000 });
      } else {
        setTimeout(attach, 300);
      }
    };

    events.forEach((event) => window.addEventListener(event, run, { ...opts, once: true }));
    timer = setTimeout(run, 8000);
  };

  if (document.readyState === 'complete') whenLoaded();
  else window.addEventListener('load', whenLoaded, { once: true });
}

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
  scheduleFbeventsScript();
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
