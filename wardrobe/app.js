import { samples } from './samples.js';
import * as studio from './studio.js';

/* ---------- vocabulary ---------- */
const CATS = ['Outerwear', 'Knitwear', 'Tops', 'Dresses', 'Bottoms', 'Shoes', 'Bags', 'Accessories'];
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const STYLES = ['Casual', 'Streetwear', 'Classic', 'Smart', 'Minimal', 'Evening', 'Sporty', 'Lounge'];
const COLOURS = { Black: '#1f1e1d', White: '#fbfaf7', Cream: '#e6dcc6', Beige: '#cdb592', Camel: '#b98d5c', Tan: '#a8683a', Brown: '#5a3823', Grey: '#90908d', Navy: '#26314c', Blue: '#587fae', Green: '#2f5a43', Olive: '#6b6a45', Red: '#b3262a', Burgundy: '#6b2033', Pink: '#dca3ad', Purple: '#6a4b85', Yellow: '#e0bd4c', Orange: '#d4702e', Metallic: '#c6a85c' };
const STATUS = ['In wardrobe', 'In the wash', 'At the cleaner', 'Lent out', 'In storage'];
const PLACES = ['Brussels', 'Toronto', 'Budapest'], HOME = PLACES[0]; // one wardrobe per city; a piece without a city is at home
const TEMPS = { Hot: 1, Warm: 1, Mild: 2, Cool: 3, Cold: 3 };
const NEUTRAL = ['Black', 'White', 'Cream', 'Beige', 'Camel', 'Tan', 'Brown', 'Grey', 'Navy', 'Olive', 'Metallic'];
// The days in a real week. indoor: no coat, bag or shoes. formal: blazer, proper trousers and smart shoes where there are any.
const MOODS = {
  'Off-duty': { styles: ['Casual', 'Lounge', 'Streetwear'], indoor: true, say: 'A day at home' },
  'Elevated basics': { styles: ['Minimal', 'Classic', 'Smart', 'Casual'], indoor: true, say: 'Working from home' },
  'Modern tailoring': { styles: ['Smart', 'Classic', 'Minimal'], say: 'At the office' },
  'Power dressing': { styles: ['Smart', 'Classic'], formal: true, say: 'Clients and dressed-up days' },
  'Downtown': { styles: ['Streetwear', 'Casual'], say: 'Out on the town' },
  'After dark': { styles: ['Evening', 'Smart', 'Minimal'], say: 'Dates and dinners' },
  'Athleisure': { styles: ['Sporty'], say: 'On the way to the gym' } };
const OCCASIONS = { ...MOODS, 'Wedding guest': { styles: ['Evening', 'Smart'], formal: true }, 'Interview': { styles: ['Smart', 'Classic'], formal: true }, 'Weekend away': { styles: ['Casual', 'Classic'] } };
const FORMAL = { Outerwear: /blazer|suit|sport coat/i, Bottoms: /trouser|suit/i, Shoes: /loafer|derby|oxford|brogue|boot|monk/i, Tops: /^(?!.*(t-?shirt|sweat)).*shirt/i, Knitwear: /roll|turtle|merino|cashmere|fine/i };

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = (d = new Date()) => d.toLocaleDateString('sv'); // local yyyy-mm-dd
const ago = d => { if (!d) return 'Never'; const n = Math.round((new Date(day() + 'T12:00') - new Date(d + 'T12:00')) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 60 ? n + ' days ago' : Math.round(n / 30) + ' months ago'; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const arr = v => Array.isArray(v) ? v.map(String) : [];
const last = it => arr(it.wears).slice().sort().pop();
const src = it => it.sample ? it.img : it.img ? '/_blob/' + encodeURIComponent(it.img) : '';
const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#cccccc';
const pic = it => `<img src="${esc(src(it))}" alt="${esc(it.name)}" loading="lazy">`;
const pick = (v, list) => list.find(x => x.toLowerCase() === String(v ?? '').toLowerCase());
const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11Z"/></svg>';
const IC = { sliders: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3M15 5v4M9 10v4M15 15v4', down: 'M6 9l6 6 6-6', hanger: 'M12 9V8a2.2 2.2 0 1 0-2.2-2.2M12 9l8.6 6.6c.9.7.4 2.1-.7 2.1H4.1c-1.100 0-1.600-1.400-.7-2.100Z', tick: 'M5 12.500l4.500 4.500L19 7.500' };
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const season = () => SEASONS[Math.floor(((new Date().getMonth() + 10) % 12) / 3)];

let toastT; function toast(msg, act, fn) { const t = $('#toast'); t.textContent = msg; if (act) { const b = Object.assign(document.createElement('button'), { className: 'text', textContent: act, onclick: () => { t.className = ''; fn(); } }); t.append(b); } t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', act ? 7000 : 3800); }

/* ---------- data ---------- */
let db, assets, ask, canPhoto = false;
const S = { items: [], outfits: [], wishes: [], prefs: {}, ready: false, late: false };
const seen = {}; // what the server last sent, per collection
const mem = { items: samples.map(s => ({ ...s })), outfits: [], wishes: [] };
const showSamples = () => !S.prefs.hideSamples;
const all = () => [...S.items, ...(showSamples() ? mem.items : [])];
const byId = id => all().find(i => i.id === id);
const placeOf = i => PLACES.includes(i?.place) ? i.place : HOME;
const here = () => PLACES.includes(S.prefs.here) ? S.prefs.here : HOME;
const at = p => all().filter(i => placeOf(i) === p);
const free = (p = here()) => at(p).filter(i => i.status === 'In wardrobe' || !i.status); // what can be worn in one city

const explain = e => e?.code === 'quota_exceeded' ? 'Your wardrobe storage is full.' : e?.code === 'invalid_argument' ? 'You can look at this wardrobe but not change it.' : 'That did not save. Check your connection and try again.';
const chain = {}; // one write at a time per document
function write(path, fn) { const p = (chain[path] ?? Promise.resolve()).catch(() => {}).then(fn); chain[path] = p; return p; }
async function save(col, obj) {
  if (obj.sample || !db) { if (obj.sample) { const i = mem[col].findIndex(x => x.id === obj.id); i < 0 ? mem[col].push(obj) : mem[col][i] = obj; render(); return true; } toast('Your wardrobe is not connected, so this was not saved.'); return false; }
  const { id, ...body } = obj;
  try { await write(col + '/' + id, () => db.doc(col + '/' + id).set(body)); return true; } catch (e) { toast(explain(e)); return false; }
}
async function remove(col, obj) {
  if (obj.sample) { mem[col] = mem[col].filter(x => x.id !== obj.id); render(); return true; }
  try { await write(col + '/' + obj.id, () => db.doc(col + '/' + obj.id).delete()); return true; } catch (e) { toast(explain(e)); return false; }
}
let prefsIn; const prefsReady = new Promise(r => { prefsIn = r; });
async function savePrefs(p) { S.prefs = { ...S.prefs, ...p }; if (db) try { await prefsReady; const v = S.prefs = { ...S.prefs, ...p }; await write('settings/main', () => db.doc('settings/main').set(v)); } catch (e) { toast(explain(e)); } }

async function connect() {
  const c = window.claude; if (!c?.use) { S.ready = true; S.late = true; return render(); }
  c.use('sample').then(async s => { ask = s; canPhoto = !!(s && (await s.limits().catch(() => null))?.images); soft(); });
  c.use('mcp').then(m => { mcp = m; soft(); });
  c.use('assets').then(a => { assets = a; });
  const t = setTimeout(() => { S.ready = true; S.late = true; render(); }, 10000);
  db = await c.use('db'); if (!db) { clearTimeout(t); S.ready = S.late = true; return render(); }
  const fail = () => { clearTimeout(t); S.ready = S.late = true; render(); };
  for (const col of ['items', 'outfits', 'wishes']) db.collection(col).onSnapshot(q => {
    S[col] = q.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (b.created || 0) - (a.created || 0));
    if (!q.metadata.fromCache) { seen[col] = true; if (seen.items) { clearTimeout(t); S.ready = true; S.late = false; } } else if (q.size) S.ready = true;
    soft();
  }, fail);
  db.doc('settings/main').onSnapshot(d => { if (d.exists) { S.prefs = { ...d.data() }; soft(); } if (d.exists || !d.metadata?.fromCache) prefsIn(); }, () => {});
}
// re-draw on new data, unless someone is typing in the page
function soft() { const a = document.activeElement; if (a && $('#main').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) { a.addEventListener('blur', () => setTimeout(soft, 250), { once: true }); if (route()[0] === 'wardrobe') drawGrid(); return; } render(); }

/* ---------- live weather, through the owner's AccuWeather connector ---------- */
const WX_KEY = { Brussels: '27581', Toronto: '55488', Budapest: '187423' }, WX = { now: {}, days: {}, err: '', busy: {}, failed: {} }; let mcp;
const num = v => Number.isFinite(v) ? v : null, deg = v => Math.round(v) + '°';
const feelOf = f => f >= 26 ? 'Hot' : f >= 19 ? 'Warm' : f >= 12 ? 'Mild' : f >= 5 ? 'Cool' : 'Cold';
async function wxCall(kind, city) { const r = await mcp.callTool('AccuWeather®', `widgets-${kind}-claude`, { queryParams: { locationKey: WX_KEY[city], unit: 'metric', lang: 'en' } }, { cache: { staleTime: 18e5, gcTime: 36e5 } }); if (!r.payload || typeof r.payload !== 'object') throw { code: 'bad_answer' }; return r.payload; }
const wxErr = e => ['not_in_manifest', 'not_granted', 'consent_required', 'approval_required'].includes(e?.code) ? 'This page isn’t allowed to use your weather connector, so choose how it feels yourself.' : ['server_not_connected', 'needs_reauth', 'selection_required', 'server_not_found'].includes(e?.code) ? 'AccuWeather isn’t connected. Check it in your Claude settings, or choose how it feels yourself.' : 'The live weather couldn’t load, so choose how it feels yourself.';
async function getNow(city, again) {
  const old = WX.now[city]; if (!mcp || WX.busy[city] || (!again && Date.now() - (WX.failed[city] || 0) < 3e5) || (!again && old && Date.now() - old.got < 18e5)) return; WX.busy[city] = true; if (again) WX.err = '';
  try { const [c, h] = await Promise.all([wxCall('current', city), wxCall('hourly', city)]), cur = c.currentConditions || {}, today = String(c.location?.localIsoDate || '').slice(0, 10), H = Array.isArray(h.hourlyForecast) ? h.hourlyForecast : [];
    const late = H.filter(x => String(x.date).slice(0, 10) === today), rest = late.length > 1 ? late : H.slice(0, 3), f = [cur.realFeelValue, ...rest.map(x => x.realFeelValue)].map(num).filter(x => x !== null), t = num(cur.temperatureValue); if (t === null || !f.length) throw { code: 'bad_answer' };
    const top = k => Math.max(0, ...rest.map(x => parseFloat(x.extended?.[k]) || 0)), lo = Math.min(...f), hi = Math.max(...f), phrase = String(cur.phrase || '');
    WX.now[city] = { got: Date.now(), t, felt: num(cur.realFeelValue) ?? t, lo, hi, phrase, rain: top('rainProbability'), snow: top('snowProbability'), wet: top('rainProbability') >= 50 || /rain|shower|drizzle|storm/i.test(phrase), white: top('snowProbability') >= 50 || /snow|flurr|sleet|ice|freezing/i.test(phrase), level: feelOf((lo + hi) / 2) }; WX.err = '';
  } catch (e) { WX.err = wxErr(e); WX.failed[city] = Date.now(); if (!old || Date.now() - old.got > 108e5) delete WX.now[city]; }
  WX.busy[city] = false; autoFeel(); soft();
}
async function getDays(city) {
  if (!mcp || WX.busy['d' + city] || (WX.days[city] && Date.now() - WX.days[city].got < 108e5)) return; WX.busy['d' + city] = true;
  try { const r = await wxCall('daily', city), L = (Array.isArray(r.dailyForecast) ? r.dailyForecast : []).map(x => ({ date: String(x.date).slice(0, 10), hi: num(x.day?.temperature), lo: num(x.night?.temperature), felt: num(x.day?.realFeelValue), rain: Math.max(x.day?.rainProbabilityValue || 0, 0) >= 50, snow: (x.day?.snowProbabilityValue || 0) >= 50 })).filter(x => x.hi !== null && x.lo !== null && x.felt !== null); if (!L.length) throw 0; WX.days[city] = { got: Date.now(), list: L }; } catch { WX.days[city] = { got: Date.now() - 105e5, list: [], bad: true }; } // try again in five minutes
  WX.busy['d' + city] = false; soft();
}
const live = () => WX.now[here()], sky = () => B.auto && live() ? live() : {}; // what outfits react to; empty when the feel is set by hand
function autoFeel() { if (B.auto && live()) B.temp = live().level; }
const wxSay = () => { const w = live(); return w ? `${here()} ${deg(w.t)}, feels like ${deg(w.felt)}. ${w.phrase}${w.hi - w.lo >= 3 ? `, feeling between ${deg(w.lo)} and ${deg(w.hi)} later` : ''}.${w.snow >= 30 ? ` ${Math.round(w.snow)}% chance of snow.` : w.rain >= 30 ? ` ${Math.round(w.rain)}% chance of rain.` : ''}` : ''; };
const wxLine = () => live() ? `<p class="soft wx">${esc(wxSay())} <span class="small">AccuWeather</span></p>` : WX.err ? `<p class="soft wx">${WX.err} <button class="text" data-act="wxRetry">Try again</button></p>` : '';
const askFeel = city => { const w = city === here() && live(); return w ? `Live weather: ${wxSay()}${B.auto ? '' : ` The wearer wants to dress as if it feels ${B.temp.toLowerCase()}.`}` : `It feels ${B.temp.toLowerCase()} outside.`; };
const words = i => [i.type, i.name, i.material].join(' ');
const rainproof = i => /rain|trench|\bmac\b|shell|parka|waterproof|gore|wax|puffer|anorak/i.test(words(i)), delicate = i => /suede|nubuck|canvas|satin|espadrille|sandal/i.test(words(i)), isCoat = i => i.category === 'Outerwear' && !suitKey(i) && !/blazer|suit|sport coat|overshirt|gilet/i.test(words(i));
function skyScore(p) { const w = sky(); let s = 0; if (w.t === undefined) return 0; const feel = (w.lo + w.hi) / 2;
  for (const i of p) { if (w.wet || w.white) { if (['Shoes', 'Outerwear', 'Bags'].includes(i.category) && delicate(i)) s -= 2.5; if (i.category === 'Outerwear' && rainproof(i)) s += 2; if (i.category === 'Shoes' && /boot/i.test(words(i))) s += w.white ? 2.5 : 1; } if (feel < 3) { if (isCoat(i) && warm(i) === 3) s += 2; if (/scarf|beanie|glove/i.test(words(i))) s += 1; } if (feel >= 19 && /scarf|beanie|glove/i.test(words(i))) s -= 3; }
  return s; }
// one or two practical lines for the outfit on show
function skyTip(p, mood) { const w = sky(), out = []; if (w.t === undefined || !p.length || MOODS[mood]?.indoor) return ''; const o = p.find(i => i.category === 'Outerwear'), feel = (w.lo + w.hi) / 2;
  if (feel < 5 && !(o && isCoat(o) && warm(o) === 3)) { const c = free().filter(i => isCoat(i) && warm(i) === 3 && !p.includes(i)).sort((x, y) => rainproof(y) - rainproof(x))[0]; out.push(c ? `Wear your ${c.name} on top.` : 'You’ll want a warm coat on top.'); }
  if (w.white && !p.some(i => i.category === 'Shoes' && /boot/i.test(words(i)))) out.push('Snow or ice is likely, so choose shoes with grip.'); else if (w.wet && !(o && rainproof(o))) out.push('Rain is likely, so take an umbrella.');
  if (w.hi - w.lo >= 7) out.push('It changes a lot today, so choose a layer you can take off.'); return out.slice(0, 2).join(' '); }

/* ---------- outfit engine (instant, no AI) ---------- */
const warm = it => +it.warmth || 2;
const forGym = i => { const s = arr(i.styles), easy = s.some(x => ['Sporty', 'Streetwear', 'Casual'].includes(x)); return i.category === 'Accessories' ? /cap|hat|beanie/i.test(i.type + ' ' + i.name) : ['Outerwear', 'Bags'].includes(i.category) ? easy : s.includes('Sporty'); };
// Suits: pieces sharing a suit name belong together. Splitting one is fine when the halves clearly contrast; a near match never is.
const suitKey = i => String(i?.suit || '').trim().toLowerCase();
const suitMates = i => suitKey(i) ? all().filter(x => x.id !== i.id && suitKey(x) === suitKey(i)) : [];
const suitNames = () => [...new Map([...S.items, ...Q.map(x => x.item)].filter(suitKey).map(i => [suitKey(i), i.suit.trim()])).values()].sort();
const dressy = i => !!suitKey(i) || FORMAL[i.category]?.test(i.type + ' ' + i.name);
const closeTone = (a, b) => { const x = arr(a.colors)[0], y = arr(b.colors)[0], dark = ['Black', 'Navy']; return x === y || (dark.includes(x) && dark.includes(y)); };
function suitScore(p, whole) { const j = p.find(i => i.category === 'Outerwear'), b = p.find(i => i.category === 'Bottoms'); if (!j || !b || !(suitKey(j) || suitKey(b))) return 0; if (suitKey(j) === suitKey(b)) return whole ? 6 : -3; return /blazer|suit|sport coat/i.test(j.type + ' ' + j.name + (suitKey(j) ? ' suit' : '')) && dressy(b) && closeTone(j, b) ? -8 : 0; }
function buildOutfit({ styles = ['Casual', 'Classic', 'Smart'], temp = season() === 'Winter' ? 3 : season() === 'Summer' ? 1 : 2, anchor, jitter = 0, indoor, formal } = {}) {
  const whole = Math.random() < (formal ? .75 : .4); // decided once per outfit: the full suit, or a deliberate split
  const pool = free(anchor ? placeOf(anchor) : here()).filter(i => i.id !== anchor?.id), rnd = a => a[Math.floor(Math.random() * a.length)];
  const gym = styles.length === 1 && styles[0] === 'Sporty';
  const fits = c => { const p = pool.filter(i => i.category === c); if (gym) return p.filter(forGym);
    if (formal && FORMAL[c]) { const f = p.filter(i => (FORMAL[c].test(i.type + ' ' + i.name) || suitKey(i))); if (f.length) return f; } const g = p.filter(i => (arr(i.styles).some(s => styles.includes(s)) || (c === 'Bottoms' && styles.includes('Streetwear') && /trouser|chino/i.test(i.type))) && (temp === 2 || Math.abs(warm(i) - temp) < 2)); return g.length || ['Bags', 'Accessories'].includes(c) ? g : p; };
  const get = c => anchor?.category === c ? anchor : rnd(fits(c));
  let best = null, top = -99;
  for (let n = 0; n < 90; n++) {
    const o = []; const dress = anchor?.category === 'Dresses' || (!['Tops', 'Knitwear', 'Bottoms'].includes(anchor?.category) && fits('Dresses').length && Math.random() < .3);
    if (gym) { o.push(get('Tops'), get('Bottoms')); if (temp > 1) o.push(get(Math.random() < .5 ? 'Knitwear' : 'Outerwear') ?? get('Knitwear') ?? get('Outerwear')); if (Math.random() < .6) o.push(get('Accessories')); }
    else if (dress) o.push(get('Dresses'));
    else { const knit = anchor?.category === 'Knitwear' || (anchor?.category !== 'Tops' && temp > 1 && fits('Knitwear').length && Math.random() < .55); o.push(get(knit ? 'Knitwear' : 'Tops'), get('Bottoms')); }
    if ((temp > 1 && !gym && !indoor) || formal || anchor?.category === 'Outerwear') o.push(get('Outerwear'));
    if (!indoor || anchor?.category === 'Shoes') o.push(get('Shoes')); if (gym || (!indoor && Math.random() < .5) || anchor?.category === 'Bags') o.push(get('Bags')); if ((!gym && !indoor && Math.random() < .5) || anchor?.category === 'Accessories') o.push(get('Accessories'));
    if (sky().wet && !indoor && !o.some(i => i?.category === 'Outerwear')) o.push(rnd(pool.filter(i => i.category === 'Outerwear' && rainproof(i) && warm(i) < 3)));
    const jk = o.find(i => i?.category === 'Outerwear'), bt = o.find(i => i?.category === 'Bottoms'); // try the whole suit often, not always
    if (jk && bt && (suitKey(jk) || suitKey(bt)) && suitKey(jk) !== suitKey(bt) && whole) { const keepB = bt === anchor || !suitKey(jk), m = rnd(pool.filter(i => i.category === (keepB ? 'Outerwear' : 'Bottoms') && suitKey(i) === suitKey(keepB ? bt : jk))); if (m) o[o.indexOf(keepB ? jk : bt)] = m; }
    const p = [...new Set(o.filter(Boolean))], cols = p.map(i => arr(i.colors)[0]), bright = new Set(cols.filter(c => !NEUTRAL.includes(c)));
    let sc = p.length * .4 - Math.max(0, bright.size - 1) * 3; // one colour at most, the rest neutral
    sc -= cols.filter((c, i) => c !== 'Black' && cols.indexOf(c) !== i).length * .5; sc -= Math.max(0, p.filter(i => i.pattern && i.pattern !== 'Plain').length - 1) * 2;
    for (const i of p) { sc += arr(i.styles).filter(s => styles.includes(s)).length * .5; if (arr(i.seasons).includes(season())) sc += .6; if (ago(last(i)) === 'Today') sc -= 1; if (!i.sample) sc += 1.5; }
    sc += suitScore(p, whole); if (!indoor) sc += skyScore(p); sc += Math.random() * (1.6 + jitter); if (sc > top) { top = sc; best = p; }
  }
  return best ?? [];
}
function slots(pieces) {
  const used = new Set(), out = [], put = (k, i) => { if (!used.has(k)) { used.add(k); out.push([k, i]); } };
  const hasOuter = pieces.some(p => p.category === 'Outerwear');
  for (const p of pieces) { const c = p.category;
    if (c === 'Outerwear') put('outer', p); else if (c === 'Dresses') put('dress', p); else if (c === 'Bottoms') put('bottom', p); else if (c === 'Shoes') put('shoes', p); else if (c === 'Bags') put('bag', p);
    else if (c === 'Accessories') put(used.has('acc') ? 'acc2' : 'acc', p); else put(!used.has('top') ? 'top' : hasOuter ? 'acc2' : 'layer', p); }
  return out;
}
const board = (pieces, swap) => `<div class="board">${slots(pieces).map(([k, i]) => swap ? `<button class="${k}" data-act="swap" data-id="${esc(i.id)}" data-look="${esc(swap)}" title="Swap ${esc(i.name)}" aria-label="Swap ${esc(i.name)}">${pic(i)}</button>` : `<a class="${k}" href="#item-${esc(i.id)}" title="${esc(i.name)}">${pic(i)}</a>`).join('')}</div>`;

/* ---------- wardrobe ---------- */
const F = { cat: '', seasons: [], styles: [], colors: [], q: '', sort: 'new', fav: false, status: '', place: '', cols: 0, open: false };
const match = (i, skip) => (skip === 'cat' || !F.cat || i.category === F.cat) && (skip === 'seasons' || !F.seasons.length || F.seasons.some(s => arr(i.seasons).includes(s))) && (skip === 'styles' || !F.styles.length || F.styles.some(s => arr(i.styles).includes(s)))
  && (skip === 'colors' || !F.colors.length || F.colors.some(s => arr(i.colors).includes(s))) && (!F.fav || i.fav) && (!F.status || (i.status || STATUS[0]) === F.status) && (!F.q || F.q.toLowerCase().split(/\s+/).every(w => [i.name, i.brand, i.type, i.category, i.material, i.notes, i.pattern, ...arr(i.colors), ...arr(i.styles)].join(' ').toLowerCase().includes(w)));
const SORT = { new: ['Newest', (a, b) => (b.created || 0) - (a.created || 0)], most: ['Most worn', (a, b) => arr(b.wears).length - arr(a.wears).length], least: ['Least worn', (a, b) => arr(a.wears).length - arr(b.wears).length], rest: ['Longest unworn', (a, b) => (last(a) || '').localeCompare(last(b) || '')], az: ['Name', (a, b) => a.name.localeCompare(b.name)] };
const badges = i => [i.status && i.status !== STATUS[0] && i.status, !F.place && placeOf(i) !== here() && placeOf(i), i.sample && 'Sample', !i.sample && Date.now() - (i.created || 0) < 6048e5 && 'New'].filter(Boolean).slice(0, 1);
const card = i => { const id = esc(i.id), nm = esc(i.name); return `<article class="card"><a href="#item-${id}"><span class="pic">${pic(i)}</span><span class="br">${esc(i.brand || i.type || i.category)}</span><span class="nm">${nm.replace(/\bT-(?=\w)/gi, 'T\u2011')}</span></a><div class="tags">${[...badges(i), ...(i.qty > 1 ? [`${i.qty} of these`] : [])].map(b => `<span>${esc(b)}</span>`).join('')}</div><button class="heart" data-act="fav" data-id="${id}" aria-pressed="${!!i.fav}" aria-label="Favourite ${nm}">${heart}</button></article>`; };

const V = {};
const names = p => esc(p.map(i => i.name).join(', ').replace(/, ([^,]*)$/, ' and $1'));
const lacks = (p, m) => { const h = c => p.some(i => c.includes(i.category)); return [!h(['Tops', 'Knitwear', 'Dresses']) && 'a top', !h(['Bottoms', 'Dresses']) && 'something for the bottom half', !MOODS[m]?.indoor && !h(['Shoes']) && 'shoes'].filter(Boolean); };
const moodFit = m => buildOutfit({ ...MOODS[m], temp: TEMPS[B.temp] }).map(i => i.id);
let tiles = {}, again = [], madeFor = ''; // previews, kept still until the wardrobe changes
function previews() {
  const k = [day(), B.temp, here(), sky().wet, sky().white, ...free().map(i => i.id)].join(); if (k === madeFor) return; madeFor = k;
  tiles = Object.fromEntries(Object.keys(MOODS).map(m => [m, moodFit(m)]));
  const idle = i => { const l = last(i); return !l || (new Date(day()) - new Date(l)) / 864e5 > 21; };
  again = free().filter(i => idle(i) && !['Bags', 'Accessories'].includes(i.category)).sort((x, y) => !!x.sample - !!y.sample || (last(x) || '').localeCompare(last(y) || '')).slice(0, 3)
    .map(i => ({ id: i.id, pieces: buildOutfit({ styles: arr(i.styles).length ? arr(i.styles) : undefined, temp: TEMPS[B.temp], anchor: i }).map(x => x.id) })).filter(r => r.pieces.length > 1);
}
const now = () => { const t = S.prefs.today; return t?.day === day() && (MOODS[t.mood] || t.note) ? t : null; }; // note: the day in the wearer's own words
const setNow = (mood, ids, x = {}) => savePrefs({ today: { day: day(), mood, ids, ...x } });
const D = { text: '', busy: false, msg: '' }; let dayCtl;
const GUESS = [['Athleisure', /gym|training|workout/i], ['Elevated basics', /(work|office).*home|home.*(work|office)|video call|zoom/i], ['Power dressing', /client|present|pitch|board|interview|important meeting/i], ['After dark', /date|dinner|romantic/i], ['Modern tailoring', /office|work|meeting/i], ['Downtown', /drinks|friends|town|bar|party|shopping|lunch|brunch/i], ['Off-duty', /home|sofa|lazy|nothing/i]];
async function askDay(text, mood, not = []) {
  text = text.trim().slice(0, 400); if (!text) return; dayCtl?.abort(); D.text = text; D.msg = '';
  if (!ask) { const g = GUESS.find(x => x[1].test(text))?.[0] ?? mood; if (!g) { D.msg = 'Claude can’t be reached to read that. Choose one of the looks instead.'; return render(); } D.text = ''; setNow(g, moodFit(g)); D.msg = `Claude can’t be reached right now, so this is a quick match: ${g}.`; return render(); }
  const c = dayCtl = new AbortController(); D.busy = true; render();
  try { const r = await ask.json(`You are a personal stylist with a sharp eye for smart casual, considered streetwear and tailoring. Choose ONE outfit for today using only pieces from this wardrobe.
Their day: ${text}${mood ? `\nKind of day they picked: ${mood} (${MOODS[mood].say}).` : ''}
${askFeel(here())} Season: ${season()}. If the day has several parts, choose something that works for all of them, and say in "why" what to change or take off in between.
About the wearer: ${S.prefs.about || 'nothing noted'}.
Pieces that share a suit name are one suit. Wear it whole, or split it on purpose when the halves clearly contrast in colour or texture; never pair a suit jacket or suit trousers with a near match from something else.
They may describe a style they aspire to; get as close as these pieces allow and never pretend they own something that is not listed.${not.length ? `\nAlready shown, so choose something clearly different: ${not.join(', ')}.` : ''}
Wardrobe (id | category | kind | name | colours | pattern | material | seasons | styles | warmth 1-3 | wear):
${free().map(line).join('\n').slice(0, 60000)}
Reply with only JSON: {"title": a name for the look in the language of a fashion editorial, 2 to 4 words in sentence case, "pieces":[ids], "why": one or two plain sentences, "missing": "" or one short sentence naming the type of piece that would complete it, never a brand or product}`, { signal: c.signal, cache: false });
    const ids = [...new Set(arr(r.pieces))].filter(byId); if (!ids.length) throw { code: 'invalid_json' };
    if (c === dayCtl) { D.text = ''; setNow(mood || '', ids, { note: text, title: String(r.title || 'Your day').slice(0, 60), why: String(r.why || ''), missing: String(r.missing || '') }); }
  } catch (e) { if (c === dayCtl) D.msg = askErr(e); if (/allowed/.test(D.msg)) ask = null; }
  if (c === dayCtl) { D.busy = false; render(); } }
const lateNote = () => S.late ? '<div class="wrap" style="margin-bottom:14px"><p class="panel">Your saved wardrobe can’t be reached right now. What you see may be out of date, and changes may not save.</p></div>' : '';
V.today = () => {
  if (!all().length) return `${lateNote()}<section class="hero"><div><h1>Your wardrobe starts here</h1><p>Lay a piece flat or hang it up, take a photo, and it will be cut out, tidied and filed for you.</p><div class="row"><a class="btn" href="#add">Add your first piece</a><button class="btn line" data-act="samples" data-v="">Show sample pieces</button></div></div><div class="board">${slots(mem.items.slice(0, 9)).map(([k, i]) => `<span class="${k}" style="opacity:.35">${pic(i)}</span>`).join('')}</div></section>`;
  getNow(here()); previews(); const t = now(), p = t ? arr(t.ids).map(byId).filter(Boolean) : [], miss = t?.note ? [] : lacks(p, t?.mood), gap = gapsNow()[0], done = p.length && p.every(i => arr(i.wears).includes(day()));
  const fresh = again.filter(r => byId(r.id) && !arr(byId(r.id).wears).includes(day())), temp = `<label class="feel"><span>I’m in</span><select id="here">${PLACES.map(c => `<option${here() === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label><label class="feel"><span>It feels</span><select id="feel">${live() ? `<option value=""${B.auto ? ' selected' : ''}>${live().level} (live)</option>` : ''}${Object.keys(TEMPS).map(o => `<option value="${o}"${B.temp === o && !(B.auto && live()) ? ' selected' : ''}>${o}</option>`).join('')}</select></label>`;
  const box = `<form class="day" id="dayform"><input class="field" id="day" value="${esc(D.text)}" maxlength="400" autocomplete="off" aria-label="Describe your day" placeholder="${t ? 'Add a detail or describe another day' : 'Office, then drinks with friends'}"><button class="btn"${D.busy ? ' disabled' : ''}>${D.busy ? 'Styling…' : 'Style me'}</button>${D.busy ? '<button type="button" class="text" data-act="stopDay">Stop</button>' : ''}</form>${D.msg ? `<p class="soft" role="status">${esc(D.msg)}</p>` : ''}`;
  return `${lateNote()}${t ? `<div class="wrap">${box}</div><div class="wrap moods" role="group" aria-label="Kind of day">${Object.keys(MOODS).map(m => `<button class="chip" data-act="mood" data-v="${m}" aria-pressed="${t.mood === m}">${m}</button>`).join('')}</div>
  <section class="hero"><div><h1>${esc(t.note ? t.title : t.mood)}</h1>${t.note ? '' : `<p class="soft">${MOODS[t.mood].say}</p>`}${t.note ? `<p class="soft">“${esc(t.note)}”</p>${t.why ? `<p>${esc(t.why)}</p>` : ''}${t.missing ? `<p class="soft">${esc(t.missing)}</p>` : ''}` : ''}${p.length ? `<p${t.note ? ' class="soft small"' : ''}>${names(p)}.</p>` : ''}${wxLine()}${skyTip(p, t.mood) ? `<p>${esc(skyTip(p, t.mood))}</p>` : ''}${miss.length ? `<p class="soft">To finish this outfit, add ${miss.join(' and ')}. <a href="#add">Add clothes</a></p>` : '<p class="soft">Tap a piece to swap it.</p>'}<div class="row">${p.length ? `<button class="btn" data-act="wearToday"${done ? ' disabled' : ''}>${done ? 'Wearing this' : 'Wear this'}</button><button class="btn line" data-act="shuffle">Show me another</button>` : ''}</div><div class="row">${temp}${p.length > 1 ? `<button class="text" data-act="keepToday">Save outfit</button>` : ''}<a class="text" href="#stylist">Dress me for something specific</a></div></div>${board(p, 'today')}</section>`
  : `<section class="wrap"><div class="ask-mood"><h1>What’s the look today?</h1><div class="row">${temp}<a class="text" href="#pack">Pack for a trip</a></div></div>${wxLine()}${free().length ? '' : `<p class="panel" style="margin-bottom:12px">Nothing is ready to wear in ${here()} yet. <a href="#add">Add what you keep there</a>, or open a piece and change its city.</p>`}${box}<p class="or soft">Or start from one of these</p><div class="tiles">${Object.entries(MOODS).map(([m, v]) => `<button class="tile" data-act="mood" data-v="${m}"><span class="board" aria-hidden="true">${slots(tiles[m].map(byId).filter(Boolean)).map(([k, i]) => `<span class="${k}">${pic(i)}</span>`).join('')}</span><b>${m}</b><span class="soft">${v.say}</span></button>`).join('')}<button class="tile any" data-act="mood" data-v=""><b>Surprise me</b><span class="soft">Dealer’s choice</span></button></div></section>`}
  ${fresh.length ? `<section class="wrap part"><h2>From the archive</h2><p class="soft">Pieces you haven’t worn lately, with an outfit for each.</p><div class="looks">${fresh.map(r => { const i = byId(r.id), l = last(i); return i ? `<article class="look">${board(r.pieces.map(byId).filter(Boolean))}<h3>${esc(i.name)}</h3><p class="soft">${l ? 'Last worn ' + ago(l).toLowerCase() : 'Not worn yet'}</p><div class="row"><button class="text" data-act="styleIt" data-id="${esc(i.id)}">More ways to wear it</button></div></article>` : ''; }).join('')}</div></section>` : ''}
  ${gap ? `<section class="wrap part"><div class="panel buy"><div class="sw" style="--c:${COLOURS[gap.colour] || 'var(--badge)'}"></div><div><p class="soft">The missing piece</p><h2>${esc(gap.name)}</h2><p>${esc(gap.why)}</p></div><a class="btn line" href="#shopping">See all gaps</a></div></section>` : ''}`;
};

const tabs = on => `<div class="tabs">${[['wardrobe', 'Pieces'], ['outfits', 'Outfits'], ['pack', 'Packing']].map(([h, n], k) => `<a href="#${h}"${on === k ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</div>`;
V.wardrobe = () => {
  return `${lateNote()}<div class="wrap">${tabs(0)}<div class="moods places" role="group" aria-label="City"></div></div>
  <div class="wrap"><div class="sortbar"><button class="fpill" data-act="openFilters" aria-expanded="${F.open}">${ic('sliders')}<span>Filter and sort</span><b></b><i>${ic('down')}</i></button><div class="cats" role="group" aria-label="Category"></div></div>
  <div class="panel drawer${F.open ? ' open' : ''}"><div class="bar"><input id="q" type="search" placeholder="Search name, brand, colour" aria-label="Search" value="${esc(F.q)}"><select id="sort" aria-label="Sort by">${Object.entries(SORT).map(([k, [n]]) => `<option value="${k}"${F.sort === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div><div class="facets"></div><div class="row"><button class="btn" data-act="openFilters" id="show"></button><button class="text" data-act="clear">Clear all</button></div></div>
  <p class="count soft" role="status" style="margin:0 0 10px 4px"></p><div class="grid"></div></div>`;
};
function drawGrid() {
  const A = F.place ? at(F.place) : all(), L = A.filter(i => match(i)).sort(SORT[F.sort][1]), cnt = (k, v) => A.filter(i => match(i, k) && (k === 'cat' ? i.category === v : arr(i[k]).includes(v))).length;
  const facet = (k, v) => `<button class="facet" data-act="facet" data-k="${k}" data-v="${v}" aria-pressed="${F[k].includes(v)}"><span>${v}</span><span>${cnt(k, v)}</span></button>`;
  const keep = document.activeElement?.dataset, ks = keep?.act && [keep.act, keep.k, keep.v, keep.id];
  $('.places').innerHTML = ['', ...PLACES].map(p => `<button class="chip" data-act="place" data-v="${p}" aria-pressed="${F.place === p}">${p || 'Everywhere'} <span class="small">${(p ? at(p) : all()).length}</span></button>`).join('');
  $('.cats').innerHTML = ['', ...CATS.filter(c => A.some(i => i.category === c))].map(c => `<button data-act="cat" data-v="${c}" aria-pressed="${F.cat === c}">${c || 'All'}<span>${c ? cnt('cat', c) : A.filter(i => match(i, 'cat')).length}</span></button>`).join('');
  $('.facets').innerHTML = `<fieldset><legend>Season</legend>${SEASONS.map(s => facet('seasons', s)).join('')}</fieldset><fieldset><legend>Style</legend>${STYLES.filter(s => F.styles.includes(s) || A.some(i => arr(i.styles).includes(s))).map(s => facet('styles', s)).join('')}</fieldset>
    <fieldset><legend>Colour</legend><div class="dots">${Object.keys(COLOURS).filter(c => F.colors.includes(c) || A.some(i => arr(i.colors).includes(c))).map(c => `<button class="dot" style="--c:${COLOURS[c]}" data-act="facet" data-k="colors" data-v="${c}" aria-pressed="${F.colors.includes(c)}" aria-label="${c}" title="${c}"></button>`).join('')}</div></fieldset>
    <fieldset><legend>Show</legend><button class="facet" data-act="favOnly" aria-pressed="${F.fav}"><span>Favourites</span><span>${A.filter(i => i.fav).length}</span></button>${STATUS.slice(1).filter(s => A.some(i => i.status === s)).map(s => `<button class="facet" data-act="status" data-v="${s}" aria-pressed="${F.status === s}"><span>${s}</span><span>${A.filter(i => i.status === s).length}</span></button>`).join('')}</fieldset>`;
  const on = F.seasons.length + F.styles.length + F.colors.length + !!F.q + !!F.fav + !!F.status; $('.fpill b').textContent = on || ''; $('#show').textContent = `Show ${plural(L.length, 'piece')}`;
  $('.count').textContent = plural(L.length, 'piece');
  $('.grid').innerHTML = L.map(card).join('') || `<p class="soft" style="grid-column:1/-1;padding:40px 0">${F.place && !A.length ? `Nothing is recorded in ${F.place} yet. <a href="#add">Add clothes</a>, or open a piece and change its city.` : 'Nothing matches these filters.'}</p>`;
  if (ks) $$(`#main [data-act="${ks[0]}"]`).find(b => b.dataset.k == ks[1] && b.dataset.v == ks[2] && b.dataset.id == ks[3])?.focus({ preventScroll: true });
}

/* ---------- one piece ---------- */
V.item = id => {
  const i = byId(id); if (!i) return `<div class="wrap" style="padding-block:60px"><h1>This piece isn’t here any more</h1><p><a href="#wardrobe">Back to the wardrobe</a></p></div>`;
  const n = arr(i.wears).length, mates = S.outfits.filter(o => arr(o.pieces).includes(id)), worn = arr(i.wears).includes(day());
  const halves = suitMates(i), rows = [['Suit', i.suit], ['Type', [i.category, i.type].filter(Boolean).join(', ')], ['Colour', arr(i.colors).join(', ')], ['Pattern', i.pattern], ['Material', i.material], ['Seasons', arr(i.seasons).join(', ')], ['Style', arr(i.styles).join(', ')], ['Size', i.size], ['How many', i.qty > 1 ? String(i.qty) : ''], ['Bought', i.bought], ['Price', i.price ? String(i.price) : ''], ['Notes', i.notes]];
  return `<div class="wrap piece"><div class="pic">${pic(i)}</div><div class="info panel"><a class="text" href="#wardrobe">Back to the wardrobe</a><div>${i.brand ? `<p class="soft">${esc(i.brand)}</p>` : ''}<h1>${esc(i.name)}</h1>${i.sample ? '<p class="soft small">Sample piece</p>' : ''}</div>
  <div class="stats"><div><b>${n}</b>${n === 1 ? 'wear' : 'wears'}</div><div><b>${i.price && n ? (i.price * (i.qty || 1) / n).toFixed(2) : '–'}</b>cost per wear</div></div><p class="soft">Last worn: ${ago(last(i)).toLowerCase()}</p>
  <div class="row"><button class="btn" data-act="wear" data-id="${esc(id)}">${worn ? 'Worn today. Undo' : 'I wore this today'}</button><button class="btn line" data-act="styleIt" data-id="${esc(id)}">Style this piece</button></div>
  <label class="l"><span>City</span><select class="field" id="city" data-id="${esc(id)}">${PLACES.map(p => `<option${placeOf(i) === p ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
  <label class="l"><span>Where it is</span><select class="field" id="status" data-id="${esc(id)}">${STATUS.map(s => `<option${(i.status || STATUS[0]) === s ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
  ${[['brand', i.brand], ['size', i.size], ['price', i.price]].some(x => !x[1]) && !i.sample ? `<button class="text" style="text-align:left" data-act="edit" data-id="${esc(id)}">Add the ${[['brand', i.brand], ['size', i.size], ['price', i.price]].filter(x => !x[1]).map(x => x[0]).join(', ').replace(/, ([^,]*)$/, ' and $1')}</button>` : ''}
  ${i.suit ? `<div class="stack" style="gap:8px"><h3>${halves.length ? 'The other half' : 'The other half isn’t here yet'}</h3>${halves.length ? `<div class="mini">${halves.map(x => `<a href="#item-${esc(x.id)}" title="${esc(x.name)}">${pic(x)}</a>`).join('')}</div>${halves.filter(x => placeOf(x) !== placeOf(i)).map(x => `<p class="soft">${esc(x.name)} is in ${placeOf(x)}.</p>`).join('')}` : `<p class="soft">Add it with the same suit name, ${esc(i.suit)}, and the two will be linked.</p>`}</div>` : ''}
  <dl>${rows.filter(r => r[1]).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
  <div class="row"><button class="text" data-act="edit" data-id="${esc(id)}">Edit details</button>${i.sample ? '' : `<button class="text" data-act="retouch" data-id="${esc(id)}">Retouch photo</button>`}<button class="text" data-act="del" data-id="${esc(id)}">Remove</button></div></div></div>
  ${mates.length ? `<div class="wrap stack" style="padding-bottom:72px"><h2>Outfits with this piece</h2><div class="looks">${mates.map(o => outfitCard(o)).join('')}</div></div>` : ''}`;
};

/* ---------- details form, shared by review and edit ---------- */
const opts = (name, list, on, type = 'checkbox') => `<div class="chips">${list.map(v => `<label class="chip"><input type="${type}" name="${name}" value="${v}"${on.includes(v) ? ' checked' : ''}>${name === 'colors' ? `<i style="width:16px;height:16px;border-radius:50%;border:1px solid rgb(128 128 128/.5);background:${COLOURS[v]}"></i>` : ''}${v}</label>`).join('')}</div>`;
const inp = (n, l, v, x = '') => `<label class="l"><span>${l}</span><input class="field" id="f-${n}" name="${n}" value="${esc(v)}" ${x}></label>`;
function editDetails(it, done) {
  const d = $('#dlg'); d.innerHTML = `<form class="in" method="dialog"><h2>Details</h2><div class="cols">${inp('name', 'Name', it.name, 'required')}${inp('brand', 'Brand', it.brand)}${inp('type', 'Kind, such as shirt or loafers', it.type)}${inp('material', 'Material', it.material)}${inp('pattern', 'Pattern', it.pattern)}${inp('size', 'Size', it.size)}${inp('qty', 'How many you own', it.qty || 1, 'type="number" min="1" max="99" inputmode="numeric"')}${inp('price', 'Price', it.price || '', 'inputmode="decimal"')}${inp('bought', 'Bought', it.bought, 'type="date"')}${inp('suit', 'Part of a suit', it.suit, 'list="l-suit" placeholder="Name it, such as Navy suit"')}${list('l-suit', suitNames())}</div>
  <fieldset><legend>Category</legend>${opts('category', CATS, [it.category], 'radio')}</fieldset><fieldset><legend>Seasons</legend>${opts('seasons', SEASONS, arr(it.seasons))}</fieldset><fieldset><legend>Style</legend>${opts('styles', STYLES, arr(it.styles))}</fieldset><fieldset><legend>Warmth</legend>${opts('warmth', ['Light', 'Medium', 'Warm'], [['Light', 'Medium', 'Warm'][warm(it) - 1]], 'radio')}</fieldset><fieldset><legend>Colours</legend>${opts('colors', Object.keys(COLOURS), arr(it.colors))}</fieldset>
  <label class="l"><span>Notes</span><textarea class="field" id="f-notes" name="notes">${esc(it.notes)}</textarea></label><div class="row"><button class="btn" value="ok">Save details</button><button class="btn line" type="button" data-act="close">Cancel</button></div></form>`;
  $('form', d).onsubmit = e => { const f = new FormData(e.target), g = k => String(f.get(k) ?? '').trim(); done({ ...it, name: g('name'), brand: g('brand'), type: g('type'), material: g('material'), pattern: g('pattern'), size: g('size'), qty: qty(g('qty')), price: price(g('price')), bought: g('bought'), notes: g('notes'), suit: g('suit').slice(0, 60), category: g('category') || 'Tops', warmth: ['Light', 'Medium', 'Warm'].indexOf(g('warmth')) + 1 || 2, seasons: f.getAll('seasons'), styles: f.getAll('styles'), colors: f.getAll('colors') }); };
  d.showModal(); d.scrollTop = 0;
}

const GARMENT = ['Tops', 'Knitwear', 'Outerwear', 'Dresses', 'Bottoms'];
const isRough = i => i.category === 'Knitwear' || /knit|denim|jean|cord|tweed|lace|boucl|fleece|linen|towel|waffle|crochet|sequin/i.test([i.type, i.material, i.name].join(' '));
const tidyFor = i => GARMENT.includes(i.category) && (!i.pattern || i.pattern === 'Plain') ? 60 : 0; // gentle clean-up is on for plain garments

/* ---------- retouch ---------- */
function retouch(ph, done) { // ph: {src, mask, rot, bright}
  const d = $('#dlg'), st = { mask: ph.mask, rot: ph.rot, bright: ph.bright, tidy: ph.tidy || 0, mode: 'erase', size: 40 }, undo = []; let view, k = 1, down = null, later, raw = false;
  d.innerHTML = `<div class="in"><h2>Retouch photo</h2><div class="ed"><canvas></canvas></div><div class="row"><div class="chips"><button class="chip" data-m="erase" aria-pressed="true">Erase</button><button class="chip" data-m="restore" aria-pressed="false">Bring back</button></div><label class="row small">Brush <input type="range" id="r-size" min="8" max="140" value="40"></label><label class="row small">Light <input type="range" id="r-light" min="-50" max="50" value="${st.bright}"></label></div>
  <div class="row"><label class="row small">Smooth fabric <input type="range" id="r-tidy" min="0" max="100" step="5" value="${st.tidy}"></label><button class="chip" data-m="compare" aria-pressed="false">Show without smoothing</button><span class="soft small" id="tidy-say" role="status"></span></div>
  <div class="row"><button class="text" data-m="undo">Undo</button><button class="text" data-m="turn">Turn</button><button class="text" data-m="hanger">Remove hanger</button><button class="text" data-m="auto">Cut out again</button><button class="text" data-m="whole">Keep whole photo</button></div><div class="row"><button class="btn" data-m="ok">Save photo</button><button class="btn line" data-act="close">Cancel</button></div></div>`;
  const cv = $('canvas', d), g = cv.getContext('2d');
  const draw = () => { const s = studio.turn(ph.src, st.rot), m = studio.turn(st.mask, st.rot); cv.width = s.width; cv.height = s.height;
    const c = studio.canvas(s.width, s.height), q = c.getContext('2d'); q.drawImage(s, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 0, 0);
    g.globalAlpha = .16; g.drawImage(s, 0, 0); g.globalAlpha = 1; g.filter = `brightness(${1 + st.bright / 100})`; g.drawImage(c, 0, 0); g.filter = 'none';
    clearTimeout(later); const say = $('#tidy-say'); say.textContent = '';
    if (st.tidy && !down && !raw) { say.textContent = 'Smoothing…'; later = setTimeout(() => { // a lighter preview; the saved photo is done at full size
      const f = Math.min(1, 900 / Math.max(c.width, c.height)), v = studio.canvas(c.width * f, c.height * f); v.getContext('2d').drawImage(c, 0, 0, v.width, v.height);
      g.filter = `brightness(${1 + st.bright / 100})`; g.drawImage(studio.clean(v, st.tidy, ph.rough), 0, 0, cv.width, cv.height); g.filter = 'none'; say.textContent = ''; }, 160); } };
  const copy = c => { const o = studio.canvas(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; }, push = () => { undo.push([st.mask, st.rot]); if (undo.length > 12) undo.shift(); };
  const stroke = (a, b) => { const q = st.mask.getContext('2d'), w = st.mask.width, h = st.mask.height; q.save(); q.globalCompositeOperation = st.mode === 'erase' ? 'destination-out' : 'source-over'; q.lineCap = 'round'; q.lineWidth = st.size * k;
    q.translate(w / 2, h / 2); q.rotate(-st.rot * Math.PI / 180); q.translate(-cv.width / 2, -cv.height / 2); q.beginPath(); q.moveTo(a[0], a[1]); q.lineTo(b[0] + .01, b[1]); q.stroke(); q.restore(); };
  const at = e => { const r = cv.getBoundingClientRect(); k = cv.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); push(); st.mask = copy(st.mask); down = at(e); stroke(down, down); draw(); };
  cv.onpointermove = e => { if (!down) return; const p = at(e); stroke(down, p); down = p; cancelAnimationFrame(view); view = requestAnimationFrame(draw); }; cv.onpointerup = cv.onpointercancel = () => { down = null; draw(); };
  $('#r-size').oninput = e => st.size = +e.target.value; $('#r-tidy').onchange = e => { st.tidy = +e.target.value; draw(); }; $('#r-light').oninput = e => { st.bright = +e.target.value; draw(); };
  d.onclick = async e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
    if (m === 'erase' || m === 'restore') { st.mode = m; $$('[data-m=erase],[data-m=restore]', d).forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); }
    else if (m === 'compare') { raw = !raw; e.target.setAttribute('aria-pressed', raw); }
    else if (m === 'undo') { const u = undo.pop(); if (u) [st.mask, st.rot] = u; }
    else if (m === 'turn') { push(); st.rot = (st.rot + 90) % 360; }
    else if (m === 'hanger') { push(); st.mask = studio.turn(studio.dropHanger(studio.turn(st.mask, st.rot)), 360 - st.rot); }
    else if (m === 'whole') { push(); st.mask = studio.wholePhoto(ph.src); }
    else if (m === 'auto') { e.target.disabled = true; try { const x = await studio.cutout(ph.src); push(); st.mask = x; } catch { toast('The cut-out tool could not load. Use the brush instead.'); } e.target.disabled = false; }
    else if (m === 'ok') { clearTimeout(later); d.onclick = null; d.close(); return done({ ...ph, mask: st.mask, rot: st.rot, bright: st.bright, tidy: st.tidy }); }
    draw(); };
  d.showModal(); draw();
}

/* ---------- adding clothes ---------- */
let lastPlace = ''; let Q = []; let busy = false, qn = 0; const qOf = k => Q.find(q => q.k === +k);
V.add = () => `<div class="wrap stack" style="padding-block:14px 60px"><div class="stack" style="gap:8px"><h1>Add clothes</h1><p class="soft">One piece per photo. Lay it flat or hang it on a plain background in daylight, and keep the whole piece in frame.</p></div>
  <label class="drop" id="drop"><input type="file" id="files" accept="image/*" multiple><h2>Drop photos here</h2><span class="btn">Choose photos</span><span class="soft small">The background is removed on your own device. ${ask ? 'Claude then reads the photo to fill in the details.' : ''}</span></label>
  <div><div class="row" id="qbar"></div><div class="queue"></div></div></div>`;
function drawQueue() {
  if (route()[0] !== 'add') return; const ok = Q.filter(q => q.state === 'ready').length;
  $('#qbar').innerHTML = Q.length ? `<h2 style="margin-right:auto">${Q.some(q => ['wait', 'cut', 'tag'].includes(q.state)) ? 'Preparing your pieces' : 'Ready to hang'}</h2>${ok ? `<button class="btn" data-act="saveAll">Save ${ok === 1 ? 'piece' : 'all ' + ok}</button>` : ''}` : '';
  const box = $('.queue'); for (const x of [...box.children]) if (!Q.some(q => q.el === x)) x.remove();
  for (const q of Q) { q.el ??= Object.assign(document.createElement('article'), { className: 'q' }); const sig = JSON.stringify([q.state, q.msg, q.p, q.ver]); if (q.sig !== sig) { q.sig = sig; q.el.innerHTML = queueCard(q); } if (q.el.parentNode !== box) box.append(q.el); }
}
const SIZE_EG = { Shoes: 'Such as 43', Bottoms: 'Such as 32/32', Bags: '', Accessories: 'Such as 85 cm' };
const ask4 = (q, k, label, v, x = '') => `<label class="l"><span>${label}</span><input class="field" id="d-${q.k}-${k}" data-q="${q.k}" data-f="${k}" value="${esc(v)}" autocomplete="off" ${x}></label>`;
const known = (k, cat) => [...new Set(S.items.filter(i => !cat || i.category === cat).map(i => String(i[k] || '').trim()).filter(Boolean))].sort();
const list = (id, v) => `<datalist id="${id}">${v.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
function queueCard(q) {
  const img = `<div class="pic">${q.url ? `<img src="${q.url}" alt="">` : ''}</div>`, i = q.item, b = (act, label, c = 'text') => `<button class="${c}" data-act="${act}" data-k="${q.k}">${label}</button>`;
  if (['wait', 'cut', 'tag', 'saving'].includes(q.state)) return `${img}<div class="meter"><i style="width:${Math.round(100 * (q.p || 0))}%"></i></div><p class="soft">${esc(q.msg)}</p>`;
  if (q.state === 'bad') return `${img}<p>${esc(q.msg)}</p>${b('dropQ', 'Dismiss')}`;
  return `${img}<div><h3>${esc(i.name)}</h3><p class="soft">${esc([i.category, arr(i.colors).join(' and '), arr(i.seasons).length === 4 ? 'All year' : arr(i.seasons).join(', '), arr(i.styles).join(', ')].filter(Boolean).join('. '))}</p>${q.ph.tidy ? '<p class="soft small">Fabric smoothed. Adjust it in Retouch.</p>' : ''}${q.msg ? `<p class="small">${esc(q.msg)}</p>` : ''}</div>
  <fieldset class="ask"><legend>Tell me about it <span class="soft small">(all optional)</span></legend><div class="pairs">${ask4(q, 'brand', 'Brand', i.brand, `list="l-brand-${q.k}"`)}${ask4(q, 'size', 'Size', i.size, `list="l-size-${q.k}" placeholder="${SIZE_EG[i.category] ?? 'Such as M'}"`)}${ask4(q, 'qty', 'How many you own', i.qty || 1, 'type="number" min="1" max="99" inputmode="numeric"')}${ask4(q, 'price', 'Price paid', i.price || '', 'inputmode="decimal"')}${ask4(q, 'bought', 'Bought', i.bought, `type="date" max="${day()}"`)}</div>${['Outerwear', 'Bottoms'].includes(i.category) ? ask4(q, 'suit', 'Part of a suit? Use the same name for both halves', i.suit, `list="l-suit-${q.k}" placeholder="Navy suit"`) + list('l-suit-' + q.k, suitNames()) : ''}<label class="l"><span>City</span><select class="field" id="d-${q.k}-place" data-q="${q.k}" data-f="place">${PLACES.map(p => `<option${placeOf(i) === p ? ' selected' : ''}>${p}</option>`).join('')}</select></label>${ask4(q, 'notes', 'Notes', i.notes, 'placeholder="Fit, gift, needs a button"')}${list('l-brand-' + q.k, known('brand'))}${list('l-size-' + q.k, known('size', i.category))}</fieldset>
  <div class="row">${b('saveQ', 'Save', 'btn')}${b('editQ', 'More details')}${b('retouchQ', 'Retouch')}${b('dropQ', 'Discard')}</div>`;
}
const qty = v => Math.min(99, Math.max(1, Math.round(+v) || 1));
const price = v => Math.max(0, parseFloat(String(v).replace(/[^\d.,]/g, '').replace(',', '.')) || 0);
function answer(t) { const q = qOf(t.dataset.q); if (t.dataset.f === 'place') lastPlace = t.value; if (q?.item) q.item[t.dataset.f] = t.dataset.f === 'price' ? price(t.value) : t.dataset.f === 'qty' ? qty(t.value) : t.value.trim().slice(0, 300); }
function addFiles(files) { for (const f of files) if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)) Q.push({ k: ++qn, ver: 0, file: f, state: 'wait', msg: 'Waiting its turn' }); drawQueue(); work(); }
function preview(q) { q.cut = studio.finish(q.ph.src, q.ph.mask, q.ph); q.url = q.cut.toDataURL('image/png'); q.ver++; }
async function work() {
  if (busy) return; busy = true;
  for (let q; (q = Q.find(x => x.state === 'wait'));) try {
    q.state = 'cut'; q.msg = 'Removing the background'; q.p = .1; drawQueue();
    const src = await studio.loadPhoto(q.file); q.url = src.toDataURL('image/jpeg', .7); drawQueue();
    let mask, note = ''; try { mask = await studio.cutout(src, p => { q.msg = p < 1 ? `Fetching the cut-out tool, ${Math.round(p * 100)}% (first time only)` : 'Removing the background'; q.p = .1 + p * .5; drawQueue(); }); } catch (e) { console.warn(e); mask = studio.wholePhoto(src); note = 'The background could not be removed. Use Retouch to clean it up by hand.'; }
    q.ph = { src, mask, rot: 0, bright: 0, tidy: 0 }; preview(q);
    const c = studio.mainColour(q.cut); q.item = { id: newId(), name: `${c.name} piece`, brand: '', size: '', bought: '', category: 'Tops', type: '', colors: [c.name], hex: c.hex, pattern: 'Plain', material: '', seasons: [...SEASONS], styles: ['Casual'], warmth: 2, price: 0, wears: [], status: STATUS[0], place: lastPlace || here(), notes: '', fav: false };
    if (ask && canPhoto) { q.state = 'tag'; q.p = .75; q.msg = 'Reading the details'; drawQueue(); try { await describe(q); } catch (e) { note ||= e?.code === 'rate_limited' ? 'Claude is busy, so please fill in the details yourself.' : 'The details could not be read automatically. Please check them.'; if (['not_granted', 'sampling_disabled', 'images_unavailable'].includes(e?.code)) canPhoto = false; } }
    else note ||= 'Please check the category and details.';
    q.state = 'ready'; q.msg = note; drawQueue();
  } catch (e) { q.state = 'bad'; q.msg = e.message || 'That photo could not be read.'; drawQueue(); }
  busy = false;
}
const validate = (a, base) => ({ ...base, name: String(a.name || base.name).slice(0, 80), brand: String(a.brand || '').slice(0, 60), category: pick(a.category, CATS) || base.category, type: String(a.type || '').slice(0, 40), material: String(a.material || '').slice(0, 60), pattern: String(a.pattern || 'Plain').slice(0, 30), warmth: [1, 2, 3].includes(+a.warmth) ? +a.warmth : 2,
  colors: [...new Set(arr(a.colors).map(c => pick(c, Object.keys(COLOURS))).filter(Boolean))].slice(0, 3), seasons: arr(a.seasons).map(s => pick(s, SEASONS)).filter(Boolean), styles: arr(a.styles).map(s => pick(s, STYLES)).filter(Boolean) });
async function describe(q) {
  const a = await ask.json(`The photo shows one item of clothing, shoes, a bag or an accessory that belongs in a personal wardrobe catalogue. Describe the main item only and ignore the background. Reply with only one JSON object:
{"name": short shop-style name in sentence case without the brand, "brand": only if a label or logo is readable, else "", "category": one of ${CATS.join('|')}, "type": such as "T-shirt" or "Loafers", "colors": 1 to 3 of ${Object.keys(COLOURS).join('|')} with the main one first, "pattern": "Plain" or the pattern, "material": best guess or "", "seasons": from ${SEASONS.join('|')}, "styles": 1 to 3 of ${STYLES.join('|')}, "warmth": 1 light, 2 medium, 3 warm, "rotate": clockwise degrees (0, 90, 180 or 270) needed to turn the photo so the item is the right way up, with collar or waistband at the top and shoes standing on their soles, "hanger": true if a hanger is visible}`, { images: [await studio.toBlob(studio.onPaper(q.ph.src, 1000), 'image/jpeg', .85)] });
  q.item = validate(a, q.item); if (!q.item.colors.length) q.item.colors = [studio.mainColour(q.cut).name]; if (!q.item.seasons.length) q.item.seasons = [...SEASONS];
  const rot = [90, 180, 270].includes(+a.rotate) ? +a.rotate : 0; q.ph.rot = rot;
  if (a.hanger && ['Tops', 'Knitwear', 'Outerwear', 'Dresses'].includes(q.item.category)) q.ph.mask = studio.turn(studio.dropHanger(studio.turn(q.ph.mask, rot)), 360 - rot);
  q.ph.tidy = tidyFor(q.item); q.ph.rough = isRough(q.item);
  if (q.ph.tidy) { q.p = .9; q.msg = 'Smoothing the fabric'; drawQueue(); await new Promise(ok => setTimeout(ok, 40)); }
  preview(q);
}
async function upload(ph, cut) { const a = await assets.upload(await studio.toBlob(cut)), b = await assets.upload(await studio.toBlob(ph.src, 'image/jpeg', .86)); return { img: a.id, orig: b.id, rot: ph.rot, bright: ph.bright, tidy: ph.tidy || 0 }; }
async function saveQ(q) {
  if (!db || !assets) return toast('Saving photos needs you to be signed in as the owner of this page.'), false;
  q.state = 'saving'; q.msg = 'Hanging it up'; q.p = .9; drawQueue();
  try { const f = await upload(q.ph, q.cut); if (!await save('items', { ...q.item, ...f, created: Date.now() })) throw 0; Q = Q.filter(x => x !== q); drawQueue(); return true; }
  catch (e) { if (e) toast(e.code === 'unsupported_type' ? e.message : 'The photo did not upload. Please try again.'); q.state = 'ready'; drawQueue(); return false; }
}

/* ---------- stylist ---------- */
const B = { occ: 'Modern tailoring', temp: season() === 'Winter' ? 'Cold' : season() === 'Summer' ? 'Warm' : 'Mild', auto: true, note: '', anchor: '', res: [], state: '', msg: '' };
V.stylist = () => { getNow(here()); const an = byId(B.anchor); if (!B.res.length && !B.state) instant();
  return `<div class="wrap two"><div class="stack panel"><h1>Stylist</h1><p class="soft">Using your ${an ? placeOf(an) : here()} wardrobe.</p><fieldset><legend>What’s the look?</legend><div class="chips">${Object.keys(OCCASIONS).map(o => `<button class="chip" data-act="occ" data-v="${o}" aria-pressed="${B.occ === o}">${o}</button>`).join('')}</div>${OCCASIONS[B.occ].say ? `<p class="soft small" style="padding-top:8px">${OCCASIONS[B.occ].say}</p>` : ''}</fieldset><fieldset><legend>How does it feel outside?</legend>${wxLine()}<div class="chips">${Object.keys(TEMPS).map(o => `<button class="chip" data-act="temp" data-v="${o}" aria-pressed="${B.temp === o}">${o}</button>`).join('')}</div></fieldset>
  ${an ? `<div class="row"><span class="mini"><a href="#item-${esc(an.id)}">${pic(an)}</a></span><span>Built around ${esc(an.name)}</span><button class="text" data-act="unanchor">Remove</button></div>` : ''}
  <label class="l"><span>Anything else to know</span><textarea class="field" id="note" placeholder="Rooftop dinner, lots of walking, straight from the gym">${esc(B.note)}</textarea></label>
  <label class="l"><span>About your style, used every time</span><textarea class="field" id="about" placeholder="Fits you like, colours you avoid, looks you admire">${esc(S.prefs.about)}</textarea></label>
  <div class="row">${ask ? `<button class="btn" data-act="askStylist"${B.state === 'busy' ? ' disabled' : ''}>Ask Claude to style me</button>` : ''}<button class="btn line" data-act="instant">Quick mix</button></div></div>
  <section class="stack" aria-live="polite">${B.state === 'busy' ? `<h2>Going through your wardrobe…</h2><p class="soft">This usually takes under a minute.</p><div><button class="text" data-act="stop">Stop</button></div>` : B.msg ? `<p>${esc(B.msg)}</p>` : `<p class="soft">Tap any piece to swap it for another.</p>`}<div class="looks">${B.res.map((r, n) => resultCard(r, n)).join('')}</div></section></div>`; };
const resultCard = (r, n) => { const p = r.pieces.map(byId).filter(Boolean); return `<article class="look">${board(p, 'r' + n)}<h3>${esc(r.title)}</h3>${r.why ? `<p>${esc(r.why)}</p>` : ''}${r.tip ? `<p class="soft">${esc(r.tip)}</p>` : ''}<p class="soft small">${esc(p.map(i => i.name).join(', '))}</p><div class="row"><button class="btn line" data-act="keep" data-n="${n}"${r.kept ? ' disabled' : ''}>${r.kept ? 'Saved' : 'Save outfit'}</button><button class="text" data-act="wearR" data-n="${n}">Wear today</button></div></article>`; };
function instant() { const seen = new Set(); B.res = []; B.msg = ''; for (let n = 0; n < 30 && B.res.length < 3; n++) { const p = buildOutfit({ ...OCCASIONS[B.occ], temp: TEMPS[B.temp], anchor: byId(B.anchor), jitter: n * .3 }), k = p.map(i => i.id).sort().join(); if (p.length > 1 && !seen.has(k)) { seen.add(k); B.res.push({ title: `${B.occ}, ${['first', 'second', 'third'][B.res.length]} option`, pieces: p.map(i => i.id) }); } } if (!B.res.length) B.msg = 'There are not enough pieces yet for a full outfit. Add a top, something for below and shoes.'; }
const line = i => [i.id, i.category, i.type, i.name, arr(i.colors).join('/'), i.pattern, i.material, arr(i.seasons).join('/'), arr(i.styles).join('/'), 'warmth ' + warm(i), ...(i.qty > 1 ? ['owns ' + i.qty] : []), ...(i.suit ? ['suit: ' + i.suit] : []), 'in ' + placeOf(i), 'worn ' + arr(i.wears).length + 'x, last ' + ago(last(i))].join(' | ');
let ctl; const askErr = e => e.code === 'cancelled' ? '' : e.code === 'rate_limited' ? 'Claude is busy or you have reached your usage limit. Try again a little later.' : ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled'].includes(e.code) ? 'Claude isn’t allowed on this page, so only Quick mix is available.' : 'Claude could not finish that. Please try again.';
async function askStylist() {
  ctl = new AbortController(); B.state = 'busy'; B.msg = ''; render(); const old = B.res;
  try { const an = byId(B.anchor), r = await ask.json(`You are a personal stylist with a sharp eye for smart casual, considered streetwear and training kit. Put together 3 clearly different outfits, each with its own mood, using only pieces from this wardrobe.
Occasion: ${B.occ}${OCCASIONS[B.occ].say ? ` (${OCCASIONS[B.occ].say})` : ''}. ${askFeel(an ? placeOf(an) : here())} Season: ${season()}.${B.note ? ` Extra: ${B.note}.` : ''}${an ? ` Every outfit must include ${an.id}.` : ''}
About the wearer: ${S.prefs.about || 'nothing noted'}.
Pieces that share a suit name are one suit. Wear it whole, or split it on purpose when the halves clearly contrast in colour or texture; never pair a suit jacket or suit trousers with a near match from something else.
Each outfit needs something for the top and bottom (or a dress) and shoes, plus layers, bag or accessories when they help. Athleisure here means what to wear on the way to the gym and back, not the workout: start from training clothes and add a considered layer, cap or bag so it looks like an outfit. The wearer may describe a style they aspire to; get as close to it as these pieces allow, and never pretend they own something that is not listed. Mind colour, proportion, formality and warmth; an all-black outfit is fine when texture or shape gives it interest, and favour pieces that are not worn often when they suit. If the wardrobe cannot fully meet the occasion, say so honestly in "tip".
Wardrobe (id | category | kind | name | colours | pattern | material | seasons | styles | warmth 1-3 | wear):
${free(an ? placeOf(an) : here()).map(line).join('\n').slice(0, 60000)}
Reply with only JSON: {"outfits":[{"title": a name for the look in the language of a fashion editorial, 2 to 4 words in sentence case, "pieces":[ids], "why": one or two plain sentences on why it works, "tip": one short sentence on how to wear it}]}`, { signal: ctl.signal, cache: false });
    const out = (r.outfits || []).map(o => ({ title: String(o.title || 'Outfit'), why: String(o.why || ''), tip: String(o.tip || ''), pieces: [...new Set(arr(o.pieces))].filter(byId) })).filter(o => o.pieces.length > 1);
    if (!out.length) throw { code: 'invalid_json' }; B.res = out;
  } catch (e) { B.res = old; B.msg = askErr(e); if (/allowed/.test(B.msg)) ask = null; } B.state = 'done'; soft(); }
function swapIn(ids, id) { const it = byId(id), gym = ids === now()?.ids && now().mood === 'Athleisure', line = free(placeOf(it)).filter(i => i.category === it.category && (!gym || forGym(i)) && (i.id === id || !['Outerwear', 'Bottoms'].includes(i.category) || suitScore(ids.map(k => k === id ? i : byId(k)).filter(Boolean), true) >= 0)); const nx = line[(line.findIndex(i => i.id === id) + 1) % line.length]; if (!nx || nx.id === id) { toast(`No other ${it.category.toLowerCase()} to swap in yet.`); return ids; } return ids.map(x => x === id ? nx.id : x); }

/* ---------- saved outfits ---------- */
const outfitCard = o => { const p = arr(o.pieces).map(byId).filter(Boolean); return `<article class="look">${board(p)}<h3>${esc(o.title)}</h3>${o.why ? `<p class="soft">${esc(o.why)}</p>` : ''}<p class="soft small">${arr(o.worn).length ? `Worn ${plural(arr(o.worn).length, 'time')}, last ${ago(arr(o.worn).slice().sort().pop()).toLowerCase()}` : 'Not worn yet'}</p>${p.some(i => placeOf(i) !== here()) ? `<p class="soft small">Not in ${here()}: ${names(p.filter(i => placeOf(i) !== here()))}.</p>` : ''}<div class="row"><button class="btn line" data-act="wearO" data-id="${esc(o.id)}">Wear today</button><button class="text" data-act="delO" data-id="${esc(o.id)}">Remove</button></div></article>`; };
V.outfits = () => `<div class="wrap">${tabs(1)}<div class="stack" style="padding-block:20px 60px">${S.outfits.length ? `<div class="row"><a class="btn" href="#stylist">Make an outfit</a></div><div class="looks">${S.outfits.map(outfitCard).join('')}</div>` : `<div class="hero" style="margin:0"><div><h2>Save the combinations that work</h2><p>Outfits you keep are filed here, ready for a rushed morning.</p><div class="row"><a class="btn" href="#stylist">Make an outfit</a></div></div>${board(buildOutfit())}</div>`}</div></div>`;

/* ---------- packing: start from what is already in the other city ---------- */
const trip = () => { const t = S.prefs.trip || {}, to = PLACES.includes(t.to) && t.to !== here() ? t.to : PLACES.find(p => p !== here()); return { days: 7, temp: B.temp, tempAuto: true, leave: day(), looks: ['Modern tailoring', 'Downtown'], ticked: [], why: {}, ...t, to, bag: arr(t.bag).filter(id => byId(id) && placeOf(byId(id)) === here()) }; };
// forecast for the days of the trip that fall inside the next ten days
function tripSky(t) { const leave = t.leave >= day() ? t.leave : day(), end = day(new Date(new Date(leave + 'T12:00').getTime() + (t.days - 1) * 864e5)), L = (WX.days[t.to]?.list || []).filter(x => x.date >= leave && x.date <= end); if (!L.length) return null;
  return { n: L.length, lo: Math.min(...L.map(x => x.lo)), hi: Math.max(...L.map(x => x.hi)), rain: L.filter(x => x.rain).length, snow: L.filter(x => x.snow).length, level: feelOf(L.reduce((s, x) => s + x.felt, 0) / L.length), all: L.length >= t.days, from: L[0].date, to: L[L.length - 1].date }; }
const tripFeel = t => t.tempAuto ? tripSky(t)?.level ?? t.temp : t.temp;
const dm = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const setTrip = x => { savePrefs({ trip: { ...trip(), ...x } }); const y = scrollY; render(); scrollTo(0, y); };
const STAY = { 'A few days': 3, 'A week': 7, 'Longer': 14 };
const P = { cat: '', msg: '' };
function lookFit(i, m) { const k = MOODS[m], s = arr(i.styles); if (m === 'Athleisure') return forGym(i); if (k.formal && FORMAL[i.category]) return FORMAL[i.category].test(i.type + ' ' + i.name) || !!suitKey(i); return s.some(x => k.styles.includes(x)) || (i.category === 'Bottoms' && k.styles.includes('Streetwear') && /trouser|chino/i.test(i.type)); }
// Counts what the city already has for each look, then brings only what is short. Clothes are washed once a week.
function suggestBag(t) {
  const d = Math.min(t.days, 7), T = TEMPS[tripFeel(t)] || 2, fc = tripSky(t), bag = t.bag.map(byId), why = { ...t.why }, gaps = [], there = free(t.to), pool = free();
  const ok = i => !['Outerwear', 'Knitwear'].includes(i.category) || T === 2 || Math.abs(warm(i) - T) < 2;
  const score = i => t.looks.filter(m => lookFit(i, m)).length * 2 + NEUTRAL.includes(arr(i.colors)[0]) + !!i.fav + (fc && fc.rain + fc.snow > 1 ? (i.category === 'Outerwear' && rainproof(i)) * 2 + (i.category === 'Shoes' && /boot/i.test(words(i))) * 2 - (['Shoes', 'Outerwear'].includes(i.category) && delicate(i)) * 2 : 0) + Math.min(arr(i.wears).length, 5) * .2 + !i.sample * 3;
  const best = f => pool.filter(i => !bag.includes(i) && ok(i) && f(i)).sort((a, b) => score(b) - score(a))[0];
  const add = (i, say) => { if (bag.includes(i)) return; bag.push(i); why[i.id] = say; const half = suitKey(i) && suitMates(i).find(x => pool.includes(x) && !bag.includes(x)); if (half && ['Outerwear', 'Bottoms'].includes(half.category)) { bag.push(half); why[half.id] = `The other half of ${i.suit}`; } };
  const back = t.to === HOME ? arr(S.prefs.brought?.[here()]).map(byId).filter(i => i && pool.includes(i)) : [];
  if (back.length) { for (const i of back) if (!bag.includes(i)) { bag.push(i); why[i.id] = 'You brought it with you'; } return { bag: bag.map(i => i.id), why, gaps }; }
  for (const m of t.looks) { const k = MOODS[m], gym = m === 'Athleisure';
    const need = { ...(k.formal || (T > 1 && !k.indoor) ? { Outerwear: 1 } : {}), Bottoms: Math.max(1, Math.ceil(d / t.looks.length / 3)), Tops: Math.max(1, Math.ceil(d / t.looks.length)), ...(T > 1 && !k.formal && !gym ? { Knitwear: 1 } : {}), ...(k.indoor ? {} : { Shoes: 1 }) };
    for (const [c, n] of Object.entries(need)) { const fit = i => i.category === c && lookFit(i, m), have = () => [...there, ...bag].filter(i => ok(i) && fit(i)).length, had = have(); let x;
      while (have() < n && (x = best(fit))) add(x, had ? `Not enough ${c.toLowerCase()} in ${t.to} for ${m}` : `No ${c.toLowerCase()} in ${t.to} for ${m}`);
      if (!have()) gaps.push(`${c} for ${m}`); } }
  const cover = (f, label, say) => { if ([...there, ...bag].some(f)) return; const x = pool.filter(i => !bag.includes(i) && f(i)).sort((a, b) => score(b) - score(a))[0]; x ? add(x, say) : gaps.push(label); };
  if (fc?.rain > 1) cover(i => i.category === 'Outerwear' && rainproof(i), 'a rain jacket', `Rain on ${fc.rain} days in ${t.to}`);
  if (fc?.snow > 1) cover(i => i.category === 'Shoes' && /boot/i.test(words(i)), 'boots for snow', `Snow on ${fc.snow} days in ${t.to}`);
  if (T === 3) cover(i => isCoat(i) && warm(i) === 3, 'a warm coat', `It will be cold in ${t.to}`);
  const top = i => i.category === 'Tops' && t.looks.some(m => lookFit(i, m)); let x;
  while ([...there, ...bag].filter(top).length < d && (x = best(top))) add(x, `Enough tops for ${d} days`);
  return { bag: bag.map(i => i.id), why, gaps };
}
const thumb = i => `<a href="#item-${esc(i.id)}" title="${esc(i.name)}">${pic(i)}</a>`;
V.pack = () => { const t = trip(), fc = tripSky(t); getDays(t.to); const from = here(), there = at(t.to), bag = t.bag.map(byId), done = t.bag.filter(id => arr(t.ticked).includes(id)), rest = free().filter(i => !t.bag.includes(i.id)), cats = CATS.filter(c => rest.some(i => i.category === c)), cat = cats.includes(P.cat) ? P.cat : cats[0];
  const chips = (act, list, on) => `<div class="chips">${list.map(v => `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${on(v)}">${v}</button>`).join('')}</div>`;
  return `${lateNote()}<div class="wrap">${tabs(2)}</div><div class="wrap two" style="padding-top:18px"><div class="stack panel"><div><h2>${from} to ${t.to}</h2><label class="feel"><span>Leaving from</span><select id="here">${PLACES.map(c => `<option${from === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label></div>
  <fieldset><legend>Going to</legend>${chips('tripTo', PLACES.filter(p => p !== from), v => v === t.to)}</fieldset><fieldset><legend>How long?</legend>${chips('tripDays', Object.keys(STAY), v => STAY[v] === t.days)}</fieldset><label class="l"><span>Leaving on</span><input class="field" type="date" id="leave" min="${day()}" value="${esc(t.leave >= day() ? t.leave : day())}"></label><fieldset><legend>How will it feel there?</legend>${fc ? `<p class="soft" style="padding-bottom:8px">${dm(fc.from)}${fc.n > 1 ? ' to ' + dm(fc.to) : ''}: between ${deg(fc.lo)} and ${deg(fc.hi)}${fc.snow ? `, snow likely on ${plural(fc.snow, 'day')}` : ''}${fc.rain ? `, rain likely on ${plural(fc.rain, 'day')}` : ''}.${fc.all ? '' : ' The forecast doesn’t reach your whole stay.'} <span class="small">AccuWeather</span></p>` : WX.days[t.to] ? '<p class="soft" style="padding-bottom:8px">' + (WX.days[t.to].bad ? 'The forecast couldn’t load' : 'There’s no forecast for these dates yet') + ', so choose what you expect.</p>' : ''}${chips('tripTemp', Object.keys(TEMPS), v => v === tripFeel(t))}${fc && !t.tempAuto ? '<button class="text" data-act="tripAuto">Use the forecast</button>' : ''}</fieldset><fieldset><legend>Looks you’ll need</legend>${chips('tripLook', Object.keys(MOODS), v => t.looks.includes(v))}</fieldset>
  <button class="btn" data-act="tripSuggest"${t.looks.length ? '' : ' disabled'}>Suggest what to bring</button></div>
  <div class="stack" style="gap:14px"><section class="panel stack"><div><h2>Already in ${t.to}</h2><p class="soft">${there.length ? `${plural(there.length, 'piece')} you can leave out of your suitcase.` : `Nothing is recorded there yet, so the suggestions assume you need everything. Next time you’re in ${t.to}, photograph what you keep there.`}</p></div>${CATS.filter(c => there.some(i => i.category === c)).map(c => { const L = there.filter(i => i.category === c); return `<div class="stack" style="gap:8px"><h3>${c} <span class="soft small">${L.length}</span></h3><div class="mini wrapped">${L.map(thumb).join('')}</div></div>`; }).join('')}</section>
  <section class="panel"><div class="row"><h2 style="margin-right:auto">Your suitcase</h2>${bag.length ? `<span class="soft">${done.length} of ${bag.length} packed</span><button class="text" data-act="tripClear">Empty it</button>` : ''}</div>${P.msg ? `<p class="soft" role="status" style="padding-top:8px">${esc(P.msg)}</p>` : ''}
  ${bag.map(i => `<div class="gap packrow"><label class="tick"><input type="checkbox" data-pack="${esc(i.id)}" aria-label="${esc(i.name)} packed"${done.includes(i.id) ? ' checked' : ''}></label><span class="mini">${thumb(i)}</span><div><h3>${esc(i.name)}</h3><p class="soft small">${esc(t.why?.[i.id] || 'Added by you')}</p></div><button class="text end" data-act="tripDrop" data-id="${esc(i.id)}" aria-label="Leave ${esc(i.name)} out">Leave out</button></div>`).join('') || '<p class="soft" style="padding-top:12px">Empty so far. Ask for suggestions, or add pieces below.</p>'}
  ${bag.length ? `<div class="stack" style="gap:8px;padding-top:18px;border-top:1px solid var(--line)"><div><button class="btn" data-act="arrive"${done.length ? '' : ' disabled'}>I’ve arrived in ${t.to}</button></div><p class="soft small">${done.length ? `Moves the ${plural(done.length, 'ticked piece')} to ${t.to} and switches your outfits to that wardrobe.` : 'Tick pieces as you pack them.'}</p></div>` : ''}</section>
  ${rest.length ? `<section class="panel stack"><div><h2>Add from ${from}</h2><p class="soft">Tap a piece to put it in your suitcase.</p></div><div class="chips">${cats.map(c => `<button class="chip" data-act="packCat" data-v="${c}" aria-pressed="${c === cat}">${c}</button>`).join('')}</div><div class="mini wrapped">${rest.filter(i => i.category === cat).map(i => `<button data-act="tripAdd" data-id="${esc(i.id)}" title="${esc(i.name)}" aria-label="Pack ${esc(i.name)}">${pic(i)}</button>`).join('')}</div></section>` : ''}</div></div>`; };
function goTo(p) { B.auto = true; WX.err = ''; WX.failed = {}; B.anchor = ''; B.res = []; B.state = ''; dayCtl?.abort(); dayCtl = null; D.busy = false; D.msg = P.msg = ''; savePrefs({ here: p, today: null }); autoFeel(); }
async function arrive() {
  const t = trip(), from = here(), go = t.bag.filter(id => arr(t.ticked).includes(id)).map(byId), moved = [], was = S.prefs.brought || {};
  for (const i of go) { if (!await save('items', { ...byId(i.id), place: t.to })) break; moved.push(i.id); }
  if (moved.length < go.length) { render(); return toast(`Only ${moved.length} of ${go.length} pieces were moved. Please try again.`); }
  const old = S.prefs.trip; goTo(t.to); savePrefs({ trip: null, brought: { ...was, [from]: [], ...(t.to === HOME ? {} : { [t.to]: [...new Set([...arr(was[t.to]), ...moved])] }) } }); location.hash = 'today'; render();
  toast(`Welcome to ${t.to}. ${plural(moved.length, 'piece')} moved.`, 'Undo', async () => { for (const id of moved) if (byId(id)) await save('items', { ...byId(id), place: from }); goTo(from); savePrefs({ trip: old, brought: was }); location.hash = 'pack'; render(); });
}

/* ---------- shopping ---------- */
const own = () => S.items.length ? S.items : all(); // samples never count as owned once there are real pieces
const has = (c, re, n = 1) => own().filter(i => i.category === c && (!re || re.test([i.name, i.type, ...arr(i.colors)].join(' ')))).length >= n;
const ESS = [
  ['Relaxed pleated trousers', 'Bottoms', 'Black', () => has('Bottoms', /pleat|wide|tailored|trouser/i), 'The base of most looks you love. Works with a neat T-shirt, a knit or a sweatshirt.'],
  ['Loafers or smart shoes', 'Shoes', 'Brown', () => has('Shoes', /loafer|derby|oxford|brogue|boot|heel|pump/i), 'Trainers only go so far at work and weddings.'],
  ['Ribbed half-zip', 'Knitwear', 'Brown', () => has('Knitwear', /zip/i), 'Texture without pattern. Smart with trousers, easy with jeans.'],
  ['Black roll-neck', 'Knitwear', 'Black', () => has('Knitwear', /(roll|polo|turtle).*black|black.*(roll|polo|turtle)/i), 'Sits under a blazer or jacket, or stands on its own for evenings.'],
  ['Suede or leather jacket', 'Outerwear', 'Brown', () => has('Outerwear', /leather|suede|biker/i), 'Sharpens black trousers and a plain top without a blazer.'],
  ['Clean white trainers', 'Shoes', 'White', () => own().some(i => i.category === 'Shoes' && /trainer|sneaker/i.test(i.type + i.name) && ['White', 'Cream'].includes(arr(i.colors)[0])), 'What keeps tailored trousers relaxed in many of the looks you love.'],
  ['Baseball cap', 'Accessories', 'Black', () => has('Accessories', /\bcap\b/i), 'The sporty touch in many of your favourite looks, and good on the way to the gym.'],
  ['Brown leather belt', 'Accessories', 'Brown', () => has('Accessories', /belt/i), 'Finishes trousers and jeans, and ties in with leather shoes.'],
  ['Clean overshirt', 'Outerwear', 'Black', () => has('Outerwear', /overshirt|shacket|bomber|blazer/i), 'Smart enough for work, and good over a hoodie at the weekend.'],
  ['White shirt', 'Tops', 'White', () => has('Tops', /shirt.*white|white.*shirt/i), 'Works under a blazer, over a tee, or on its own.'],
  ['Plain white T-shirt', 'Tops', 'White', () => own().some(i => i.category === 'Tops' && /t-shirt|tee/i.test(i.type + i.name) && arr(i.colors)[0] === 'White' && i.pattern === 'Plain'), 'The layer that goes under almost everything you own.'],
  ['Dark jeans', 'Bottoms', 'Navy', () => has('Bottoms', /jeans?.*(navy|black|indigo|dark)|(navy|black|indigo|dark).*jeans?/i), 'Dresses up further than mid-blue denim does.'],
  ['Light rain jacket', 'Outerwear', 'Beige', () => has('Outerwear', /rain|trench|mac\b|shell|parka/i), 'None of your outer layers is made for rain.'],
  ['Winter coat', 'Outerwear', 'Camel', () => own().some(i => i.category === 'Outerwear' && warm(i) === 3), 'The piece everyone sees from November to March.'],
  ['Blazer', 'Outerwear', 'Navy', () => has('Outerwear', /blazer|suit|sport coat/i), 'Makes jeans and a tee suitable for dinner.'],
  ['Fine-knit jumper', 'Knitwear', 'Grey', () => has('Knitwear', /jumper|sweater|roll|crew|merino|cashmere/i), 'Layers under a coat without bulk.'],
  ['Something for evenings', 'Tops', 'Black', () => own().some(i => arr(i.styles).includes('Evening') && ['Dresses', 'Tops', 'Outerwear'].includes(i.category)), 'Nothing you own is marked for evening yet.']];
const gapsNow = () => { const no = arr(S.prefs.skip); return (G.gaps ?? ESS.filter(e => !e[3]()).map(([name, category, colour, , why]) => ({ name, category, colour, why, pairs: [] }))).filter(g => !no.includes(g.name)).slice(0, 8); };
const G = { gaps: null, sum: '', state: '', msg: '' };
V.shopping = () => { const A = own(), max = Math.max(1, ...CATS.map(c => A.filter(i => i.category === c).length)), un = A.filter(i => !arr(i.wears).length);
  const gaps = gapsNow();
  return `<div class="wrap two"><div class="stack panel"><h1>Shop</h1><div class="stack" style="gap:12px"><h3>What you own</h3><div class="bars">${CATS.filter(c => c !== 'Dresses' || A.some(i => i.category === c)).map(c => { const n = A.filter(i => i.category === c).length; return `<div><span>${c}</span><span><i style="width:${Math.max(n ? 2 : 0, 100 * n / max)}%"></i></span><span>${n}</span></div>`; }).join('')}</div></div>${un.length ? `<div class="stack" style="gap:8px"><h3>Not worn yet</h3><p class="soft">Worth a try before buying something similar.</p><div class="mini" style="flex-wrap:wrap">${un.slice(0, 8).map(i => `<a href="#item-${esc(i.id)}" title="${esc(i.name)}">${pic(i)}</a>`).join('')}</div></div>` : ''}</div>
  <div class="stack" style="gap:14px"><section class="panel"><div class="row" style="margin-bottom:12px"><h2 style="margin-right:auto">The missing pieces</h2>${ask ? `<button class="btn" data-act="review"${G.state === 'busy' ? ' disabled' : ''}>${G.state === 'busy' ? 'Reviewing…' : 'Ask Claude to review'}</button>` : ''}</div><p class="soft" style="padding-bottom:14px">${esc(G.msg || G.sum || (gaps.length ? 'Types of pieces only. Which one you buy is up to you.' + (S.items.length && S.items.length < 15 ? ` You have added ${plural(S.items.length, 'piece')} so far, so you may already own some of these.` : '') : 'You have the usual types covered.'))}</p>${gaps.map((g, n) => gapRow(g, n)).join('')}</section>
  <section class="panel"><h2 style="margin-bottom:12px">Shopping list</h2><form id="wishform" class="row" style="padding-bottom:18px"><input class="field" id="wish" style="flex:1 1 200px" placeholder="Add something you’re looking for" aria-label="Add to shopping list" required><button class="btn line">Add</button></form>${S.wishes.length ? S.wishes.map(w => `<div class="gap${w.bought ? ' done' : ''}"><div class="sw" style="--c:${COLOURS[w.colour] || 'var(--tile)'}"></div><div><h3>${esc(w.name)}</h3><p class="soft">${esc(w.why || '')}</p></div><div class="row end"><button class="text" data-act="bought" data-id="${esc(w.id)}">${w.bought ? 'Still looking' : 'Found one'}</button><button class="text" data-act="delW" data-id="${esc(w.id)}">Remove</button></div></div>`).join('') : '<p class="soft">Nothing on the list yet. Add a type from above, or type your own.</p>'}</section></div></div>`; };
const gapRow = (g, n) => { const on = S.wishes.some(w => w.name === g.name); return `<div class="gap"><div class="sw" style="--c:${COLOURS[g.colour] || 'var(--tile)'}"></div><div><h3>${esc(g.name)}</h3><p>${esc(g.why)}</p>${g.pairs.length ? `<div class="row"><span class="soft small">Goes with</span><span class="mini">${g.pairs.map(byId).filter(Boolean).slice(0, 5).map(i => `<a href="#item-${esc(i.id)}" title="${esc(i.name)}">${pic(i)}</a>`).join('')}</span></div>` : ''}</div><div class="end row"><button class="btn line" data-act="want" data-n="${n}"${on ? ' disabled' : ''}>${on ? 'On your list' : 'Add to list'}</button>${on ? '' : `<button class="text" data-act="skip" data-n="${n}" aria-label="${esc(g.name)} is not for me">Not for me</button>`}</div></div>`; };
async function review() { G.state = 'busy'; G.msg = ''; render();
  try { const r = await ask.json(`You are an honest personal stylist who helps someone see what kinds of clothes their wardrobe lacks. They choose the actual item themselves and do not want to be steered. The wearer may describe a style they aspire to rather than what they own: look for the types that would move this wardrobe towards it. Do not suggest training clothes. Review this wardrobe and name up to 8 missing types of piece that would open up the most new outfits with what is already there. Skip anything close to what they own. If the wardrobe is small, focus on foundations. Name only the general type, such as brown leather belt, leather jacket or loafers. Never mention a brand, shop, product, model or price.${arr(S.prefs.skip).length ? ` They have already said no to: ${arr(S.prefs.skip).join(', ')}.` : ''}
About the wearer: ${S.prefs.about || 'nothing noted'}.
Wardrobe (id | category | kind | name | colours | pattern | material | seasons | styles | warmth | wear):
They keep clothes in ${PLACES.join(', ')}; home is ${HOME}. Judge the wardrobe as a whole, and mention in the summary if one city is clearly thin.
${own().map(line).join('\n').slice(0, 60000)}
Reply with only JSON: {"summary": two plain sentences on what the wardrobe does well and where it is thin, "gaps":[{"name": general type of piece in 1 to 4 words, sentence case, "category": one of ${CATS.join('|')}, "colour": one of ${Object.keys(COLOURS).join('|')}, "why": one or two sentences on the gap it fills and which outfits it opens up, "pairs":[2 to 5 ids it goes with]}]} with the most useful first.`, { cache: false });
    G.gaps = (r.gaps || []).slice(0, 8).map(g => ({ name: String(g.name || ''), category: pick(g.category, CATS) || '', colour: pick(g.colour, Object.keys(COLOURS)) || '', why: String(g.why || ''), pairs: arr(g.pairs) })).filter(g => g.name); G.sum = String(r.summary || '');
  } catch (e) { G.msg = askErr(e); if (/allowed/.test(G.msg)) ask = null; } G.state = ''; soft(); }

/* ---------- routing and events ---------- */
const route = () => { const h = location.hash.slice(1) || 'today'; return h.startsWith('item-') ? ['item', h.slice(5)] : V[h] ? [h] : ['today']; };
function render() {
  const [r, a] = route(), m = $('#main'); if (!S.ready) return;
  m.innerHTML = V[r](a) + `<footer class="wrap">${['today', 'wardrobe'].includes(r) && !showSamples() ? '<button class="text" data-act="samples" data-v="">Show sample pieces</button>' : 'Garde-robe. Your photos and lists are stored with this page and are visible only to you until you share it.'}</footer>`;
  if (r === 'wardrobe') drawGrid(); if (r === 'add') drawQueue();
  $('#note').hidden = !showSamples() || !['today', 'wardrobe', 'stylist'].includes(r); $('#note span').textContent = S.items.length ? 'Sample pieces are mixed in with yours' : 'You’re browsing sample pieces';
  $$('nav a').forEach(x => x.hash.slice(1) === (['item', 'outfits', 'pack'].includes(r) ? 'wardrobe' : r) ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
}
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
async function logWear(pieces) { const d = day(), todo = pieces.filter(i => !arr(i.wears).includes(d)); let ok = true; for (const i of todo) ok = await save('items', { ...i, wears: [...arr(i.wears), d] }) && ok; if (ok) toast(todo.length ? `${plural(todo.length, 'piece')} marked as worn today` : 'Already marked as worn today', todo.length ? 'Undo' : '', async () => { for (const t of todo) { const i = byId(t.id); if (i) await save('items', { ...i, wears: arr(i.wears).filter(x => x !== d) }); } }); return ok; }
const flip = (a, v) => a.includes(v) ? a.filter(x => x !== v) : [...a, v];

const act = {
  cat: d => { F.cat = d.v; drawGrid(); }, facet: d => { F[d.k] = flip(F[d.k], d.v); drawGrid(); }, favOnly: () => { F.fav = !F.fav; drawGrid(); }, status: d => { F.status = F.status === d.v ? '' : d.v; drawGrid(); },
  clear: () => { Object.assign(F, { cat: '', seasons: [], styles: [], colors: [], q: '', fav: false, status: '', place: '' }); $('#q').value = ''; drawGrid(); }, openFilters: () => { F.open = !F.open; $('.drawer').classList.toggle('open', F.open); $('.fpill').setAttribute('aria-expanded', F.open); if (!F.open || $('.sortbar').getBoundingClientRect().top < 90) scrollTo(0, $('.sortbar').parentNode.offsetTop - 78); },
  place: d => { F.place = d.v; drawGrid(); }, packCat: d => { P.cat = d.v; setTrip({}); }, arrive,
  tripTo: d => { P.msg = ''; setTrip({ to: d.v, why: {} }); }, tripDays: d => setTrip({ days: STAY[d.v] }), tripTemp: d => setTrip({ temp: d.v, tempAuto: false }), tripAuto: () => setTrip({ tempAuto: true }), tripLook: d => setTrip({ looks: flip(trip().looks, d.v) }),
  tripAdd: d => setTrip({ bag: [...trip().bag, d.id] }), tripDrop: d => { const t = trip(); setTrip({ bag: t.bag.filter(x => x !== d.id), ticked: arr(t.ticked).filter(x => x !== d.id) }); }, tripClear: () => { const t = S.prefs.trip; P.msg = ''; setTrip({ bag: [], ticked: [], why: {} }); toast('Suitcase emptied', 'Undo', () => setTrip(t)); },
  tripSuggest: () => { const t = trip(), r = suggestBag(t), n = r.bag.length - t.bag.length; P.msg = [n ? `${plural(n, 'piece')} added.` : `Nothing more to bring from ${here()} for these looks.`, r.gaps.length ? `Not found in either city: ${r.gaps.join(', ')}.` : ''].filter(Boolean).join(' '); setTrip({ bag: r.bag, why: r.why }); },
  wxRetry: () => { getNow(here(), true); render(); }, 
  stopDay: () => { dayCtl?.abort(); dayCtl = null; D.busy = false; render(); },
  mood: d => { dayCtl?.abort(); dayCtl = null; D.busy = false; D.msg = ''; const any = Object.keys(MOODS).filter(m => m !== 'Athleisure'), m = d.v || any[Math.floor(Math.random() * any.length)], t = now(), ids = t?.mood === m && !t.note ? t.ids : (tiles[m] ?? moodFit(m)); setNow(m, ids); render(); scrollTo(0, 0); },
  search: () => { F.open = true; if (route()[0] !== 'wardrobe') { history.replaceState(null, '', '#wardrobe'); } render(); scrollTo(0, $('.sortbar').parentNode.offsetTop - 78); $('#q').focus({ preventScroll: true }); },
  fav: d => { const i = byId(d.id); save('items', { ...i, fav: !i.fav }); }, samples: d => { B.res = []; savePrefs({ hideSamples: !!d.v }); render(); },
  shuffle: () => { const t = now(); if (t.note) return askDay(t.note, MOODS[t.mood] ? t.mood : '', t.ids); const k = arr(t.ids).slice().sort().join(); let ids = t.ids; for (let n = 0; n < 12 && ids.slice().sort().join() === k; n++) ids = moodFit(t.mood); if (ids.slice().sort().join() === k) return toast('That is the only combination for this mood so far.'); setNow(t.mood, ids); const y = scrollY; render(); scrollTo(0, y); },
  wearToday: () => logWear(now().ids.map(byId).filter(Boolean)), keepToday: async () => { const t = now(); if (await save('outfits', { id: newId(), title: t.note ? t.title : t.mood, why: t.note ? t.why : '', pieces: t.ids, worn: [], created: Date.now() })) toast('Outfit saved', 'See outfits', () => { location.hash = 'outfits'; }); },
  wear: async d => { const i = byId(d.id), t = day(), on = arr(i.wears).includes(t); if (on) await save('items', { ...i, wears: arr(i.wears).filter(x => x !== t) }); else await logWear([i]); },
  styleIt: d => { B.anchor = d.id; B.state = ''; B.res = []; location.hash = 'stylist'; }, unanchor: () => { B.anchor = ''; B.state = ''; B.res = []; render(); },
  edit: d => { const i = byId(d.id); editDetails(i, n => save('items', n)); }, close: () => { $('#dlg').onclick = null; $('#dlg').close(); },
  del: d => { const i = byId(d.id), g = $('#dlg'); g.innerHTML = `<div class="in"><h2>Remove ${esc(i.name)}?</h2><p>Its photo and wear history go with it. This can’t be undone.</p><div class="row"><button class="btn" data-act="delYes" data-id="${esc(i.id)}">Remove</button><button class="btn line" data-act="close">Keep it</button></div></div>`; g.showModal(); },
  delYes: async d => { const i = byId(d.id); $('#dlg').close(); if (await remove('items', i)) { location.hash = 'wardrobe'; toast(`${i.name} removed`); if (!i.sample) for (const x of [i.img, i.orig]) if (x) assets?.delete(x).catch(() => {}); } },
  retouch: async d => { const i = byId(d.id); toast('Opening the photo…'); try { const s = await studio.loadPhoto('/_blob/' + encodeURIComponent(i.orig || i.img)); let mask; try { mask = await studio.cutout(s); } catch { mask = studio.wholePhoto(s); } const rot = i.rot || 0; if (rot % 180 || ['Tops', 'Knitwear', 'Outerwear', 'Dresses'].includes(i.category)) mask = studio.turn(studio.dropHanger(studio.turn(mask, rot)), 360 - rot);
    retouch({ src: s, mask, rot, bright: i.bright || 0, tidy: i.tidy || 0, rough: isRough(i) }, async ph => { toast('Saving the photo…'); try { const a = await assets.upload(await studio.toBlob(studio.finish(ph.src, ph.mask, ph))); if (await save('items', { ...byId(i.id), img: a.id, rot: ph.rot, bright: ph.bright, tidy: ph.tidy })) { assets.delete(i.img).catch(() => {}); toast('Photo updated'); } } catch { toast('The photo did not save. Please try again.'); } }); } catch { toast('That photo could not be opened for retouching.'); } },
  saveQ: d => saveQ(qOf(d.k)).then(ok => ok && toast('Added to your wardrobe', 'See it', () => { location.hash = 'wardrobe'; })), saveAll: async () => { let n = 0; for (const q of Q.filter(q => q.state === 'ready')) { if (await saveQ(q)) n++; else break; } if (n) toast(`${plural(n, 'piece')} added`, 'See them', () => { location.hash = 'wardrobe'; }); },
  dropQ: d => { Q = Q.filter(q => q.k !== +d.k); drawQueue(); }, editQ: d => { const q = qOf(d.k); editDetails(q.item, n => { q.item = n; q.msg = ''; q.ver++; drawQueue(); }); }, retouchQ: d => { const q = qOf(d.k); retouch({ ...q.ph, rough: isRough(q.item) }, ph => { q.ph = ph; preview(q); drawQueue(); }); },
  occ: d => { B.occ = d.v; if (B.state !== 'busy') instant(); render(); }, temp: d => { B.temp = d.v; B.auto = false; if (B.state !== 'busy') instant(); render(); }, instant: () => { instant(); render(); }, askStylist, stop: () => ctl?.abort(),
  swap: d => { if (d.look === 'today') { const t = now(), ids = swapIn(t.ids, d.id); if (ids !== t.ids) { setNow(t.mood, ids, t.note ? { note: t.note, title: t.title, why: '', missing: '' } : {}); const y = scrollY; render(); scrollTo(0, y); } return; } const r = B.res[+d.look.slice(1)]; r.pieces = swapIn(r.pieces, d.id); r.kept = false; r.why = r.tip = ''; const y = scrollY; render(); scrollTo(0, y); },
  keep: async d => { const r = B.res[d.n]; if (await save('outfits', { id: newId(), title: r.title, why: r.why || '', pieces: r.pieces, worn: [], created: Date.now() })) { r.kept = true; render(); toast('Outfit saved', 'See outfits', () => { location.hash = 'outfits'; }); } },
  wearR: d => logWear(B.res[d.n].pieces.map(byId).filter(Boolean)), wearO: async d => { const o = S.outfits.find(x => x.id === d.id); if (await logWear(arr(o.pieces).map(byId).filter(Boolean)) && !arr(o.worn).includes(day())) save('outfits', { ...o, worn: [...arr(o.worn), day()] }); },
  delO: async d => { const o = S.outfits.find(x => x.id === d.id); if (await remove('outfits', o)) toast('Outfit removed', 'Undo', () => save('outfits', o)); },
  skip: d => { const g = gapsNow()[d.n], was = arr(S.prefs.skip); savePrefs({ skip: [...was, g.name] }); render(); toast(`${g.name} won’t be suggested again`, 'Undo', () => { savePrefs({ skip: arr(S.prefs.skip).filter(x => x !== g.name) }); render(); }); },
  review, want: d => { const g = gapsNow()[d.n]; save('wishes', { id: newId(), name: g.name, colour: g.colour, why: g.why, bought: false, created: Date.now() }); },
  bought: d => { const w = S.wishes.find(x => x.id === d.id); save('wishes', { ...w, bought: !w.bought }); if (!w.bought) toast(`${w.name} found`, 'Add its photo', () => { location.hash = 'add'; }); }, delW: async d => { const w = S.wishes.find(x => x.id === d.id); if (await remove('wishes', w)) toast('Removed from your list', 'Undo', () => save('wishes', w)); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) act[b.dataset.act]?.(b.dataset, b); });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'q') { F.q = t.value.trim(); drawGrid(); } if (t.dataset.q) answer(t); if (t.id === 'day') D.text = t.value; if (t.id === 'note') B.note = t.value.slice(0, 600); });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'sort') { F.sort = t.value; drawGrid(); } if (t.id === 'feel') { B.auto = !t.value; if (t.value) B.temp = t.value; autoFeel(); t.blur(); const n = now(); if (n?.note) return askDay(n.note, MOODS[n.mood] ? n.mood : ''); if (n) setNow(n.mood, moodFit(n.mood)); render(); } if (t.id === 'here') { t.blur(); goTo(t.value); render(); } if (t.id === 'city') { const i = byId(t.dataset.id); t.blur(); save('items', { ...i, place: t.value }).then(ok => ok && toast(`Now in ${t.value}`)); } if (t.id === 'leave' && t.value) { t.blur(); setTrip({ leave: t.value }); } if (t.dataset.pack) { const id = t.dataset.pack; t.blur(); setTrip({ ticked: flip(arr(trip().ticked), id) }); [...$$('[data-pack]')].find(x => x.dataset.pack === id)?.focus({ preventScroll: true }); } if (t.id === 'status') { const i = byId(t.dataset.id); t.blur(); save('items', { ...i, status: t.value }); } if (t.id === 'files') { addFiles(t.files); t.value = ''; } if (t.id === 'about') savePrefs({ about: t.value.slice(0, 1500) }); });
document.addEventListener('submit', e => { if (e.target.id === 'dayform') { e.preventDefault(); const f = $('#day'), v = f.value; f.blur(); const t = now(); if (!D.busy) askDay(v, t && !t.note ? t.mood : ''); return; } if (e.target.id === 'wishform') { e.preventDefault(); const t = $('#wish'), v = t.value.trim(); t.blur(); if (v) save('wishes', { id: newId(), name: v.slice(0, 120), why: '', colour: '', bought: false, created: Date.now() }).then(ok => ok && render()); } });
for (const ev of ['dragover', 'dragleave', 'drop']) document.addEventListener(ev, e => { e.preventDefault(); $('#drop')?.classList.toggle('over', ev === 'dragover'); if (ev === 'drop' && e.dataTransfer?.files.length) { if (route()[0] !== 'add') location.hash = 'add'; const f = [...e.dataTransfer.files]; setTimeout(() => addFiles(f), 60); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.ready && ['today', 'stylist'].includes(route()[0])) getNow(here()); });
// keep filters and the stylist brief through a page update
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ F, B: { occ: B.occ, temp: B.temp, auto: B.auto, note: B.note, anchor: B.anchor } }));
const start = d => { if (d?.F) Object.assign(F, d.F); if (d?.B) Object.assign(B, d.B); if (!OCCASIONS[B.occ]) B.occ = 'Modern tailoring'; connect(); };
hot?.ready ? hot.ready(start) : start(hot?.data);
