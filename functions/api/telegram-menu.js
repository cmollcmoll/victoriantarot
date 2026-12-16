import { replyTo } from '../../supabase/functions/telegram-menu/menu.mjs';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });

  const secret = env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== secret) {
    return new Response(null, { status: 401 });
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }

  const reply = replyTo(update?.message, new URL('/', request.url).href);
  return reply ? Response.json({ method: 'sendMessage', ...reply }) : new Response(null, { status: 204 });
}
