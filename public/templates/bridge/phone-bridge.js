/* Cybodude ⇄ smartphone template bridge (mobile_ui_template + iPad UI Template).
 * The phone keeps its own look and app engine; its data (PHONE_DATA) is replaced by the
 * shared game state so mobile and iPad always show exactly the same messages, calls and notes.
 */
(function () {
  'use strict';
  const P = window.PhoneAPI, B = window.CyBridge;
  if (!P || !B) return;
  const S = P.State;
  const isIpad = !!document.querySelector('.phone.ipad');
  const dev = document.getElementById('virtualPhone');
  const body = document.getElementById('screenBody');
  window.__CY_PLAYER = 'Security Officer';
  let SETTINGS = { voice: false, reducedMotion: false };

  /* Proportional fit for the fixed-size phone frame (iPad template already has its own fit). */
  if (!isIpad) {
    const fit = () => {
      const z = Math.min(1, (window.innerWidth - 8) / 397, (window.innerHeight - 8) / 782);
      dev.style.zoom = String(Math.max(0.45, z));
      document.body.style.padding = z < 1 ? '4px' : '';
    };
    window.addEventListener('resize', fit); fit();
  }

  const vibrate = () => { if (SETTINGS.reducedMotion) return; dev.classList.remove('cy-vibrate'); void dev.offsetWidth; dev.classList.add('cy-vibrate'); setTimeout(() => dev.classList.remove('cy-vibrate'), 650); };
  const typing = () => { const a = document.activeElement; return a && body.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName); };
  let pendingRender = false;
  const safeRender = () => { if (typing()) { pendingRender = true; return; } pendingRender = false; P.render(); };
  document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !typing()) safeRender(); }, 0));

  /* ---------- shared phone state from the game ---------- */
  let REPLIES = { wa: {}, sms: {} }, lastNotesJson = '';
  B.on('SYNC_PHONE', (d) => {
    PHONE_DATA.messageThreads = d.sms || [];
    PHONE_DATA.whatsappChats = d.wa || [];
    PHONE_DATA.contacts = d.contacts || [];
    PHONE_DATA.notes = d.notes || [];
    PHONE_DATA.photos = (d.photos && d.photos.length) ? d.photos : [{ id: 'p0', url: PHOTO_FALLBACK }];
    PHONE_DATA.recents = d.recents || [];
    REPLIES = d.replies || { wa: {}, sms: {} };
    lastNotesJson = JSON.stringify(userNotes());
    const badges = d.badges || {};
    P.APPS.forEach(a => { a.badge = badges[a.id] || 0; });
    if (!incoming) safeRender(); else ensureOverlays();
  });
  B.on('SETTINGS', (s) => { SETTINGS = Object.assign(SETTINGS, s || {}); });
  B.on('NEW_NOTIFICATION', (n) => { vibrate(); P.showToast(`${n.icon || '🔔'} ${B.esc(n.title)}: ${B.esc(n.text).slice(0, 70)}`); });
  B.on('OPEN_APPLICATION', (o) => {
    if (incoming) return;
    S.activeApp = o.app || null;
    if (o.app === 'whatsapp') S.activeWaChatId = o.chatId || null;
    if (o.app === 'messages') S.activeThreadId = o.threadId || null;
    if (o.app === 'notes') S.activeNoteId = o.noteId || null;
    P.render();
  });

  /* ---------- read receipts, typed messages and notes go back to the game ---------- */
  let lastSeen = '';
  setInterval(() => {
    let key = '';
    if (S.activeApp === 'whatsapp') { const id = S.activeWaChatId || (isIpad && PHONE_DATA.whatsappChats[0] ? PHONE_DATA.whatsappChats[0].id : ''); if (id) key = 'wa:' + id; }
    else if (S.activeApp === 'messages') { const id = S.activeThreadId || (isIpad && PHONE_DATA.messageThreads[0] ? PHONE_DATA.messageThreads[0].id : ''); if (id) key = 'sms:' + id; }
    else if (S.activeApp === 'phone') key = 'calls:';
    if (key && key !== lastSeen) { const [kind, id] = key.split(':'); B.send('PHONE_READ', { kind, id }); }
    lastSeen = key;
    const nj = JSON.stringify(userNotes());
    if (nj !== lastNotesJson && !typing()) { lastNotesJson = nj; B.send('NOTES_UPDATE', { notes: userNotes() }); }
    trackCall();
  }, 300);
  function userNotes() { return (PHONE_DATA.notes || []).filter(n => !String(n.id).startsWith('m-')).map(n => ({ id: String(n.id), title: String(n.title || ''), body: String(n.body || ''), date: String(n.date || '') })); }
  function currentChat(kind) {
    if (kind === 'wa') return S.activeWaChatId || (isIpad && PHONE_DATA.whatsappChats[0] ? PHONE_DATA.whatsappChats[0].id : null);
    return S.activeThreadId || (isIpad && PHONE_DATA.messageThreads[0] ? PHONE_DATA.messageThreads[0].id : null);
  }
  function captureSend(kind) {
    const inp = document.getElementById(kind === 'wa' ? 'waInput' : 'msgInput');
    const id = currentChat(kind);
    if (inp && id && inp.value.trim()) B.send('PHONE_TEXT', { kind, id, text: inp.value.trim().slice(0, 300) });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#waSend')) captureSend('wa');
    if (e.target.closest('#msgSend')) captureSend('sms');
    const chip = e.target.closest('[data-cy-reply]');
    if (chip) { const [kind, id, rid] = chip.dataset.cyReply.split('|'); B.send('PHONE_REPLY', { kind, id, replyId: rid }); chip.parentElement.remove(); }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'waInput') captureSend('wa');
    if (e.target.id === 'msgInput') captureSend('sms');
  }, true);

  /* ---------- reply suggestions inside the existing chat views ---------- */
  function ensureChips() {
    ['wa', 'sms'].forEach(kind => {
      const box = document.getElementById(kind === 'wa' ? 'waBox' : 'chatBox');
      if (!box || (kind === 'wa' && S.activeApp !== 'whatsapp') || (kind === 'sms' && S.activeApp !== 'messages')) return;
      const id = currentChat(kind), list = (REPLIES[kind] || {})[id];
      const bar = box.parentElement.querySelector('.chat-input-bar');
      const existing = box.parentElement.querySelector('.cy-chips');
      if (existing && existing.dataset.for === id + JSON.stringify(list || [])) return;
      if (existing) existing.remove();
      if (!list || !list.length || !bar) return;
      const div = document.createElement('div'); div.className = 'cy-chips'; div.dataset.for = id + JSON.stringify(list);
      div.innerHTML = list.map(r => `<button class="cy-chip-btn ${kind === 'sms' ? 'sms' : ''}" data-cy-reply="${kind}|${B.esc(id)}|${B.esc(r.id)}">${B.esc(r.label)}</button>`).join('');
      bar.parentElement.insertBefore(div, bar);
      box.scrollTop = box.scrollHeight;
    });
  }

  /* ---------- incoming calls in the template's call design ---------- */
  let incoming = null, callInfo = null, script = null;
  function renderIncoming() {
    body.innerHTML = `<div class="active-call-view cy-incoming" id="cyIncoming">
      <div><div class="call-avatar-big">${B.esc(incoming.avatar || '👤')}</div><div class="call-contact-name">${B.esc(incoming.name)}</div>
      <div class="call-contact-number">${B.esc(incoming.number)}</div><div class="cy-ring">Incoming call…</div></div>
      <div></div>
      <div class="cy-call-row"><button class="cy-call-btn decline" id="cyDecline"><span>📵</span>Decline</button><button class="cy-call-btn accept" id="cyAccept"><span>📞</span>Accept</button></div></div>`;
    document.getElementById('cyAccept').onclick = acceptCall;
    document.getElementById('cyDecline').onclick = declineCall;
  }
  function acceptCall() {
    if (!incoming) return;
    const c = incoming; incoming = null;
    callInfo = { id: c.callId, fromIncoming: true, done: false };
    B.send('CALL_ANSWERED', { callId: c.callId });
    P.startCall(B.esc(c.name), B.esc(c.number));
  }
  function declineCall() {
    if (!incoming) return;
    const c = incoming; incoming = null;
    B.send('CALL_DECLINED', { callId: c.callId });
    P.render();
  }
  B.on('INCOMING_CALL', (c) => { incoming = c; S.activeApp = null; S.isLocked = false; vibrate(); renderIncoming(); });
  B.on('ACCEPT_CALL', acceptCall);
  B.on('DECLINE_CALL', declineCall);
  B.on('CALL_SCRIPT', (s) => { script = { id: s.callId, lines: s.lines || [], i: -1, timer: null }; if (callInfo) callInfo.id = s.callId; nextLine(); });

  /* Male / female character voices: same matching rules as src/services/voice.ts */
  const FEMALE = /female|woman|zira|aria|jenny|sonia|libby|hazel|susan|samantha|karen|moira|tessa|victoria|fiona|serena|allison|ava|kate|catherine|natasha|clara|emma|michelle|heera|neerja|google uk english female|google us english/i;
  const MALE = /male|man|david|mark|guy|ryan|george|daniel|alex|fred|oliver|thomas|james|arthur|aaron|tom|rishi|ravi|prabhat|christopher|eric|roger|brian|william|google uk english male/i;
  function speakLine(l) {
    try {
      const p = l.voice || { g: 'female', s: 0, p: 1, r: 1 };
      const fem = p.g === 'female';
      const all = speechSynthesis.getVoices(), en = all.filter(v => /^en/i.test(v.lang)), pool = en.length ? en : all;
      const want = pool.filter(v => fem ? FEMALE.test(v.name) && !/male/i.test(v.name) : MALE.test(v.name) && !/female/i.test(v.name));
      const list = (want.length ? want : pool).sort((a, b) => Number(b.localService) - Number(a.localService));
      const v = list.length ? list[(p.s || 0) % list.length] : null;
      const u = new SpeechSynthesisUtterance(String(l.text));
      if (v) { u.voice = v; u.lang = v.lang; }
      const matched = !!v && (fem ? FEMALE.test(v.name) : MALE.test(v.name));
      u.pitch = matched ? +p.p || 1 : fem ? Math.min(2, (+p.p || 1) * 1.35) : Math.max(0.1, (+p.p || 1) * 0.7);
      u.rate = +p.r || 1;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) {}
  }
  function nextLine() {
    if (!script) return;
    script.i++;
    const l = script.lines[script.i];
    const box = document.querySelector('.cy-captions');
    if (!l) {
      if (callInfo) callInfo.done = true;
      script.timer = setTimeout(() => { const b = document.getElementById('endCallBtn'); if (b && S.activeCall) b.click(); }, 1800);
      return;
    }
    if (box) box.innerHTML = `<b>${B.esc(l.who)}</b>${B.esc(l.text)}`;
    if (SETTINGS.voice && 'speechSynthesis' in window) speakLine(l);
    script.timer = setTimeout(nextLine, Math.max(2600, l.text.length * 55));
  }
  function ensureCaptions() {
    const v = document.querySelector('.active-call-view:not(.cy-incoming)');
    if (v && script && !v.querySelector('.cy-captions')) {
      const div = document.createElement('div'); div.className = 'cy-captions'; div.setAttribute('aria-live', 'polite');
      const l = script.lines[script.i]; div.innerHTML = l ? `<b>${B.esc(l.who)}</b>${B.esc(l.text)}` : '<b>Call</b>Connected.';
      v.children[0].appendChild(div);
    }
  }
  let wasInCall = false;
  function trackCall() {
    const inCall = !!S.activeCall;
    if (inCall && !wasInCall) {
      if (!callInfo) { callInfo = { id: '', fromIncoming: false, done: false }; B.send('CALL_STARTED', { name: String(S.activeCall.name || '').slice(0, 60) }); }
    }
    if (!inCall && wasInCall) {
      B.send('CALL_ENDED', { callId: callInfo ? callInfo.id : '', completed: !!(callInfo && callInfo.done), seconds: 0 });
      if (script && script.timer) clearTimeout(script.timer);
      if ('speechSynthesis' in window) try { speechSynthesis.cancel(); } catch (e) {}
      script = null; callInfo = null;
    }
    wasInCall = inCall;
  }

  function ensureOverlays() {
    if (incoming && !document.getElementById('cyIncoming')) renderIncoming();
    ensureCaptions(); ensureChips();
  }
  new MutationObserver(ensureOverlays).observe(body, { childList: true, subtree: true });

  B.send('DEVICE_READY', { kind: 'phone', variant: isIpad ? 'ipad' : 'mobile' });
})();
