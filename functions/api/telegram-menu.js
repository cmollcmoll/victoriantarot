import { handleTelegramUsers } from '../../cloudflare/telegram-users.js';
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

  const message = update?.message;
  let adminReply;
  try {
    adminReply = await handleTelegramUsers(message, env);
  } catch {
    // A storage error must not prevent the regular /start reply.
    console.error('Telegram user registry unavailable');
    if (/^\/users(?:@\w+)?(?:\s|$)/.test(message?.text ?? '') &&
        message?.chat?.type === 'private' && String(message.from?.id) === env.TELEGRAM_ADMIN_ID) {
      return new Response(null, { status: 503 });
    }
  }

  const reply = adminReply ?? replyTo(message, new URL('/', request.url).href);
  return reply ? Response.json({ method: 'sendMessage', ...reply }) : new Response(null, { status: 204 });
}
