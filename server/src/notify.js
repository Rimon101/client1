/**
 * Send a push notification through ntfy.sh (https://docs.ntfy.sh/publish/).
 * Failures never block or break order placement.
 */
export async function sendNtfy(settings, { title, message, orderId = '', tags = ['shopping_cart'] }) {
  if (!settings?.mobileNotifyEnabled) return { skipped: 'disabled' };
  const topic = String(settings.mobileNotifyTopic || '').trim();
  if (!topic) return { skipped: 'no-topic' };

  const payload = {
    topic,
    title: String(title || 'নতুন অর্ডার').slice(0, 120),
    message: String(message || '').slice(0, 500),
    tags: Array.isArray(tags) ? tags : ['shopping_cart'],
    priority: 4,
  };
  if (orderId) payload.click = `/?order=${encodeURIComponent(orderId)}#track`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch('https://ntfy.sh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) {
      return { ok: false, status: response.status, body: await response.text().catch(() => '') };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

export function formatTaka(value) {
  return `৳${Number(value || 0).toLocaleString('en-US')}`;
}
