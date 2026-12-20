{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Q = new URLSearchParams(location.search);
const ROOM = Q.get('room');
const PS = Q.get('ps');
const PEER_OPTS = PS ? { host: PS, port: +(Q.get('pp') || 9000), path: '/', secure: false, debug: 1 } : { debug: 1 };
const PREFIX = 'rewind2026-';
const KEY = 'r26-';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} }
};
const MAXP = 8;
const EMOJIS = ['🐒', '🦝', '🚀', '⚽', '🎤', '🕹️', '🤖', '🌭', '🍍', '🥂', '🦄', '🔥'];
const SHAPES = ['▲', '◆', '●', '■'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---------- content ----------
const DATA = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(window.R26_DATA), c => c.charCodeAt(0))));
const ROUNDS = DATA.rounds.filter(r => r.steps);
let STEPS = [];
// turn this game's draw (which questions, in which order, options shuffled) into the list of screens
function build(plan) {
  const out = [{ k: 'lobby', r: -1 }, { k: 'open', r: -1 }];
  let ri = -1;
  DATA.rounds.forEach(r => {
    if (!r.steps) { out.push({ k: 'stand', r: ri }); return; }
    ri = ROUNDS.indexOf(r);
    out.push({ k: 'intro', r: ri });
    if (r.duo) out.push({ k: 'duos', r: ri });
    const list = r.pick
      ? (plan[r.id] || []).map(x => {
        const s0 = r.steps[x.i], o = { ...s0, id: r.id + ':' + x.i };
        if (x.p && s0.opts) { o.opts = x.p.map(j => s0.opts[j]); if (s0.a !== undefined) o.a = x.p.indexOf(s0.a); }
        return o;
      })
      : r.steps.map(s0 => ({ ...s0 }));
    if (r.items) list.forEach((s0, j) => { s0.items = ((plan[r.id + ':items'] || [])[j] || r.items.slice(j * r.per, (j + 1) * r.per).map((_, k) => j * r.per + k)).map(k => r.items[k]); s0.itemIds = ((plan[r.id + ':items'] || [])[j] || []).map(k => r.id + ':it:' + k); });
    list.forEach((s0, j) => out.push({ ...s0, r: ri, j, n: list.length }));
  });
  out.push({ k: 'recap', r: ROUNDS.length - 1 });
  out.push({ k: 'final', r: ROUNDS.length - 1 });
  return out;
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
// pick each round's questions, preferring ones this TV has played least, never two about the same story
function drawPlan() {
  const seen = store.get('seen') || {};
  const plan = {}, groups = new Set();
  const least = (ids) => shuffle(ids).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
  for (const r of ROUNDS) {
    if (r.pick) {
      const chosen = [];
      for (const x of least(r.steps.map((st, i) => ({ i, id: r.id + ':' + i, g: st.g })))) {
        if (chosen.length >= r.pick) break;
        if (x.g && groups.has(x.g)) continue;
        chosen.push(x.i); if (x.g) groups.add(x.g);
      }
      plan[r.id] = shuffle(chosen).map(i => ({ i, p: r.steps[i].opts && r.steps[i].k !== 'tf' ? shuffle(r.steps[i].opts.map((_, j) => j)) : null }));
    }
    if (r.items) {
      const ids = least(r.items.map((_, i) => ({ i, id: r.id + ':it:' + i }))).slice(0, r.per * r.steps.length).map(x => x.i);
      plan[r.id + ':items'] = r.steps.map((_, j) => ids.slice(j * r.per, (j + 1) * r.per));
    }
  }
  return plan;
}
function markSeen(ids) {
  if (!ids || !ids.length) return;
  const seen = store.get('seen') || {};
  ids.forEach(id => { seen[id] = (seen[id] || 0) + 1; });
  store.set('seen', seen);
}
const TIMED = { mc: 20, tf: 12, num: 30, mine: 30, who: 25, sync: 20, room: 30, hal: 60, wager: 25 };
const ANSWER = Object.keys(TIMED);

// ---------- sound ----------
let AC;
function audio() { try { AC = AC || new AudioContext(); AC.resume(); } catch {} }
function tone(freqs, dur = .18, type = 'sine', gap = .09, vol = .16) {
  if (!AC) return;
  freqs.forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * gap;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + .05);
  });
}
const sfx = {
  ding: () => tone([660, 880, 1320]),
  buzz: () => tone([220, 180], .25, 'square', .12, .1),
  tick: () => tone([1000], .05, 'square', .09, .06),
  join: () => tone([523, 784], .15, 'triangle'),
  whoosh: () => tone([300, 500, 800, 1200], .12, 'sawtooth', .04, .05),
  end: () => tone([523, 659, 784, 1047, 1319], .35, 'triangle', .14),
};

// ---------- shared phone/overlay renderer ----------
function renderPanel(v, el, send) {
  const head = `<div class="ph-top"><span class="ph-me">${esc(v.emo || '')} ${esc(v.me || '')}</span><span>${v.rank ? `#${v.rank} · ` : ''}${v.score ?? 0} pts</span></div>`;
  let body = '';
  if (v.kicker) body += `<p class="kicker">${esc(v.kicker)}</p>`;
  if (v.title) body += `<h2>${esc(v.title)}</h2>`;
  if (v.big) body += `<div class="ph-big">${esc(v.big)}</div>`;
  if (v.text) body += `<p class="ph-text">${esc(v.text)}</p>`;
  if (v.q) body += `<p class="ph-q">${esc(v.q)}</p>`;
  if (v.timerLeft > 0) body += `<div class="ph-timer"><i style="--d:${v.timerLeft}ms;--p:${(v.timerLeft / (v.timerTotal || v.timerLeft)).toFixed(3)}"></i><span></span></div>`;
  if (v.opts) body += `<div class="ph-opts ${v.opts.length === 2 ? 'two' : ''} ${v.plain ? 'plain' : ''}">${v.opts.map((o, i) => `<button data-o="${i}" class="o${i % 4}${v.sel === i ? ' sel' : ''}"${v.disabled && v.disabled.includes(i) ? ' disabled' : ''}>${v.plain ? '' : `<span class="sh">${SHAPES[i % 4]}</span>`}<span>${esc(o)}</span></button>`).join('')}</div>`;
  if (v.input) body += `<form class="ph-form"><textarea maxlength="${v.input.max || 80}" rows="2" placeholder="${esc(v.input.ph || 'Type here…')}"></textarea><button>${esc(v.input.btn || 'Send')}</button></form>`;
  if (v.num) body += `<form class="ph-form num"><input type="text" inputmode="decimal" autocomplete="off" placeholder="Your guess${v.num.unit ? ' (' + esc(v.num.unit) + ')' : ''}"><button>Lock it in</button></form>`;
  if (v.list) body += `<ul class="ph-list">${v.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  if (v.btns) body += `<div class="ph-btns">${v.btns.map((b, i) => `<button data-b="${i}" class="${b.ghost ? 'ghost' : ''}">${esc(b.label)}</button>`).join('')}</div>`;
  if (v.song) body += v.song.cap ? `<a class="ph-song" target="_blank" rel="noopener" href="https://open.spotify.com/search/${encodeURIComponent(v.song.t + ' ' + v.song.a)}">▶ Play on Spotify<small>${esc(v.song.t)} · ${esc(v.song.a)}</small></a>` : `<p class="ph-note">🎵 ${esc(v.song.t)} · ${esc(v.song.a)}</p>`;
  if (v.note) body += `<p class="ph-note">${esc(v.note)}</p>`;
  const html = head + `<div class="ph-body">${body}</div>`;
  // keep typed text if the view did not really change
  const sig = JSON.stringify({ ...v, timerLeft: 0 });
  if (el._sig === sig && el.querySelector('.ph-body')) return;
  el._sig = sig;
  el.innerHTML = html;
  el.onclick = e => {
    const o = e.target.closest('[data-o]'), b = e.target.closest('[data-b]');
    if (o && !o.disabled) { el.querySelectorAll('[data-o]').forEach(x => x.classList.toggle('sel', x === o)); send({ t: 'ans', id: v.id, val: +o.dataset.o }); }
    if (b) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 600); send({ t: 'act', id: v.id, a: v.btns[+b.dataset.b].a }); }
  };
  clearInterval(el._t);
  const tm = el.querySelector('.ph-timer');
  if (tm) {
    const end = Date.now() + v.timerLeft;
    const sp = tm.querySelector('span'); let buzzed = false;
    const t = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      sp.textContent = left ? left + 's' : "Time's up!";
      if (!left) { clearInterval(el._t); if (!buzzed) { buzzed = true; try { navigator.vibrate && navigator.vibrate([200, 80, 200]); } catch {} } }
    };
    t(); el._t = setInterval(t, 250);
    requestAnimationFrame(() => tm.classList.add('go'));
  }
  const f = el.querySelector('.ph-form');
  if (f) f.onsubmit = e => {
    e.preventDefault();
    const inp = f.querySelector('textarea,input');
    let val = inp.value.trim();
    if (!val) return;
    if (v.num) {
      const n = parseNum(val);
      if (!isFinite(n)) { inp.value = ''; inp.placeholder = 'Numbers only, please'; return; }
      val = n;
    }
    send(v.conf ? { t: 'conf', k: v.conf, val } : { t: 'ans', id: v.id, val });
  };
}
function parseNum(s) {
  s = String(s).toLowerCase().replace(/\s|'/g, '');
  let mult = 1;
  if (/(bn|billion|b)$/.test(s)) { mult = 1; s = s.replace(/(bn|billion|b)$/, ''); }
  else if (/(k)$/.test(s)) { mult = 1000; s = s.slice(0, -1); }
  else if (/(m|million)$/.test(s)) { mult = 1e6; s = s.replace(/(m|million)$/, ''); }
  // 406.771 or 406,771 as thousands separators; 19,5 as decimal comma
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  return parseFloat(s) * mult;
}

// ---------- backup route: encrypted relay over public MQTT brokers ----------
const BROKERS = Q.get('mq') ? [Q.get('mq')] : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
async function relay(K, topics, onMsg, onUp) {
  const enc = new TextEncoder();
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  const base = 'r26/' + [...(await h('topic:' + K)).slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', await h('key:' + K), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const seen = new Set(), parts = {}, clients = [];
  const recv = async (topic, buf) => {
    let m; try { m = JSON.parse(buf.toString()); } catch { return; }
    if (!m || !m.id || seen.has(m.id + ':' + m.i)) return;
    seen.add(m.id + ':' + m.i);
    let s = m.p;
    if (m.n > 1) {
      const P = parts[m.id] = parts[m.id] || [];
      P[m.i] = m.p;
      for (let i = 0; i < m.n; i++) if (P[i] === undefined) return;
      s = P.join(''); delete parts[m.id];
    }
    try {
      const [a, b] = s.split('.');
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(a) }, key, unb64(b));
      onMsg(JSON.parse(new TextDecoder().decode(pt)), topic.slice(base.length + 1));
    } catch {}
  };
  for (const url of BROKERS) {
    try {
      const c = mqtt.connect(url, { clientId: 'r26_' + rid(), clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 30 });
      c.on('connect', () => { c.subscribe(topics.map(t => base + '/' + t), { qos: 0 }); onUp && onUp(); });
      c.on('message', recv);
      c.on('error', () => {});
      clients.push(c);
    } catch {}
  }
  return {
    get up() { return clients.some(c => c.connected); },
    async pub(t, obj) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
      const s = b64(iv) + '.' + b64(ct), id = rid(), CH = 40000, n = Math.ceil(s.length / CH) || 1;
      for (const c of clients) if (c.connected) for (let i = 0; i < n; i++) c.publish(base + '/' + t, JSON.stringify({ id, n, i, p: s.slice(i * CH, (i + 1) * CH) }), { qos: 0 });
    },
  };
}

let wakeLock = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch {}
}
addEventListener('pointerdown', keepAwake, true);
document.addEventListener('visibilitychange', keepAwake);

function theme(el, col) {
  if (!col) return;
  el.style.setProperty('--c1', col[0]); el.style.setProperty('--c2', col[1]); el.style.setProperty('--c3', col[2]);
}
const LOBBY_COL = ['#0c0b14', '#f2efe6', '#b8a6ff'];

// =====================================================================
// PHONE
// =====================================================================
function phone() {
  document.body.className = 'phone';
  ['#hud', '#board', '#timeline'].forEach(s => $(s) && $(s).remove());
  theme(document.body, LOBBY_COL);
  const root = $('#stage');
  const K = Q.get('k');
  let cid = store.get('cid');
  if (!cid) { cid = Math.random().toString(36).slice(2); store.set('cid', cid); }
  let name = store.get('name') || '', emo = store.get('emo') || '';
  let peer, conn, lastId = null, retrying = false, mode = null, R = null, fbT, pingT, gotView = false;

  const bar = document.createElement('div');
  bar.id = 'status';
  document.body.append(bar);
  const setStatus = (s, ok) => { bar.textContent = s; bar.className = ok ? 'ok' : ''; };

  function ask() {
    root.innerHTML = `<div class="ph-body join"><p class="kicker">REWIND 2026</p><h2>Who's playing?</h2>
      <form class="ph-form"><input id="nm" maxlength="14" autocomplete="off" value="${esc(name)}" placeholder="Your first name">
      <p class="ph-text">Pick your 2026 avatar</p><div class="emos">${EMOJIS.map(e => `<button type="button" class="${e === emo ? 'sel' : ''}" data-e="${e}">${e}</button>`).join('')}</div>
      <button id="go">Join the game</button></form></div>`;
    root.querySelector('.emos').onclick = e => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      emo = b.dataset.e; root.querySelectorAll('[data-e]').forEach(x => x.classList.toggle('sel', x === b));
    };
    root.querySelector('form').onsubmit = e => {
      e.preventDefault();
      name = $('#nm').value.trim();
      if (!name) { $('#nm').focus(); return; }
      if (!emo) emo = EMOJIS[Math.random() * EMOJIS.length | 0];
      store.set('name', name); store.set('emo', emo);
      start();
    };
  }
  const hello = () => ({ t: 'hello', cid, name, emo });
  let lastFk = '';
  function onData(d) {
    if (d.t === 'full') { root.innerHTML = '<div class="ph-body"><h2>The game is full</h2><p class="ph-text">All seats are taken. Ask the host to start a new game.</p></div>'; return; }
    if (d.t !== 'view') return;
    gotView = true;
    if (mode === 'relay') setStatus('Connected (backup route)', true);
    const v = d.view;
    theme(document.body, v.col);
    if (v.id !== lastId && v.buzz) { try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch {} }
    // keep whatever was being typed if the same screen is redrawn
    const fld = root.querySelector('.ph-form textarea, .ph-form input');
    const fk = [v.id, v.conf, v.title, v.q, v.kicker].join('|'), same = fk === lastFk; lastFk = fk;
    const draft = fld && same ? fld.value : '', focused = fld && document.activeElement === fld;
    lastId = v.id;
    renderPanel(v, root, send);
    const nf = root.querySelector('.ph-form textarea, .ph-form input');
    if (nf && nf !== fld && same && (draft || focused)) { nf.value = draft; if (focused) { nf.focus(); try { nf.setSelectionRange(draft.length, draft.length); } catch {} } }
  }
  function send(m) {
    if (mode === 'relay' && R) R.pub('up', { cid, d: m });
    else if (conn && conn.open) conn.send(m);
  }
  function retry() {
    if (retrying || mode === 'relay') return;
    retrying = true; mode = null;
    setStatus('Reconnecting…');
    setTimeout(() => { retrying = false; try { peer && peer.destroy(); } catch {} connect(); }, 2000);
    fallbackSoon();
  }
  function connect() {
    if (mode === 'relay' || Q.get('relay')) return;
    if (!window.RTCPeerConnection) return fallbackSoon(0);
    setStatus('Connecting…');
    try { peer = new Peer(PEER_OPTS); } catch { return fallbackSoon(0); }
    peer.on('open', () => {
      conn = peer.connect(PREFIX + ROOM, { reliable: true });
      conn.on('open', () => {
        if (mode === 'relay') { try { peer.destroy(); } catch {} return; }
        mode = 'rtc'; clearTimeout(fbT); fbAt = 0;
        setStatus('Connected', true); conn.send(hello());
      });
      conn.on('data', onData);
      conn.on('close', retry);
      conn.on('error', retry);
    });
    peer.on('error', retry);
    peer.on('disconnected', retry);
  }
  // start the backup route once; repeated WebRTC errors must not keep pushing it back
  let fbAt = 0;
  function fallbackSoon(ms = 7000) {
    if (!K || R) return;
    const at = Date.now() + ms;
    if (fbAt && fbAt <= at) return;
    fbAt = at;
    clearTimeout(fbT);
    fbT = setTimeout(async () => {
      fbAt = 0;
      if (mode === 'rtc' || R) return;
      setStatus('Trying the backup route…');
      try {
        R = await relay(K, ['down/' + cid, 'down/all'], d => d.t === 'who' ? R.pub('up', { cid, d: hello() }) : onData(d), () => { if (mode === 'relay') R.pub('up', { cid, d: hello() }); });
        mode = 'relay';
        try { peer && peer.destroy(); } catch {}
        const hi = () => R.up ? R.pub('up', { cid, d: hello() }) : setTimeout(hi, 500);
        hi();
        clearInterval(pingT); pingT = setInterval(() => { if (R.up) R.pub('up', { cid, d: gotView ? { t: 'ping' } : hello() }); }, 10000);
      } catch { setStatus('Could not connect. Check Wi-Fi and rescan the code.'); }
    }, ms);
  }
  function start() {
    root.innerHTML = '<div class="ph-body"><h2>Rewinding the tape…</h2><p class="ph-text">Connecting to the TV.</p></div>';
    connect();
    fallbackSoon(Q.get('relay') ? 0 : 7000);
  }
  if (name) start(); else ask();
  const rb = document.createElement('div');
  rb.id = 'react';
  const EMO = ['🔥', '😂', '🤯', '👏', '🥂'];
  rb.innerHTML = EMO.map(e => `<button aria-label="Send ${e}">${e}</button>`).join('');
  let lastR = 0;
  rb.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (Date.now() - lastR < 250) return; lastR = Date.now();
    b.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], 250);
    send({ t: 'react', e: b.textContent });
  };
  document.body.append(rb);
  const rn = document.createElement('button');
  rn.id = 'rename'; rn.textContent = 'Change name';
  rn.onclick = () => { store.set('name', ''); location.reload(); };
  document.body.append(rn);
}

// =====================================================================
// TV / HOST
// =====================================================================
function host() {
  document.body.className = 'tv';
  const mkRoom = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
  const mkKey = () => [...crypto.getRandomValues(new Uint8Array(15))].map(b => 'abcdefghijkmnopqrstuvwxyz23456789'[b % 33]).join('');
  let S = store.get('state');
  const blank = () => ({ i: 0, phase: 'ask', p: {}, order: [], ans: {}, res: {}, snap: {}, conf: {}, mine: {}, last: {}, stats: {}, cap: null, qStart: 0, qEnd: 0, used: [], mineUsed: [] });
  const fresh = () => ({ v: DATA.version, room: (S && S.room) || mkRoom(), key: (S && S.key) || mkKey(), ...blank() });
  if (!S || S.v !== DATA.version) S = fresh();
  const newPlan = () => { S.plan = drawPlan(); STEPS = build(S.plan); };
  if (!S.plan) newPlan(); else STEPS = build(S.plan);
  S.mine = S.mine || {}; S.mineUsed = S.mineUsed || [];
  let peer, net = 'Connecting…', tries = 0, toastT, armT, revealT;
  const conns = new Map();
  let R = null, upT = 0;

  const save = () => store.set('state', S);
  const step = () => STEPS[S.i];
  const round = st => ROUNDS[st.r];
  const seats = () => S.order.filter(s => S.p[s]);
  const nm = s => S.p[s] ? S.p[s].name : '?';
  const em = s => S.p[s] ? S.p[s].emo : '';
  const online = s => [...conns.values()].includes(+s);
  const ans = () => (S.ans[S.i] = S.ans[S.i] || {});
  const res = () => (S.res[S.i] = S.res[S.i] || {});
  const joinUrl = () => location.origin + location.pathname + '?room=' + S.room + '&k=' + S.key + (PS ? `&ps=${PS}&pp=${Q.get('pp') || 9000}` : '') + (Q.get('mq') ? '&mq=' + encodeURIComponent(Q.get('mq')) : '');
  const stat = s => (S.stats[s] = S.stats[s] || { right: 0, asked: 0, tsum: 0, tn: 0, reads: 0, fooled: 0, sync: 0, act: 0, room: 0, best: 0 });
  const ranked = () => seats().slice().sort((a, b) => S.p[b].score - S.p[a].score || nm(a).localeCompare(nm(b)));
  const rankOf = s => { const r = ranked(); const sc = S.p[s].score; return r.findIndex(x => S.p[x].score === sc) + 1; };

  // ---- networking ----
  function openPeer() {
    peer = new Peer(PREFIX + S.room, PEER_OPTS);
    peer.on('open', () => { tries = 0; net = 'online'; renderTV(); });
    peer.on('connection', c => {
      c.on('data', d => onData(c, d));
      c.on('close', () => { conns.delete(c); renderTV(); });
    });
    peer.on('disconnected', () => { net = 'Reconnecting…'; renderTV(); setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch {} }, 1500); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') {
        peer.destroy();
        if (++tries > 4) { S.room = mkRoom(); save(); tries = 0; }
        setTimeout(openPeer, 2500);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        net = 'Offline, retrying…'; renderTV();
        setTimeout(() => { if (peer.disconnected || peer.destroyed) { try { peer.destroy(); } catch {} openPeer(); } }, 4000);
      }
    });
  }
  function onData(c, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      if (typeof d.cid !== 'string') return;
      let seat = seats().find(s => S.p[s].cid === d.cid);
      if (!seat) {
        if (seats().length >= MAXP) { c.send({ t: 'full' }); return; }
        seat = Math.max(0, ...S.order) + 1;
        S.p[seat] = { cid: d.cid, name: 'Player', emo: '🙂', score: 0 };
        S.order.push(seat);
        if (!S.cap) S.cap = seat;
        if (S.i > 0) { toast(`${String(d.name || 'Someone').slice(0, 14)} joined the game`); }
        sfx.join();
      }
      for (const [k, v] of conns) if (v === seat && k !== c) conns.delete(k);
      let n = String(d.name || 'Player').slice(0, 14).trim() || 'Player';
      if (seats().some(s => s !== seat && nm(s).toLowerCase() === n.toLowerCase())) { let k = 2; while (seats().some(s => s !== seat && nm(s).toLowerCase() === (n + ' ' + k).toLowerCase())) k++; n = n + ' ' + k; }
      S.p[seat].name = n;
      S.p[seat].emo = EMOJIS.includes(d.emo) ? d.emo : (S.p[seat].emo || '🙂');
      conns.set(c, seat);
      if (!S.mine[seat]) assignMine(seat);
      if (step().k === 'duos' || ['sync', 'act'].includes(step().k)) ensureDuos();
      update();
      return;
    }
    const seat = conns.get(c);
    if (seat) handle(seat, d);
  }
  function broadcast() {
    upT = Date.now();
    for (const [c, seat] of conns) if (c.open && S.p[seat]) { try { c.send({ t: 'view', view: viewFor(seat) }); } catch {} }
  }
  function update() { save(); renderTV(); broadcast(); }

  // ---- game flow ----
  function enter() {
    const st = step();
    const prevSubj = S.res[S.i] && S.res[S.i].subj;
    S.phase = 'ask'; S.qStart = 0; S.qEnd = 0; S.last = {};
    delete S.ans[S.i]; delete S.res[S.i];
    S.snap[S.i] = Object.fromEntries(seats().map(s => [s, S.p[s].score]));
    markSeen(st.id ? [st.id] : st.itemIds);
    if (st.k === 'who') pickConfession();
    if (st.k === 'mine') { S.mineUsed = (S.mineUsed || []).filter(x => x !== prevSubj); pickMine(); }
    if (st.k === 'duos') makeDuos();
    if (st.k === 'act') { S.phase = 'ready'; setupAct(); }
    if (st.k === 'wager') S.phase = 'bet';
    if (TIMED[st.k] && S.phase === 'ask') startClock(TIMED[st.k]);
    if (st.k === 'mine' && S.phase === 'skip') { S.qStart = S.qEnd = 0; }
    if (st.k === 'intro') sfx.whoosh();
    if (st.k === 'final') { sfx.end(); setTimeout(() => confetti(500), 400); }
    if (st.k === 'who' && !res().text) S.phase = 'skip';
  }
  function go(d) {
    if (d < 0) {
      // step back: undo the scores of the step we leave and of the one we return to
      const to = Math.max(0, S.i - 1);
      const snap = S.snap[to] || S.snap[S.i];
      if (snap) for (const s of seats()) if (snap[s] !== undefined) S.p[s].score = snap[s];
      S.i = to;
    } else S.i = Math.min(STEPS.length - 1, S.i + 1);
    clearTimeout(armT); clearTimeout(revealT);
    document.querySelectorAll('.floaty').forEach(e => e.remove());
    for (let guard = 0; guard < 20; guard++) {
      enter();
      // a duo round needs duos even if we jumped straight into it
      if (['sync', 'act'].includes(step().k)) { ensureDuos(); if (step().k === 'act') setupAct(); }
      // nothing to play here (no confession left, no duo left): move on by itself
      if (S.phase !== 'skip' || S.i >= STEPS.length - 1) break;
      S.i += d < 0 ? -1 : 1;
    }
    update();
  }
  function skipRound() {
    const r = step().r;
    let j = S.i + 1;
    while (j < STEPS.length - 1 && STEPS[j].r === r && STEPS[j].k !== 'stand') j++;
    S.i = j - 1; go(1);
  }
  function startClock(secs) {
    S.qStart = Date.now(); S.qEnd = S.qStart + secs * 1000;
    arm();
  }
  function arm() {
    clearTimeout(armT);
    const st = step();
    if (S.phase === 'ask' && S.qEnd && TIMED[st.k]) {
      armT = setTimeout(() => { if (S.phase === 'ask' && step() === st) { reveal(); update(); } }, Math.max(0, S.qEnd - Date.now()) + 300);
    }
    if (st.k === 'act' && S.phase === 'ask' && S.qEnd) {
      armT = setTimeout(() => { if (S.phase === 'ask' && step() === st) { finishAct(); update(); } }, Math.max(0, S.qEnd - Date.now()) + 300);
    }
  }
  function toast(t) {
    const el = $('#toast');
    el.textContent = t; el.className = 'show';
    clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 3600);
  }
  const award = (s, pts) => { if (!S.p[s] || !pts) return; S.p[s].score += pts; S.last[s] = (S.last[s] || 0) + pts; stat(s).best = Math.max(stat(s).best, S.last[s]); };

  // who answers this step?
  function expected() {
    const st = step();
    if (st.k === 'sync') return seats().filter(s => partner(s).length);
    if (st.k === 'who') return seats().filter(s => s !== res().author);
    if (st.k === 'mine') return seats().filter(s => s !== res().subj);
    return seats();
  }
  function allIn() { const a = ans(); const e = expected(); return e.length && e.every(s => a[s] !== undefined && (step().k !== 'room' || a[s].g !== undefined)); }

  function reveal() {
    const st = step(), a = ans();
    if (S.phase !== 'ask') return;
    clearTimeout(armT);
    S.phase = 'reveal'; S.last = {};
    const total = (S.qEnd - S.qStart) || TIMED[st.k] * 1000;
    let anyRight = false;
    if (st.k === 'mc' || st.k === 'tf') {
      const base = st.k === 'tf' ? 600 : st.d === 'hard' ? 1500 : 1000;
      for (const s of seats()) {
        const x = a[s]; stat(s).asked++;
        if (!x) continue;
        stat(s).tsum += x.t; stat(s).tn++;
        if (x.v === st.a) { const left = Math.max(0, 1 - x.t / total); award(s, Math.round(base * (.5 + .5 * left) / 10) * 10); stat(s).right++; anyRight = true; }
      }
    } else if (st.k === 'num' || st.k === 'mine') {
      const target = st.k === 'mine' ? res().a : st.a;
      const g = expected().filter(s => a[s]).map(s => ({ s, d: Math.abs(a[s].v - target) })).sort((x, y) => x.d - y.d);
      const pts = [1000, 600, 300]; let rank = 0;
      g.forEach((x, i) => { if (i > 0 && x.d > g[i - 1].d) rank = i; if (rank < 3) award(x.s, pts[rank]); if (x.d === 0) award(x.s, 500); });
      res().order = g.map(x => x.s);
      anyRight = g.length > 0;
    } else if (st.k === 'who') {
      const au = res().author;
      for (const s of expected()) {
        if (!a[s]) continue;
        if (a[s].v === au) { award(s, 500); stat(s).reads++; anyRight = true; } else { award(au, 150); stat(au).fooled++; }
      }
    } else if (st.k === 'sync') {
      for (const pair of S.duos || []) {
        const vals = pair.map(s => a[s] && a[s].v);
        const ok = pair.length > 1 && vals.every(v => v !== undefined && v === vals[0]);
        if (ok) { pair.forEach(s => { award(s, 400); stat(s).sync++; }); anyRight = true; }
      }
    } else if (st.k === 'room') {
      const Y = seats().filter(s => a[s] && a[s].y).length;
      res().yes = Y;
      for (const s of seats()) {
        if (!a[s] || a[s].g === undefined) continue;
        const off = Math.abs(a[s].g - Y);
        if (off === 0) { award(s, 600); stat(s).room++; anyRight = true; } else if (off === 1) { award(s, 250); anyRight = true; }
      }
    } else if (st.k === 'hal') {
      for (const s of seats()) if (a[s]) award(s, 200);
      anyRight = true;
    } else if (st.k === 'wager') {
      const bets = res().bets || {};
      for (const s of seats()) {
        const b = bets[s] || 0;
        if (a[s] && a[s].v === st.a) { award(s, b); anyRight = true; } else if (b) { S.p[s].score -= b; S.last[s] = -b; }
      }
    }
    anyRight ? (sfx.ding(), (st.k !== 'hal' && confetti(90))) : sfx.buzz();
    closeOverlay();
  }

  function handle(seat, d) {
    const st = step();
    if (d.t === 'react') return floatUp(String(d.e).slice(0, 4), seat);
    if (d.t === 'conf' && d.k === 'mine') {
      const v = +d.val; if (!isFinite(v) || !S.mine[seat]) return;
      S.mine[seat].v = v; update(); return;
    }
    if (d.t === 'conf') {
      const c = DATA.conf.find(x => x.k === d.k); if (!c) return;
      (S.conf[seat] = S.conf[seat] || {})[d.k] = String(d.val).slice(0, 80);
      update(); return;
    }
    if (d.id !== undefined && d.id !== S.i) return;
    if (d.t === 'ans') {
      if (st.k === 'wager' && S.phase === 'bet') return;
      if (!ANSWER.includes(st.k) || S.phase !== 'ask') return;
      if (!expected().includes(seat)) return;
      if (st.k === 'room') {
        const v = +d.val, cur = ans()[seat];
        if (!cur) { if (v !== 0 && v !== 1) return; ans()[seat] = { y: v === 0, t: Date.now() - S.qStart }; }
        else { if (!Number.isInteger(v) || v < 0 || v > seats().length) return; cur.g = v; closeOverlay(); }
        if (allIn()) { clearTimeout(revealT); revealT = setTimeout(() => { if (S.phase === 'ask' && step() === st) { reveal(); update(); } }, 700); }
        update(); return;
      }
      let v = d.val;
      if (st.k === 'num' || st.k === 'mine') { v = +v; if (!isFinite(v)) return; }
      else if (st.k === 'hal') { v = String(v).slice(0, 100); }
      else { v = +v; if (!Number.isInteger(v)) return; }
      if (st.k === 'who') v = whoOptions()[v];
      if (st.k === 'sync' && st.duoOpts) v = syncOpts(seat)[v] !== undefined ? syncSeat(seat, v) : undefined;
      if (v === undefined) return;
      if (ans()[seat] !== undefined && ['num', 'mine', 'hal', 'who', 'sync'].includes(st.k) === false) return; // speed rounds lock the first tap
      ans()[seat] = { v, t: Date.now() - S.qStart };
      closeOverlay();
      if (allIn()) { clearTimeout(revealT); revealT = setTimeout(() => { if (S.phase === 'ask' && step() === st) { reveal(); update(); } }, 700); }
      update();
    } else if (d.t === 'act') act(d.a, seat);
  }

  function act(a, seat) {
    const st = step();
    if (a === 'next') { if (seat && seat !== S.cap) return; return tvNext(); }
    if (a === 'mineswap' && seat && step().k === 'lobby') { assignMine(seat, true); return update(); }
    if (st.k === 'wager' && S.phase === 'bet' && /^bet:\d$/.test(a)) {
      const opts = betOpts(seat); const b = opts[+a.slice(4)]; if (b === undefined) return;
      (res().bets = res().bets || {})[seat] = b;
      if (seats().every(s => res().bets[s] !== undefined)) { S.phase = 'ask'; startClock(TIMED.wager); }
      update(); return;
    }
    if (st.k === 'act') {
      const A = res();
      if (a === 'start' && S.phase === 'ready' && (seat === undefined || seat === A.actor || seat === S.cap)) { S.phase = 'ask'; S.qStart = Date.now(); S.qEnd = S.qStart + (st.secs || 45) * 1000; arm(); sfx.whoosh(); update(); return; }
      if (S.phase === 'ask' && (seat === undefined || seat === A.actor)) {
        if (a === 'got') { A.got = (A.got || 0) + 1; A.log = [...(A.log || []), 1]; sfx.ding(); }
        else if (a === 'pass') { A.log = [...(A.log || []), 0]; sfx.tick(); }
        else return;
        A.idx = (A.idx || 0) + 1;
        if (A.idx >= st.items.length) finishAct();
        update();
      }
    }
  }
  function finishAct() {
    const st = step(), A = res();
    if (S.phase !== 'ask') return;
    clearTimeout(armT);
    S.phase = 'reveal'; S.last = {};
    const pts = 250 * (A.got || 0);
    [A.actor, ...(A.guessers || [])].forEach(s => { award(s, pts); if (A.got) stat(s).act += A.got; });
    A.got ? (sfx.ding(), confetti(80)) : sfx.buzz();
  }

  // what the TV's big "next" (and the → key) does
  function tvNext() {
    audio();
    const st = step();
    if (st.k === 'lobby') { if (!seats().length) return toast('Scan the code with at least one phone first'); return go(1); }
    if (st.k === 'final') return;
    if (st.k === 'wager' && S.phase === 'bet') { for (const s of seats()) (res().bets = res().bets || {})[s] ??= 0; S.phase = 'ask'; startClock(TIMED.wager); return update(); }
    if (ANSWER.includes(st.k) && S.phase === 'ask') { reveal(); return update(); }
    if (st.k === 'act' && S.phase === 'ready') return act('start');
    if (st.k === 'act' && S.phase === 'ask') { finishAct(); return update(); }
    go(1);
  }

  // ---- my 2026 in numbers ----
  function assignMine(seat, swap) {
    const old = S.mine[seat] ? S.mine[seat].q : -1;
    const taken = new Set(seats().filter(s => s !== seat && S.mine[s]).map(s => S.mine[s].q));
    let pool = DATA.mine.map((_, i) => i).filter(i => !taken.has(i) && i !== old);
    if (!pool.length) pool = DATA.mine.map((_, i) => i).filter(i => i !== old);
    S.mine[seat] = { q: pool[Math.random() * pool.length | 0] };
  }
  const hasMine = s => S.mine[s] && S.mine[s].v !== undefined;
  function pickMine() {
    const left = seats().filter(s => hasMine(s) && !S.mineUsed.includes(s));
    if (!left.length) { S.res[S.i] = {}; S.phase = 'skip'; return; }
    const x = left[Math.random() * left.length | 0];
    S.mineUsed = [...S.mineUsed, x];
    S.res[S.i] = { subj: x, q: DATA.mine[S.mine[x].q], a: S.mine[x].v, n: S.mineUsed.length, of: seats().filter(hasMine).length };
  }
  // ---- whose 2026 ----
  function pickConfession() {
    const used = new Set(S.used || []);
    const usedAuthors = new Set((S.used || []).map(x => +x.split(':')[0]));
    const all = [];
    for (const s of seats()) for (const c of DATA.conf) { const t = S.conf[s] && S.conf[s][c.k]; if (t && !used.has(s + ':' + c.k)) all.push({ s, k: c.k, t }); }
    if (!all.length) { S.res[S.i] = {}; return; }
    const fresh = all.filter(x => !usedAuthors.has(x.s));
    const pool = fresh.length ? fresh : all;
    const x = pool[Math.random() * pool.length | 0];
    S.used = [...(S.used || []), x.s + ':' + x.k];
    S.res[S.i] = { author: x.s, k: x.k, text: x.t };
  }
  const whoOptions = () => seats();

  // ---- duos ----
  function makeDuos() {
    const sh = shuffle(seats()); const out = [];
    while (sh.length) out.push(sh.splice(0, sh.length === 3 ? 3 : 2));
    S.duos = out;
  }
  function ensureDuos() {
    const all = new Set((S.duos || []).flat());
    const missing = seats().filter(s => !all.has(s));
    if (!S.duos || !S.duos.length) return makeDuos();
    S.duos = S.duos.map(p => p.filter(s => S.p[s])).filter(p => p.length);
    for (const s of missing) { const solo = S.duos.find(p => p.length < 2); solo ? solo.push(s) : S.duos.push([s]); }
  }
  const duoOf = s => (S.duos || []).find(p => p.includes(s)) || [s];
  const partner = s => duoOf(s).filter(x => x !== s);
  const syncOpts = s => duoOf(s).map(nm);
  const syncSeat = (s, i) => duoOf(s)[i];
  function setupAct() {
    const st = step();
    const n = STEPS.filter(x => x.k === 'act' && x.r === st.r).indexOf(st);
    const pair = (S.duos || [])[n];
    if (!pair || !pair.length) { S.res[S.i] = { none: 1 }; S.phase = 'skip'; return; }
    const actor = pair[Math.random() * pair.length | 0];
    S.res[S.i] = { actor, guessers: pair.filter(s => s !== actor), idx: 0, got: 0, log: [] };
  }
  function betOpts(s) {
    const sc = Math.max(0, S.p[s].score);
    if (sc < 500) return [0, 250, 500];
    return [0, Math.round(sc * .25 / 10) * 10, Math.round(sc * .5 / 10) * 10, sc];
  }

  // ---- phone views ----
  const songFor = st => st.k === 'lobby' ? DATA.songs.lobby : st.k === 'recap' ? DATA.songs.recap : st.k === 'intro' ? round(st).song : null;
  function viewFor(seat) {
    const v = viewFor0(seat), so = songFor(step());
    if (so) v.song = { ...so, cap: seat === S.cap };
    return v;
  }
  function viewFor0(seat) {
    const st = step(), rd = round(st), ph = S.phase, a = (S.ans[S.i] || {})[seat];
    const V = { id: S.i, col: rd ? rd.col : LOBBY_COL, me: nm(seat), emo: em(seat), score: S.p[seat].score, rank: S.i > 0 ? rankOf(seat) : 0 };
    const isCap = seat === S.cap;
    const cont = (label = 'Continue') => isCap ? { btns: [{ label, a: 'next' }], note: "You're the captain: you move the game on." } : { note: 'Eyes on the TV.' };
    const left = () => Math.max(0, S.qEnd - Date.now());
    const timer = () => S.qEnd ? { timerLeft: left(), timerTotal: S.qEnd - S.qStart } : {};
    const gained = () => { const g = S.last[seat]; return g > 0 ? `+${g} points` : g < 0 ? `${g} points` : 'No points this time'; };
    const answered = () => `${Object.keys(S.ans[S.i] || {}).length}/${expected().length} answered`;
    switch (st.k) {
      case 'lobby': {
        const c = S.conf[seat] || {};
        const next = DATA.conf.find(x => c[x.k] === undefined);
        if (next) {
          const n = DATA.conf.indexOf(next) + 1;
          return { ...V, conf: next.k, kicker: `Secret confession ${n} of ${DATA.conf.length}`, title: next.q, input: { ph: next.ph, max: 60, btn: 'Save' }, note: 'Nobody sees this yet. It might come back to haunt you later.' };
        }
        const M = S.mine[seat];
        if (M && M.v === undefined) return { ...V, conf: 'mine', kicker: 'One last secret: a number', title: DATA.mine[M.q], num: { unit: '' }, btns: [{ label: "Can't answer that? Swap question", a: 'mineswap', ghost: 1 }], note: 'Answer honestly (rough is fine). Later, everyone tries to guess it.' };
        return { ...V, title: `You're in, ${nm(seat)}!`, text: 'While everyone joins: mimosas poured? Phone on silent? Little ones settled?', list: seats().map(s => `${em(s)} ${nm(s)}${S.conf[s] && Object.keys(S.conf[s]).length === DATA.conf.length && hasMine(s) ? ' ✓' : ' (writing…)'}`), ...(isCap ? { btns: [{ label: 'Everyone is in: start!', a: 'next' }] } : { note: 'Waiting for the captain to start.' }) };
      }
      case 'open': return { ...V, kicker: 'Previously, on 2026…', title: DATA.open.title, text: DATA.open.text, ...cont('Rewind!') };
      case 'intro': return { ...V, kicker: `Round ${st.r + 1} of ${ROUNDS.length}`, title: rd.title, text: (rd.story ? rd.story + '\n\n' : '') + rd.how, ...cont("Let's go") };
      case 'duos': { const p = partner(seat); return { ...V, kicker: 'Duo draw', title: p.length ? `You're with ${p.map(nm).join(' & ')}` : 'You go solo this time', text: p.length ? 'Find them, high-five, and get in sync.' : '', ...cont() }; }
      case 'stand': {
        const r = rankOf(seat), last = ranked()[ranked().length - 1];
        return { ...V, title: r === 1 ? "You're in the lead!" : `You're number ${r}`, text: seat === last && seats().length > 1 ? 'Last place takes a sip. Cheers! 🥂' : 'Check the leaderboard on the TV.', ...cont() };
      }
      case 'recap': return { ...V, kicker: 'Before the results…', title: 'Wait, that was all 2026?! 🤯', text: 'Look at the TV.', ...cont('Reveal the winner') };
      case 'final': {
        const r = rankOf(seat);
        return { ...V, title: r === 1 ? 'You won 2026! 🏆' : `You finished number ${r}`, text: DATA.wrap };
      }
      case 'mc': case 'tf': {
        if (ph === 'reveal') { const ok = a && a.v === st.a; return { ...V, title: ok ? 'Correct!' : a ? 'Not this time' : 'Too slow!', text: (ok ? gained() : `It was: ${st.k === 'tf' ? ['Fact', 'Fake'][st.a] : st.opts[st.a]}`) + (st.k === 'tf' && !ok ? '\nTake a sip 🥂' : ''), ...cont() }; }
        if (a) return { ...V, title: 'Locked in ✓', text: answered(), ...timer() };
        return { ...V, kicker: st.k === 'tf' ? 'Fact or fake?' : `${rd.title} · ${st.d || ''}`, q: st.q, opts: st.k === 'tf' ? ['Fact', 'Fake'] : st.opts, ...timer(), buzz: 1 };
      }
      case 'num': {
        if (ph === 'reveal') { const o = res().order || []; const i = o.indexOf(seat); return { ...V, title: i === 0 ? 'Closest!' : i > 0 ? `Number ${i + 1} closest` : 'No guess', text: `Answer: ${fmt(st.a)} ${st.unit}\n${gained()}`, ...cont() }; }
        if (a) return { ...V, title: `Locked in: ${fmt(a.v)}`, text: answered(), ...timer() };
        return { ...V, kicker: 'Closest number', q: st.q, num: { unit: st.unit }, ...timer(), buzz: 1 };
      }
      case 'mine': {
        const M = res();
        if (ph === 'skip') return { ...V, title: 'Everyone has been guessed', ...cont('Skip') };
        const mq = `${nm(M.subj)}: ${M.q}`;
        if (ph === 'reveal') { const o = res().order || []; const i = o.indexOf(seat); return { ...V, title: seat === M.subj ? `They guessed you!` : i === 0 ? 'Closest!' : i > 0 ? `Number ${i + 1} closest` : 'No guess', text: `${nm(M.subj)}'s answer: ${fmt(M.a)}\n${gained()}`, ...cont() }; }
        if (seat === M.subj) return { ...V, kicker: "It's about you!", title: 'Poker face', text: `${M.q}\nYou said ${fmt(M.a)}. Watch them guess.`, ...timer() };
        if (a) return { ...V, title: `Locked in: ${fmt(a.v)}`, text: answered() + '\nYou can still change it.', num: { unit: '' }, ...timer() };
        return { ...V, kicker: `${em(M.subj)} ${nm(M.subj)}'s 2026`, q: mq, num: { unit: '' }, ...timer(), buzz: 1 };
      }
      case 'who': {
        const R0 = res();
        if (ph === 'skip') return { ...V, title: 'No confessions left', ...cont('Skip') };
        if (ph === 'reveal') return { ...V, title: R0.author === seat ? `You fooled ${Object.values(S.ans[S.i] || {}).filter(x => x.v !== seat).length}!` : a && a.v === R0.author ? 'You read them like a book!' : `It was ${nm(R0.author)}`, text: gained(), ...cont() };
        const label = DATA.confLabel[R0.k] + ' "' + R0.text + '"';
        if (R0.author === seat) return { ...V, kicker: 'This one is yours!', title: 'Keep a straight face', text: label + '\nYou earn +150 for everyone who guesses wrong.', ...timer() };
        if (a) return { ...V, title: `You said ${nm(a.v)}`, text: answered() + '\nYou can still change your mind.', opts: whoOptions().map(s => `${em(s)} ${nm(s)}`), plain: 1, sel: whoOptions().indexOf(a.v), disabled: [whoOptions().indexOf(seat)], ...timer() };
        return { ...V, kicker: 'Whose 2026 is it?', q: label, opts: whoOptions().map(s => `${em(s)} ${nm(s)}`), plain: 1, disabled: [whoOptions().indexOf(seat)], ...timer(), buzz: 1 };
      }
      case 'sync': {
        const p = partner(seat);
        if (!p.length) return { ...V, title: 'Solo this round', text: 'No duo for you right now. Enjoy the show!' };
        const opts = st.duoOpts ? syncOpts(seat) : st.opts;
        if (ph === 'reveal') { const g = S.last[seat]; return { ...V, title: g ? 'Perfectly in sync! +400' : 'Out of sync!', text: `${p.map(nm).join(' & ')} picked: ${p.map(x => { const v = (S.ans[S.i] || {})[x]; return v === undefined ? 'nothing' : st.duoOpts ? nm(v.v) : st.opts[v.v]; }).join(', ')}`, ...cont() }; }
        if (a) return { ...V, title: 'Locked in ✓', text: `Waiting for ${p.map(nm).join(' & ')}… You can still change.`, opts, sel: st.duoOpts ? duoOf(seat).indexOf(a.v) : a.v, ...timer() };
        return { ...V, kicker: `In sync with ${p.map(nm).join(' & ')}?`, q: st.q, opts, ...timer(), buzz: 1 };
      }
      case 'act': {
        const A = res();
        if (ph === 'skip') return { ...V, title: 'No duo for this one', ...cont('Skip') };
        const actor = A.actor, isA = seat === actor, isG = (A.guessers || []).includes(seat);
        const gl = (A.guessers || []).map(nm).join(' & ') || 'everyone';
        if (ph === 'ready') return isA ? { ...V, kicker: 'You act!', title: `Act for ${gl}`, text: 'No talking, no sounds, no spelling. Press start when they are ready. You will see one 2026 moment at a time.', btns: [{ label: `Start ${st.secs}s`, a: 'start' }], buzz: 1 } : { ...V, kicker: isG ? 'You guess!' : 'Audience', title: isG ? `${nm(actor)} acts, you guess` : `${nm(actor)} acts for ${gl}`, text: isG ? 'Shout out your guesses.' : 'No helping! Laughing is allowed.' };
        if (ph === 'ask') {
          if (isA) return { ...V, kicker: `Item ${(A.idx || 0) + 1} of ${st.items.length} · ${A.got || 0} guessed`, big: st.items[A.idx || 0], btns: [{ label: 'Guessed it ✓', a: 'got' }, { label: 'Pass ›', a: 'pass', ghost: 1 }], ...timer() };
          return { ...V, kicker: `${A.got || 0} guessed so far`, title: isG ? 'Guess out loud!' : 'Watch and enjoy', text: `${nm(actor)} is acting.`, ...timer() };
        }
        return { ...V, title: `${A.got || 0} guessed!`, text: isA || isG ? gained() : 'Next duo up.', ...cont() };
      }
      case 'room': {
        const N = seats().length, Y = res().yes;
        if (ph === 'reveal') { const g = a && a.g; const off = g === undefined ? -1 : Math.abs(g - Y); return { ...V, title: off === 0 ? 'Spot on! 🔮' : off === 1 ? 'So close!' : `It was ${Y}`, text: `${Y} of ${N} said yes.${g !== undefined ? ` You guessed ${g}.` : ''}\n${gained()}`, ...cont() }; }
        if (!a) return { ...V, kicker: 'Read the room · only you see this', q: st.q, opts: ['Yes 🙋', 'No 🙅'], ...timer(), buzz: 1 };
        if (a.g === undefined) return { ...V, kicker: `You said ${a.y ? 'yes' : 'no'}. Now guess:`, q: `How many of the ${N} of you said yes?`, opts: Array.from({ length: N + 1 }, (_, i) => String(i)), plain: 1, ...timer() };
        return { ...V, title: 'Locked in ✓', text: `You said ${a.y ? 'yes' : 'no'} and guessed ${a.g}. You can still change your guess.`, opts: Array.from({ length: N + 1 }, (_, i) => String(i)), plain: 1, sel: a.g, ...timer() };
      }
      case 'hal': {
        if (ph === 'reveal') return { ...V, title: 'Hallelujah 🙏', text: 'Look at the TV.', ...cont() };
        if (a) return { ...V, title: 'Thank you ✓', text: answered(), ...timer() };
        return { ...V, kicker: 'Everything Hallelujah', q: st.q, input: { ph: 'e.g. the first coffee on a Saturday', max: 100 }, ...timer() };
      }
      case 'wager': {
        const bets = res().bets || {};
        if (ph === 'bet') {
          if (bets[seat] !== undefined) return { ...V, title: `You bet ${bets[seat]}`, text: `${Object.keys(bets).length}/${seats().length} bets in.` };
          const o = betOpts(seat);
          return { ...V, kicker: 'Final wager', title: 'How much do you bet?', text: `The question comes after the bets. Category: ${st.cat || '2026'}.`, btns: o.map((b, i) => ({ label: b === S.p[seat].score && b > 0 ? `All in: ${b}` : `${b} points`, a: 'bet:' + i, ghost: i === 0 ? 1 : 0 })), buzz: 1 };
        }
        if (ph === 'reveal') { const ok = a && a.v === st.a; return { ...V, title: ok ? 'You won the bet!' : 'Bet lost', text: (S.last[seat] ? (S.last[seat] > 0 ? '+' : '') + S.last[seat] + ' points' : 'Nothing gained, nothing lost') + (ok ? '' : '\nFinish your mimosa 🥂'), ...cont('To the results') }; }
        if (a) return { ...V, title: 'Locked in ✓', text: answered(), ...timer() };
        return { ...V, kicker: `Final question · you bet ${bets[seat] || 0}`, q: st.q, opts: st.opts, ...timer(), buzz: 1 };
      }
    }
    return V;
  }
  const fmt = n => typeof n === 'number' ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : esc(n);

  // ---- local (on-TV) answering overlay ----
  function openOverlay(seat) {
    const ov = $('#overlay');
    ov.hidden = false;
    ov.innerHTML = `<div class="ov-card"><p class="ov-who">Answering for ${esc(em(seat))} ${esc(nm(seat))}. Everyone else, look away!</p><div class="panel"></div><button class="ghost" id="ovx">Close</button></div>`;
    const draw = () => renderPanel(viewFor(seat), ov.querySelector('.panel'), m => { m.t === 'conf' ? handle(seat, m) : handle(seat, m); if (!ov.hidden) draw(); });
    draw();
    $('#ovx').onclick = closeOverlay;
  }
  function closeOverlay() { const ov = $('#overlay'); ov.hidden = true; ov.innerHTML = ''; }

  // ---- effects ----
  const fx = document.createElement('canvas');
  fx.id = 'fx'; document.body.append(fx);
  let parts = [], fxOn = false;
  function confetti(n = 120) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const W = fx.width = innerWidth, H = fx.height = innerHeight;
    const rd = round(step());
    const cols = [...(rd ? rd.col.slice(1) : LOBBY_COL), '#ffffff', '#c0c0c0'];
    for (let k = 0; k < n; k++) parts.push({ x: W * (.15 + Math.random() * .55), y: H * .6, vx: (Math.random() - .5) * 16, vy: -8 - Math.random() * 14, r: 5 + Math.random() * 7, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[k % cols.length] });
    if (!fxOn) { fxOn = true; requestAnimationFrame(frame); }
  }
  function frame() {
    const g = fx.getContext('2d');
    g.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(p => p.y < fx.height + 40);
    for (const p of parts) {
      p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore();
    }
    if (parts.length) requestAnimationFrame(frame); else { fxOn = false; g.clearRect(0, 0, fx.width, fx.height); }
  }
  function floatUp(e, seat) {
    if (document.querySelectorAll('.floaty').length > 14) return;
    const el = document.createElement('div');
    el.className = 'floaty';
    el.style.left = (4 + Math.random() * 60) + 'vw';
    el.innerHTML = `<span>${esc(e)}</span><small>${esc(nm(seat))}</small>`;
    document.body.append(el);
    setTimeout(() => el.remove(), 3600);
  }

  // ---- TV rendering ----
  function timeline(st) {
    // months light up as the quarter rounds are played; nothing about content
    const done = new Set();
    ROUNDS.forEach((r, i) => { if (r.months && (i < st.r || (i === st.r && st.k !== 'intro'))) r.months.forEach(m => done.add(m)); });
    if (st.k === 'final') MONTHS.forEach((_, m) => done.add(m));
    return `<div class="brand">REWIND <b>2026</b></div><ol class="months">${MONTHS.map((m, i) => `<li class="${done.has(i) ? 'on' : ''}">${m}</li>`).join('')}</ol>
      <div class="tools"><span class="net ${net === 'online' ? 'ok' : ''}" title="Connection">${net === 'online' ? '● online' : esc(net)}</span>${st.k !== 'lobby' && st.k !== 'final' ? '<button class="ghost" data-a="skipround" title="Skip the rest of this round">Skip round</button>' : ''}<button class="ghost" data-a="fs">${document.fullscreenElement ? 'Exit full screen' : 'Full screen'}</button>${st.k === 'lobby' ? '' : '<button class="ghost" data-a="restart">Restart</button>'}</div>`;
  }
  let prevPos = {}, prevBoard = '';
  function board(st) {
    const el = $('#board');
    const show = !['lobby', 'final', 'open', 'recap'].includes(st.k);
    document.body.classList.toggle('noboard', !show);
    if (!show) { el.innerHTML = ''; prevBoard = ''; return; }
    const r = ranked();
    const n = r.length;
    const html = `<p class="kicker">Leaderboard</p><ol>${r.map(s => {
      const g = S.last[s];
      return `<li data-s="${s}" class="${online(s) ? '' : 'off'}"><span class="rk">${rankOf(s)}</span><span class="av">${esc(em(s))}</span><span class="nm">${esc(nm(s))}${s === S.cap ? ' <i title="Captain">©</i>' : ''}</span><b>${S.p[s].score.toLocaleString('en-US')}</b>${g ? `<em class="${g > 0 ? 'up' : 'down'}">${g > 0 ? '+' : ''}${g}</em>` : ''}</li>`;
    }).join('')}</ol>${n ? '' : '<p class="small">No players yet</p>'}`;
    if (html === prevBoard) return;
    prevBoard = html;
    // FLIP: rows glide to their new place, once, when the order changes
    el.innerHTML = html;
    const now = {};
    el.querySelectorAll('li').forEach(li => { now[li.dataset.s] = li.getBoundingClientRect().top; });
    el.querySelectorAll('li').forEach(li => {
      const p = prevPos[li.dataset.s];
      if (p !== undefined && Math.abs(p - now[li.dataset.s]) > 2) {
        li.animate([{ transform: `translateY(${p - now[li.dataset.s]}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    });
    prevPos = now;
  }
  function chips(st) {
    if (S.phase !== 'ask' || !ANSWER.includes(st.k)) return '';
    const a = ans();
    return `<div class="status">${expected().map(s => a[s] !== undefined && (st.k !== 'room' || a[s].g !== undefined)
      ? `<span class="chip on">${esc(em(s))} ${esc(nm(s))} ✓</span>`
      : `<button class="chip" data-local="${s}" title="Answer on the TV for ${esc(nm(s))}">${esc(em(s))} ${esc(nm(s))}…</button>`).join('')}</div>`;
  }
  function bar() { return S.qEnd && S.phase === 'ask' ? `<div class="tbar"><i style="--d:${Math.max(0, S.qEnd - Date.now())}ms;--p:${(Math.max(0, S.qEnd - Date.now()) / (S.qEnd - S.qStart)).toFixed(3)}"></i><span id="tleft"></span></div>` : ''; }
  function optsHtml(st, list) {
    const a = ans(), rev = S.phase === 'reveal';
    return `<div class="opts ${list.length === 2 ? 'two' : ''}">${list.map((o, i) => {
      const pick = seats().filter(s => a[s] && a[s].v === i).map(s => `<em>${esc(em(s))} ${esc(nm(s))}</em>`).join('');
      const cls = rev ? (st.a !== undefined ? (i === st.a ? 'right' : 'wrong') : (pick ? 'picked' : 'dim')) : '';
      return `<div class="opt o${i % 4} ${cls}"><span class="sh">${SHAPES[i % 4]}</span><span class="ot">${esc(o)}</span>${rev ? `<span class="tags">${pick}</span>` : ''}</div>`;
    }).join('')}</div>`;
  }
  const factHtml = st => S.phase === 'reveal' && st.fact ? `<p class="fact">${esc(st.fact)}</p>` : '';
  const diff = st => st.d ? `<span class="diff ${st.d}">${st.d}${st.d === 'hard' ? ' · 1.5×' : ''}</span>` : '';

  function stage(st) {
    const rd = round(st);
    switch (st.k) {
      case 'lobby': {
        const qr = qrcode(0, 'M'); qr.addData(joinUrl()); qr.make();
        const pl = seats().map(s => { const c = S.conf[s] ? Object.keys(S.conf[s]).length : 0; return `<button class="pchip ${online(s) ? 'on' : ''}" data-cap="${s}" title="Click to make captain"><span class="av">${esc(em(s))}</span><b>${esc(nm(s))}${s === S.cap ? ' ©' : ''}</b><small>${online(s) ? (c >= DATA.conf.length && hasMine(s) ? 'Ready' : `Secrets ${c + (hasMine(s) ? 1 : 0)}/${DATA.conf.length + 1}`) : 'Phone asleep'}</small></button>`; }).join('');
        return `<div class="lobby"><div class="copy"><p class="kicker">The year-in-review party game</p><h1 class="mega">REWIND<span>2026</span></h1><p class="lede">${esc(DATA.tagline)}</p>${songLine(DATA.songs.lobby, 'While everyone joins')}
          <div class="pls">${pl || '<p class="small">Waiting for phones…</p>'}</div>
          <div class="row"><button data-a="start">Start the game</button><button class="ghost" data-a="reset">New game</button><button class="ghost" data-a="fs">Full screen</button></div>
          <p class="small">© = captain: their phone moves the game on. Click a player to make them captain. TV keys: → or Space next, ← back, F full screen.</p></div>
          <div class="qrbox">${qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true })}<p>Scan to join · up to ${MAXP} players</p><small>${esc(joinUrl())}</small><span class="net">${net === 'online' ? 'Game online' : esc(net)}${R && R.up ? ' · backup route ready' : ''}</span></div></div>`;
      }
      case 'open': return `<div class="intro open"><p class="kicker">Previously, on 2026…</p><h1 class="mega">${esc(DATA.open.title)}</h1><ol class="rules"><li><b>${ROUNDS.length} rounds</b>, January to December: about ${STEPS.filter(x => !['lobby', 'open', 'intro', 'duos', 'stand', 'final'].includes(x.k)).length} questions and challenges.</li><li><b>Answer on your phone.</b> Right and fast scores most.</li><li><b>Live leaderboard</b> on the right. Watch it move.</li><li><b>🥂 Checkpoints:</b> last place sips their mimosa.</li><li><b>Captain ©</b> ${esc(S.cap ? em(S.cap) + ' ' + nm(S.cap) : '')} moves the game on.</li></ol><p class="lede">${seats().length} players. One winner. Let's rewind.</p></div>`;
      case 'intro': return `<div class="intro"><p class="kicker">Round ${st.r + 1} of ${ROUNDS.length} · ${esc(rd.sub)}</p><h1 class="mega">${esc(rd.title)}</h1>${rd.story ? `<p class="story">${esc(rd.story)}</p>` : ''}<p class="emo">${esc(rd.emo)}</p><p class="lede">${esc(rd.how)}</p>${songLine(rd.song)}</div>`;
      case 'duos': return `<div class="intro"><p class="kicker">Duo draw</p><h1>Your random duos</h1><div class="duos">${(S.duos || []).map((p, i) => `<div class="duo" style="--i:${i}">${p.map(s => `<span>${esc(em(s))} ${esc(nm(s))}</span>`).join('<i>+</i>')}</div>`).join('')}</div><p class="lede">Find your partner. Sit together.</p></div>`;
      case 'stand': {
        const r = ranked(), last = r[r.length - 1];
        const lead = r.filter(s => S.p[s].score === S.p[r[0]].score);
        return `<div class="intro stand"><p class="kicker">Standings</p><h1>${lead.length > 1 ? 'Tied at the top!' : `${esc(em(r[0]))} ${esc(nm(r[0]))} leads`}</h1><div class="podium">${r.slice(0, 3).map((s, i) => `<div class="pod p${i + 1}"><span class="av">${esc(em(s))}</span><b>${esc(nm(s))}</b><small>${S.p[s].score.toLocaleString('en-US')}</small></div>`).join('')}</div>
          ${r.length > 1 ? `<p class="lede sip">🥂 ${esc(nm(last))}, last place takes a sip.</p>` : ''}</div>`;
      }
      case 'mc': case 'tf': {
        const list = st.k === 'tf' ? ['Fact', 'Fake'] : st.opts;
        return `<div class="qcard"><p class="kicker">${esc(rd.title)} · Q${st.j + 1}/${st.n} ${diff(st)}</p><h2>${esc(st.q)}</h2>${optsHtml(st, list)}${bar()}${chips(st)}${factHtml(st)}${S.phase === 'reveal' && st.k === 'tf' ? '<p class="small">Wrong? Take a sip 🥂</p>' : ''}</div>`;
      }
      case 'num': {
        const a = ans();
        let body = '';
        if (S.phase === 'reveal') {
          const o = res().order || [];
          body = `<div class="bigans">${fmt(st.a)} <small>${esc(st.unit)}</small></div><ol class="guesses">${o.map((s, i) => `<li class="${i < 3 ? 'top' : ''}"><span>${esc(em(s))} ${esc(nm(s))}</span><b>${fmt(a[s].v)}</b>${S.last[s] ? `<em>+${S.last[s]}</em>` : ''}</li>`).join('')}</ol>`;
        }
        return `<div class="qcard"><p class="kicker">${esc(rd.title)} · Q${st.j + 1}/${st.n}</p><h2>${esc(st.q)}</h2>${body}${bar()}${chips(st)}${factHtml(st)}</div>`;
      }
      case 'mine': {
        const M = res(), a = ans();
        if (S.phase === 'skip') return `<div class="intro"><h1>Everyone has been guessed</h1><p class="lede">Moving on!</p></div>`;
        let body = '';
        if (S.phase === 'reveal') {
          const o = res().order || [];
          body = `<div class="bigans">${fmt(M.a)}</div><ol class="guesses">${o.map((s, i) => `<li class="${i < 3 ? 'top' : ''}"><span>${esc(em(s))} ${esc(nm(s))}</span><b>${fmt(a[s].v)}</b>${S.last[s] ? `<em>+${S.last[s]}</em>` : ''}</li>`).join('')}</ol>`;
        } else body = `<p class="lede">${esc(nm(M.subj))} already answered in the lobby. Everyone else: type your guess.</p>`;
        return `<div class="qcard"><p class="kicker">${esc(rd.title)} · ${M.n}/${M.of}</p><p class="mine-who">${esc(em(M.subj))} ${esc(nm(M.subj))}</p><h2>${esc(M.q)}</h2>${body}${bar()}${chips(st)}</div>`;
      }
      case 'who': {
        const R0 = res();
        if (S.phase === 'skip') return `<div class="intro"><h1>No more confessions</h1><p class="lede">Nobody wrote anything else. Moving on!</p></div>`;
        const a = ans();
        let body = '';
        if (S.phase === 'reveal') {
          body = `<p class="result">It was ${esc(em(R0.author))} ${esc(nm(R0.author))}!</p><div class="votes">${expected().filter(s => a[s]).map(s => `<span class="${a[s].v === R0.author ? 'ok' : ''}">${esc(em(s))} ${esc(nm(s))} → ${esc(nm(a[s].v))}</span>`).join('')}</div>`;
        }
        return `<div class="qcard"><p class="kicker">Whose 2026 is it? · ${st.j + 1}/${st.n}</p><p class="lede">${esc(DATA.confLabel[R0.k])}</p><h2 class="quote">“${esc(R0.text)}”</h2>${body}${bar()}${chips(st)}</div>`;
      }
      case 'sync': {
        const a = ans();
        let body = '';
        if (!st.duoOpts) body = optsHtml(st, st.opts);
        if (S.phase === 'reveal') {
          body += `<div class="syncs">${(S.duos || []).map(p => { const ok = p.length > 1 && p.every(s => a[s] && a[s].v === (a[p[0]] || {}).v); return `<div class="sy ${ok ? 'ok' : ''}">${p.map(s => `<span>${esc(em(s))} ${esc(nm(s))}: <b>${a[s] ? esc(st.duoOpts ? nm(a[s].v) : st.opts[a[s].v]) : '—'}</b></span>`).join('')}<strong>${ok ? 'In sync +400' : p.length > 1 ? 'Out of sync' : 'Solo'}</strong></div>`; }).join('')}</div>`;
        } else if (st.duoOpts) body = '<p class="lede">Pick yourself or your duo partner on your phone.</p>';
        return `<div class="qcard"><p class="kicker">In Sync · ${st.j + 1}/${st.n}</p><h2>${esc(st.q)}</h2>${S.phase === 'reveal' && !st.duoOpts ? '' : ''}${body}${bar()}${chips(st)}</div>`;
      }
      case 'act': {
        const A = res();
        if (S.phase === 'skip') return `<div class="intro"><h1>No duo left for this one</h1></div>`;
        const who = `${esc(em(A.actor))} ${esc(nm(A.actor))} acts · ${(A.guessers || []).map(s => `${esc(em(s))} ${esc(nm(s))}`).join(' & ') || 'everyone'} guess${(A.guessers || []).length === 1 ? 'es' : ''}`;
        const n = STEPS.filter(x => x.k === 'act' && x.r === st.r).indexOf(st) + 1;
        if (S.phase === 'ready') return `<div class="intro"><p class="kicker">Act it out · duo ${n}</p><h1>${who}</h1><p class="lede">${esc(nm(A.actor))}, press start on your phone when ready. ${st.secs} seconds.</p><div class="row"><button data-a="actstart">Start timer</button></div></div>`;
        if (S.phase === 'ask') return `<div class="intro act"><p class="kicker">Act it out · duo ${n}</p><h1>${who}</h1><div class="count"><b>${A.got || 0}</b><small>guessed</small></div>${bar()}<p class="small">Only ${esc(nm(A.actor))}'s phone shows the 2026 moments.</p></div>`;
        return `<div class="intro"><p class="kicker">Act it out · duo ${n}</p><h1>${A.got || 0} guessed!</h1><ul class="items">${st.items.map((t, i) => `<li class="${A.log && A.log[i] ? 'ok' : A.log && A.log[i] === 0 ? 'no' : 'na'}">${esc(t)}</li>`).join('')}</ul><p class="lede">+${250 * (A.got || 0)} each for ${[A.actor, ...(A.guessers || [])].map(x => `${esc(em(x))} ${esc(nm(x))}`).join(' & ')}.</p></div>`;
      }
      case 'room': {
        const a = ans(), N = seats().length;
        let body = '<p class="lede">Answer secretly on your phone, then guess how many of you said yes.</p>';
        if (S.phase === 'reveal') {
          const Y = res().yes || 0;
          const col = (lab, f) => `<div class="sy rm"><strong>${lab}</strong>${seats().filter(f).map(s => `<span>${esc(em(s))} ${esc(nm(s))}</span>`).join('') || '<span>nobody</span>'}</div>`;
          body = `<div class="bigans">${Y} <small>of ${N} said yes</small></div><div class="syncs">${col('🙋 Yes', s => a[s] && a[s].y)}${col('🙅 No', s => a[s] && !a[s].y)}</div><div class="votes">${seats().filter(s => a[s] && a[s].g !== undefined).map(s => `<span class="${Math.abs(a[s].g - Y) <= 1 ? 'ok' : ''}">${esc(em(s))} ${esc(nm(s))} guessed ${a[s].g}${S.last[s] ? ` +${S.last[s]}` : ''}</span>`).join('')}</div>`;
        }
        return `<div class="qcard"><p class="kicker">${esc(rd.title)} · ${st.j + 1}/${st.n}</p><h2>${esc(st.q)}</h2>${body}${bar()}${chips(st)}</div>`;
      }
      case 'hal': {
        const a = ans();
        const body = S.phase === 'reveal' ? `<div class="wall">${seats().filter(s => a[s]).map((s, i) => `<div class="note" style="--r:${(i * 37 % 10) - 5}deg"><p>${esc(a[s].v)}</p><small>${esc(em(s))} ${esc(nm(s))}</small></div>`).join('')}</div>` : '<p class="lede">Type it on your phone. Small and real is perfect.</p>';
        return `<div class="qcard"><p class="kicker">Everything Hallelujah</p><h2>${esc(st.q)}</h2>${body}${bar()}${chips(st)}</div>`;
      }
      case 'wager': {
        const bets = res().bets || {};
        if (S.phase === 'bet') return `<div class="intro"><p class="kicker">Final wager</p><h1>Place your bets</h1><p class="lede">The category is: <b>${esc(st.cat || '2026')}</b>. Bet on your phone.</p><div class="status">${seats().map(s => `<span class="chip ${bets[s] !== undefined ? 'on' : ''}">${esc(em(s))} ${esc(nm(s))}${bets[s] !== undefined ? ' ✓' : '…'}</span>`).join('')}</div></div>`;
        const reveal = S.phase === 'reveal' ? `<div class="votes">${seats().map(s => `<span class="${S.last[s] > 0 ? 'ok' : ''}">${esc(em(s))} ${esc(nm(s))}: ${S.last[s] > 0 ? '+' : ''}${S.last[s] || 0}</span>`).join('')}</div>` : '';
        return `<div class="qcard"><p class="kicker">Final wager ${diff(st)}</p><h2>${esc(st.q)}</h2>${optsHtml(st, st.opts)}${bar()}${chips(st)}${reveal}${factHtml(st)}</div>`;
      }
      case 'recap': {
        const done = STEPS.map((x, i) => ({ x, i })).filter(({ x, i }) => i < S.i && ['mc', 'num', 'wager'].includes(x.k) && S.ans[i] && Object.keys(S.ans[i]).length);
        const pickN = done.length > 16 ? Array.from({ length: 16 }, (_, j) => done[Math.floor(j * done.length / 16)]) : done;
        const cards = pickN.map(({ x }, j) => `<div class="rc" style="--i:${j}"><small>${esc(x.q)}</small><b>${x.k === 'num' ? `${fmt(x.a)} ${esc(x.unit)}` : esc(x.opts[x.a])}</b></div>`).join('');
        return `<div class="recap"><p class="kicker">Before the results…</p><h1 class="mega">Wait, that was <span>all 2026?!</span></h1><div class="rcs">${cards}</div><p class="lede rc-end" style="--i:${pickN.length}">Every single thing you just played happened this year. 🤯</p>${songLine(DATA.songs.recap, 'Play us out')}</div>`;
      }
      case 'final': return finale();
    }
    return '';
  }
const songLine = (so, lab = 'Round soundtrack') => so ? `<p class="song">🎵 ${lab}: <b>${esc(so.t)}</b> · ${esc(so.a)}<small>The captain can start it on Spotify from their phone</small></p>` : '';
  function finale() {
    const r = ranked();
    const st = s => stat(s);
    const pick = (f, min = 0) => { let best = null, bv = -Infinity; for (const s of r) { const v = f(s); if (v > bv && v > min) { bv = v; best = s; } } return best && { s: best, v: bv }; };
    const fast = pick(s => st(s).tn >= 3 ? -st(s).tsum / st(s).tn : -Infinity, -Infinity);
    const awards = [
      ['🎯', 'Most correct answers', pick(s => st(s).right), v => `${v} right`],
      ['⚡', 'Fastest fingers', fast, v => `${(-v / 1000).toFixed(1)}s average`],
      ['🕵️', 'Best mind reader', pick(s => st(s).reads), v => `${v} confessions cracked`],
      ['🤥', 'Master bluffer', pick(s => st(s).fooled), v => `fooled ${v} times`],
      ['🔮', 'Reads the room best', pick(s => st(s).room), v => `${v} spot-on guesses`],
      ['🎭', 'Charades star', pick(s => st(s).act), v => `${v} moments guessed`],
      ['🚀', 'Biggest single jump', pick(s => st(s).best), v => `+${v} in one go`],
    ].filter(x => x[2]);
    const w = r.filter(s => S.p[s].score === S.p[r[0]].score);
    return `<div class="final"><div><p class="kicker">That's a wrap on 2026</p><h1 class="mega">${w.length > 1 ? 'A tie!' : `${esc(em(r[0]))} ${esc(nm(r[0]))}`}<span>${w.length > 1 ? w.map(nm).map(esc).join(' & ') : 'wins 2026'}</span></h1>
      <ol class="finals">${r.map(s => `<li><span>${rankOf(s)}</span><i>${esc(em(s))}</i><b>${esc(nm(s))}</b><em>${S.p[s].score.toLocaleString('en-US')}</em></li>`).join('')}</ol></div>
      <div class="wrapped"><p class="kicker">Your group's 2026 Wrapped</p>${awards.map(([e, t, x, f]) => `<div class="aw"><span>${e}</span><div><small>${esc(t)}</small><b>${esc(em(x.s))} ${esc(nm(x.s))}</b><em>${esc(f(x.v))}</em></div></div>`).join('')}
      <p class="lede">${esc(DATA.wrap)}</p><div class="row"><button class="ghost" data-a="restart">Play again</button></div></div></div>`;
  }

  let lastKey = null, lastHtml = null, tickT, bgKey = null;
  function renderTV() {
    const st = step(), rd = round(st);
    theme(document.body, rd ? rd.col : LOBBY_COL);
    const bk = rd ? rd.id : 'lobby';
    if (bk !== bgKey) { bgKey = bk; const L = document.querySelectorAll('#bg .layer'); const on = [...L].findIndex(x => x.classList.contains('on')); const nx = L[on === 0 ? 1 : 0]; nx.dataset.r = bk; nx.style.setProperty('--b1', (rd ? rd.col : LOBBY_COL)[1]); nx.style.setProperty('--b2', (rd ? rd.col : LOBBY_COL)[2]); nx.classList.add('on'); L[on === 0 ? 0 : 1].classList.remove('on'); $('#bgnum').textContent = rd && rd.months ? MONTHS[rd.months[0]].toUpperCase() : '2026'; }
    $('#hud').innerHTML = timeline(st);
    board(st);
    const sg = $('#stage');
    const html = stage(st) + (st.k === 'lobby' || st.k === 'final' ? '' : `<button id="nextBtn" class="ghost" title="Next (→)">${nextLabel(st)} ›</button>`);
    const key = S.i + '|' + S.phase;
    if (!(key === lastKey && html === lastHtml)) {
      sg.className = `k-${st.k} ph-${S.phase}` + (key === lastKey ? ' still' : '');
      if (key !== lastKey) sg.scrollTop = 0;
      lastKey = key; lastHtml = html;
      sg.innerHTML = html;
      requestAnimationFrame(() => document.querySelectorAll('.tbar').forEach(b => b.classList.add('go')));
    }
    clearInterval(tickT);
    if (S.qEnd && S.phase === 'ask') {
      let lastS = -1;
      const t = () => {
        const left = Math.max(0, Math.ceil((S.qEnd - Date.now()) / 1000));
        const el = $('#tleft'); if (el) el.textContent = left + 's';
        if (left !== lastS) { if (left > 0 && left <= 5) sfx.tick(); lastS = left; }
        if (!left) clearInterval(tickT);
      };
      t(); tickT = setInterval(t, 250);
    }
  }
  function nextLabel(st) {
    if (ANSWER.includes(st.k) && S.phase === 'ask') return 'Reveal now';
    if (st.k === 'wager' && S.phase === 'bet') return 'Lock bets';
    if (st.k === 'act' && S.phase === 'ready') return 'Start timer';
    if (st.k === 'act' && S.phase === 'ask') return 'Stop';
    return 'Next';
  }

  document.body.addEventListener('click', e => {
    if (e.target.closest('#overlay')) return;
    audio();
    if (e.target.closest('#nextBtn')) return tvNext();
    const l = e.target.closest('[data-local]');
    if (l) return openOverlay(+l.dataset.local);
    const cp = e.target.closest('[data-cap]');
    if (cp) { S.cap = +cp.dataset.cap; toast(`${nm(S.cap)} is now the captain`); return update(); }
    const a = e.target.closest('[data-a]');
    if (!a) return;
    const k = a.dataset.a;
    if (k === 'reset') { const room = S.room, key = S.key; S = fresh(); S.room = room; S.key = key; newPlan(); for (const c of conns.keys()) { try { c.close(); } catch {} } conns.clear(); update(); return; }
    if (k === 'fs') return fs();
    if (k === 'restart') return askRestart();
    if (k === 'start') return tvNext();
    if (k === 'skipround') return skipRound();
    if (k === 'actstart') return act('start');
  });
  document.addEventListener('fullscreenchange', () => { $('#hud').innerHTML = timeline(step()); });
  function askRestart() {
    const ov = $('#overlay');
    ov.hidden = false;
    ov.innerHTML = `<div class="ov-card"><h2>Restart the game?</h2><p>Back to the lobby. Scores are cleared. Players and their confessions stay.</p>
      <div class="row"><button id="rsYes">Restart</button><button class="ghost" id="rsNo">Keep playing</button></div></div>`;
    $('#rsYes').onclick = () => {
      closeOverlay();
      const keep = { p: S.p, order: S.order, conf: S.conf, mine: S.mine, cap: S.cap };
      Object.assign(S, blank(), keep);
      newPlan();
      for (const s of seats()) S.p[s].score = 0;
      prevPos = {};
      update();
    };
    $('#rsNo').onclick = closeOverlay;
  }
  function fs() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch {} }
  addEventListener('keydown', e => {
    if (!$('#overlay').hidden) { if (e.key === 'Escape') closeOverlay(); return; }
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) { e.preventDefault(); tvNext(); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
    if (e.key === 'f' || e.key === 'F') fs();
  });

  renderTV();
  arm();
  openPeer();
  // keep phones' views fresh (scores, answered counts) without flooding
  setInterval(() => { if (Date.now() - upT > 4000) { upT = Date.now(); broadcast(); } }, 5000);

  const relayConns = new Map();
  relay(S.key, ['up'], env => {
    if (!env || typeof env.cid !== 'string' || !env.d) return;
    let pc = relayConns.get(env.cid);
    if (!pc) { pc = { open: true, relay: true, close() { conns.delete(pc); relayConns.delete(env.cid); }, send: m => R && R.pub('down/' + env.cid, m) }; relayConns.set(env.cid, pc); }
    pc.last = Date.now();
    if (env.d.t !== 'hello' && !conns.has(pc)) {
      const seat = seats().find(x => S.p[x].cid === env.cid);
      if (seat) { conns.set(pc, seat); update(); }
    }
    if (env.d.t === 'ping') return;
    onData(pc, env.d);
  }, () => { renderTV(); setTimeout(() => R && R.pub('down/all', { t: 'who' }), 400); }).then(r => { R = r; }).catch(() => {});
  setInterval(() => {
    let gone = false;
    for (const [cid, pc] of relayConns) if (Date.now() - pc.last > 35000) { conns.delete(pc); relayConns.delete(cid); gone = true; }
    if (gone) renderTV();
  }, 10000);
  window.__r26 = { get S() { return S; }, get STEPS() { return STEPS; }, go, tvNext };
}

ROOM ? phone() : host();

setInterval(async () => {
  try {
    const v = (await (await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' })).text()).trim();
    if (!v || !window.APP_V || v === window.APP_V) return;
    const last = +(sessionStorage.getItem('r26-reload') || 0);
    if (Date.now() - last < 10 * 60000) return;
    sessionStorage.setItem('r26-reload', Date.now());
    location.reload();
  } catch {}
}, 60000);
}
