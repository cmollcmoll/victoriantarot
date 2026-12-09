// Minimal, privacy-conscious Amplitude HTTP API integration.
// Anonymous device ID only; never send Telegram IDs, names, questions, or reading text.
const API_KEY = '8037021b7fed9e27725c91f1942f12e7';
const ENDPOINT = 'https://api2.amplitude.com/2/httpapi';
const DEVICE_KEY = 'lvt.analytics.device.v1';
function anonymousDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = globalThis.crypto?.randomUUID?.() ?? `lvt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return `lvt-session-${Math.random().toString(36).slice(2)}`;
  }
}
const deviceId = anonymousDeviceId();
export function track(eventType, properties = {}) {
  const event = {
    device_id: deviceId,
    event_type: eventType,
    time: Date.now(),
    event_properties: properties,
    platform: 'Web',
    app_version: '0.3.0'
  };
  // Do not block the UI; analytics failure must not affect readings.
  fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ api_key: API_KEY, events: [event] }),
    keepalive: true
  }).catch(() => {});
}
