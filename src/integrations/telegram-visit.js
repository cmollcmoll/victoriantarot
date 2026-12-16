import { telegram } from './telegram.js';

const preview = new URLSearchParams(location.search).get('onboarding-preview') === '1';
if (telegram?.initData && !preview) {
  fetch('api/mini-app-visit', {
    method: 'POST',
    body: telegram.initData,
    keepalive: true
  }).catch(() => {});
}
