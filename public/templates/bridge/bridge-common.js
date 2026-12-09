/* Cybodude device bridge — iframe side (shared by PC, mobile and iPad templates).
 *
 * The integrated templates run inside sandboxed iframes (opaque origin). They never own
 * mission progress: they render what the parent game sends and report player intent back.
 *  - session token (sid) comes from the URL hash, never from a message
 *  - only messages from window.parent carrying the same sid are accepted
 *  - message types are checked against an allowlist; payloads are data only (never code)
 */
(function () {
  'use strict';
  const params = new URLSearchParams(location.hash.slice(1));
  const SID = params.get('sid') || '';
  const PARENT_ORIGIN = params.get('po') || '*';
  const INBOUND = new Set(['LOAD_DEVICE_PROFILE', 'SYNC_GAME_STATE', 'SYNC_PHONE', 'OPEN_APPLICATION', 'NEW_NOTIFICATION',
    'NEW_MESSAGE', 'INCOMING_CALL', 'ACCEPT_CALL', 'DECLINE_CALL', 'CALL_SCRIPT', 'ACTION_RESULT', 'SETTINGS', 'CLOSE_OVERLAYS']);
  const handlers = {};

  function send(type, payload) {
    try {
      window.parent.postMessage({ __cybodude: 1, sid: SID, type, payload: payload || {} }, PARENT_ORIGIN === 'null' ? '*' : PARENT_ORIGIN);
    } catch (e) { /* parent gone */ }
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window.parent) return;
    const m = e.data;
    if (!m || typeof m !== 'object' || m.__cybodude !== 1 || m.sid !== SID) return;
    if (typeof m.type !== 'string' || !INBOUND.has(m.type)) return;
    const h = handlers[m.type];
    if (h) { try { h(m.payload || {}); } catch (err) { console.error('[bridge]', m.type, err); } }
  });

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  window.CyBridge = {
    sid: SID,
    profile: params.get('profile') || '',
    on(type, fn) { handlers[type] = fn; },
    send,
    esc
  };
})();
