import { onRequest } from '../functions/api/telegram-menu.js';

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/telegram-menu') {
      return onRequest({ request, env });
    }
    return env.ASSETS.fetch(request);
  }
};
