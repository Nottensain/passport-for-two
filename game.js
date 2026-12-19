{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Q = new URLSearchParams(location.search);
const ROOM = Q.get('room');
const PS = Q.get('ps'); // optional self-hosted signalling server (testing)
const PEER_OPTS = PS ? { host: PS, port: +(Q.get('pp') || 9000), path: '/', secure: false, debug: 1 } : { debug: 1 };
const PREFIX = 'passport4two-';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

// ---------- content ----------
function decode() {
  const b = atob(window.TRIP_DATA);
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
}
const TRIP = decode();
const CITIES = TRIP.cities;
function build() {
  const out = [{ k: 'lobby', c: 0 }];
  (TRIP.intro || []).forEach(s => out.push({ ...s, c: 0 }));
  CITIES.forEach((city, ci) => {
    if (ci > 0) out.push({ k: 'fly', c: ci });
    out.push({ k: 'arrive', c: ci });
    city.steps.forEach(s => out.push({ ...s, c: ci }));
    out.push({ k: 'stamp', c: ci });
  });
  out.push({ k: 'album', c: CITIES.length - 1 });
  out.push({ k: 'final', c: CITIES.length - 1 });
  return out;
}
const STEPS = build();
const ASK = ['trivia', 'guess', 'likely', 'text'];

function theme(el, c) {
  const [a, b, x] = c.col;
  el.style.setProperty('--c1', a); el.style.setProperty('--c2', b); el.style.setProperty('--c3', x);
}

// ---------- images (Wikipedia, loaded by the browser) ----------
const IMG = {};
function imgUrl(title) {
  if (!title) return Promise.resolve(null);
  if (/^https?:/.test(title)) return Promise.resolve(title);
  if (!IMG[title]) {
    IMG[title] = fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')))
      .then(r => r.json())
      .then(j => {
        const o = j.originalimage, t = j.thumbnail;
        if (o && t && o.width > 2000) return { u: t.source.replace(/\/\d+px-/, '/1920px-'), f: o.source };
        return o ? { u: o.source } : t ? { u: t.source } : null;
      })
      .then(x => x && new Promise(res => {
        const im = new Image();
        im.onload = () => res(im.src);
        im.onerror = () => { if (x.f && im.src !== x.f) im.src = x.f; else res(null); };
        im.src = x.u;
      }))
      .catch(() => null);
  }
  return IMG[title];
}

// ---------- sound ----------
let AC;
function audio() { try { AC = AC || new AudioContext(); AC.resume(); } catch {} }
function tone(freqs, dur = .18, type = 'sine', gap = .09) {
  if (!AC) return;
  freqs.forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * gap;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + .05);
  });
}
const sfx = {
  ding: () => tone([660, 880, 1320]),
  buzz: () => tone([220, 180], .25, 'square', .12),
  stamp: () => tone([120, 90], .3, 'triangle', .05),
  tick: () => tone([1000], .05, 'square'),
  end: () => tone([880, 660, 440, 880], .3, 'triangle', .15),
};

// ---------- shared phone/overlay renderer ----------
function renderPanel(v, el, send) {
  const head = `<div class="ph-top"><span>${esc(v.city)}</span><span>${esc(v.me)} · ${v.score} pts</span></div>`;
  let body = '';
  if (v.mission) body += `<div class="ph-mission"><b>Your secret mission</b><p>${esc(v.mission)}</p><div class="row"><button data-m="mok">Mission accomplished</button><button class="ghost" data-m="mfail">I chickened out</button></div></div>`;
  if (v.title) body += `<h2>${esc(v.title)}</h2>`;
  if (v.text) body += `<p class="ph-text">${esc(v.text)}</p>`;
  if (v.q) body += `<p class="ph-q">${esc(v.q)}</p>`;
  if (v.opts) body += `<div class="ph-opts">${v.opts.map((o, i) => `<button data-o="${i}">${esc(o)}</button>`).join('')}</div>`;
  if (v.input) body += `<form class="ph-form"><textarea maxlength="140" rows="3" placeholder="Type your answer…"></textarea><button>Send</button></form>`;
  if (v.photo) body += `<div class="ph-photos"><label class="ph-photo"><input type="file" accept="image/*" capture="environment" hidden><span>📷 Take a photo</span></label><label class="ph-photo alt"><input type="file" accept="image/*" hidden><span>🖼️ Choose from gallery</span></label></div><p class="ph-hint">Camera acting up? Take the picture with your normal camera app, then tap “Choose from gallery”.</p><p class="ph-up" hidden>Sending to the TV…</p>`;
  if (v.timerLeft > 0) body += `<div class="ph-timer" aria-live="polite"></div>`;
  if (v.links) body += `<div class="ph-links">${v.links.map(l => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>`;
  if (v.btns) body += `<div class="ph-btns">${v.btns.map((b, i) => `<button data-b="${i}" class="${b.ghost ? 'ghost' : ''}">${esc(b.label)}</button>`).join('')}</div>`;
  el.innerHTML = head + `<div class="ph-body">${body}</div>`;
  el.onclick = e => {
    const o = e.target.closest('[data-o]'), b = e.target.closest('[data-b]'), m = e.target.closest('[data-m]');
    if (m) send({ t: 'act', a: m.dataset.m });
    if (o) send({ t: 'ans', id: v.id, val: +o.dataset.o });
    if (b) send({ t: 'act', id: v.id, a: v.btns[+b.dataset.b].a });
  };
  clearInterval(el._t);
  const tm = el.querySelector('.ph-timer');
  if (tm) {
    const end = Date.now() + v.timerLeft;
    const t = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      tm.textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : "Time's up!";
      if (!left) { clearInterval(el._t); try { navigator.vibrate && navigator.vibrate([300, 100, 300]); } catch {} }
    };
    t(); el._t = setInterval(t, 250);
  }
  el.querySelectorAll('.ph-photo input').forEach(fi => {
    fi.onclick = () => { picking = Date.now(); };
    fi.onchange = async () => {
      picking = 0;
      const file = fi.files[0], up = el.querySelector('.ph-up');
      if (!file) return flushPending();
      up.hidden = false; up.textContent = 'Sending to the TV…';
      try {
        const data = await shrink(file);
        send({ t: 'photo', id: v.id, data });
        setTimeout(() => { if (up.isConnected) up.textContent = 'Still sending… If it does not appear on the TV in a few seconds, choose the photo again, or tap “Skip this photo”.'; }, 15000);
      } catch { up.textContent = "That photo didn't work. Try another one, or take a screenshot of it and send that."; }
      flushPending();
    };
  });
  const f = el.querySelector('form');
  if (f) f.onsubmit = e => {
    e.preventDefault();
    const val = f.querySelector('textarea').value.trim();
    if (val) send({ t: 'ans', id: v.id, val });
  };
}

// while the camera or gallery is open, hold back screen redraws so the picker isn't destroyed
let picking = 0, pendingView = null, pendingRender = null;
function flushPending() { const f = pendingRender; pendingRender = null; if (f) setTimeout(f, 50); }
addEventListener('focus', () => { if (picking) setTimeout(() => { if (picking && Date.now() - picking > 1500) { picking = 0; flushPending(); } }, 1500); });
function shrink(file, max = 960) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', .72));
    };
    im.onerror = rej;
    im.src = url;
  });
}

// ---------- backup route: encrypted relay over public MQTT brokers ----------
// Used when a direct (WebRTC) phone-to-laptop link can't be made. Messages are
// AES-GCM encrypted with a key that only travels inside the QR code link.
const BROKERS = Q.get('mq') ? [Q.get('mq')] : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
async function relay(K, topics, onMsg, onUp) {
  const enc = new TextEncoder();
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  const base = 'p4t/' + [...(await h('topic:' + K)).slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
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
      const c = mqtt.connect(url, { clientId: 'p4t_' + rid(), clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 30 });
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

// keep the screen awake while playing (phones and laptop)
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

// =====================================================================
// PHONE
// =====================================================================
function phone() {
  document.body.className = 'phone';
  $('#hud').remove();
  const root = $('#stage');
  const K = Q.get('k');
  let cid = store.get('p4t-cid');
  if (!cid) { cid = Math.random().toString(36).slice(2); store.set('p4t-cid', cid); }
  let name = store.get('p4t-name') || '';
  let peer, conn, lastId = null, lastKey = '', retrying = false, mode = null, R = null, fbT, pingT;

  const bar = document.createElement('div');
  bar.id = 'status';
  document.body.append(bar);
  const setStatus = (s, ok) => { bar.textContent = s; bar.className = ok ? 'ok' : ''; };

  function ask() {
    root.innerHTML = `<div class="ph-body join"><p class="kicker">Passport for Two</p><h2>What should we call you?</h2>
      <form class="ph-form"><input id="nm" maxlength="16" autocomplete="off" value="${esc(name)}" placeholder="Your first name"><button>Board the plane</button></form></div>`;
    const f = root.querySelector('form');
    f.onsubmit = e => {
      e.preventDefault();
      name = $('#nm').value.trim();
      if (!name) return;
      store.set('p4t-name', name);
      start();
    };
  }
  function onData(d) {
    if (d.t === 'full') { root.innerHTML = '<div class="ph-body"><h2>This trip is full</h2><p class="ph-text">Two passports are already on board. Ask for a new game on the TV.</p></div>'; return; }
    if (d.t !== 'view') return;
    if (mode === 'relay') setStatus('Connected (backup route)', true);
    const v = d.view;
    theme(document.body, { col: v.col });
    // skip identical updates, so typing is never interrupted
    const key = JSON.stringify({ ...v, timerLeft: v.timerLeft ? 1 : 0 });
    if (key === lastKey && root.querySelector('.ph-top')) return;
    if (picking && Date.now() - picking < 180000 && v.id === lastId) { pendingRender = () => onData(d); return; }
    lastKey = key;
    if (v.id !== lastId && v.buzz) { try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch {} }
    // keep whatever was being typed if the same question is redrawn
    const ta = root.querySelector('textarea');
    const draft = ta && v.id === lastId ? ta.value : '', focused = ta && document.activeElement === ta;
    lastId = v.id;
    renderPanel(v, root, send);
    const nt = root.querySelector('textarea');
    if (nt && (draft || focused)) { nt.value = draft; if (focused) { nt.focus(); try { nt.setSelectionRange(draft.length, draft.length); } catch {} } }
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
    setStatus('Connecting…');
    try { peer = new Peer(PEER_OPTS); } catch { return fallbackSoon(0); }
    peer.on('open', () => {
      conn = peer.connect(PREFIX + ROOM, { reliable: true });
      conn.on('open', () => {
        if (mode === 'relay') { try { peer.destroy(); } catch {} return; }
        mode = 'rtc'; clearTimeout(fbT);
        setStatus('Connected', true); conn.send({ t: 'hello', cid, name });
      });
      conn.on('data', onData);
      conn.on('close', retry);
      conn.on('error', retry);
    });
    peer.on('error', retry);
    peer.on('disconnected', retry);
  }
  function fallbackSoon(ms = 7000) {
    if (!K || R) return;
    clearTimeout(fbT);
    fbT = setTimeout(async () => {
      if (mode === 'rtc' || R) return;
      setStatus('Trying the backup route…');
      try {
        R = await relay(K, ['down/' + cid, 'down/all'], d => d.t === 'who' ? R.pub('up', { cid, d: { t: 'hello', cid, name } }) : onData(d), () => { if (mode === 'relay') R.pub('up', { cid, d: { t: 'hello', cid, name } }); });
        mode = 'relay';
        try { peer && peer.destroy(); } catch {}
        const hello = () => R.up ? R.pub('up', { cid, d: { t: 'hello', cid, name } }) : setTimeout(hello, 500);
        hello();
        clearInterval(pingT); pingT = setInterval(() => R.up && R.pub('up', { cid, d: { t: 'ping' } }), 10000);
      } catch { setStatus('Could not connect. Check Wi-Fi and rescan the code.'); }
    }, ms);
  }
  function start() {
    root.innerHTML = '<div class="ph-body"><h2>Scanning passport…</h2></div>';
    connect();
    fallbackSoon(Q.get('relay') ? 0 : 7000);
  }
  if (name) start(); else ask();
  const bar2 = document.createElement('div');
  bar2.id = 'react';
  const EMO = ['❤️', '🔥', '😂', '😘', '🥂'];
  bar2.innerHTML = EMO.map(e => `<button aria-label="Send ${e}">${e}</button>`).join('');
  let lastR = 0;
  bar2.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (Date.now() - lastR < 180) return; lastR = Date.now();
    b.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], 250);
    send({ t: 'react', e: b.textContent });
  };
  document.body.append(bar2);
  const rename = document.createElement('button');
  rename.id = 'rename'; rename.textContent = 'Change name';
  rename.onclick = () => { store.set('p4t-name', ''); location.reload(); };
  document.body.append(rename);
}

// =====================================================================
// TV / HOST
// =====================================================================
function host() {
  document.body.className = 'tv';
  const mkRoom = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
  const mkKey = () => [...crypto.getRandomValues(new Uint8Array(15))].map(b => 'abcdefghijkmnopqrstuvwxyz23456789'[b % 33]).join('');
  const fresh = () => ({ v: TRIP.version, room: (S && S.room) || mkRoom(), key: (S && S.key) || mkKey(), i: 0, phase: 'ask', p: { 1: { name: 'Player 1', score: 0, cid: null }, 2: { name: 'Player 2', score: 0, cid: null } }, ans: {}, res: {}, spin: {}, timerEnd: 0 });
  let PH = store.get('p4t-photos') || {};
  const savePH = () => { try { localStorage.setItem('p4t-photos', JSON.stringify(PH)); } catch { /* too big: keep in memory only */ } };
  let S = store.get('p4t-state');
  if (!S || S.v !== TRIP.version) S = fresh();
  let peer, net = 'Connecting to the airline…', tries = 0, toastT, flyT, spinT;
  if (!S.key) S.key = mkKey();
  const conns = new Map();
  let R = null;

  const save = () => store.set('p4t-state', S);
  const step = () => STEPS[S.i];
  const city = st => CITIES[st.c];
  const nm = s => S.p[s].name;
  const online = s => [...conns.values()].includes(s);
  const joinUrl = () => location.origin + location.pathname + '?room=' + S.room + '&k=' + S.key + (PS ? `&ps=${PS}&pp=${Q.get('pp') || 9000}` : '') + (Q.get('mq') ? '&mq=' + encodeURIComponent(Q.get('mq')) : '');

  function resolve() {
    if (S.res[S.i]) return S.res[S.i];
    const st = step();
    const lead = S.p[1].score === S.p[2].score ? 1 + (Math.random() * 2 | 0) : S.p[1].score > S.p[2].score ? 1 : 2;
    const w = st.who || (['guess', 'secret', 'note'].includes(st.k) ? 'rand' : 'both');
    const seats = w === 'p1' ? [1] : w === 'p2' ? [2] : w === 'lead' ? [lead] : w === 'trail' ? [3 - lead] : w === 'rand' ? [1 + (Math.random() * 2 | 0)] : [1, 2];
    return (S.res[S.i] = { w: seats });
  }
  function fill(t) {
    if (!t) return '';
    const r = resolve(), A = r.w[0], B = 3 - A;
    const win = S.p[1].score >= S.p[2].score ? 1 : 2;
    return t.replace(/\{A\}/g, nm(A)).replace(/\{B\}/g, nm(B)).replace(/\{P1\}/g, nm(1)).replace(/\{P2\}/g, nm(2)).replace(/\{W\}/g, nm(win)).replace(/\{L\}/g, nm(3 - win));
  }
  const both = () => resolve().w.length === 2;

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
        net = 'Offline — retrying…'; renderTV();
        setTimeout(() => { if (peer.disconnected || peer.destroyed) { try { peer.destroy(); } catch {} openPeer(); } }, 4000);
      }
    });
  }
  function onData(c, d) {
    if (d.t === 'hello') {
      const seat = [1, 2].find(s => S.p[s].cid === d.cid) || [1, 2].find(s => !S.p[s].cid);
      if (!seat) { c.send({ t: 'full' }); return; }
      for (const [k, v] of conns) if (v === seat && k !== c) conns.delete(k);
      S.p[seat].cid = d.cid;
      if (d.name) S.p[seat].name = String(d.name).slice(0, 16);
      conns.set(c, seat);
      if (S.i === 0) sfx.ding();
      update();
      return;
    }
    const seat = conns.get(c);
    if (seat) handle(seat, d);
  }
  function broadcast() {
    for (const [c, seat] of conns) if (c.open) c.send({ t: 'view', view: viewFor(seat) });
  }
  function update() { save(); renderTV(); broadcast(); }

  // ---- game logic ----
  function go(d) {
    document.querySelectorAll('.slam').forEach(e => e.remove());
    S.i = Math.max(0, Math.min(STEPS.length - 1, S.i + d));
    S.phase = 'ask'; S.timerEnd = 0;
    delete S.ans[S.i]; delete S.res[S.i]; delete S.spin[S.i];
    resolve();
    if (step().k === 'stamp') { sfx.stamp(); slam(); }
    if (step().k === 'final') { sfx.end(); setTimeout(() => confetti(400), 300); }
    update();
  }
  function add(seats, pts) { seats.forEach(s => S.p[s].score += pts); }
  function toast(t) {
    const el = $('#toast');
    el.textContent = t; el.className = 'show';
    clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 3200);
  }
  function reveal() {
    const st = step(), a = S.ans[S.i] || {}, r = resolve();
    S.phase = 'reveal';
    let good = false;
    if (st.k === 'trivia') [1, 2].forEach(s => { if (a[s] === st.a) { S.p[s].score += st.pts || 2; good = true; } });
    if (st.k === 'guess') { const A = r.w[0]; if (a[1] !== undefined && a[1] === a[2]) { S.p[3 - A].score += st.pts || 3; good = true; } }
    if (st.k === 'likely') { if (a[1] !== undefined && a[1] === a[2]) { add([1, 2], 1); good = true; } }
    if (st.k === 'text') good = true;
    good ? (sfx.ding(), st.k !== 'text' && confetti()) : sfx.buzz();
    closeOverlay();
  }
  function handle(seat, d) {
    const st = step();
    if (d.id !== undefined && d.id !== S.i) return;
    if (d.t === 'ans') {
      if (st.k === 'likely' && typeof d.val === 'number') d = { ...d, val: d.val + 1 };
      if (!ASK.includes(st.k) || S.phase !== 'ask') return;
      (S.ans[S.i] = S.ans[S.i] || {})[seat] = d.val;
      if (S.ans[S.i][1] !== undefined && S.ans[S.i][2] !== undefined) reveal();
      closeOverlay();
      update();
    } else if (d.t === 'act') act(d.a, seat);
    else if (d.t === 'photo') {
      if (st.k !== 'photo' || S.phase !== 'ask' || typeof d.data !== 'string' || !d.data.startsWith('data:image/')) return;
      PH[st.c] = d.data; savePH();
      add([1, 2], st.pts || 2);
      S.phase = 'reveal'; sfx.ding(); confetti(160); closeOverlay(); update();
    } else if (d.t === 'react') floatUp(String(d.e).slice(0, 4), seat);
  }
  function act(a) {
    const st = step(), r = resolve(), pts = st.pts || 2;
    if (a === 'start' || (a === 'next' && st.k === 'lobby')) { audio(); go(1); return; }
    if (a === 'next') {
      if (ASK.includes(st.k) && S.phase === 'ask') return;
      if (['dare', 'spin', 'final'].includes(st.k)) return;
      if (st.k === 'photo' && S.phase !== 'reveal') return;
      if (st.k === 'secret' && S.phase !== 'reveal') return;
      go(1);
    } else if (a === 'skip' && st.k === 'photo') {
      go(1);
    } else if (a === 'timer') {
      S.timerEnd = Date.now() + (st.secs || 60) * 1000; update();
    } else if (a === 'spin' && st.k === 'spin' && S.phase === 'ask') {
      const n = st.items.length, idx = Math.random() * n | 0;
      S.spin[S.i] = { idx, rot: 360 * 6 + 360 - (idx + .5) * 360 / n };
      S.phase = 'spinning'; update();
      clearTimeout(spinT);
      spinT = setTimeout(() => { if (S.phase === 'spinning') { S.phase = 'reveal'; sfx.ding(); update(); } }, 4400);
      for (let k = 0; k < 14; k++) setTimeout(sfx.tick, k * k * 22);
    } else if ((a === 'accept' || a === 'done') && st.k === 'secret') {
      S.mis = { c: st.c, seat: r.w[0], text: fill(st.text), pts, st: 'active' };
      closeOverlay(); toast(`${nm(r.w[0])} accepted a secret mission…`); go(1);
    } else if ((a === 'mok' || a === 'mfail') && S.mis && S.mis.st === 'active') {
      const ok = a === 'mok';
      S.mis.st = ok ? 'done' : 'fail';
      add([S.mis.seat], ok ? S.mis.pts : -1);
      toast(ok ? `${nm(S.mis.seat)} just pulled off a secret mission. It'll be revealed at the stamp…` : `${nm(S.mis.seat)} chickened out of a secret mission: −1 and a sip!`);
      ok ? sfx.ding() : sfx.buzz();
      update();
    } else if (a === 'chicken' && st.k === 'secret') {
      add(r.w, -1); toast(`${nm(r.w[0])} refused the mission: −1 and a sip!`); sfx.buzz(); go(1);
    } else if (a === 'done' || a === 'chicken') {
      const ok = a === 'done';
      if (st.k === 'dare' || (st.k === 'spin' && S.phase === 'reveal')) {
        add(r.w, ok ? pts : -1);
        const who = r.w.length === 2 ? 'You both' : nm(r.w[0]);
        toast(ok ? `${who} +${pts}! Mission complete.` : `${who} chickened out: −1 point and take a sip!`);
        ok ? (sfx.ding(), confetti()) : sfx.buzz();
        go(1);
      }
    }
  }
  // what the TV's big "next" (and the → key) does
  function tvNext() {
    audio();
    const st = step();
    if (st.k === 'lobby') return act('start');
    if (ASK.includes(st.k) && S.phase === 'ask') { reveal(); update(); return; }
    if (st.k === 'secret') return act('accept');
    if (st.k === 'dare' || (st.k === 'spin' && S.phase === 'reveal')) return act('done');
    if (st.k === 'spin' && S.phase === 'ask') return act('spin');
    if (st.k === 'photo' && S.phase === 'ask') return act('skip');
    if (st.k === 'spin') return;
    act('next');
  }

  // ---- phone views ----
  function viewFor(seat) {
    const st = step(), c = city(st), r = resolve(), ph = S.phase;
    const mine = (S.ans[S.i] || {})[seat];
    const o = 3 - seat;
    const V = { id: S.i, col: c.col, city: c.name, me: nm(seat), score: S.p[seat].score };
    if (S.mis && S.mis.st === 'active' && S.mis.seat === seat && st.k !== 'secret') V.mission = S.mis.text;
    if (S.timerEnd && (st.k === 'dare' || st.k === 'spin')) V.timerLeft = Math.max(0, S.timerEnd - Date.now());
    const play = q => q ? [{ label: '▶ Play on YouTube', href: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) }, { label: '▶ Play on Spotify', href: 'https://open.spotify.com/search/' + encodeURIComponent(q) }] : null;
    const next = (label = 'Continue') => [{ label, a: 'next' }];
    const doneBtns = () => {
      const w = r.w, me = w.includes(seat), A = nm(w[0]);
      const ok = w.length === 2 ? 'We did it!' : me ? 'I did it!' : `${A} did it!`;
      const no = w.length === 2 ? 'We chicken out (−1 & sip)' : me ? 'Chicken out (−1 & sip)' : `${A} chickened out`;
      return [...(st.secs && !S.timerEnd ? [{ label: `Start the ${st.secs}s timer`, a: 'timer', ghost: 1 }] : []), { label: ok, a: 'done' }, { label: no, a: 'chicken', ghost: 1 }];
    };
    switch (st.k) {
      case 'lobby': {
        const ready = S.p[1].cid && S.p[2].cid;
        return { ...V, title: `You're on board, ${nm(seat)}`, text: ready ? 'Both passports scanned.\n\nBefore take-off: drinks poured, something sweet within reach, blanket on the couch, speaker connected, baby monitor on. This phone stays awake while you play.' : 'Waiting for your travel partner to scan the code on the TV…', btns: ready ? next('Take off') : [] };
      }
      case 'story': return { ...V, title: fill(st.title), text: 'Eyes on the TV.', btns: next() };
      case 'fly': return { ...V, title: 'In flight', text: `Next stop: ${c.name}, ${c.country}. Seatbelts on.` };
      case 'arrive': return { ...V, title: `Welcome to ${c.name}`, text: c.music ? `Soundtrack for this stop. One of you, put it on the speaker:\n♫ ${c.music}` : 'Look at the TV.', links: play(c.musicQ), btns: next("Let's explore") };
      case 'photo':
        if (ph === 'reveal') return { ...V, title: 'Gorgeous!', text: 'Your photo is on the TV and in the travel album.', btns: next() };
        return { ...V, title: fill(st.title), text: fill(st.text) + '\nOnly one of you needs to send it.', photo: 1, btns: [{ label: 'Skip this photo', a: 'skip', ghost: 1 }], buzz: 1 };
      case 'note':
        if (st.big) return { ...V, title: 'The final note', text: 'Read it together, out loud, on the TV. Take turns, one paragraph each.', btns: next('…') };
        if (r.w.includes(seat)) return { ...V, title: "You're the narrator", text: 'Read this out loud. Dramatic voice strongly encouraged.\n\n' + fill(st.text) + (st.clue ? '\n\nClue: ' + fill(st.clue) : '') + '\n\n' + (st.sig || '— the traveller'), btns: next('Got the clue') };
        return { ...V, title: 'A note from the traveller', text: `Listen closely while ${nm(r.w[0])} reads it. There's a clue in there…`, btns: next('Got the clue') };
      case 'album': return { ...V, title: 'Your travel album', text: 'Look at the TV.', btns: next('To the finale') };
      case 'stamp': return { ...V, title: 'Passport stamped!', text: `Postcard piece found: “${c.piece}”`, btns: next('Onwards') };
      case 'final': return { ...V, title: 'Welcome home', text: fill(TRIP.prize) };
      case 'trivia': case 'guess': case 'likely': case 'text': {
        const q = fill(st.q);
        if (ph === 'reveal') {
          let t = 'Check the TV for the answer.';
          if (st.k === 'trivia') t = mine === st.a ? `Correct! +${st.pts || 2}` : `Not quite. It was: ${st.opts[st.a]}`;
          return { ...V, title: 'Results are on the TV', text: t, btns: next() };
        }
        if (mine !== undefined) return { ...V, title: 'Locked in', text: `Waiting for ${nm(o)}…` };
        if (st.k === 'text') return { ...V, title: 'Your answer', q, input: 1 };
        if (st.k === 'likely') return { ...V, title: "Who's more likely…", q, opts: [nm(1), nm(2)] };
        if (st.k === 'guess') {
          const A = r.w[0];
          return { ...V, title: seat === A ? 'Answer honestly about yourself' : `Guess what ${nm(A)} will answer`, q, opts: st.opts.map(fill), buzz: 1 };
        }
        return { ...V, title: 'Travel trivia', q, opts: st.opts };
      }
      case 'dare': return { ...V, title: fill(st.title), text: fill(st.text), links: play(st.song), btns: doneBtns() };
      case 'secret': {
        if (r.w.includes(seat)) return { ...V, title: 'Top secret: for your eyes only', text: fill(st.text) + '\n\nAccept it and keep playing. It stays pinned at the top of your phone until you tap “Mission accomplished”. It gets revealed at the next passport stamp.', btns: [{ label: 'Accept the mission', a: 'accept' }, { label: 'Refuse (−1 & sip)', a: 'chicken', ghost: 1 }], buzz: 1 };
        return { ...V, title: 'Psst…', text: `${nm(r.w[0])} just received a secret mission. From now on, watch them closely…` };
      }
      case 'spin': {
        if (ph === 'ask') return { ...V, title: fill(st.title), text: `The wheel decides what ${both() ? 'you both' : nm(r.w[0])} must do.`, btns: [{ label: 'Spin the wheel', a: 'spin' }] };
        if (ph === 'spinning') return { ...V, title: 'Spinning…', text: 'Eyes on the TV!' };
        const it = st.items[S.spin[S.i].idx];
        return { ...V, title: fill(it.t), text: fill(it.d), btns: doneBtns() };
      }
    }
    return V;
  }
  // ---- local (on-TV) answering overlay ----
  function openOverlay(seat) {
    const ov = $('#overlay');
    ov.hidden = false;
    ov.innerHTML = `<div class="ov-card"><p class="ov-who">Only ${esc(nm(seat))} looks now. ${esc(nm(3 - seat))}, close your eyes!</p><div class="panel"></div><button class="ghost" id="ovx">Close</button></div>`;
    theme(ov, city(step()));
    renderPanel(viewFor(seat), ov.querySelector('.panel'), m => handle(seat, m));
    $('#ovx').onclick = closeOverlay;
  }
  function closeOverlay() { const ov = $('#overlay'); ov.hidden = true; ov.innerHTML = ''; }

  // ---- TV rendering ----
  let bgKey = null, bgFlip = 0;
  async function setBg(title) {
    if (title === bgKey) return;
    bgKey = title;
    const u = await imgUrl(title);
    if (bgKey !== title) return;
    const layers = document.querySelectorAll('#bg .layer');
    bgFlip ^= 1;
    layers[bgFlip].style.backgroundImage = u ? `url("${u}")` : 'none';
    layers[bgFlip].classList.add('on'); layers[bgFlip ^ 1].classList.remove('on');
  }
  let cycKey = null, cycT;
  function bgCycle(list) {
    const key = list.join('|');
    if (key === cycKey) return;
    cycKey = key; clearInterval(cycT);
    let i = 0;
    const show = async start => {
      for (let n = 0; n < list.length; n++) {
        const j = (start + n) % list.length;
        if (await imgUrl(list[j])) { i = j; if (cycKey === key) setBg(list[j]); return; }
      }
      if (cycKey === key) setBg(list[0]);
    };
    show(0);
    if (list.length > 1) cycT = setInterval(() => show(i + 1), 12000);
  }

  // ---- effects ----
  const fx = document.createElement('canvas');
  fx.id = 'fx'; document.body.append(fx);
  let parts = [], fxOn = false;
  function confetti(n = 120) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const W = fx.width = innerWidth, H = fx.height = innerHeight;
    const cols = [...city(step()).col, '#ffffff', '#ffd1dc'];
    for (let k = 0; k < n; k++) parts.push({ x: W * (.2 + Math.random() * .6), y: H * .55, vx: (Math.random() - .5) * 16, vy: -8 - Math.random() * 14, r: 5 + Math.random() * 7, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[k % cols.length], heart: k % 7 === 0 });
    if (!fxOn) { fxOn = true; requestAnimationFrame(frame); }
  }
  function frame() {
    const g = fx.getContext('2d');
    g.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(p => p.y < fx.height + 40);
    for (const p of parts) {
      p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c;
      if (p.heart) { g.font = `${p.r * 3}px serif`; g.fillText('♥', 0, 0); } else g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      g.restore();
    }
    if (parts.length) requestAnimationFrame(frame); else { fxOn = false; g.clearRect(0, 0, fx.width, fx.height); }
  }
  function floatUp(e, seat) {
    const el = document.createElement('div');
    el.className = 'floaty';
    el.style.left = (seat === 1 ? 4 + Math.random() * 40 : 56 + Math.random() * 40) + 'vw';
    el.innerHTML = `<span>${esc(e)}</span><small>${esc(nm(seat))}</small>`;
    document.body.append(el);
    setTimeout(() => el.remove(), 3600);
  }
  function slam() {
    const c = city(step());
    const el = document.createElement('div');
    el.className = 'slam';
    el.style.setProperty('--sc', c.col[2]);
    el.innerHTML = `<div><b>${esc(c.name)}</b><small>Approved · ${new Date().toLocaleDateString()}</small></div>`;
    document.body.append(el);
    setTimeout(() => el.remove(), 1900);
  }
  const spice = n => n ? `<span class="spice" title="Spice ${n}/5">${Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'hot' : ''}"></i>`).join('')}<b>Spice ${n}/5</b></span>` : '';
  const whoLabel = () => both() ? 'Both of you' : nm(resolve().w[0]);

  function hud(st) {
    const known = i => ['final', 'album'].includes(st.k) || i < st.c || (i === st.c && !['lobby', 'story'].includes(st.k));
    const route = CITIES.map((c, i) => known(i)
      ? `<li class="${i < st.c || (i === st.c && st.k === 'stamp') || ['final', 'album'].includes(st.k) ? 'done' : 'here'}">${esc(c.name)}</li>`
      : `<li class="mystery" title="Destination unknown">?</li>`).join('');
    const sc = [1, 2].map(s => `<div class="score"><i class="${online(s) ? 'on' : ''}"></i><span>${esc(nm(s))}</span><b>${S.p[s].score}</b></div>`).join('');
    const fsOn = !!document.fullscreenElement;
    return `<div class="brand">Passport for Two</div><ol class="route">${route}</ol><div class="scores">${sc}</div>
      ${S.mis && S.mis.st === 'active' ? '<span class="mchip">🤫 Mission active</span>' : ''}<div class="tools"><button class="ghost" data-a="fs">${fsOn ? 'Exit full screen' : 'Full screen'}</button>${st.k === 'lobby' ? '' : '<button class="ghost" data-a="restart">Restart</button>'}</div>`;
  }
  function status(st) {
    if (!ASK.includes(st.k) || S.phase !== 'ask') return '';
    const a = S.ans[S.i] || {};
    return `<div class="status">${[1, 2].map(s => a[s] !== undefined
      ? `<span class="chip on">${esc(nm(s))} locked in</span>`
      : `<span class="chip">${esc(nm(s))} thinking… <button class="mini" data-local="${s}">answer on TV</button></span>`).join('')}</div>`;
  }
  function optsHtml(st, list) {
    const a = S.ans[S.i] || {}, rev = S.phase === 'reveal';
    return `<div class="opts">${list.map((o, i) => {
      const val = st.k === 'likely' ? i + 1 : i;
      const pick = [1, 2].filter(s => a[s] === val).map(s => `<em>${esc(nm(s))}</em>`).join('');
      const cls = rev ? (st.k === 'trivia' ? (i === st.a ? 'right' : 'wrong') : (pick ? 'picked' : 'dim')) : '';
      return `<div class="opt ${cls}"><span class="ol">${'ABCD'[i]}</span><span class="ot">${esc(o)}</span>${rev ? `<span class="tags">${pick}</span>` : ''}</div>`;
    }).join('')}</div>`;
  }
  function resultLine(st) {
    if (S.phase !== 'reveal') return '';
    const a = S.ans[S.i] || {}, r = resolve();
    let t = '';
    if (st.k === 'trivia') {
      const w = [1, 2].filter(s => a[s] === st.a);
      t = w.length === 2 ? `Both right! +${st.pts || 2} each` : w.length ? `${nm(w[0])} gets it! +${st.pts || 2}` : 'Nobody got it. The world is full of surprises.';
    }
    if (st.k === 'guess') {
      const A = r.w[0];
      t = a[1] === undefined || a[2] === undefined ? 'Someone skipped. Suspicious…' : a[1] === a[2] ? `${nm(3 - A)} knows ${nm(A)} by heart! +${st.pts || 3}` : `Wrong! ${nm(3 - A)} owes ${nm(A)} a kiss for that one.`;
    }
    if (st.k === 'likely') t = a[1] !== undefined && a[1] === a[2] ? 'Perfectly in sync: +1 each' : 'You disagree! Each argue your case in 20 seconds.';
    return `<p class="result">${esc(t)}</p>${st.after ? `<p class="after">${esc(fill(st.after))}</p>` : ''}`;
  }
  function timerHtml(st) {
    if (!st.secs) return '';
    return S.timerEnd ? `<div id="timer" class="timer"></div>` : `<button class="ghost" data-a="timer">Start ${st.secs}s timer</button>`;
  }
  function wheel(st) {
    const n = st.items.length, R = 200;
    const sp = S.spin[S.i];
    const cols = [city(st).col[1], city(st).col[2], '#ffffff'];
    const slices = st.items.map((it, i) => {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, am = (a0 + a1) / 2;
      const p = a => `${R + R * Math.cos(a)},${R + R * Math.sin(a)}`;
      const tx = R + R * .6 * Math.cos(am), ty = R + R * .6 * Math.sin(am);
      let deg = am * 180 / Math.PI; if (Math.cos(am) < -0.01) deg += 180;
      return `<path d="M${R},${R} L${p(a0)} A${R},${R} 0 0 1 ${p(a1)} Z" fill="${cols[i % (n % 3 === 1 ? 2 : 3)]}" stroke="rgba(0,0,0,.25)"/>
        <text x="${tx}" y="${ty}" transform="rotate(${deg} ${tx} ${ty})" text-anchor="middle" dominant-baseline="middle">${esc(fill(it.t))}</text>`;
    }).join('');
    const rot = sp ? sp.rot : 0;
    return `<div class="wheel"><div class="pointer"></div><svg viewBox="0 0 ${2 * R} ${2 * R}" id="wh" style="transform:rotate(${S.phase === 'spinning' ? 0 : rot}deg)" data-rot="${rot}">${slices}<circle cx="${R}" cy="${R}" r="26" fill="var(--c1)"/></svg></div>`;
  }
  const proj = ([lat, lon]) => [(lon + 180) / 360 * 1000, (90 - lat) / 180 * 500];
  function km(a, b) {
    const r = x => x * Math.PI / 180, dLat = r(b[0] - a[0]), dLon = r(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLon / 2) ** 2;
    return Math.round(12742 * Math.asin(Math.sqrt(h)));
  }
  function flyMap(st) {
    const from = CITIES[st.c - 1], to = CITIES[st.c];
    const arc = (a, b) => { const [x1, y1] = proj(a.ll), [x2, y2] = proj(b.ll); const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - Math.abs(x2 - x1) * .25 - 30; return `M${x1},${y1} Q${mx},${my} ${x2},${y2}`; };
    let grid = '';
    for (let x = 0; x <= 1000; x += 1000 / 24) grid += `<line x1="${x}" y1="0" x2="${x}" y2="500"/>`;
    for (let y = 0; y <= 500; y += 500 / 12) grid += `<line x1="0" y1="${y}" x2="1000" y2="${y}"/>`;
    const past = CITIES.slice(1, st.c).map((c, i) => `<path class="leg" d="${arc(CITIES[i], c)}"/>`).join('');
    const pts = CITIES.map((c, i) => { if (i > st.c) return ''; const [x, y] = proj(c.ll); return `<g class="${i < st.c ? 'been' : i === st.c ? 'to' : ''}"><circle cx="${x}" cy="${y}" r="${i === st.c ? 9 : 6}"/><text x="${x}" y="${y - 16}" text-anchor="middle">${esc(c.name)}</text></g>`; }).join('');
    const d = arc(from, to);
    return `<div class="pass"><div><small>From</small><b>${esc(from.name)}</b></div><div class="plane-ico">✈</div><div><small>To</small><b>${esc(to.name)}</b></div>
      <div><small>Distance</small><b>${km(from.ll, to.ll).toLocaleString()} km</b></div><div><small>Seats</small><b>${esc(nm(1))} &amp; ${esc(nm(2))}</b></div><div><small>Class</small><b>Couch, first</b></div></div>
      <svg class="map" viewBox="0 15 1000 410" preserveAspectRatio="xMidYMid meet"><g class="grid">${grid}</g>${window.WORLD_PATH ? `<path class="land" d="${window.WORLD_PATH}"/>` : ''}${past}
      <path class="leg glow" d="${d}"/><path id="cur" class="leg cur" pathLength="1" d="${d}"/>${pts}
      <g class="plane" id="plane"><path d="M18 0 L-10 -3 L-15 -10 L-18 -10 L-15 -2 L-15 2 L-18 10 L-15 10 L-10 3 Z M4 -2 L-5 -19 L-10 -19 L-5 -2 Z M4 2 L-5 19 L-10 19 L-5 2 Z"/></g></svg>`;
  }
  function polaroid(src, cap, rot, empty) {
    return `<figure class="polaroid ${empty ? 'empty' : ''}" style="--r:${rot}deg">${src ? `<img src="${src}" alt="Photo in ${esc(cap)}">` : '<div class="cam"></div>'}<figcaption>${esc(cap)} · tonight</figcaption></figure>`;
  }
  function missionBox(ci) {
    const m = S.mis;
    if (!m || m.c !== ci) return '';
    const A = nm(m.seat), B = nm(3 - m.seat);
    const res = m.st === 'done' ? `Accomplished! Did ${B} notice?` : m.st === 'fail' ? `${A} chickened out.` : `${A}, did you pull it off? Answer on your phone.`;
    return `<div class="clues mission"><p class="kicker">Mission declassified</p><p class="mtext">${esc(A)}'s secret mission was: “${esc(m.text)}”</p><p class="mres">${esc(res)}</p></div>`;
  }
  function clues(upto) {
    const list = CITIES.slice(0, upto + 1).map(c => (c.steps.find(x => x.k === 'note' && x.clue) || {}).clue).filter(Boolean);
    return list.length ? `<div class="clues"><p class="kicker">Clues about the traveller</p><ol>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : '';
  }
  function postcard(n, all) {
    return `<div class="postcard"><div class="pc-text">${CITIES.map((c, i) => i < n ? `<span class="piece">${esc(c.piece)}</span>` : `<span class="piece missing"></span>`).join(' ')}</div>${all ? `<p class="sig">${esc(fill(TRIP.signoff))}</p>` : ''}</div>`;
  }

  function stage(st) {
    const c = city(st);
    switch (st.k) {
      case 'lobby': {
        const qr = qrcode(0, 'M'); qr.addData(joinUrl()); qr.make();
        const pl = [1, 2].map(s => `<div class="pchip ${S.p[s].cid ? 'on' : ''}"><b>${esc(S.p[s].cid ? nm(s) : 'Passenger ' + s)}</b><span>${S.p[s].cid ? (online(s) ? 'Passport scanned' : 'Phone asleep: reopen the link') : 'Waiting for a phone…'}</span></div>`).join('');
        return `<div class="lobby"><div class="copy"><p class="kicker">A date-night adventure for two</p><h1>${esc(TRIP.title)}</h1><p class="lede">${esc(TRIP.tagline)}</p>
          <div class="pls">${pl}</div><div class="row"><button data-a="start">Start the adventure</button><button class="ghost" data-a="reset">New game</button><button class="ghost" data-a="fs">Full screen</button></div>
          <p class="small">On the TV: → or Space moves on, ← goes back, F toggles full screen. No phones? Use “answer on TV”.</p></div>
          <div class="qrbox">${qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true })}<p>Scan with <b>both</b> phones</p><small>${esc(joinUrl())}</small><span class="net">${net === 'online' ? 'Airline online' : esc(net)}${R && R.up ? ' · backup route ready' : ''}</span></div></div>`;
      }
      case 'story': return `<div class="card"><p class="kicker">${esc(st.kicker || 'Before take-off')}</p><h1>${esc(fill(st.title))}</h1><p class="lede">${esc(fill(st.text))}</p></div>`;
      case 'arrive': return `<div class="card arrive"><p class="kicker">Now landing · ${esc(c.country)}</p><h1 class="city">${esc(c.name)}</h1><p class="lede">${esc(fill(c.intro))}</p><p class="fact"><b>Did you know?</b> ${esc(c.fact)}</p>${c.music ? `<p class="music"><b>♫ Soundtrack</b> Put on: ${esc(c.music)}</p>` : ''}</div>`;
      case 'photo': {
        const pic = S.phase === 'reveal' && PH[st.c];
        return `<div class="photostep"><div class="card"><p class="kicker">Photo moment · ${st.pts || 2} points each</p><h1>${esc(fill(st.title))}</h1><p class="lede">${esc(fill(st.text))}</p>
          ${pic ? '<p class="result">Straight into the album!</p>' : `<p class="small">Take it on one of your phones. It goes straight to this screen and isn't stored online.</p><div class="row"><button class="ghost" data-a="skip">Skip</button></div>`}</div>
          ${polaroid(pic, c.name, -4, !pic)}</div>`;
      }
      case 'note': {
        const who = st.big ? 'Read it together' : `${nm(resolve().w[0])} reads it aloud`;
        return `<div class="note ${st.big ? 'big' : ''}"><div class="note-head"><p class="kicker">${esc(st.kicker)} · ${esc(who)}</p><h1>${esc(fill(st.title || 'A note from the traveller'))}</h1>${st.big ? '' : `<p class="lede">Read it slowly. Somewhere in there is clue ${st.c + 1} of ${CITIES.length}.</p>`}</div>
          <div class="paper"><p class="hand">${esc(fill(st.text))}</p>${st.clue ? `<p class="clue"><b>Clue ${st.c + 1}</b>${esc(fill(st.clue))}</p>` : ''}<p class="nsig">${esc(st.sig || '— the traveller')}</p></div></div>`;
      }
      case 'album': {
        const pics = CITIES.map((x, i) => PH[i] ? polaroid(PH[i], x.name, (i * 47 % 16) - 8) : '').filter(Boolean);
        return `<div class="album"><p class="kicker">Tonight's travel album</p><h1>${pics.length ? 'Look at you two.' : 'No photos this time…'}</h1>
          ${pics.length ? `<div class="pics">${pics.join('')}</div>` : '<p class="lede">Then you\'ll just have to remember every second of it.</p>'}</div>`;
      }
      case 'fly': return `<div class="fly">${flyMap(st)}</div>`;
      case 'stamp': {
        const stamps = CITIES.map((x, i) => `<div class="stamp ${i <= st.c ? 'got' : ''} ${i === st.c ? 'new' : ''}" style="--r:${(i * 37 % 24) - 12}deg;--sc:${x.col[2]}"><span>${i <= st.c ? esc(x.name) : '?'}</span><small>${i <= st.c ? 'Visited' : 'Unknown'}</small></div>`).join('');
        return `<div class="passport"><div><p class="kicker">Passport stamped</p><h1>${esc(c.name)}: cleared!</h1><div class="stamps">${stamps}</div></div><div><p class="kicker">You found a piece of the mysterious postcard</p>${postcard(st.c + 1, false)}${missionBox(st.c) || clues(st.c)}</div></div>`;
      }
      case 'trivia': case 'guess': case 'likely': case 'text': {
        const r = resolve();
        const label = st.k === 'trivia' ? `Travel trivia · ${st.pts || 2} points` : st.k === 'guess' ? `How well do you know ${nm(r.w[0])}? · ${nm(r.w[0])} answers honestly, ${nm(3 - r.w[0])} guesses` : st.k === 'likely' ? "Who's more likely… · vote on your phones" : 'Both answer on your phones';
        let body = '';
        if (st.k === 'text') {
          const a = S.ans[S.i] || {};
          body = S.phase === 'reveal' ? `<div class="answers">${[1, 2].map(s => `<div class="ans"><small>${esc(nm(s))}</small><p>${esc(a[s] ?? '(skipped)')}</p></div>`).join('')}</div>` : '';
        } else body = optsHtml(st, st.k === 'likely' ? [nm(1), nm(2)] : st.opts.map(fill));
        const fact = S.phase === 'reveal' && st.fact ? `<p class="fact">${esc(st.fact)}</p>` : '';
        return `<div class="qcard"><p class="kicker">${esc(label)}</p><h2>${esc(fill(st.q))}</h2>${body}${status(st)}${resultLine(st)}${fact}</div>`;
      }
      case 'dare': return `<div class="card dare">${spice(st.spice)}<p class="kicker">Dare · ${esc(whoLabel())}${st.pts ? ` · ${st.pts} points` : ''}</p><h1>${esc(fill(st.title))}</h1><p class="lede">${esc(fill(st.text))}</p>
        <div class="row">${timerHtml(st)}<button data-a="done">Done!</button><button class="ghost" data-a="chicken">Chicken out</button></div><p class="small">Chickening out costs 1 point and a sip of your drink.</p></div>`;
      case 'secret': {
        const A = resolve().w[0];
        return `<div class="card secret">${spice(st.spice)}<div class="envelope"></div><p class="kicker">Top secret</p><h1>A secret mission for ${esc(nm(A))}</h1><p class="lede">${esc(nm(A))}, check your phone and accept it. ${esc(nm(3 - A))}, keep your eyes open: something is going to happen before the next passport stamp…</p>
          <div class="row"><button class="ghost" data-local="${A}">Show on TV for ${esc(nm(A))} only</button><button data-a="accept">Mission accepted</button></div></div>`;
      }
      case 'spin': {
        const res = S.phase === 'reveal' ? st.items[S.spin[S.i].idx] : null;
        return `<div class="spinwrap">${wheel(st)}<div class="card">${spice(st.spice)}<p class="kicker">${esc(fill(st.title))} · ${esc(whoLabel())}</p>${res
          ? `<h1>${esc(fill(res.t))}</h1><p class="lede">${esc(fill(res.d))}</p><div class="row">${timerHtml(st)}<button data-a="done">Done!</button><button class="ghost" data-a="chicken">Chicken out</button></div>`
          : S.phase === 'spinning' ? '<h1>Round and round…</h1>' : `<h1>Spin the wheel</h1><p class="lede">${esc(fill(st.text || 'Fate decides your next dare.'))}</p><div class="row"><button data-a="spin">Spin!</button></div>`}</div></div>`;
      }
      case 'final': {
        const [a, b] = [S.p[1].score, S.p[2].score];
        const head = a === b ? "It's a tie. You both win." : `${nm(a > b ? 1 : 2)} wins the trip!`;
        return `<div class="final"><div><p class="kicker">Welcome home</p><h1>${esc(head)}</h1><div class="finals">${[1, 2].map(s => `<div><small>${esc(nm(s))}</small><b>${S.p[s].score}</b></div>`).join('')}</div><p class="lede">${esc(fill(TRIP.prize))}</p></div>
          <div><p class="kicker">The postcard, finally complete</p>${postcard(CITIES.length, true)}</div></div>`;
      }
    }
    return '';
  }

  let tick, lastKey = null, lastHtml = null;
  function renderTV() {
    const st = step(), c = city(st);
    theme(document.body, c);
    bgCycle(st.img ? [st.img] : ['lobby', 'story'].includes(st.k) ? ['Milky Way', 'Aurora'] : [c.img, ...(c.gallery || [])]);
    $('#hud').innerHTML = hud(st);
    const sg = $('#stage');
    const html = stage(st) + (st.k === 'lobby' || st.k === 'final' ? '' : `<button id="nextBtn" class="ghost" title="Next (→)">Next ›</button>`);
    const key = S.i + '|' + S.phase;
    if (key === lastKey && html === lastHtml) return;
    // same screen, just new info (e.g. someone locked in): update without replaying any animation
    sg.className = `k-${st.k} ph-${S.phase}` + (key === lastKey ? ' still' : '');
    lastKey = key; lastHtml = html;
    sg.innerHTML = html;
    if (st.k === 'spin' && S.phase === 'spinning') requestAnimationFrame(() => requestAnimationFrame(() => { const w = $('#wh'); if (w) { w.classList.add('go'); w.style.transform = `rotate(${w.dataset.rot}deg)`; } }));
    clearTimeout(flyT);
    if (st.k === 'fly') {
      const i = S.i; flyT = setTimeout(() => { if (S.i === i) go(1); }, 6500);
      const path = $('#cur'), pl = $('#plane'), L = path.getTotalLength(), t0 = performance.now();
      const fr = now => {
        if (!pl.isConnected) return;
        const k = Math.min(1, (now - t0) / 5000), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const p = path.getPointAtLength(e * L), q = path.getPointAtLength(Math.min(L, e * L + 1));
        const ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
        pl.setAttribute('transform', `translate(${p.x},${p.y}) rotate(${k < 1 ? ang : pl.dataset.a || ang})`);
        if (k < 1) { pl.dataset.a = ang; requestAnimationFrame(fr); }
      };
      requestAnimationFrame(fr);
    }
    clearInterval(tick);
    if (S.timerEnd) {
      const t = () => {
        const el = $('#timer'); if (!el) return;
        const left = Math.max(0, Math.ceil((S.timerEnd - Date.now()) / 1000));
        el.textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : "Time's up!";
        el.classList.toggle('low', left <= 10);
        if (!left) { clearInterval(tick); sfx.end(); }
      };
      t(); tick = setInterval(t, 250);
    }
  }

  $('#stage').addEventListener('click', e => {
    audio();
    const a = e.target.closest('[data-a]'), l = e.target.closest('[data-local]');
    if (e.target.closest('#nextBtn')) return tvNext();
    if (l) return openOverlay(+l.dataset.local);
    if (!a) return;
    const k = a.dataset.a;
    if (k === 'reset') { PH = {}; savePH(); const room = S.room; S = fresh(); S.room = room; for (const c of conns.keys()) c.close(); conns.clear(); update(); return; }
    if (k === 'fs') return fs();
    act(k);
  });
  $('#hud').addEventListener('click', e => {
    audio();
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'fs') fs();
    if (a.dataset.a === 'restart') askRestart();
  });
  document.addEventListener('fullscreenchange', () => { $('#hud').innerHTML = hud(step()); });
  function askRestart() {
    const ov = $('#overlay');
    ov.hidden = false;
    ov.innerHTML = `<div class="ov-card"><h2>Restart the trip?</h2><p>This goes back to the very beginning. Scores and photos are cleared. Your phones stay connected.</p>
      <div class="row"><button id="rsYes">Restart from the beginning</button><button class="ghost" id="rsNo">Keep playing</button></div></div>`;
    theme(ov, city(step()));
    $('#rsYes').onclick = () => {
      closeOverlay();
      PH = {}; savePH();
      Object.assign(S, { i: 0, phase: 'ask', ans: {}, res: {}, spin: {}, timerEnd: 0, mis: null });
      S.p[1].score = 0; S.p[2].score = 0;
      document.querySelectorAll('.slam,.floaty').forEach(x => x.remove());
      update();
    };
    $('#rsNo').onclick = closeOverlay;
  }
  function fs() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch {} }
  addEventListener('keydown', e => {
    if (!$('#overlay').hidden) { if (e.key === 'Escape') closeOverlay(); return; }
    if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) { e.preventDefault(); tvNext(); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
    if (e.key === 'f' || e.key === 'F') fs();
    if (e.key === 't' || e.key === 'T') act('timer');
  });

  // preload every picture of the trip
  STEPS.forEach(s => imgUrl(s.img || city(s).img));
  resolve();
  renderTV();
  openPeer();

  // backup route for phones that can't connect directly
  const relayConns = new Map();
  relay(S.key, ['up'], env => {
    if (!env || typeof env.cid !== 'string' || !env.d) return;
    let pc = relayConns.get(env.cid);
    if (!pc) { pc = { open: true, relay: true, close() { conns.delete(pc); relayConns.delete(env.cid); }, send: m => R && R.pub('down/' + env.cid, m) }; relayConns.set(env.cid, pc); }
    pc.last = Date.now();
    if (env.d.t !== 'hello' && !conns.has(pc)) {
      const seat = [1, 2].find(x => S.p[x].cid === env.cid);
      if (seat) { conns.set(pc, seat); update(); }
    }
    onData(pc, env.d);
  }, () => { renderTV(); setTimeout(() => R && R.pub('down/all', { t: 'who' }), 400); }).then(r => { R = r; }).catch(() => {});
  setInterval(() => {
    let gone = false;
    for (const [cid, pc] of relayConns) if (Date.now() - pc.last > 35000) { conns.delete(pc); relayConns.delete(cid); gone = true; }
    if (gone) renderTV();
  }, 10000);
}

ROOM ? phone() : host();

// refresh automatically when a newer version is published (game state is kept)
setInterval(async () => {
  try {
    const v = (await (await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' })).text()).trim();
    if (!v || !window.APP_V || v === window.APP_V) return;
    const last = +(sessionStorage.getItem('p4t-reload') || 0);
    if (Date.now() - last < 10 * 60000) return; // never loop if a stale copy is still being served
    sessionStorage.setItem('p4t-reload', Date.now());
    location.reload();
  } catch {}
}, 60000);
}
