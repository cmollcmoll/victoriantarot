import { recordMiniAppVisit } from './mini-app-visit.js';
import { onRequest } from '../functions/api/telegram-menu.js';

export default {
  fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/api/mini-app-visit') return recordMiniAppVisit(request, env);
    if (pathname === '/api/telegram-menu') {
      return onRequest({ request, env });
    }
    return env.ASSETS.fetch(request);
  }
};
