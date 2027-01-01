// Photo studio: runs entirely in the browser. Photo in, clean cut-out of the garment out.
const MAX = 1400, N = 320;
let session;

export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const ctx = c => c.getContext('2d', { willReadFrequently: true });
const tick = () => new Promise(r => setTimeout(r, 30));

export function loadPhoto(src) { // File, Blob or url -> canvas, longest side MAX, upright per the camera's own tag
  return new Promise((ok, no) => {
    const url = typeof src === 'string' ? src : URL.createObjectURL(src), im = new Image();
    im.onload = () => { const k = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k);
      ctx(c).drawImage(im, 0, 0, c.width, c.height); if (typeof src !== 'string') URL.revokeObjectURL(url); ok(c); };
    im.onerror = () => no(new Error('This browser cannot open that photo. Save it as JPEG or PNG and try again.'));
    im.src = url;
  });
}

async function bytes(url, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) return r.arrayBuffer();
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}
export function loadModel(onProgress = () => {}) { // about 19 MB once, then from the browser's cache
  return session ??= (async () => {
    let got = 0; const more = n => onProgress(Math.min(1, (got += n) / 19423713));
    const [ort, wasm, model] = await Promise.all([import('./vendor/ort.wasm.bundle.min.mjs'), bytes('./vendor/ort-wasm-simd-threaded.wasm', more), bytes('./vendor/u2netp.onnx', more)]);
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm;
    return { ort, s: await ort.InferenceSession.create(model, { executionProviders: ['wasm'] }) };
  })().catch(e => { session = null; throw e; });
}

async function saliency({ ort, s }, src, [x, y, w, h]) { // soft mask for one region, scaled back to that region
  const c = canvas(N, N), g = ctx(c); g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, w, h, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, t = new Float32Array(3 * N * N), m = [.485, .456, .406], sd = [.229, .224, .225];
  let top = 1; for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > top) top = d[i];
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) t[k * N * N + i] = (d[i * 4 + k] / top - m[k]) / sd[k];
  const o = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) }, [s.outputNames[0]]))[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const im = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { im.data[i * 4 + 3] = 255 * (o[i] - lo) / (hi - lo || 1); }
  g.putImageData(im, 0, 0);
  const out = canvas(src.width, src.height), og = ctx(out); og.imageSmoothingQuality = 'high'; og.drawImage(c, x, y, w, h); return out;
}

export function bbox(mask, min = 100) {
  const { width: w, height: h } = mask, d = ctx(mask).getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i] > min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
function box(a, w, h, r) { // mean over a (2r+1) square
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } if (x >= 0) t[y * w + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } if (y >= 0) o[y * w + x] = s / n; } }
  return o;
}
function refine(src, mask) { // guided filter: snaps the soft mask to the real edges in the photo
  const w = src.width, h = src.height, n = w * h, p = ctx(src).getImageData(0, 0, w, h).data, mi = ctx(mask).getImageData(0, 0, w, h), m = mi.data;
  const I = new Float32Array(n), A = new Float32Array(n), II = new Float32Array(n), IA = new Float32Array(n), r = Math.max(3, Math.round(Math.max(w, h) / 200));
  for (let i = 0; i < n; i++) { const g = (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) / 255, a = m[i * 4 + 3] / 255; I[i] = g; A[i] = a; II[i] = g * g; IA[i] = g * a; }
  const mI = box(I, w, h, r), mA = box(A, w, h, r), mII = box(II, w, h, r), mIA = box(IA, w, h, r), a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = (mIA[i] - mI[i] * mA[i]) / (mII[i] - mI[i] ** 2 + 4e-4); b[i] = mA[i] - a[i] * mI[i]; }
  const ma = box(a, w, h, r), mb = box(b, w, h, r);
  for (let i = 0; i < n; i++) { let v = ((ma[i] * I[i] + mb[i]) - .32) / .4; v = v < 0 ? 0 : v > 1 ? 1 : v; m[i * 4 + 3] = 255 * v * v * (3 - 2 * v); }
  ctx(mask).putImageData(mi, 0, 0); return mask;
}
function specks(mask) { // drop stray islands smaller than 4% of the main piece
  const w = mask.width, h = mask.height, im = ctx(mask).getImageData(0, 0, w, h), d = im.data, lab = new Int32Array(w * h), size = [0], st = [];
  for (let i = 0; i < w * h; i++) if (!lab[i] && d[i * 4 + 3] > 24) { const k = size.length; let n = 0; st.push(i); lab[i] = k;
    while (st.length) { const q = st.pop(), x = q % w; n++; for (const j of [x && q - 1, x < w - 1 && q + 1, q - w, q + w]) if (j !== false && j > 0 && j < w * h && !lab[j] && d[j * 4 + 3] > 24) { lab[j] = k; st.push(j); } } size.push(n); }
  const big = size.reduce((a, b) => Math.max(a, b), 0); for (let i = 0; i < w * h; i++) if (size[lab[i]] < big * .04) d[i * 4 + 3] = 0;
  ctx(mask).putImageData(im, 0, 0); return mask;
}

export async function cutout(src, onProgress) { // -> mask canvas, alpha = garment
  const m = await loadModel(onProgress); await tick();
  const full = [0, 0, src.width, src.height], first = await saliency(m, src, full), b = bbox(first);
  if (!b) throw new Error('No garment found in this photo.');
  const p = Math.max(b[2], b[3]) * .08, x = Math.max(0, b[0] - p), y = Math.max(0, b[1] - p), reg = [x, y, Math.min(src.width, b[0] + b[2] + p) - x, Math.min(src.height, b[1] + b[3] + p) - y];
  await tick(); // a second look, closer in, finds finer edges
  const mask = refine(src, await saliency(m, src, reg)); await tick(); return specks(mask);
}
export function wholePhoto(src) { const c = canvas(src.width, src.height), g = ctx(c); g.fillRect(0, 0, c.width, c.height); return c; }

export function turn(c, rot) { // clockwise quarter turns, in degrees
  rot = ((rot % 360) + 360) % 360; if (!rot) return c;
  const side = rot % 180, o = canvas(side ? c.height : c.width, side ? c.width : c.height), g = ctx(o);
  g.translate(o.width / 2, o.height / 2); g.rotate(rot * Math.PI / 180); g.drawImage(c, -c.width / 2, -c.height / 2); return o;
}
export function dropHanger(mask) { // upright mask: removes narrow shapes that rise above the collar
  const b = bbox(mask); if (!b) return mask;
  const k = Math.min(1, 420 / Math.max(b[2], b[3])), w = Math.ceil(b[2] * k), h = Math.ceil(b[3] * k), s = canvas(w, h); ctx(s).drawImage(mask, ...b, 0, 0, w, h);
  const d = ctx(s).getImageData(0, 0, w, h).data, width = y => { let n = 0; for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) n++; return n; };
  let y = 0; const lim = h * .25; while (y < lim && width(y) < w * .22) y++; // first row as wide as a neckline
  if (y < 2 || y >= lim) return mask;
  // keep the collar's own curve: only clear the middle, between the two collar points
  const o = canvas(mask.width, mask.height), g = ctx(o); g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'destination-out';
  g.fillRect(0, 0, o.width, b[1] + y / k); return o;
}

export function finish(src, mask, { rot = 0, bright = 0 } = {}, size = 1200) { // -> trimmed, upright, transparent cut-out
  const c = canvas(src.width, src.height), g = ctx(c); g.filter = 'none'; g.drawImage(src, 0, 0);
  if (bright) { g.globalCompositeOperation = bright > 0 ? 'screen' : 'multiply'; const v = bright > 0 ? Math.round(bright * 1.3) : Math.round(255 + bright * 1.6); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, c.width, c.height); }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
  const u = turn(c, rot), b = bbox(u, 40); if (!b) return u;
  const k = Math.min(1, size / Math.max(b[2], b[3])), o = canvas(b[2] * k, b[3] * k), q = ctx(o); q.imageSmoothingQuality = 'high'; q.drawImage(u, ...b, 0, 0, o.width, o.height); return o;
}
export const toBlob = (c, type = 'image/png', q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The photo could not be saved.')), type, q));
export function onPaper(c, size = 900, paper = '#f4efe6') { const k = Math.min(1, size / Math.max(c.width, c.height)), o = canvas(c.width * k, c.height * k), g = ctx(o); g.fillStyle = paper; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0, o.width, o.height); return o; }

const NAMES = { Black: [30, 29, 28], White: [240, 238, 234], Cream: [226, 214, 192], Beige: [200, 178, 145], Grey: [135, 135, 135], Navy: [36, 46, 74], Blue: [85, 122, 165], Green: [55, 90, 65], Olive: [105, 104, 66], Brown: [92, 58, 36], Tan: [170, 110, 65], Red: [178, 38, 40], Burgundy: [105, 32, 48], Pink: [222, 160, 170], Purple: [105, 75, 130], Yellow: [225, 190, 75], Orange: [215, 115, 45] };
export function mainColour(c) {
  const s = canvas(60, 60), g = ctx(s); g.drawImage(c, 0, 0, 60, 60); const d = g.getImageData(0, 0, 60, 60).data, bins = {};
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const k = (d[i] >> 5) + '-' + (d[i + 1] >> 5) + '-' + (d[i + 2] >> 5), v = bins[k] ??= [0, 0, 0, 0]; v[0]++; v[1] += d[i]; v[2] += d[i + 1]; v[3] += d[i + 2]; }
  const t = Object.values(bins).sort((a, b) => b[0] - a[0])[0]; if (!t) return { hex: '#888888', name: 'Grey' };
  const rgb = t.slice(1).map(v => Math.round(v / t[0])), dist = n => NAMES[n].reduce((a, v, i) => a + (v - rgb[i]) ** 2, 0);
  return { hex: '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join(''), name: Object.keys(NAMES).sort((a, b) => dist(a) - dist(b))[0] };
}
