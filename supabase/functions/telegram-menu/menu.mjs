const defaultAppUrl = 'https://cmollcmoll.github.io/victoriantarot/';
const supportUrl = 'https://t.me/victoriantarotsupport?direct';
const copy = {
  ru: {
    prompt: 'Выберите, что хотите открыть.',
    daily: '🃏 Карта дня',
    spreads: '🔮 Расклады',
    about: 'ℹ️ О боте',
    support: '💬 Поддержка',
    description: '«Позднее викторианское Таро» — мини-приложение с авторской колодой. Откройте Карту дня или сделайте расклад на отношения или работу, чтобы взглянуть на ситуацию с разных сторон.',
    contact: 'Написать в поддержку'
  },
  en: {
    prompt: 'Choose what you’d like to open.',
    daily: '🃏 Card of the Day',
    spreads: '🔮 Spreads',
    about: 'ℹ️ About the bot',
    support: '💬 Support',
    description: 'The Late Victorian Tarot is a mini app featuring an original tarot deck. Draw your Card of the Day or try a relationship or work spread to look at a situation from a different angle.',
    contact: 'Contact support'
  }
};

export function replyTo(message, appUrl = defaultAppUrl) {
  if (message?.chat?.type !== 'private' || typeof message.text !== 'string') return;
  const text = message.text.trim();
  const command = text.split(/\s/, 1)[0].split('@', 1)[0];
  const labels = message.from?.language_code?.toLowerCase().startsWith('ru') ? copy.ru : copy.en;
  const chat_id = message.chat.id;

  if (/^\/start(?:@\w+)?\s+about$/.test(text)) {
    return { chat_id, text: labels.description };
  }
  if (command === '/start' || command === '/menu') {
    const spreadsUrl = new URL('?screen=spreads', appUrl).href;
    return {
      chat_id,
      text: labels.prompt,
      reply_markup: {
        inline_keyboard: [
          [{ text: labels.daily, web_app: { url: appUrl } }, { text: labels.spreads, web_app: { url: spreadsUrl } }],
          [{ text: labels.about, url: 'https://t.me/victoriantarotbot?start=about' }, { text: labels.support, url: supportUrl }]
        ]
      }
    };
  }
  if (command === '/about' || text === copy.ru.about || text === copy.en.about) {
    return { chat_id, text: labels.description };
  }
  if (command === '/support' || text === copy.ru.support || text === copy.en.support) {
    return { chat_id, text: `${labels.contact}\n${supportUrl}` };
  }
}
