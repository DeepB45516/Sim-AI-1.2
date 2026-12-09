/* Cybodude ⇄ PC Desktop template bridge.
 * Extends the supplied PC template (window.PC exposed by the integration patch) with:
 *  - per-computer profiles (file system, user, installed apps, intranet pages)
 *  - mission applications registered in the template's own APPS registry
 *  - evidence collection inside existing Notepad / Photos / Browser windows
 * All mission logic lives in the parent game; this file only renders view models and
 * sends player intent (DEFENSE_ACTION, EVIDENCE_COLLECTED, …) back for validation.
 */
(function () {
  'use strict';
  const PC = window.PC, B = window.CyBridge;
  if (!PC || !B) return;
  const { APPS, ic, esc } = PC;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- extra line icons in the template sprite ---------- */
  const defs = $('svg defs');
  if (defs) defs.insertAdjacentHTML('beforeend', `
<symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/></symbol>
<symbol id="i-net" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="5" rx="1.5"/><rect x="3" y="16" width="6" height="5" rx="1.5"/><rect x="15" y="16" width="6" height="5" rx="1.5"/><path d="M12 8v4M6 16v-4h12v4"/></symbol>
<symbol id="i-list" viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></symbol>
<symbol id="i-toggle" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3"/></symbol>
<symbol id="i-db" viewBox="0 0 24 24"><ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/></symbol>
<symbol id="i-upd" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/><path d="M12 8v5l3 2"/></symbol>
<symbol id="i-clip" viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 14v7"/></symbol>`);

  /* ---------- app tiles in the template's own icon style (T/W2 helpers) ---------- */
  const art = (k, a, b, body) => PC.W2(PC.T(k, a, b) + body);
  Object.assign(PC.ART2, {
    shield: art('cy1', '#14b8a6', '#0f766e', '<path d="M24 9l12 4.5v9c0 7.5-5.2 12.3-12 14-6.8-1.7-12-6.5-12-14v-9z" fill="#fff"/><path d="M18.5 24l4 4 7.5-8" fill="none" stroke="#0f766e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
    net: art('cy2', '#6366f1', '#3730a3', '<rect x="19" y="9" width="10" height="8" rx="2" fill="#fff"/><rect x="9" y="31" width="10" height="8" rx="2" fill="#fff"/><rect x="29" y="31" width="10" height="8" rx="2" fill="#fff"/><path d="M24 17v7M14 31v-7h20v7" stroke="#fff" stroke-width="2.4" fill="none"/>'),
    list: art('cy3', '#0ea5e9', '#0369a1', '<rect x="11" y="10" width="26" height="28" rx="3" fill="#fff"/><path d="M16 17h16M16 23h16M16 29h10" stroke="#0369a1" stroke-width="2.4" stroke-linecap="round"/>'),
    toggle: art('cy4', '#f43f5e', '#9f1239', '<rect x="9" y="13" width="30" height="10" rx="5" fill="#fff" opacity=".9"/><circle cx="32" cy="18" r="3.6" fill="#9f1239"/><rect x="9" y="27" width="30" height="10" rx="5" fill="#fff" opacity=".55"/><circle cx="16" cy="32" r="3.6" fill="#9f1239"/>'),
    db: art('cy5', '#22c55e', '#15803d', '<ellipse cx="24" cy="14" rx="11" ry="4" fill="#fff"/><path d="M13 14v18c0 2.2 4.9 4 11 4s11-1.8 11-4V14c0 2.2-4.9 4-11 4s-11-1.8-11-4z" fill="#fff" opacity=".85"/><path d="M13 23c0 2.2 4.9 4 11 4s11-1.8 11-4" stroke="#15803d" stroke-width="2" fill="none"/>'),
    upd: art('cy6', '#f59e0b', '#b45309', '<circle cx="24" cy="24" r="13" fill="#fff"/><path d="M24 16v9l6 3" stroke="#b45309" stroke-width="3" fill="none" stroke-linecap="round"/>'),
    clip: art('cy7', '#a855f7', '#6b21a8', '<rect x="13" y="10" width="22" height="29" rx="3" fill="#fff"/><rect x="19" y="8" width="10" height="5" rx="2" fill="#e9d5ff"/><path d="M18 21h12M18 26h12M18 31h7" stroke="#6b21a8" stroke-width="2.4" stroke-linecap="round"/>')
  });

  const MISSION_APPS = {
    security: { name: 'Security Centre', icon: 'shield', w: 820, h: 560, d: 1, single: 1, init: securityApp },
    netmon: { name: 'Network Monitor', icon: 'net', w: 980, h: 600, d: 1, single: 1, init: netmonApp },
    access: { name: 'Access Records', icon: 'list', w: 940, h: 560, d: 1, single: 1, init: accessApp },
    controls: { name: 'Security Controls', icon: 'toggle', w: 860, h: 600, d: 1, single: 1, init: controlsApp },
    backup: { name: 'Backup Manager', icon: 'db', w: 800, h: 500, d: 1, single: 1, init: backupApp },
    updates: { name: 'Software Update Manager', icon: 'upd', w: 900, h: 580, d: 1, single: 1, init: updatesApp },
    report: { name: 'Incident Report', icon: 'clip', w: 860, h: 620, d: 1, single: 1, init: reportApp }
  };

  let PROFILE = null, VM = null, applyingFS = false;
  const redraws = new Set();
  const collected = () => new Set((VM && VM.collected) || []);
  const onSync = (w, f) => { redraws.add(f); w.cleanup.push(() => redraws.delete(f)); };
  const keepScroll = (el, f) => { const s = $$('.cy-scroll,.list,.cy-net-map,.cy-net-side', el).map(x => x.scrollTop); f(); $$('.cy-scroll,.list,.cy-net-map,.cy-net-side', el).forEach((x, i) => { if (s[i] != null) x.scrollTop = s[i]; }); };
  const chip = (tone, label) => `<span class="cy-chip ${esc(tone || 'neutral')}">${esc(label)}</span>`;
  const btn = (b) => `<button class="btn ${b.primary ? 'pri' : 'line'}" data-cy-act="${esc(b.action)}" data-cy-target="${esc(b.target || '')}" data-cy-confirm="${esc(b.confirm || '')}" ${b.disabled ? 'disabled' : ''}>${esc(b.label)}</button>`;
  const btns = (list) => list && list.length ? `<div class="cy-btns">${list.map(btn).join('')}</div>` : '';
  const empty = (t) => `<div class="cy-empty">${ic('shield')}<div>${esc(t)}</div></div>`;

  /* ---------- delegated handlers ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-cy-act]');
    if (a && !a.disabled) {
      const go = () => B.send('DEFENSE_ACTION', { action: a.dataset.cyAct, target: a.dataset.cyTarget || '' });
      if (a.dataset.cyConfirm) PC.dialog({ title: 'Confirm action', msg: a.dataset.cyConfirm, input: false, ok: 'Proceed' }, go); else go();
      return;
    }
    const c = e.target.closest('[data-cy-collect]');
    if (c && !c.classList.contains('done')) {
      B.send('EVIDENCE_COLLECTED', { evidenceId: c.dataset.cyCollect });
      c.classList.add('cy-pop'); setTimeout(() => c.classList.remove('cy-pop'), 500);
    }
    const o = e.target.closest('[data-cy-open]');
    if (o) PC.openApp(o.dataset.cyOpen);
  });
  const collectBtn = (id, small) => {
    const done = collected().has(id);
    return `<button class="btn ${small ? '' : 'line'} cy-collect ${done ? 'done' : ''}" data-cy-collect="${esc(id)}" title="Add to evidence inventory">${ic('pin')}${done ? 'Collected' : 'Collect evidence'}</button>`;
  };
  function refreshCollectButtons() {
    const have = collected();
    $$('[data-cy-collect]').forEach(b => {
      const done = have.has(b.dataset.cyCollect);
      b.classList.toggle('done', done);
      b.innerHTML = `${ic('pin')}${done ? 'Collected' : 'Collect evidence'}`;
    });
  }

  /* ---------- profile loading ---------- */
  B.on('LOAD_DEVICE_PROFILE', (p) => {
    const reload = !!p.keepWindows && PROFILE && PROFILE.id === p.id;
    PROFILE = p;
    applyingFS = true;
    if (!reload) PC.closeAll();
    PC.setFS(p.fs, p.bin);
    applyingFS = false;
    if (reload) return; // file system refreshed by the game (e.g. a backup restore): keep the player's windows
    // Mission applications for this computer, in the existing registry.
    Object.keys(MISSION_APPS).forEach(k => { delete APPS[k]; });
    (p.apps || []).forEach(k => { if (MISSION_APPS[k]) APPS[k] = Object.assign({ g: '' }, MISSION_APPS[k]); });
    PC.PINNED.length = 0;
    ['files', 'browser', 'notepad'].concat((p.apps || []).filter(k => MISSION_APPS[k]).slice(0, 4)).concat(['settings']).forEach(k => PC.PINNED.push(k));
    APPS.browser.init = intranetBrowser;
    const u = $('.sfoot .user'); if (u) u.innerHTML = `<span class="av">${esc((p.user || 'U')[0].toUpperCase())}</span><span>${esc(p.user)}<small style="display:block;color:var(--muted);font-size:11px;font-weight:400">${esc(p.name)}</small></span>`;
    document.title = p.name;
    PC.renderIcons(); PC.renderTaskbar();
    setTimeout(() => PC.notify(p.name, `Signed in as ${p.user}. ${p.greeting || ''}`), 700);
    if (p.openApp) setTimeout(() => PC.openApp(p.openApp), 300);
  });

  B.on('SYNC_GAME_STATE', (vm) => { VM = vm; redraws.forEach(f => { try { f(); } catch (e) { console.error(e); } }); refreshCollectButtons(); });
  B.on('ACTION_RESULT', (r) => { PC.notify(r.title || 'Security action', r.message || ''); });
  B.on('OPEN_APPLICATION', (p) => { if (APPS[p.app]) PC.openApp(p.app); });
  B.on('CLOSE_OVERLAYS', () => { $$('.panel').forEach(x => x.classList.remove('open')); });

  let fsTimer = null;
  PC.onFS(() => {
    if (applyingFS || !PROFILE) return;
    clearTimeout(fsTimer);
    fsTimer = setTimeout(() => { const s = PC.getFS(); B.send('FS_CHANGED', { fs: s.fs, bin: s.bin }); }, 350);
  });

  /* ---------- existing Notepad + Photos: contextual evidence collection ---------- */
  const fileEvidence = (path) => PROFILE && PROFILE.fileEvidence ? PROFILE.fileEvidence[path.join('/')] : null;
  const origNotepad = APPS.notepad.init;
  APPS.notepad.init = function (w, o) {
    origNotepad(w, o);
    if (!o || !o.path) return;
    B.send('FILE_OPENED', { path: o.path.join('/') });
    const id = fileEvidence(o.path);
    const sp = $('.bar .sp', w.body);
    if (id && sp) sp.insertAdjacentHTML('beforebegin', collectBtn(id));
  };
  const origPhotos = APPS.photos.init;
  APPS.photos.init = function (w, o) {
    origPhotos(w, o);
    const decorate = () => {
      const bar = $('.bar', w.body), nameEl = bar && bar.querySelector('span[style*="font-weight:600"]');
      if (!bar || !nameEl || $('[data-cy-collect]', bar)) return;
      const id = fileEvidence(['Pictures', nameEl.textContent]);
      if (id) { B.send('FILE_OPENED', { path: 'Pictures/' + nameEl.textContent }); $('.sp', bar).insertAdjacentHTML('afterend', collectBtn(id)); }
    };
    const mo = new MutationObserver(decorate); mo.observe(w.body, { childList: true, subtree: true });
    w.cleanup.push(() => mo.disconnect()); decorate();
  };

  /* ---------- Browser: same chrome, local fictional intranet only ---------- */
  function intranetBrowser(w) {
    const el = w.body;
    el.innerHTML = `<div class="app"><div class="bar"><button class="btn ic" data-a="home" aria-label="Home">${ic('home')}</button><button class="btn ic" data-a="reload" aria-label="Reload">${ic('refresh')}</button><label class="field" style="flex:1">${ic('search')}<input placeholder="Enter an intranet address" data-url></label><button class="btn ic" data-a="ext" title="External browsing is disabled on this network" aria-label="Open in new tab" disabled>${ic('ext')}</button></div><div class="page" style="flex:1;display:flex;flex-direction:column;min-height:0"></div></div>`;
    const page = $('.page', el), inp = $('[data-url]', el); let cur = '';
    const pages = () => (PROFILE && PROFILE.pages) || {};
    function home() {
      cur = ''; inp.value = '';
      const list = Object.entries(pages());
      page.innerHTML = `<div class="home"><h2>Nexus Intranet</h2><div class="tiles">${list.map(([u, p]) => `<button class="tile" data-go="${esc(u)}">${PC.tile({ icon: 'globe' }, 'md')}<span>${esc(p.short || p.title)}</span></button>`).join('')}</div><small style="color:var(--muted);max-width:380px">This workstation is restricted to Nexus internal sites. External browsing is disabled during an active incident.</small></div>`;
      w.setTitle('Browser');
    }
    function go(u) {
      u = (u || '').trim().replace(/^https?:\/\//i, '').replace(/\/$/, '').toLowerCase(); if (!u) return;
      const p = pages()[u]; cur = u; inp.value = 'https://' + u;
      if (!p) {
        page.innerHTML = `<div class="home"><h2>Site not reachable</h2><p style="color:var(--muted);max-width:420px">“${esc(u)}” is outside the Nexus intranet. This training network only allows internal, simulated sites.</p></div>`;
        w.setTitle('Site not reachable'); return;
      }
      page.innerHTML = `<div class="cy-page"><div class="site-h">${ic('globe')}<span>${esc(p.site || 'Nexus Intranet')}<small> · ${esc(u)}</small></span></div><article>${p.html}</article>${p.evidenceId ? `<div class="collect-bar">${collectBtn(p.evidenceId)}</div>` : ''}</div>`;
      w.setTitle(p.title + ' – Browser');
      B.send('FILE_OPENED', { path: 'web/' + u });
    }
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(inp.value); });
    el.addEventListener('click', e => {
      const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go);
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'home') home(); if (a.dataset.a === 'reload' && cur) go(cur);
    });
    if (PROFILE && PROFILE.homeUrl) go(PROFILE.homeUrl); else home();
  }

  /* ---------- Settings → Accounts & security tab ---------- */
  PC.accountTab = () => {
    const acc = (VM && VM.accounts) || [];
    return `<div><h3>Signed-in account</h3><div class="card"><div class="kv"><span>User</span><b>${esc(PROFILE ? PROFILE.user : 'Local user')}</b><span>Computer</span><b>${esc(PROFILE ? PROFILE.name : 'PC')}</b><span>Role</span><b>${esc(PROFILE ? PROFILE.role || '' : '')}</b></div></div></div>
    <div><h3>Organization accounts</h3><div class="card">${acc.length ? acc.map(a => `<div class="tog"><span><b style="font-weight:600">${esc(a.name)}</b><small style="display:block;color:var(--muted)">${esc(a.user)} · MFA: ${esc(a.mfa)}</small></span>${chip(a.tone, a.status)}</div>`).join('') : '<span style="color:var(--muted)">No managed accounts on this computer.</span>'}
    ${APPS.controls ? `<button class="btn pri" data-cy-open="controls" style="align-self:flex-start">${ic('shield')}Open Security Controls</button>` : ''}</div></div>`;
  };

  /* ================= Mission applications ================= */
  function frame(w, bar, body, status) {
    w.body.innerHTML = `<div class="app">${bar ? `<div class="bar">${bar}</div>` : ''}${body}${status ? `<div class="status">${status}</div>` : ''}</div>`;
  }
  const noVM = (w) => frame(w, '', empty('Connecting to the Nexus security platform…'), '');

  /* Security Centre */
  function securityApp(w) {
    const draw = () => keepScroll(w.body, () => {
      if (!VM) return noVM(w);
      const m = VM.mission, h = VM.health;
      const meter = (label, v, txt) => `<div class="cy-meter"><span>${label}</span><i><b style="width:${Math.max(2, v)}%"></b></i><span style="text-align:right">${v}% · ${esc(txt)}</span></div>`;
      frame(w, `<b style="padding:0 6px">${ic('shield')}</b><span style="font-weight:600">Nexus Security Centre</span><span class="sp"></span><button class="btn line" data-cy-open="netmon">${ic('net')}Network</button><button class="btn line" data-cy-open="report">${ic('clip')}Report</button>`,
        `<div class="cy-scroll"><div class="cy-pad">
          <div class="card"><div class="cy-item-h"><div><div class="cy-sub">Current incident</div><div class="cy-h">${esc(m.title)}</div></div>${chip(m.tone, m.statusLabel)}</div>
          <div class="kv"><span>Objective</span><b>${esc(m.objective)}</b><span>Computer</span><b>${esc(PROFILE ? PROFILE.name : '')}</b></div></div>
          <div class="card"><div class="cy-h">Organization health</div>${meter('Security', h.security, h.securityLabel)}${meter('Availability', h.availability, h.availabilityLabel)}${meter('Employee trust', h.trust, h.trustLabel)}</div>
          <div><div class="cy-h" style="margin-bottom:8px">Security alerts</div>${(VM.alerts || []).length ? VM.alerts.map(a => `<div class="cy-alert" style="margin-bottom:6px">${chip(a.sev, a.sevLabel)}<div><b style="font-weight:600">${esc(a.text)}</b><small>${esc(a.time)} · ${esc(a.source || '')}</small></div></div>`).join('') : empty('No active alerts.')}</div>
          <div><div class="cy-h" style="margin-bottom:8px">Device status</div><div class="cy-grid2">${(VM.devices || []).filter(d => d.showInCentre).map(d => `<div class="cy-item"><div class="cy-item-h"><b>${esc(d.name)}</b>${chip(d.status, d.statusLabel)}</div><p>${esc(d.role)}</p></div>`).join('')}</div></div>
        </div></div>`, `<span>${(VM.alerts || []).length} alert(s)</span><span>Status colours always include a text label</span>`);
    });
    onSync(w, draw); draw();
  }

  /* Network Monitor */
  function netmonApp(w) {
    let sel = null;
    const COL = { normal: '#16a34a', compromised: '#dc2626', suspicious: '#ea580c', offline: '#6b7280', isolated: '#2563eb', protected: '#2563eb' };
    const draw = () => keepScroll(w.body, () => {
      if (!VM) return noVM(w);
      const D = VM.devices || [], byId = Object.fromEntries(D.map(d => [d.id, d]));
      const P = d => [d.x * 10, d.y * 5.6];
      const lines = (VM.links || []).map(l => { const a = byId[l.a], b = byId[l.b]; if (!a || !b) return ''; const [x1, y1] = P(a), [x2, y2] = P(b);
        return `<path class="cy-link ${esc(l.state)}" d="M${x1} ${y1}L${x2} ${y2}"/>${l.label ? `<text x="${(x1 + x2) / 2 + 8}" y="${(y1 + y2) / 2 - 6}" style="font:600 12px Segoe UI,sans-serif;fill:${l.state === 'bad' ? '#dc2626' : l.state === 'blocked' ? '#2563eb' : 'var(--muted)'}">${esc(l.label)}</text>` : ''}`; }).join('');
      const nodes = D.map(d => { const [x, y] = P(d), c = COL[d.status] || '#64748b';
        return `<g class="cy-node ${sel === d.id ? 'sel' : ''}" data-node="${esc(d.id)}" tabindex="0" role="button" aria-label="${esc(d.name)}: ${esc(d.statusLabel)}"><rect class="box" x="${x - 82}" y="${y - 30}" width="164" height="60" rx="12" stroke="${c}" ${d.status === 'isolated' || d.status === 'offline' ? 'stroke-dasharray="7 5"' : ''}/><rect x="${x - 82}" y="${y - 30}" width="8" height="60" rx="4" fill="${c}"/><text x="${x - 66}" y="${y - 6}">${esc(d.short || d.name)}</text><text class="st" x="${x - 66}" y="${y + 16}" fill="${c}" style="fill:${c}">● ${esc(d.statusLabel)}</text></g>`; }).join('');
      const s = byId[sel];
      frame(w, `<span style="font-weight:600;padding:0 6px">Nexus network</span><span class="sp"></span><span class="cy-sub" style="padding-right:8px">Select a device to inspect it</span>`,
        `<div class="cy-net"><div class="cy-net-map"><svg viewBox="0 0 1000 560" role="img" aria-label="Network diagram">${lines}${nodes}</svg></div>
         <div class="cy-net-side">${s ? `<div><div class="cy-sub">${esc(s.kind || 'Device')}</div><div class="cy-h">${esc(s.name)}</div></div>${chip(s.status, s.statusLabel)}<p class="cy-sub">${esc(s.role)}</p>
           <div class="kv" style="grid-template-columns:90px 1fr">${(s.details || []).map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div>
           ${(s.conns || []).length ? `<div><div class="cy-sub" style="margin-bottom:4px">Connections</div>${s.conns.map(c => `<div class="cy-alert" style="margin-bottom:6px;padding:7px 9px">${chip(c.tone, c.state)}<div style="min-width:0"><b style="font-weight:600;word-break:break-all">${esc(c.label)}</b>${btns(c.buttons)}</div></div>`).join('')}</div>` : ''}
           ${btns(s.actions)}` : `<div class="cy-h">Device inspector</div><p class="cy-sub">Choose a device on the diagram to see its status, connections and available containment actions.</p>`}</div></div>
         <div class="cy-legend">${chip('normal', 'Normal')}${chip('suspicious', 'Suspicious')}${chip('compromised', 'Compromised')}${chip('isolated', 'Isolated / protected')}${chip('offline', 'Offline')}</div>`,
        `<span>${D.length} devices</span><span>${D.filter(d => d.status === 'compromised').length} compromised · ${D.filter(d => d.status === 'isolated').length} isolated</span>`);
    });
    w.body.addEventListener('click', e => { const n = e.target.closest('[data-node]'); if (n) { sel = n.dataset.node; draw(); B.send('FILE_OPENED', { path: 'netmon/' + sel }); } });
    w.body.addEventListener('keydown', e => { const n = e.target.closest('[data-node]'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = n.dataset.node; draw(); } });
    onSync(w, draw); draw();
  }

  /* Access Records */
  function accessApp(w) {
    let q = '', only = 'all';
    const draw = () => keepScroll(w.body, () => {
      if (!VM) return noVM(w);
      const have = collected();
      const R = (VM.records || []).filter(r => (only === 'all' || (only === 'flag' ? r.tone !== 'good' : r.user === only)) && (!q || [r.time, r.user, r.device, r.activity, r.source, r.status].join(' ').toLowerCase().includes(q)));
      const users = [...new Set((VM.records || []).map(r => r.user))];
      frame(w, `<label class="field" style="width:220px">${ic('search')}<input placeholder="Filter records" data-q value="${esc(q)}"></label><span class="vr"></span><div class="seg" role="group" aria-label="Quick filters"><button data-only="all" class="${only === 'all' ? 'on' : ''}">All</button><button data-only="flag" class="${only === 'flag' ? 'on' : ''}">Unusual / failed</button></div><select data-user class="inp" style="padding:5px 8px" aria-label="Filter by user"><option value="">Any user</option>${users.map(u => `<option ${only === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>`,
        `<div class="cy-scroll">${R.length ? `<table class="cy-table"><thead><tr><th>Time</th><th>User account</th><th>Device</th><th>Activity</th><th>Source</th><th>Status</th><th></th></tr></thead><tbody>${R.map(r => `<tr><td class="mono">${esc(r.time)}</td><td>${esc(r.user)}</td><td>${esc(r.device)}</td><td>${esc(r.activity)}</td><td class="mono">${esc(r.source)}</td><td>${chip(r.tone, r.status)}</td><td>${have.has(r.id) ? '<span class="cy-collected">✓ Collected</span>' : `<button class="btn line cy-collect" data-cy-collect="${esc(r.id)}">${ic('pin')}Collect</button>`}</td></tr>`).join('')}</tbody></table>` : empty('No records match this filter.')}</div>`,
        `<span>${R.length} of ${(VM.records || []).length} records</span><span>Collect only the records that support your findings</span>`);
      const qi = $('[data-q]', w.body); if (qi && w.__focusQ) { qi.focus(); qi.setSelectionRange(q.length, q.length); }
    });
    w.body.addEventListener('input', e => { if (e.target.matches('[data-q]')) { q = e.target.value.toLowerCase(); w.__focusQ = true; draw(); } });
    w.body.addEventListener('change', e => { if (e.target.matches('[data-user]')) { only = e.target.value || 'all'; w.__focusQ = false; draw(); } });
    w.body.addEventListener('click', e => { const b = e.target.closest('[data-only]'); if (b) { only = b.dataset.only; w.__focusQ = false; draw(); } });
    onSync(w, draw); draw();
  }

  /* Security Controls */
  function controlsApp(w) {
    const draw = () => keepScroll(w.body, () => {
      if (!VM) return noVM(w);
      const G = VM.controls || [];
      frame(w, `<span style="font-weight:600;padding:0 6px">${ic('toggle')} Security Controls</span><span class="sp"></span><span class="cy-sub" style="padding-right:8px">Every change is logged and affects live systems</span>`,
        `<div class="cy-scroll"><div class="cy-pad">${G.length ? G.map(g => `<div><div class="cy-h">${esc(g.group)}</div>${g.desc ? `<p class="cy-sub" style="margin-bottom:8px">${esc(g.desc)}</p>` : ''}<div class="cy-grid2">${g.items.map(it => `<div class="cy-item"><div class="cy-item-h"><b>${esc(it.title)}</b>${it.state ? chip(it.tone, it.state) : ''}</div>${it.desc ? `<p>${esc(it.desc)}</p>` : ''}${btns(it.buttons)}</div>`).join('')}</div></div>`).join('') : empty('No controls are available for the current incident.')}</div></div>`,
        `<span>${PROFILE ? esc(PROFILE.user) : ''}</span><span>Actions require a reason in the incident report</span>`);
    });
    onSync(w, draw); draw();
  }

  /* Backup Manager */
  function backupApp(w) {
    const draw = () => keepScroll(w.body, () => {
      if (!VM) return noVM(w);
      const L = VM.backups || [];
      frame(w, `<span style="font-weight:600;padding:0 6px">${ic('db')} Backup Manager</span><span class="sp"></span><span class="cy-sub" style="padding-right:8px">BKP-VAULT-01 · offline copy</span>`,
        `<div class="cy-scroll">${L.length ? `<table class="cy-table"><thead><tr><th>Backup</th><th>Created</th><th>Source</th><th>Size</th><th>Integrity</th><th>Actions</th></tr></thead><tbody>${L.map(b => `<tr><td><b style="font-weight:600">${esc(b.label)}</b>${b.note ? `<div class="cy-sub">${esc(b.note)}</div>` : ''}</td><td class="mono">${esc(b.time)}</td><td>${esc(b.source)}</td><td>${esc(b.size)}</td><td>${chip(b.tone, b.status)}</td><td>${btns(b.buttons)}</td></tr>`).join('')}</tbody></table>` : empty('No backup catalogue for this incident.')}</div>`,
        `<span>${L.length} backup sets</span><span>Verify integrity before restoring</span>`);
    });
    onSync(w, draw); draw();
  }

  /* Software Update Manager */
  function updatesApp(w) {
    let tab = 'installed';
    const draw = () => keepScroll(w.body, () => {
      if (!VM) return noVM(w);
      const S = VM.software || { installed: [], history: [], notices: [], packages: [] };
      const T = { installed: 'Installed software', packages: 'Available updates', history: 'Update history', notices: 'Vendor security notices' };
      let body = '';
      if (tab === 'installed') body = S.installed.length ? `<table class="cy-table"><thead><tr><th>Software</th><th>Version</th><th>System</th><th>Status</th><th>Verification</th><th>Actions</th></tr></thead><tbody>${S.installed.map(s => `<tr><td><b style="font-weight:600">${esc(s.name)}</b></td><td class="mono">${esc(s.version)}</td><td>${esc(s.system)}</td><td>${chip(s.tone, s.status)}</td><td>${chip(s.vtone, s.verify)}</td><td>${btns(s.buttons)}</td></tr>`).join('')}</tbody></table>` : empty('No managed software.');
      if (tab === 'packages') body = S.packages.length ? `<div class="cy-pad">${S.packages.map(p => `<div class="cy-item"><div class="cy-item-h"><b>${esc(p.name)} ${esc(p.version)}</b>${chip(p.tone, p.status)}</div><p>Source: ${esc(p.source)}</p>${p.hash ? `<p class="mono" style="font-family:Consolas,monospace">SHA-256 ${esc(p.hash)}</p>` : ''}${btns(p.buttons)}</div>`).join('')}</div>` : empty('No pending updates.');
      if (tab === 'history') body = S.history.length ? `<table class="cy-table"><thead><tr><th>Time</th><th>Event</th></tr></thead><tbody>${S.history.map(h => `<tr><td class="mono">${esc(h.time)}</td><td>${esc(h.text)}</td></tr>`).join('')}</tbody></table>` : empty('No history.');
      if (tab === 'notices') body = S.notices.length ? `<div class="cy-pad">${S.notices.map(n => `<div class="cy-item"><div class="cy-item-h"><b>${esc(n.title)}</b>${chip('warn', n.from)}</div><p style="white-space:pre-wrap;color:var(--text)">${esc(n.body)}</p><span class="cy-sub">${esc(n.time)}</span>${n.evidenceId ? collectBtn(n.evidenceId) : ''}</div>`).join('')}</div>` : empty('No vendor notices.');
      frame(w, `<div class="cy-tabs">${Object.entries(T).map(([k, v]) => `<button class="btn ${tab === k ? 'on' : ''}" data-tab="${k}">${v}</button>`).join('')}</div>`, `<div class="cy-scroll">${body}</div>`, `<span>${S.installed.length} installations</span><span>Only install packages whose integrity has been verified</span>`);
    });
    w.body.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); } });
    onSync(w, draw); draw();
  }

  /* Incident Report */
  const RF = {};
  function reportApp(w) {
    const form = (mid) => RF[mid] || (RF[mid] = { actor: '', motivation: '', classification: '', vector: '', trend: '', evidence: [], measures: [], notes: '' });
    const draw = () => keepScroll(w.body, () => {
      if (!VM) return noVM(w);
      const R = VM.report;
      if (!R) return frame(w, '', empty('No incident is open for reporting right now.'), '');
      if (R.submitted) return frame(w, `<span style="font-weight:600;padding:0 6px">${ic('clip')} Incident Report</span>`, `<div class="cy-scroll"><div class="cy-pad"><div class="card"><div class="cy-h">${esc(R.title)}</div><p>Report submitted to Alex (Security Manager). Your score: <b>${esc(R.score)}/100</b>.</p><p class="cy-sub">Close this computer and talk to Alex for the full review.</p></div></div></div>`, '');
      const f = form(R.missionId);
      const sel = (k, label) => `<label for="cy-${k}">${label}</label><select id="cy-${k}" data-f="${k}"><option value="">Select…</option>${R.options[k].map(o => `<option value="${esc(o.id)}" ${f[k] === o.id ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
      frame(w, `<span style="font-weight:600;padding:0 6px">${ic('clip')} Incident Report</span><span class="sp"></span>${chip(R.incidentActive ? 'warn' : 'good', R.incidentActive ? 'Incident still active' : 'Incident contained')}`,
        `<div class="cy-scroll"><div class="cy-pad"><div class="cy-form">
          <label>Incident name</label><b>${esc(R.title)}</b>
          ${sel('actor', 'Threat actor')}${sel('motivation', 'Attacker motivation')}${sel('classification', 'Incident classification')}${sel('vector', 'Attack vector')}${sel('trend', 'Relevant threat trend')}
          <label>Supporting evidence</label><div class="cy-checks">${R.evidence.length ? R.evidence.map(e => `<label><input type="checkbox" data-ev="${esc(e.id)}" ${f.evidence.includes(e.id) ? 'checked' : ''}><span>${esc(e.title)} <small class="cy-sub">· ${esc(e.source)}</small></span></label>`).join('') : '<span class="cy-sub">No evidence collected yet for this incident.</span>'}</div>
          <label>Defensive actions</label><div class="cy-checks">${R.actions.length ? R.actions.map(a => `<span class="cy-sub">• ${esc(a)}</span>`).join('') : '<span class="cy-sub">No actions recorded yet.</span>'}<small class="cy-sub">Logged automatically from your actions.</small></div>
          <label>Recommended prevention</label><div class="cy-checks">${R.options.measures.map(m => `<label><input type="checkbox" data-ms="${esc(m.id)}" ${f.measures.includes(m.id) ? 'checked' : ''}><span>${esc(m.label)}</span></label>`).join('')}</div>
          <label for="cy-notes">Notes (optional)</label><textarea id="cy-notes" data-notes maxlength="600" placeholder="Short summary for management">${esc(f.notes)}</textarea>
          <span></span><div class="cy-row"><button class="btn pri" data-submit>${ic('save')}Submit report to Alex</button><span class="cy-sub">You can submit once per incident.</span></div>
        </div></div></div>`, `<span>${f.evidence.length} evidence item(s) attached</span><span>${esc(PROFILE ? PROFILE.user : '')}</span>`);
    });
    w.body.addEventListener('change', e => {
      const R = VM && VM.report; if (!R) return; const f = form(R.missionId);
      if (e.target.dataset.f) f[e.target.dataset.f] = e.target.value;
      if (e.target.dataset.ev) { const id = e.target.dataset.ev; f.evidence = e.target.checked ? [...new Set([...f.evidence, id])] : f.evidence.filter(x => x !== id); $('.status span', w.body).textContent = f.evidence.length + ' evidence item(s) attached'; }
      if (e.target.dataset.ms) { const id = e.target.dataset.ms; f.measures = e.target.checked ? [...new Set([...f.measures, id])] : f.measures.filter(x => x !== id); }
    });
    w.body.addEventListener('input', e => { if (e.target.dataset.notes !== undefined) { const R = VM && VM.report; if (R) form(R.missionId).notes = e.target.value; } });
    w.body.addEventListener('click', e => {
      if (!e.target.closest('[data-submit]')) return;
      const R = VM && VM.report; if (!R) return; const f = form(R.missionId);
      const missing = ['actor', 'motivation', 'classification', 'vector', 'trend'].filter(k => !f[k]);
      if (missing.length) return PC.dialog({ title: 'Report incomplete', msg: 'Complete every conclusion field before submitting. If you are unsure, review your evidence first.', input: false, ok: 'OK' }, () => {});
      const msg = (R.incidentActive ? 'The incident is still active. Submitting now closes the investigation with unresolved issues. ' : '') + 'Submit this report to Alex? It cannot be changed afterwards.';
      PC.dialog({ title: 'Submit incident report', msg, input: false, ok: 'Submit' }, () => B.send('INCIDENT_REPORT_SUBMITTED', Object.assign({ missionId: R.missionId }, f)));
    });
    onSync(w, draw); draw();
  }

  B.send('DEVICE_READY', { kind: 'pc', profile: B.profile });
})();
