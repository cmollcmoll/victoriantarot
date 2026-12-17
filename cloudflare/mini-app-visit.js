import { recordTelegramUser } from './telegram-users.js';

const encoder = new TextEncoder();
const algorithm = { name: 'HMAC', hash: 'SHA-256' };
const maxAgeSeconds = 600;

async function verifiedUser(initData, token) {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return;
  params.delete('hash');

  const issued = Number(params.get('auth_date'));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(issued) || issued < now - maxAgeSeconds || issued > now + 30) return;

  params.sort();
  const data = [...params].map(([key, value]) => `${key}=${value}`).join('\n');
  const labelKey = await crypto.subtle.importKey('raw', encoder.encode('WebAppData'), algorithm, false, ['sign']);
  const secret = await crypto.subtle.sign('HMAC', labelKey, encoder.encode(token));
  const key = await crypto.subtle.importKey('raw', secret, algorithm, false, ['verify']);
  const signature = Uint8Array.from(hash.match(/../g), byte => parseInt(byte, 16));
  if (!await crypto.subtle.verify('HMAC', key, signature, encoder.encode(data))) return;

  try {
    const user = JSON.parse(params.get('user'));
    if (Number.isSafeInteger(user?.id) && user.id > 0 && !user.is_bot) return user;
  } catch {
    return;
  }
}

export async function recordMiniAppVisit(request, env) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token || !env.TELEGRAM_USERS) {
    console.error("Telegram visit configuration unavailable");
    return new Response(null, { status: 503 });
  }

  const initData = await request.text();
  if (!initData || initData.length > 8192) return new Response(null, { status: 400 });
  const user = await verifiedUser(initData, token);
  if (!user) {
    console.warn("Telegram visit credentials rejected");
    return new Response(null, { status: 401 });
  }

  try {
    await recordTelegramUser(env.TELEGRAM_USERS, user);
    return new Response(null, { status: 204 });
  } catch {
    console.error('Telegram user registry unavailable');
    return new Response(null, { status: 503 });
  }
}
