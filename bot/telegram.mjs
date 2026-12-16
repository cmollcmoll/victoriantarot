import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

import { replyTo } from '../supabase/functions/telegram-menu/menu.mjs';

async function run(token) {
  async function telegram(method, body = {}, timeout = 15_000) {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout)
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      const error = new Error(`${method}: Telegram HTTP ${data.error_code ?? response.status}`);
      error.status = data.error_code ?? response.status;
      error.retryAfter = data.parameters?.retry_after;
      throw error;
    }
    return data.result;
  }

  const webhook = await telegram('getWebhookInfo');
  if (webhook.url) throw new Error('An existing webhook is active. Polling has not started.');
  console.log('Telegram bot is running. Send /start in a private chat.');

  let offset = 0;
  while (true) {
    try {
      const updates = await telegram('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message']
      }, 35_000);
      for (const update of updates) {
        const reply = replyTo(update.message);
        if (reply) {
          try {
            await telegram('sendMessage', reply);
          } catch (error) {
            // A blocked bot or invalid chat cannot receive a retry.
            if (error.status !== 400 && error.status !== 403) throw error;
            console.error(`Cannot send reply: Telegram HTTP ${error.status}`);
          }
        }
        offset = update.update_id + 1;
      }
    } catch (error) {
      if (error.status === 401 || error.status === 404 || error.status === 409) throw error;
      console.error('Temporary Telegram API error. Retrying.');
      await delay(Math.max(3, error.retryAfter ?? 0) * 1000);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error('Set TELEGRAM_BOT_TOKEN in the hosting service settings.');
    process.exitCode = 1;
  } else {
    run(token).catch(error => {
      // Avoid exposing a token embedded in a request URL.
      const message = error.status || error.message === 'An existing webhook is active. Polling has not started.'
        ? error.message
        : 'Could not start the Telegram bot.';
      console.error(message);
      process.exitCode = 1;
    });
  }
}
