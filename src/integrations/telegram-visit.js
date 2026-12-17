import { telegram } from './telegram.js';

const preview = new URLSearchParams(location.search).get('onboarding-preview') === '1';

async function recordVisit(initData) {
  for (const delay of [0, 1000, 3000]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const response = await fetch('/api/mini-app-visit', {
      method: 'POST',
      body: initData,
      keepalive: true
    }).catch(() => null);
    if (response?.ok) return;
    if (response && response.status < 500 && response.status !== 429) {
      console.warn('Telegram visit was rejected', response.status);
      return;
    }
  }
  console.warn('Telegram visit could not be recorded');
}

if (telegram?.initData && !preview) {
  void recordVisit(telegram.initData);
}
