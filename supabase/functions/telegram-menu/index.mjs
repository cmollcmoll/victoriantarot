import { replyTo } from './menu.mjs';

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });

  const secret = Deno.env.get('TELEGRAM_WEBHOOK_SECRET');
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

  const reply = replyTo(update?.message);
  if (!reply) return new Response(null, { status: 204 });
  // Telegram executes this Bot API method from the webhook response.
  return Response.json({ method: 'sendMessage', ...reply });
});
