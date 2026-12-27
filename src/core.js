// ---------- drobiazgi ----------
export const $ = (id) => document.getElementById(id);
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
  get(k, d) { try { const v = localStorage.getItem('kadr.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('kadr.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
export const CINE = 'https://v3-cinemeta.strem.io';
export const KITSU = 'https://anime-kitsu.strem.fun';
export const SUBS = 'https://opensubtitles-v3.strem.io';
const DEF = { addons: [], server: '', tmdb: '', res: '1080', cam: true, auto: false, autoNext: true, sub: 'pol', size: 1, ac: '#eee600', lite: false };
export const cfg = Object.assign({}, DEF, db.get('cfg', {}));
const PCRE = /^http:\/\/\d+\.\d+\.\d+\.\d+:8080\/s$/;
export const saveCfg = () => { db.set('cfg', cfg); if (PCRE.test(cfg.server)) db.set('pc', cfg.server); if (prof) prof.keep(); };

// konfiguracja przekazana w linku (#c=...), importowana raz na dany link
const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
export function cfgHash() {
  const o = {};
  for (const k in DEF) if (JSON.stringify(cfg[k]) !== JSON.stringify(DEF[k])) o[k] = cfg[k];
  return '#c=' + b64(JSON.stringify(o));
}
export const shareLink = () => location.href.split('#')[0] + cfgHash();
// Strona https nie moze czytac z komputera po http, ale moze na niego przejsc.
export const pcBase = () => { const m = /^(http:\/\/[^/]+)\/s$/.exec(cfg.server); return location.protocol === 'https:' && m ? m[1] : ''; };
// ostatni podany komputer; zostaje, nawet gdy w ustawieniach jest juz co innego
export const lastPC = () => (PCRE.test(cfg.server) ? cfg.server : db.get('pc', ''));
// Jedyne pewne sprawdzenie ze strony https to samo przejscie. Dopoki komputer milczy, ta strona zyje,
// wiec po chwili przerywamy, zanim telewizor pokaze swoja strone bledu.
let hopT;
export const unhop = () => { if (hopT) { clearTimeout(hopT); hopT = 0; window.stop(); } };
addEventListener('pagehide', () => { clearTimeout(hopT); hopT = 0; });
export function hop(it, ask, fail) { // ask: po przejsciu zapytaj, kto oglada
  unhop();
  hopT = setTimeout(() => { unhop(); if (fail) fail(); else toast('Komputer nie odpowiada. Sprawdź, czy działa na nim Kadr.bat.'); }, 2500);
  const o = it && { id: it.id, type: it.type, name: it.name, poster: it.poster, bg: it.bg, logo: it.logo, desc: it.desc, rel: it.rel, rt: it.rt, gen: it.gen, rate: it.rate, pl: it.pl };
  location.href = pcBase() + '/index.html' + cfgHash() + '&p=' + b64(JSON.stringify({ l: prof.list, a: prof.act })) + (ask ? '&w=1' : '') + (o ? '&o=' + b64(JSON.stringify(o)) : '');
}
export function openedItem() {
  const m = /&o=([\w-]+)/.exec(location.hash);
  if (!m) return null;
  try { const o = JSON.parse(unb64(m[1])); try { history.replaceState(history.state, '', location.href.split('#')[0]); } catch (e) { /* ok */ } return o && o.id && o.type && o.name ? o : null; } catch (e) { return null; }
}
export function cleanServer(u) {
  u = u.trim().replace(/\/+$/, '');
  if (/^(http:\/\/)?\d+\.\d+\.\d+\.\d+(:8080)?$/.test(u)) return 'http://' + u.replace(/^http:\/\//, '').replace(/:8080$/, '') + ':8080/s';
  return u && !/^https?:\/\//.test(u) ? 'http://' + u : u;
}
export function importLink() {
  const m = /[#&]c=([\w-]+)/.exec(location.hash);
  if (!m || db.get('imp') === m[1]) return;
  try {
    const o = JSON.parse(unb64(m[1]));
    for (const k in DEF) if (typeof o[k] === typeof DEF[k]) cfg[k] = o[k];
    cfg.addons = cfg.addons.filter((a) => typeof a === 'string' && /^https?:\/\//.test(a));
    saveCfg(); db.set('imp', m[1]);
  } catch (e) { toast('Link z konfiguracją jest uszkodzony'); }
}

// dodatki wpisane na stale w dodatki.json obok strony; zmiana pliku = ponowny import
export function importFile() {
  return getText('dodatki.json?' + Math.floor(Date.now() / 6e5), 4000).then((t) => {
    if (db.get('file') === t) return false;
    const old = db.get('fileAdd', []), l = (JSON.parse(t).addons || []).filter((a) => typeof a === 'string').map(cleanAddon).filter((a) => /^https?:\/\//.test(a));
    cfg.addons = l.concat(cfg.addons.filter((a) => l.indexOf(a) < 0 && old.indexOf(a) < 0));
    saveCfg(); db.set('file', t); db.set('fileAdd', l);
    return true;
  }).catch((e) => { if (e instanceof SyntaxError) toast('Plik dodatki.json ma błąd w zapisie'); return false; });
}

// ---------- siec ----------
const mem = new Map(), fly = {};
export function getText(url, ms, raw) {
  const ac = window.AbortController ? new AbortController() : null;
  let t;
  const to = new Promise((_, no) => { t = setTimeout(() => { no(new Error('Przekroczono czas odpowiedzi')); if (ac) ac.abort(); }, ms || 12000); });
  const f = fetch(url, ac ? { signal: ac.signal } : {}).then((r) => {
    if (!r.ok) throw new Error('Serwer odpowiedział ' + r.status);
    return raw ? r.arrayBuffer() : r.text();
  });
  const end = () => clearTimeout(t);
  const p = Promise.race([f, to]);
  p.then(end, end);
  return p;
}
export function getJSON(url, ms, nocache) {
  if (!nocache && mem.has(url)) { const v = mem.get(url); mem.delete(url); mem.set(url, v); return Promise.resolve(v); }
  if (fly[url]) return fly[url];
  const p = getText(url, ms).then((s) => {
    delete fly[url];
    const v = JSON.parse(s);
    if (!nocache) { mem.set(url, v); if (mem.size > 40) mem.delete(mem.keys().next().value); }
    return v;
  }, (e) => { delete fly[url]; throw e; });
  return (fly[url] = p);
}

// Kadr otwarty z programu na komputerze: telefon moze byc pilotem
export const viaPC = () => location.protocol === 'http:' && cfg.server === location.origin + '/s';

// ---------- dodatki (protokol Stremio) ----------
const BUILTIN = [
  { url: CINE, name: 'Cinemeta', resources: ['catalog', 'meta'], types: ['movie', 'series'], idPrefixes: ['tt'], catalogs: [], sys: 1 },
  { url: KITSU, name: 'Kitsu', resources: ['catalog', 'meta'], types: ['anime', 'movie', 'series'], idPrefixes: ['kitsu'], catalogs: [], sys: 1 },
  { url: SUBS, name: 'OpenSubtitles', resources: ['subtitles'], types: ['movie', 'series'], idPrefixes: ['tt'], catalogs: [], sys: 1 },
];
export const cleanAddon = (u) => u.trim().replace(/^stremio:\/\//, 'https://').replace(/\/manifest\.json.*$/, '').replace(/\/+$/, '');
export function loadManifest(u) {
  return getJSON(u + '/manifest.json', 12000, true).then((m) => {
    if (!m || !m.id || !m.resources) throw new Error('To nie jest dodatek Stremio');
    const slim = { url: u, name: txt(m.name), resources: m.resources, types: m.types || [], idPrefixes: m.idPrefixes || null,
      catalogs: (m.catalogs || []).map((c) => ({ type: c.type, id: c.id, name: c.name, extra: (c.extra || []).map((x) => ({ name: x.name, isRequired: !!x.isRequired })), extraRequired: c.extraRequired })) };
    const all = db.get('man', {}); all[u] = slim; db.set('man', all);
    return slim;
  });
}
export const addons = () => { const m = db.get('man', {}); return BUILTIN.concat(cfg.addons.map((u) => m[u]).filter(Boolean)); };
export function refreshManifests() {
  const m = db.get('man', {});
  return Promise.all(cfg.addons.map((u) => loadManifest(u).catch(() => m[u] || null)));
}
export function addonsFor(res, type, id) {
  return addons().filter((a) => a.resources.some((r) => {
    const o = typeof r === 'string' ? { name: r } : r;
    if (o.name !== res) return false;
    const ty = o.types || a.types, pre = o.idPrefixes || a.idPrefixes;
    return (!ty.length || ty.indexOf(type) >= 0) && (!pre || !pre.length || !id || pre.some((p) => id.indexOf(p) === 0));
  }));
}
export function slim(m, type) {
  const g = m.genres || m.genre || [];
  return { id: m.id, type: m.type || type, name: txt(m.name), poster: m.poster || '', bg: m.background || '', logo: m.logo || '',
    desc: txt(m.description), rel: String(m.releaseInfo || m.year || ''), rt: m.runtime || '', gen: (Array.isArray(g) ? g : [g]).slice(0, 3), rate: m.imdbRating || '' };
}
export function catalog(c, extra) {
  const ex = Object.assign({}, c.ex, extra);
  const q = Object.keys(ex).filter((k) => ex[k]).map((k) => k + '=' + encodeURIComponent(ex[k])).join('&');
  return getJSON(`${c.base}/catalog/${c.type}/${encodeURIComponent(c.id)}${q ? '/' + q : ''}.json`)
    .then((r) => (r.metas || []).filter((m) => m && m.id && m.name).map((m) => slim(m, c.type)));
}
export function meta(it) {
  const type = it.id.indexOf('kitsu:') === 0 ? 'anime' : it.type;
  const list = addonsFor('meta', type, it.id);
  const go = (i) => {
    if (i >= list.length) return Promise.reject(new Error('Żaden dodatek nie ma opisu tego tytułu'));
    return getJSON(`${list[i].url}/meta/${type}/${encodeURIComponent(it.id)}.json`).then((r) => { if (!r.meta) throw 0; return r.meta; }).catch(() => go(i + 1));
  };
  return go(0);
}
export function tmdb(path) {
  return cfg.tmdb ? getJSON(`https://api.themoviedb.org/3${path}${path.indexOf('?') < 0 ? '?' : '&'}language=pl-PL&api_key=${encodeURIComponent(cfg.tmdb)}`) : Promise.reject(new Error('brak klucza'));
}

// ---------- zrodla ----------
const has = (s, r) => r.test(s);
export function parseStream(s, a) {
  const bh = s.behaviorHints || {}, body = txt(s.title || s.description || ''), name = txt(s.name || a.name).replace(/\s+/g, ' ');
  const all = name + ' ' + body + ' ' + (bh.filename || ''), o = { s, addon: a.name, name };
  const r = /(2160|1440|1080|720|576|480)[pi]/i.exec(all);
  o.res = /\b4k\b|2160|\buhd\b/i.test(all) ? 2160 : r ? +r[1] : 0;
  const lines = body.split('\n').map((x) => x.trim()).filter(Boolean);
  o.file = bh.filename || lines[0] || name;
  const sz = /([\d.,]+)\s*(GB|GiB|MB|MiB)\b/i.exec(body);
  o.gb = bh.videoSize ? bh.videoSize / 1073741824 : sz ? parseFloat(sz[1].replace(',', '.')) / (/^m/i.test(sz[2]) ? 1024 : 1) : 0;
  const sd = /👤\s*(\d+)/.exec(body);
  o.seed = sd ? +sd[1] : 0;
  o.tags = [];
  if (has(all, /\b(dv|dovi|dolby.?vision)\b/i)) o.tags.push('Dolby Vision');
  if (has(all, /\bhdr/i)) o.tags.push('HDR');
  if (has(all, /\b(x265|h\.?265|hevc)\b/i)) o.tags.push('HEVC');
  o.pl = has(all, /\b(pl|polish|polski|lektor|dubbing|pldub|plsub|napisy)\b|🇵🇱/i);
  if (o.pl) o.tags.unshift('PL');
  o.warn = [];
  if (has(all, /\bav1\b/i)) o.warn.push('AV1');
  if (has(all, /\bdts\b|dts-?hd|truehd/i) && !has(all, /\b(aac|ddp?|e?ac-?3|atmos)\b/i)) o.warn.push('dźwięk DTS/TrueHD');
  if (o.tags.indexOf('Dolby Vision') >= 0 && /\.mp4\b/i.test(all)) o.warn.push('DV w MP4');
  o.cam = has(all, /\b(cam|camrip|hdcam|ts|hdts|telesync|telecine|scr|screener)\b/i) && !/\.ts\b/i.test(bh.filename || '');
  o.ok = !!(s.url && /^https?:/.test(s.url)) || !!(s.infoHash && cfg.server);
  o.why = s.infoHash && !s.url ? (cfg.server ? 'torrent' : 'wymaga serwera strumieni') : s.ytId || s.externalUrl ? 'tylko poza aplikacją' : '';
  o.key = s.infoHash ? s.infoHash + ':' + s.fileIdx : s.url || name;
  o.group = bh.bingeGroup || '';
  return o;
}
export function rank(list) {
  const want = +cfg.res;
  const sc = (o) => (o.ok ? 1000 : 0) - o.warn.length * 120 - (o.cam ? 400 : 0) + (o.s.url ? 60 : 0) + (o.pl && prof.cur.kind === 'pl' ? 90 : 0)
    + (o.res === want ? 200 : o.res && o.res < want ? 100 - (want - o.res) / 40 : 20) + Math.min(o.seed, 50) / 2 - (o.seed && o.seed < 5 && !o.s.url ? 130 : 0) - (o.gb > 25 ? 40 : 0);
  return list.map((o, i) => [sc(o), i, o]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]);
}
export function streams(type, id, onPart) {
  const list = addonsFor('stream', type, id), seen = {};
  let out = [], left = list.length, errs = [];
  if (!left) { onPart([], 0, [], 0); return () => {}; }
  let dead = false;
  list.forEach((a) => {
    getJSON(`${a.url}/stream/${type}/${encodeURIComponent(id)}.json`, 20000, true)
      .then((r) => { (r.streams || []).forEach((s) => { const o = parseStream(s, a); if (!seen[o.key] && !(cfg.cam && o.cam)) { seen[o.key] = 1; out.push(o); } }); }, () => { errs.push(a.name); })
      .then(() => { left--; if (!dead) { out = rank(out); onPart(out, left, errs, list.length); } });
  });
  return () => { dead = true; };
}
export function streamUrl(o, ep) {
  const s = o.s;
  if (s.url) return Promise.resolve(s.url);
  const base = cfg.server.replace(/\/+$/, ''), hash = s.infoHash.toLowerCase(), idx = s.fileIdx == null ? -1 : s.fileIdx;
  // bez trackerow od dodatku nic nie podajemy, bo wtedy Stremio uzywa wlasnej, pelnej listy; samo DHT znajduje malo osob
  const given = (s.sources || []).filter((x) => /^tracker:/.test(x)), src = given.length ? given.concat(['dht:' + hash]) : [];
  const body = { torrent: { infoHash: hash }, peerSearch: src.length ? { sources: src, min: 40, max: 150 } : undefined, guessFileIdx: idx >= 0 ? false : ep ? { season: ep.season, episode: ep.episode } : {} };
  const q = src.map((x) => 'tr=' + encodeURIComponent(x)).join('&');
  const direct = `${base}/${hash}/${idx}${q ? '?' + q : ''}`;
  // serwer moze odrzucic POST z obcej strony; wtedy sam adres GET tez uruchamia torrent
  const t = new Promise((ok) => setTimeout(() => ok(null), 15000));
  return Promise.race([fetch(`${base}/${hash}/create`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null), t])
    .then((r) => (r && idx < 0 && r.guessedFileIdx >= 0 ? `${base}/${hash}/${r.guessedFileIdx}` : direct));
}
// 'a' = tylko dzwiek (obraz bez zmian, lekkie dla komputera), 'v' = wszystko od nowa
const h265 = () => {
  const can = (c) => { try { return window.MediaSource && MediaSource.isTypeSupported(`video/mp4; codecs="${c}"`); } catch (e) { return false; } };
  return can('hvc1.1.6.L150.90') ? ['h265'] : [];
};
export function transUrl(u, mode) {
  const v = ['h264'].concat(mode === 'a' ? h265() : []);
  return `${cfg.server.replace(/\/+$/, '')}/hlsv2/${Math.random().toString(36).slice(2)}/master.m3u8?mediaURL=${encodeURIComponent(u)}${mode === 'a' ? '' : '&forceTranscoding=1'}${v.map((c) => '&videoCodecs=' + c).join('')}&audioCodecs=aac&maxAudioChannels=2`;
}
const hls = (u, path) => `${cfg.server.replace(/\/+$/, '')}/hlsv2/${path}?mediaURL=${encodeURIComponent(u)}`;
// obraz z u, dzwiek z m.url; sklada to program na komputerze
const mixQ = (o) => location.origin + '/mix/' + Object.keys(o).map((k, i) => (i > 1 ? '&' : i ? '?' : '') + (i ? k + '=' + encodeURIComponent(o[k]) : o[k])).join('');
export const mixUrl = (u, m, force, dur) => mixQ({ n: 'master.m3u8', i: m.id, v: u, a: m.url, t: m.aud, o: Math.round(m.off * 1000), d: dur || 0, l: lang3(m.lang) || 'und', c: ['h264'].concat(force ? [] : h265()).join(), f: force ? 1 : 0 });
export const mixAlign = (u, w, m, t, pos, dur) => getJSON(mixQ({ n: 'align', v: u, w, a: m.url, t, p: Math.round(pos), d: dur || 0 }), 240000, true);
export const probeFile = (u) => getJSON(hls(u, 'probe'), 45000, true).then((r) => { const l = r.streams || []; l.dur = +(r.format || {}).duration || 0; return l; });
// napisy zapisane w pliku: serwer dzieli je na kawalki, pobieramy tylko te w poblizu odtwarzanego miejsca
export function embedded(u, n) {
  const id = Math.random().toString(36).slice(2), segs = [], cues = [], have = {};
  let busy = false;
  const ready = getText(hls(u, `${id}/subtitle${n}.m3u8`), 45000).then((t) => {
    let at = 0, d = 0;
    t.split('\n').forEach((l) => { const m = /^#EXTINF:([\d.]+)/.exec(l); if (m) d = +m[1]; else if (l.trim() && l[0] !== '#') { segs.push({ a: at, b: at + d, n: segs.length + 1, st: 0 }); at += d; } });
    if (!segs.length) throw new Error('brak napisów');
  });
  return { cues, ready, near(t, added) {
    if (busy || !segs.length) return;
    let i = 0; while (i < segs.length - 1 && segs[i].b <= t) i++;
    let s = null; for (let j = i; j < Math.min(segs.length, i + 4) && !s; j++) if (segs[j].st >= 0 && segs[j].st < 3) s = segs[j];
    if (!s) return;
    busy = true;
    getText(hls(u, `${id}/subtitle${n}/segment${s.n}.vtt`), 45000).then((v) => {
      busy = false; s.st = -1;
      parseSubs(v).forEach((c) => { const k = c[0].toFixed(1) + c[2]; if (!have[k]) { have[k] = 1; cues.push(c); } });
      cues.sort((p, q) => p[0] - q[0]); added();
    }, () => { s.st++; setTimeout(() => { busy = false; }, 1500); });
  } };
}

// ---------- postep i lista ----------
export const prog = {
  all: {},
  list() { return Object.keys(this.all).map((k) => this.all[k]).filter((p) => p.vid && !p.hide).sort((a, b) => b.t - a.t); },
  get(id) { return this.all[id]; },
  put(it, ep, pos, dur) {
    const p = this.all[it.id] || { it: { id: it.id, type: it.type, name: it.name, poster: it.poster, bg: it.bg, logo: it.logo, desc: it.desc, rel: it.rel, rt: it.rt, gen: it.gen, rate: it.rate, pl: it.pl }, w: {} };
    p.vid = ep ? ep.id : it.id; p.s = ep ? ep.season : 0; p.e = ep ? ep.episode : 0; p.pos = pos; p.dur = dur; p.t = Date.now(); p.hide = 0;
    if (dur && pos / dur >= 0.92) { p.w[p.vid] = 1; if (!ep) p.hide = 1; }
    this.all[it.id] = p;
    const ks = Object.keys(this.all);
    if (ks.length > 80) { ks.sort((a, b) => this.all[a].t - this.all[b].t); delete this.all[ks[0]]; }
    this.save();
  },
  save() { db.set(prof.key('prog'), this.all); prof.dirty(); },
};
export const mine = {
  all: [],
  has(id) { return this.all.some((x) => x.id === id); },
  flip(it) {
    if (this.has(it.id)) this.all = this.all.filter((x) => x.id !== it.id);
    else this.all.unshift({ id: it.id, type: it.type, name: it.name, poster: it.poster, bg: it.bg, logo: it.logo, desc: it.desc, rel: it.rel, rt: it.rt, gen: it.gen, rate: it.rate, pl: it.pl });
    db.set(prof.key('mine'), this.all); db.set(prof.key('mineT'), Date.now()); prof.dirty();
  },
};

// ---------- profile ----------
const PK = ['res', 'auto', 'autoNext', 'sub', 'size', 'ac'];
export const KINDS = { std: ['Zwykły', 'Popularne filmy, seriale i anime'], pl: ['Po polsku', 'Polskie seriale i filmy oraz zagraniczne z polskimi napisami'], kids: ['Bajki i familijne', 'Animacje i filmy dla całej rodziny'] };
const COLS = ['#eee600', '#64d2ff', '#ff6b5e', '#30d158', '#ff9f0a', '#f4f4f2'];
const pkey = (id, k) => (id === 'p0' ? k : k + '.' + id); // pierwszy profil przejmuje dotychczasowe dane
let prof = null;
export function initProfiles() {
  prof = P;
  P.all = db.get('prof', null) || [{ id: 'p0', name: 'Ja', kind: 'std', col: COLS[0], set: {}, t: 1 }];
  P.act = db.get('act', 'p0'); if (!P.cur) P.act = P.list[0].id;
  if (!Object.keys(P.cur.set || {}).length) { P.cur.set = {}; PK.forEach((k) => { P.cur.set[k] = cfg[k]; }); }
  P.load();
}
export const P = {
  all: [], act: 'p0', dirty() {},
  get list() { return this.all.filter((p) => !p.del); },
  get cur() { const a = this.act; return this.list.filter((p) => p.id === a)[0]; },
  key(k) { return pkey(this.act, k); },
  load() { prog.all = db.get(this.key('prog'), {}); mine.all = db.get(this.key('mine'), []); },
  store() { db.set('prof', this.all); db.set('act', this.act); },
  keep() { const p = this.cur, s = {}; PK.forEach((k) => { s[k] = cfg[k]; }); if (JSON.stringify(p.set) !== JSON.stringify(s)) { p.set = s; p.t = Date.now(); this.store(); this.dirty(); } },
  use(id) {
    this.act = id; const p = this.cur;
    PK.forEach((k) => { cfg[k] = p.set[k] !== undefined ? p.set[k] : DEF[k]; });
    this.store(); db.set('cfg', cfg); this.load();
  },
  add(name, kind) {
    const n = this.list.length, p = { id: 'p' + Date.now().toString(36), name, kind, col: COLS[n % COLS.length], set: kind === 'pl' ? { sub: 'pol' } : {}, t: Date.now() };
    p.set.ac = p.col; this.all.push(p); this.store(); this.dirty(); return p;
  },
  touch(p) { p.t = Date.now(); this.store(); this.dirty(); },
  remove(id) { const p = this.all.filter((x) => x.id === id)[0]; p.del = 1; ['prog', 'mine', 'mineT', 'find', 'home'].forEach((k) => { try { localStorage.removeItem('kadr.' + pkey(id, k)); } catch (e) { /* ok */ } }); this.touch(p); },
  wipe() { prog.all = {}; this.cur.clr = Date.now(); prog.save(); this.touch(this.cur); },
  // wspolny zapis na komputerze: nowszy wpis wygrywa, osobno dla kazdego tytulu
  doc() { const o = { prof: this.all, data: {} }; this.list.forEach((p) => { o.data[p.id] = { prog: db.get(pkey(p.id, 'prog'), {}), mine: db.get(pkey(p.id, 'mine'), []), mineT: db.get(pkey(p.id, 'mineT'), 0) }; }); return o; },
  merge(o) {
    if (!o || !Array.isArray(o.prof)) return;
    o.prof.forEach((r) => {
      if (!r || !/^p\w+$/.test(r.id) || !KINDS[r.kind]) return;
      const i = this.all.findIndex((p) => p.id === r.id);
      if (i < 0) this.all.push(r); else if ((r.t || 0) > (this.all[i].t || 0)) this.all[i] = r;
    });
    if (!this.cur) this.act = this.list[0].id;
    this.list.forEach((p) => {
      const d = (o.data || {})[p.id]; if (!d) return;
      const a = db.get(pkey(p.id, 'prog'), {});
      for (const k in d.prog) if (!a[k] || d.prog[k].t > a[k].t) a[k] = d.prog[k];
      if (p.clr) for (const k in a) if (a[k].t < p.clr) delete a[k];
      db.set(pkey(p.id, 'prog'), a);
      if (d.mineT > db.get(pkey(p.id, 'mineT'), 0)) { db.set(pkey(p.id, 'mine'), d.mine); db.set(pkey(p.id, 'mineT'), d.mineT); }
    });
    this.use(this.act);
  },
};
export function importProfiles() { // z adresu, przy przejsciu z GitHub Pages na komputer
  const m = /&p=([\w-]+)/.exec(location.hash);
  if (!m) return false;
  try {
    const o = JSON.parse(unb64(m[1])); P.merge({ prof: o.l }); if (P.list.some((p) => p.id === o.a)) P.use(o.a);
    try { history.replaceState(history.state, '', location.href.replace(m[0], '')); } catch (e) { /* ok */ }
    return !/&w=1/.test(location.hash);
  } catch (e) { return false; }
}

// ---------- polskie tytuly i napisy ----------
const MH = 'https://images.metahub.space/';
let plP;
export function polish(type, f) {
  plP = plP || getJSON('polskie.json', 10000).catch((e) => { plP = null; throw e; });
  return plP.then((d) => (d[type] || []).filter((x) => !f || f(x[2])).map((x) => ({ id: x[0], type, name: x[1], poster: `${MH}poster/small/${x[0]}/img`, bg: `${MH}background/medium/${x[0]}/img`, logo: '', desc: '', rel: String(x[2]), rt: '', gen: [], rate: '', pl: 1 })));
}
const DIA = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' };
export const plain = (s) => String(s).toLowerCase().replace(/[ąćęłńóśźż]/g, (c) => DIA[c]);
// popularne tytuly, do ktorych naprawde istnieja polskie napisy; wynik pamietamy, zeby pytac raz
export function subbed(type, max, onPart) {
  const seen = db.get('plsub', {}), day = Math.floor(Date.now() / 864e5);
  let dead = false;
  const page = (sk) => catalog({ base: CINE, type, id: 'top' }, sk ? { skip: sk } : {});
  const p = page(0).then((a) => (max > a.length ? page(a.length).then((b) => a.concat(b), () => a) : a)).then((l) => {
    const ids = {}; l = l.filter((x) => !ids[x.id] && (ids[x.id] = 1)).slice(0, max);
    const known = (x) => { const s = seen[x.id]; return s && day - s[1] < (s[0] ? 60 : 7) ? s[0] : -1; };
    const emit = () => { if (!dead) onPart(l.filter((x) => known(x) === 1)); };
    const q = l.filter((x) => known(x) < 0); let done = 0;
    emit();
    const next = () => {
      const x = q.shift(); if (!x || dead) return Promise.resolve();
      return getJSON(`${SUBS}/subtitles/${type}/${x.id}${type === 'series' ? ':1:1' : ''}.json`, 15000, true).then((r) => { seen[x.id] = [(r.subtitles || []).some((s) => lang3(s.lang) === 'pol') ? 1 : 0, day]; }, () => {})
        .then(() => { if (++done % 6 === 0) { db.set('plsub', seen); emit(); } return next(); });
    };
    return Promise.all([next(), next(), next()]).then(() => { db.set('plsub', seen); emit(); });
  });
  return { done: p, stop() { dead = true; } };
}

// ---------- napisy ----------
const strip = (s) => txt(s.replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, '')).trim();
const sec = (s) => { const p = s.replace(',', '.').split(':'); let v = 0; for (const x of p) v = v * 60 + parseFloat(x); return v; };
export function parseSubs(t, fps) {
  t = t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const out = [];
  if (/^\s*\{\d+\}\{\d*\}/.test(t)) { // MicroDVD
    let f = fps || 23.976;
    t.split('\n').forEach((l) => {
      const m = /^\s*\{(\d+)\}\{(\d*)\}(.*)$/.exec(l);
      if (!m) return;
      if (+m[1] <= 1 && /^\d+([.,]\d+)?$/.test(m[3].trim())) { f = parseFloat(m[3].replace(',', '.')); return; }
      out.push([m[1] / f, m[2] ? m[2] / f : m[1] / f + 4, strip(m[3].replace(/\|\/?/g, '\n'))]);
    });
  } else if (t.indexOf('-->') < 0 && /^\s*\d+:\d\d:\d\d[:=]/.test(t)) { // TMPlayer
    t.split('\n').forEach((l) => { const m = /^\s*(\d+:\d\d:\d\d)[:=](.*)$/.exec(l); if (m) out.push([sec(m[1]), sec(m[1]) + 4, strip(m[2].replace(/\|\/?/g, '\n'))]); });
    for (let i = 0; i + 1 < out.length; i++) out[i][1] = Math.min(out[i][1], out[i + 1][0]);
  } else {
    t.split(/\n[ \t]*\n/).forEach((b) => {
      const m = /((?:\d+:)?\d+:\d+[.,]\d+)\s*-->\s*((?:\d+:)?\d+:\d+[.,]\d+)[^\n]*\n([\s\S]+)/.exec(b);
      if (m) out.push([sec(m[1]), sec(m[2]), strip(m[3])]);
    });
  }
  return out.filter((c) => c[2] && c[1] > c[0]).sort((a, b) => a[0] - b[0]);
}
export function decodeSubs(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1250').decode(buf); }
}
export const LANG = { pol: 'Polski', eng: 'Angielski', ger: 'Niemiecki', deu: 'Niemiecki', fre: 'Francuski', fra: 'Francuski', spa: 'Hiszpański', ita: 'Włoski', cze: 'Czeski', ces: 'Czeski', slo: 'Słowacki', slk: 'Słowacki', ukr: 'Ukraiński', rus: 'Rosyjski', jpn: 'Japoński', kor: 'Koreański', por: 'Portugalski', pob: 'Portugalski (BR)', dut: 'Niderlandzki', nld: 'Niderlandzki', swe: 'Szwedzki', nor: 'Norweski', dan: 'Duński', fin: 'Fiński', hun: 'Węgierski', rum: 'Rumuński', ron: 'Rumuński', tur: 'Turecki', ara: 'Arabski', chi: 'Chiński', zho: 'Chiński', ell: 'Grecki', gre: 'Grecki', bul: 'Bułgarski', hrv: 'Chorwacki', srp: 'Serbski', heb: 'Hebrajski' };
const TWO = { pl: 'pol', en: 'eng', de: 'ger', fr: 'fre', es: 'spa', it: 'ita', cs: 'cze', sk: 'slo', uk: 'ukr', ru: 'rus', ja: 'jpn', ko: 'kor' };
export const lang3 = (l) => { l = String(l || '').toLowerCase(); return TWO[l.slice(0, 2)] && (l.length === 2 || l[2] === '-') ? TWO[l.slice(0, 2)] : l; };
export const langName = (l) => LANG[lang3(l)] || l || 'Nieznany';
