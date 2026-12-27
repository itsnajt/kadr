// Klocki wspolne z Kadrem
export const $ = (i) => document.getElementById(i);
export function h(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k != null && k !== false) e.appendChild(typeof k === 'object' ? k : document.createTextNode(k));
  return e;
}
const PATHS = {
  home: 'M3 11l9-8 9 8M6 9v11h12V9', film: 'M3 5h18v14H3zM8 5v14M16 5v14M3 12h5M16 12h5', tv: 'M3 7h18v13H3zM8 2l4 5 4-5',
  star: 'M12 3l2.7 6 6.3.6-4.800 4.300 1.400 6.300L12 17l-5.600 3.200 1.400-6.300L3 9.600 9.300 9z', find: 'M16 16l5 5M18 10.500a7.500 7.500 0 1 1-15 0 7.500 7.500 0 0 1 15 0z',
  list: 'M6 3h12v18l-6-5-6 5z', set: 'M3 7h10M19 7h2M3 17h2M11 17h10M13 4v6M19 4v6M5 14v6M11 14v6M13 4h6M13 10h6M5 14h6M5 20h6',
  play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', next: 'M5 5l10 7-10 7zM19 5v14', src: 'M4 6h16M4 12h16M4 18h10', sub: 'M3 5h18v14H3zM7 14h4M14 14h3',
  audio: 'M4 9v6h4l6 5V4L8 9zM18 8v8', fit: 'M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5', check: 'M4 12l5 6L20 6', plus: 'M12 4v16M4 12h16', del: 'M8 5h13v14H8l-6-7zM12 9l5 6M17 9l-5 6', back: 'M20 12H5M11 5l-7 7 7 7', restart: 'M5 5v14M20 5L9 12l11 7z',
  pc: 'M3 4h18v12H3zM12 16v4M7 20h10',
  bell: 'M6 17V10a6 6 0 0 1 12 0v7M3 17h18M10 20h4', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 3', music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  user: 'M12 12a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM4 21c0-5 3.500-7 8-7s8 2 8 7',
};
export function ic(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', PATHS[n]);
  if (n === 'play' || n === 'next') p.setAttribute('fill', 'currentColor');
  s.appendChild(p);
  return s;
}
export const clear = (e) => { while (e.firstChild) e.removeChild(e.firstChild); };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const T = (x, y) => `translate3d(${x}rem,${y}rem,0)`;
const ENT = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', '#39': "'" };
export const txt = (s) => String(s == null ? '' : s).replace(/&(amp|apos|quot|lt|gt|#39);/g, (_, k) => ENT[k]);
export function hms(s) {
  s = Math.max(0, Math.floor(s || 0));
  const H = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (H ? H + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
}
let tt;
export function toast(m) {
  const t = $('toast');
  t.textContent = m; t.className = 'on';
  clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, 3500);
}

// ---------- pamiec ----------
export const db = {
  get(k, d) { try { const v = localStorage.getItem('tuba.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tuba.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
export const cfg = Object.assign({ key: '', autoNext: true, noShort: true, cc: false, rate: 1, ac: '#eee600', lite: false }, db.get('cfg', {}));
export const saveCfg = () => db.set('cfg', cfg);

// ---------- oficjalne API YouTube ----------
const API = 'https://www.googleapis.com/youtube/v3/', MSG = {
  quotaExceeded: 'Dzienny limit wyczerpany. Odnowi się rano (o północy czasu kalifornijskiego).', dailyLimitExceeded: 'Dzienny limit wyczerpany. Odnowi się rano.', rateLimitExceeded: 'Za dużo zapytań naraz. Spróbuj za chwilę.',
  accessNotConfigured: 'W projekcie Google nie włączono „YouTube Data API v3”.', keyInvalid: 'Klucz jest nieprawidłowy.', badRequest: 'Klucz jest nieprawidłowy.', ipRefererBlocked: 'Klucz nie pozwala na tę stronę. Dodaj ją w ograniczeniach klucza.', forbidden: 'Google odrzuciło ten klucz.',
};
const mem = {}, H = 3600e3;
let store = db.get('api', []); // [klucz, czas waznosci, dane]; oszczedza limit
export function api(path, q, ttl) {
  const id = path + '?' + Object.keys(q).map((k) => k + '=' + encodeURIComponent(q[k])).join('&'), now = Date.now();
  const hit = store.filter((x) => x[0] === id)[0];
  if (hit && hit[1] > now) return Promise.resolve(hit[2]);
  if (mem[id]) return mem[id];
  if (!cfg.key) return Promise.reject(new Error('Brak klucza.'));
  const p = Promise.race([fetch(API + id + '&key=' + encodeURIComponent(cfg.key)), new Promise((_, no) => setTimeout(() => no(new Error('YouTube nie odpowiada.')), 12000))])
    .then((r) => r.json().catch(() => ({})).then((j) => {
      if (!r.ok) { const e = j.error || {}, w = ((e.errors || [])[0] || {}).reason, d = ((e.details || []).filter((x) => x.reason)[0] || {}).reason; const x = new Error(d === 'API_KEY_HTTP_REFERRER_BLOCKED' ? MSG.ipRefererBlocked : d === 'API_KEY_INVALID' ? MSG.keyInvalid : d === 'SERVICE_DISABLED' ? MSG.accessNotConfigured : MSG[w] || 'YouTube zwrócił błąd ' + r.status + '.'); x.code = w; throw x; }
      return j;
    }));
  mem[id] = p; p.then(() => { delete mem[id]; }, () => { delete mem[id]; });
  return p.then((j) => { const s = slimAny(path, j); if (ttl) { store = store.filter((x) => x[0] !== id && x[1] > now).slice(-45); store.push([id, now + ttl * H, s]); while (!db.set('api', store) && store.length) store.shift(); } return s; });
}
const dur = (s) => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s || '') || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
const img = (t) => { t = t || {}; return (t.medium || t.high || t.default || {}).url || ''; };
function slimAny(path, j) {
  const l = j.items || [];
  if (path === 'videos') return { next: j.nextPageToken, l: l.filter((v) => !v.status || v.status.embeddable !== false).map((v) => ({ id: v.id, name: txt(v.snippet.title), ch: txt(v.snippet.channelTitle), cid: v.snippet.channelId, img: img(v.snippet.thumbnails), dur: dur((v.contentDetails || {}).duration), views: +(v.statistics || {}).viewCount || 0, at: Date.parse(v.snippet.publishedAt), live: v.snippet.liveBroadcastContent })) };
  if (path === 'search') return { next: j.nextPageToken, l: l.map((v) => (v.id.channelId ? { cid: v.id.channelId, name: txt(v.snippet.title), img: img(v.snippet.thumbnails), chan: true } : { id: v.id.videoId })) };
  if (path === 'playlistItems') return { next: j.nextPageToken, l: l.map((v) => ({ id: v.contentDetails.videoId, at: Date.parse(v.contentDetails.videoPublishedAt) || 0 })) };
  if (path === 'channels') return { l: l.map((v) => ({ cid: v.id, name: txt(v.snippet.title), img: img(v.snippet.thumbnails), subs: +(v.statistics || {}).subscriberCount || 0, desc: v.snippet.description })) };
  return { l };
}
const PART = 'snippet,contentDetails,statistics,status';
const short = (v) => cfg.noShort && v.dur && v.dur <= 61 && v.live !== 'live';
export const ok = (l) => l.filter((v) => v.live !== 'upcoming' && !short(v));
export function videos(ids, ttl) {
  if (!ids.length) return Promise.resolve([]);
  return api('videos', { part: PART, id: ids.slice(0, 50).join(','), hl: 'pl', maxResults: 50 }, ttl).then((r) => { const m = {}; r.l.forEach((v) => { m[v.id] = v; }); return ids.map((i) => m[i]).filter(Boolean); });
}
export const popular = (cat) => api('videos', Object.assign({ part: PART, chart: 'mostPopular', regionCode: 'PL', hl: 'pl', maxResults: 40 }, cat ? { videoCategoryId: cat } : {}), 3).then((r) => ok(r.l));
// wyszukiwarka: 100 zapytan dziennie, wiec wynik trzymamy caly dzien
export const search = (q, page) => api('search', Object.assign({ part: 'snippet', q, type: 'video,channel', regionCode: 'PL', relevanceLanguage: 'pl', safeSearch: 'moderate', maxResults: 30 }, page ? { pageToken: page } : {}), 20)
  .then((r) => videos(r.l.filter((x) => x.id).map((x) => x.id), 20).then((v) => { const m = {}; ok(v).forEach((x) => { m[x.id] = x; }); return { next: r.next, l: r.l.map((x) => (x.chan ? x : m[x.id])).filter(Boolean) }; }));
export const uploads = (cid, page, ttl) => api('playlistItems', Object.assign({ part: 'contentDetails', playlistId: 'UU' + cid.slice(2), maxResults: 30 }, page ? { pageToken: page } : {}), ttl || 1);
export const channel = (cid) => api('channels', { part: 'snippet,statistics', id: cid, hl: 'pl' }, 48).then((r) => r.l[0]);
export function fresh(l) { // najnowsze ze wszystkich obserwowanych
  return Promise.all(l.slice(0, 60).map((c) => uploads(c.cid).then((r) => r.l.slice(0, 8), () => [])))
    .then((a) => [].concat(...a).sort((x, y) => y.at - x.at).slice(0, 50)).then((x) => videos(x.map((v) => v.id), 1)).then(ok);
}

// ---------- moje ----------
const list = (key, max) => { let l = db.get(key, []); const id = (x) => x.id || x.cid; return {
  all: () => l, has: (x) => l.some((y) => id(y) === id(x)), get: (i) => l.filter((y) => id(y) === i)[0],
  put(x) { l = [x].concat(l.filter((y) => id(y) !== id(x))).slice(0, max); db.set(key, l); }, del(x) { l = l.filter((y) => id(y) !== id(x)); db.set(key, l); },
  flip(x) { const h = this.has(x); if (h) this.del(x); else this.put(x); return !h; }, wipe() { l = []; db.set(key, l); },
}; };
export const hist = list('hist', 150), later = list('later', 200), subs = list('subs', 200), pins = list('pins', 12);
export const link = () => location.href.split('#')[0] + '#c=' + btoa(unescape(encodeURIComponent(JSON.stringify({ k: cfg.key, s: subs.all().map((c) => [c.cid, c.name, c.img]), p: pins.all().map((p) => p.id) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function importLink() { // dopisuje, niczego nie kasuje
  const m = /#c=([\w-]+)/.exec(location.hash); if (!m) return;
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (db.get('imp', '') !== m[1]) { if (d.k) cfg.key = d.k; (d.s || []).reverse().forEach((c) => { if (!subs.get(c[0])) subs.put({ cid: c[0], name: c[1], img: c[2] }); }); (d.p || []).reverse().forEach((p) => { if (!pins.get(p)) pins.put({ id: p }); }); saveCfg(); db.set('imp', m[1]); }
  } catch (e) { toast('Link jest uszkodzony'); }
}
export const many = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' mld' : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' mln' : n >= 1e3 ? Math.round(n / 1e3) + ' tys.' : String(n)).replace('.0 ', ' ').replace(/(\d)\.(\d)/, '$1,$2');
const pl = (n, a, b, c) => n + ' ' + (n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
export function ago(t) {
  const h = (Date.now() - t) / 36e5, d = h / 24;
  if (!t || h < 0) return '';
  return (h < 1 ? 'przed chwilą' : h < 24 ? pl(Math.floor(h), 'godzinę', 'godziny', 'godzin') + ' temu' : d < 31 ? pl(Math.floor(d), 'dzień', 'dni', 'dni') + ' temu' : d < 365 ? pl(Math.floor(d / 30.5), 'miesiąc', 'miesiące', 'miesięcy') + ' temu' : pl(Math.floor(d / 365), 'rok', 'lata', 'lat') + ' temu').replace(/^1 (godzinę|dzień|miesiąc|rok)/, '$1');
}
