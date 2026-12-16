const schema = `CREATE TABLE IF NOT EXISTS telegram_bot_users (
  telegram_id INTEGER PRIMARY KEY,
  username TEXT,
  first_started TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_started TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;
const pageSize = 25;

export async function recordTelegramUser(database, user) {
  await database.batch([
      database.prepare(schema),
      database.prepare(`INSERT INTO telegram_bot_users (telegram_id, username)
        VALUES (?, ?) ON CONFLICT(telegram_id) DO UPDATE SET
          username = excluded.username, last_started = CURRENT_TIMESTAMP`)
        .bind(user.id, user.username ?? null)
    ]);
}

export async function handleTelegramUsers(message, env) {
  if (message?.chat?.type !== 'private' || typeof message.text !== 'string') return;
  const id = message.from?.id;
  if (!Number.isSafeInteger(id) || id !== message.chat.id || message.from.is_bot) return;

  const [commandToken, pageToken] = message.text.trim().split(/\s+/);
  const command = commandToken.split('@')[0];
  const ru = message.from.language_code?.toLowerCase().startsWith('ru');
  const reply = text => ({ chat_id: message.chat.id, text });
  const database = env.TELEGRAM_USERS;

  if (command === '/myid') {
    return reply(ru ? `Твой Telegram ID: ${id}` : `Your Telegram ID: ${id}`);
  }
  if (command === '/start' && database) {
    await recordTelegramUser(database, message.from);
  }
  if (command !== '/users' || String(id) !== env.TELEGRAM_ADMIN_ID) return;

  const unavailable = ru ? 'Список пока недоступен.' : 'The list is currently unavailable.';
  if (!database) return reply(unavailable);
  const page = pageToken === undefined ? 1 : Number(pageToken);
  if (!Number.isSafeInteger(page) || page < 1 || page > Math.floor(Number.MAX_SAFE_INTEGER / pageSize)) {
    return reply(ru ? 'Укажи номер страницы, например /users 2.' : 'Enter a page number, for example /users 2.');
  }
  const [, count, list] = await database.batch([
    database.prepare(schema),
    database.prepare('SELECT COUNT(*) AS total FROM telegram_bot_users'),
    database.prepare(`SELECT telegram_id, username, first_started FROM telegram_bot_users
      ORDER BY first_started DESC, telegram_id DESC LIMIT ? OFFSET ?`)
      .bind(pageSize, (page - 1) * pageSize)
  ]);
  const total = count.results[0].total;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const heading = ru ? `Всего пользователей: ${total}. Страница ${page} из ${pages}.` : `Total users: ${total}. Page ${page} of ${pages}.`;
  if (page > pages) return reply(ru ? `Такой страницы нет. Последняя: /users ${pages}` : `No such page. Last page: /users ${pages}`);
  const rows = list.results.map(user =>
    `${user.username ? '@' + user.username + ' · ' : ''}${user.telegram_id} · ${user.first_started.slice(0, 10)}`
  );
  if (page < pages) rows.push('', `/users ${page + 1}`);
  return reply([heading, ...rows].join('\n'));
}
