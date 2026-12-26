import * as C from './core.js';
import { Virt, Btns, Screen, layer, layers, dialog, TV } from './ui.js';
const { $, h, ic, clear, T, cfg, db, prog, hms, toast, clamp } = C;

let sid = 0, sleepAt = 0;
let X = null; // biezace odtwarzanie
export const playing = () => !!X;

export function play(o) {
  stop(true);
  const root = $('player'); clear(root);
  const v = h('video'), subs = h('div'); subs.id = 'subs';
  v.preload = 'auto'; v.autoplay = true; v.setAttribute('playsinline', '');
  const cur = h('span'), dur = h('span'), bi = h('i'), bs = h('s'), bb = h('b'), bar = h('div', 'bar', bs, bi, bb);
  const ti = h('h2', 'wide cut'), ps = h('div', 'ps cut');
  const x = X = { o, v, subs, root, want: o.pos, bar, cur, dur, bi, bs, bb, ps, off: 0, trans: '', tried: {}, cues: null, ci: 0, sl: [], a: 0 };
  const nx = nextEp();
  x.nx = nx;
  x.btns = new Btns([
    { ic: 'pause', t: 'Pauza', fn: toggle }, nx && { ic: 'next', t: 'Następny odcinek', fn: () => goNext() },
    { ic: 'sub', t: 'Napisy', fn: subPanel }, { ic: 'audio', t: 'Dźwięk', fn: audioPanel }, { ic: 'src', t: 'Źródła', fn: () => { v.pause(); o.sources(); } },
    { ic: 'fit', t: 'Kadr', fn: fitMode }, cfg.server && { t: 'Konwertuj', fn: () => { x.trans = x.trans ? '' : 'v'; toast(x.trans ? 'Konwersja przez komputer' : 'Bez konwersji'); load(o.src, now()); } }], '', 176);
  x.btns.pick = () => { x.a = 1; zone(); };
  ti.textContent = o.it.name; ps.textContent = o.ep ? `${o.ep.season ? 'S' + o.ep.season + ' ' : ''}O${o.ep.episode} · ${o.ep.name}` : o.it.rel;
  x.next = h('div', 'next', h('small', '', 'Następny odcinek'), h('b', 'cl2', nx ? `${nx.episode}. ${nx.name}` : ''), (x.nb = new Btns([{ t: 'Włącz', ic: 'play', fn: () => goNext() }, { t: 'Nie teraz', fn: () => { x.nono = true; hideNext(); } }])).el);
  x.pui = h('div', 'pui', ti, ps, bar, h('div', 'tm', cur, dur), x.btns.el);
  [v, subs, h('div', 'spin'), h('div', 'big', ic('pause')), x.pui, x.next].forEach((e) => root.appendChild(e));
  root.style.display = 'block'; x.cls = { wait: true }; cls();
  subs.style.fontSize = 5 * cfg.size + 'rem';
  bar.addEventListener('click', (e) => { const r = bar.getBoundingClientRect(); seekTo((e.clientX - r.left) / r.width * len()); });
  v.addEventListener('click', toggle);
  root.onmousemove = () => wake();

  const on = (n, f) => v.addEventListener(n, () => { if (X === x) f(); });
  on('loadedmetadata', () => { if (x.want > 0 && isFinite(v.duration) || x.want > 0 && x.hls) { v.currentTime = x.want; } x.want = 0; clearTimeout(x.dead); tick(); });
  on('playing', () => { x.good = true; flag('wait', false); flag('paused', false); clearTimeout(x.dead); label(); listenIn(); polishAudio(); });
  on('waiting', () => flag('wait', true)); on('seeking', () => flag('wait', true)); on('seeked', () => { if (v.readyState > 2) flag('wait', false); x.ci = 0; });
  on('canplay', () => flag('wait', false));
  on('pause', () => { if (!v.ended && !x.cls.wait) flag('paused', true); label(); save(); });
  on('play', () => { flag('paused', false); label(); });
  on('ended', () => { save(true); if (x.nx && cfg.autoNext && !x.nono) goNext(); else stop(); });
  on('error', () => { if (v.getAttribute('src')) fail(v.error && v.error.code); });
  x.t1 = setInterval(tick, 500); x.t2 = setInterval(save, 10000);
  load(o.src, o.pos); findSubs(); wake();
}

const now = () => (X.seek != null ? X.seek : X.v.currentTime || X.want || 0);
const len = () => { const d = X.v.duration; return isFinite(d) ? d : 0; };
function cls() { X.root.className = Object.keys(X.cls).filter((k) => X.cls[k]).join(' '); }
function flag(k, on) { const x = X; if (k === 'wait') { clearTimeout(x.wt); if (on) { x.wt = setTimeout(() => { if (X === x) { x.cls.wait = true; cls(); } }, 350); return; } } if (!!x.cls[k] !== on) { x.cls[k] = on; cls(); } }
function label() { const x = X, b = x.btns.items[0], t = x.v.paused ? 'Odtwórz' : 'Pauza'; if (b.t !== t) { b.t = t; b.ic = x.v.paused ? 'play' : 'pause'; x.btns.set(x.btns.items); } }

// Przegladarka odtwarza obraz bez dzwieku (AC3, DTS) i nie zglasza bledu, wiec sprawdzamy to sami.
function listenIn() {
  const x = X, src = x.o.src; if (!cfg.server || !x.url) return;
  if (x.info !== src.key) { x.info = src.key; x.file = C.probeFile(x.url); x.file.then((l) => { if (X === x && x.o.src === src) inFile(l); }, () => {}); }
  if (x.heard === src.key || x.trans || x.hls) return;
  x.heard = src.key;
  setTimeout(() => {
    if (X !== x || x.o.src !== src || x.trans || x.v.webkitAudioDecodedByteCount !== 0) return; // undefined albo dzwiek jest
    x.file.then((l) => {
      const c = (l.filter((q) => q.track === 'audio')[0] || {}).codec;
      if (X !== x || x.o.src !== src || x.trans || !c) return;
      x.codec = c;
      // telewizor moze dekodowac AC3 sprzetowo poza licznikiem, wiec tam pytamy, chyba ze to juz potwierdzone
      if (!TV || /^(dts|truehd|mlp)/.test(c) || db.get('mute', []).indexOf(c) >= 0) fixAudio('Ta przeglądarka nie czyta dźwięku ' + c.toUpperCase() + ', konwertuję przez komputer');
      else if (!db.get('mutehint', 0)) { db.set('mutehint', 1); toast('Nie ma dźwięku? Strzałka w dół, Dźwięk, Napraw dźwięk'); }
    }, () => {});
  }, 2500);
}
const PICT = /pgs|dvd|dvb|xsub|vobsub/i;
function inFile(l) {
  const x = X, subs = l.filter((q) => q.track === 'subtitle');
  x.sl = x.sl.filter((q) => q.emb == null); x.pict = [];
  subs.forEach((q, i) => {
    const lang = C.lang3(q.language), n = q.id != null ? q.id : i;
    if (PICT.test(q.codec)) x.pict.push(lang); else x.sl.push({ id: 's' + (++sid), emb: n, lang, n: 'w pliku' + (q.title ? ' · ' + C.txt(q.title) : ''), fps: 0 });
  });
  x.hasEmb = x.sl.some((q) => q.emb != null);
  orderSubs();
}
function fixAudio(msg) { const x = X; x.trans = 'a'; toast(msg); load(x.o.src, now()); }

function unload() {
  const x = X; if (x.hls) { try { x.hls.destroy(); } catch (e) { /* ok */ } x.hls = null; }
  x.v.pause(); x.v.removeAttribute('src'); x.v.load();
}
function load(src, at) {
  const x = X; unload(); x.o.src = src; x.want = at || 0; x.tried[src.key] = 1; x.good = false; flag('wait', true); x.cls.paused = false; cls();
  const tok = x.tok = {};
  clearTimeout(x.dead);
  C.streamUrl(src, x.o.ep).then((u) => {
    if (X !== x || x.tok !== tok) return;
    x.url = u;
    x.dead = setTimeout(() => { if (X === x && !x.good && x.v.readyState < 1) fail(0); }, src.s.infoHash ? 90000 : 40000);
    start(x.trans && cfg.server ? C.transUrl(u, x.trans) : u);
  });
}
function start(u) {
  const x = X, v = x.v, m3 = /\.m3u8($|\?)/i.test(u) || /^application\/(x-mpegurl|vnd\.apple)/i.test((x.o.src.s.behaviorHints || {}).mimeType || '');
  const go = () => { const p = v.play(); if (p && p.catch) p.catch((e) => { if (X === x && e && e.name === 'NotAllowedError') { flag('wait', false); flag('paused', true); label(); } }); };
  if (!m3 || v.canPlayType('application/vnd.apple.mpegurl')) { v.src = u; go(); return; }
  lib().then((Hls) => {
    if (X !== x) return;
    if (!Hls.isSupported()) { v.src = u; go(); return; }
    const hl = x.hls = new Hls({ maxBufferLength: 30, maxMaxBufferLength: 60, maxBufferSize: 40e6, backBufferLength: 15, capLevelToPlayerSize: false, startPosition: x.want || -1 });
    let rec = 0;
    hl.on(Hls.Events.ERROR, (_, d) => { if (!d.fatal || X !== x) return; if (d.type === 'mediaError' && rec++ < 2) hl.recoverMediaError(); else fail(d.type === 'networkError' ? 2 : 3); });
    hl.on(Hls.Events.MANIFEST_PARSED, go);
    hl.loadSource(u); hl.attachMedia(v);
  }, () => fail(2));
}
let libP;
function lib() {
  return libP || (libP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'hls.min.js'; s.onload = () => ok(window.Hls); s.onerror = () => { libP = null; no(); }; document.head.appendChild(s); }));
}
const ERR = { 0: 'Źródło nie odpowiada. Przy torrencie zwykle znaczy to, że nikt go teraz nie udostępnia albo Stremio na komputerze nie działa.', 2: 'Połączenie ze źródłem zostało przerwane.', 3: 'Telewizor nie radzi sobie z tym plikiem (kodek wideo lub dźwięku).', 4: 'Telewizor nie obsługuje tego formatu albo link już nie działa.' };
function fail(code) {
  const x = X; if (!x || x.failing) return;
  const at = now() || x.want, nxt = x.o.list.find((s) => !x.tried[s.key]), n = Object.keys(x.tried).length;
  clearTimeout(x.dead);
  if (cfg.server && x.url && !x.good && (code > 2 && !x.trans || x.trans === 'a')) { toast('Telewizor nie czyta tego pliku, konwertuję przez komputer'); x.trans = 'v'; load(x.o.src, at); return; }
  if (cfg.auto && nxt && n < 4 && !x.good) { toast('Źródło nie działa, próbuję następne'); x.trans = ''; load(nxt, at); return; }
  x.failing = true; unload(); flag('wait', false);
  const end = () => { x.failing = false; };
  const L = dialog('Nie udało się odtworzyć', ERR[code] || ERR[4], [
    nxt && { t: 'Następne źródło', fn: () => { end(); x.trans = ''; load(nxt, at); } },
    cfg.server && x.trans !== 'v' && x.url && { t: 'Konwertuj przez serwer', fn: () => { end(); x.trans = 'v'; load(x.o.src, at); } },
    { t: 'Lista źródeł', fn: () => { end(); const s = x.o.sources; stop(); s(); } }, { t: 'Wróć', fn: () => { end(); stop(); } }].filter(Boolean));
  L.back = () => { L.close(); end(); stop(); };
}

export function stop(quiet) {
  const x = X; if (!x) return;
  if (!quiet || x.good) save();
  clearInterval(x.t1); clearInterval(x.t2); clearInterval(x.t3); [x.wt, x.dead, x.hid, x.st].forEach(clearTimeout);
  unload(); X = null; clear(x.root); x.root.style.display = 'none'; x.root.onmousemove = null;
  if (!quiet) x.o.end();
}
function save(fin) {
  const x = X; if (!x || !x.good) return;
  const d = len(), p = x.v.currentTime; if (!d || (p < 15 && fin !== true)) return;
  const all = x.o; prog.put(all.it, all.ep, fin === true ? d : p, d);
  const e = prog.get(all.it.id); e.src = { key: all.src.key, group: all.src.group }; prog.save();
}
function nextEp() { const { ep, vids } = X.o; if (!ep || !vids) return null; const i = vids.findIndex((e) => e.id === ep.id), n = i >= 0 && vids[i + 1]; return n && !(n.released && new Date(n.released) > new Date()) && (n.season || !ep.season) ? n : null; }
function goNext() {
  const x = X, n = x.nx, o = x.o; if (!n) return;
  save(); hideNext(); x.v.pause(); flag('wait', true);
  let done = false;
  const type = o.it.type === 'movie' ? 'movie' : 'series';
  const go = (s, list) => { done = true; off(); play({ it: o.it, ep: n, vids: o.vids, src: s, list, pos: 0, end: o.end, sources: o.sourcesFor(n), sourcesFor: o.sourcesFor }); };
  const off = C.streams(type, n.id, (list, left) => {
    if (done || X !== x) return;
    const ok = list.filter((s) => s.ok), same = ok.find((s) => o.src.group && s.group === o.src.group);
    if (same) return go(same, ok);
    if (!left) { if (ok.length) go(ok.find((s) => s.addon === o.src.addon && s.res === o.src.res) || ok[0], ok); else { done = true; toast('Brak źródeł do następnego odcinka'); stop(); } }
  });
}

// ---------- pasek i czas ----------
function tick() {
  const x = X; if (!x) return;
  if (sleepAt && Date.now() > sleepAt) { sleepAt = 0; if (!x.v.paused) { x.nono = true; x.v.pause(); toast('Minął czas wyłącznika, film zatrzymany'); } }
  const d = len(), p = now();
  if (x.cls.ui) {
    x.cur.textContent = hms(p); x.dur.textContent = d ? hms(d) + '  (do końca ' + hms(d - p) + ')' : 'na żywo';
    const f = d ? clamp(p / d, 0, 1) : 0; x.bi.style.transform = `scaleX(${f})`; x.bb.style.transform = `translate3d(${f * 100}%,0,0)`;
    const b = x.v.buffered; let e = 0; for (let i = 0; i < b.length; i++) if (b.start(i) <= p + 1 && b.end(i) > e) e = b.end(i);
    x.bs.style.transform = `scaleX(${d ? clamp(e / d, 0, 1) : 0})`;
  }
  const left = d - p, show = x.nx && d > 300 && left < 40 && left > 1 && !x.nono && x.good;
  if (show && !x.nshow) { x.nshow = true; x.next.className = 'next on'; x.nb.focus(true); } else if (!show && x.nshow) hideNext();
}
function hideNext() { X.nshow = false; X.next.className = 'next'; }
function wake(hold) { const x = X; if (!x) return; if (!x.cls.ui) { x.cls.ui = true; x.a = 0; cls(); zone(); tick(); } clearTimeout(x.hid); if (!hold) x.hid = setTimeout(sleep, 4500); }
function sleep() { const x = X; if (!x) return; if (x.v.paused && !x.cls.wait || layers.length) return wake(); x.cls.ui = false; cls(); }
function zone() { X.bar.className = 'bar' + (X.a ? '' : ' f'); X.btns.focus(!!X.a); }
function toggle() { const v = X.v; if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause(); wake(); }
function seekTo(t) { const x = X; x.seek = null; x.v.currentTime = clamp(t, 0, Math.max(0, len() - 2)); tick(); }
function nudge(dir) {
  const x = X; if (!len()) return;
  x.n = x.seek != null && x.dir === dir ? x.n + 1 : 1; x.dir = dir;
  const step = x.n > 24 ? 120 : x.n > 12 ? 60 : x.n > 5 ? 30 : 10;
  x.seek = clamp(now() + dir * step, 0, len() - 2); wake(); tick();
  clearTimeout(x.st); x.st = setTimeout(() => { if (X === x && x.seek != null) seekTo(x.seek); }, 550);
}
const FIT = [['contain', 'Cały obraz'], ['cover', 'Wypełnij ekran'], ['fill', 'Rozciągnij']];
function fitMode() { X.fi = ((X.fi || 0) + 1) % 3; X.v.style.objectFit = FIT[X.fi][0]; toast(FIT[X.fi][1]); wake(); }

export function playerKey(k) {
  const x = X;
  if (x.nshow && !x.cls.ui) { if (k === 'back') { x.nono = true; return hideNext(); } if (x.nb.key(k)) return; }
  if (k === 'back') { if (x.cls.ui && !x.v.paused && x.good) { clearTimeout(x.hid); x.cls.ui = false; return cls(); } return stop(); }
  if (k === 'stop') return stop();
  if (k === 'pp') return toggle(); if (k === 'play') { x.v.paused && toggle(); return; } if (k === 'pause') { x.v.paused || toggle(); return; }
  if (k === 'ff') return nudge(1); if (k === 'rw') return nudge(-1);
  if (k === 'nx') return x.nx && goNext();
  if (k === 'yellow' || k === 'green') return k === 'green' ? subPanel() : audioPanel();
  const up = x.cls.ui; wake();
  if (!up) { if (k === 'left' || k === 'right') nudge(k === 'left' ? -1 : 1); else if (k === 'ok') toggle(); return; }
  if (x.a === 0) {
    if (k === 'left' || k === 'right') return nudge(k === 'left' ? -1 : 1);
    if (k === 'ok') { if (x.seek != null) return seekTo(x.seek); return toggle(); }
    if (k === 'down') { x.a = 1; zone(); } else if (k === 'up') { x.cls.ui = false; cls(); }
  } else if (k === 'up') { x.a = 0; zone(); } else x.btns.key(k);
}

// ---------- napisy ----------
// Telewizory potrafia rzucac bledem przy czytaniu sciezek, wiec kazda czytamy osobno.
function tracks(name) {
  const out = []; let l, n = 0;
  try { l = X.v[name]; n = l ? l.length : 0; } catch (e) { return out; }
  for (let i = 0; i < n; i++) try { const t = l[i]; if (t) out.push({ i, t, lang: t.language, label: t.label, on: !!t.enabled }); } catch (e) { /* pomijamy */ }
  return out;
}
// stan i polecenia dla pilota w telefonie
export function remoteState() {
  const x = X, v = x.v, subs = [], aud = [];
  let on = -1, h = [];
  if (!x.hasEmb) tracks('textTracks').forEach((q) => subs.push(['t' + q.i, C.langName(q.lang) + ' (w pliku)']));
  x.sl.slice(0, 40).forEach((q) => subs.push([q.id, C.langName(q.lang) + ' · ' + String(q.n).slice(0, 60)]));
  try { h = x.hls ? x.hls.audioTracks : []; } catch (e) { /* brak */ }
  if (h.length) { h.forEach((t) => aud.push(C.langName(t.lang) + (t.name ? ' · ' + t.name : ''))); on = x.hls.audioTrack; } else tracks('audioTracks').forEach((q) => { aud.push(C.langName(q.lang) + (q.label ? ' · ' + q.label : '')); if (q.on) on = aud.length - 1; });
  const e = x.o.ep;
  return { title: x.o.it.name, ep: e ? `${e.season ? 'S' + e.season + ' ' : ''}O${e.episode} · ${e.name}` : '', pos: Math.round(now() * 10) / 10, dur: Math.round(len()), paused: v.paused, wait: !!x.cls.wait,
    subs, sub: x.sub ? (x.sub.track != null ? 't' + x.sub.track : x.sub.id) : '', off: x.off, size: Math.round(cfg.size * 100), aud, audOn: on, fix: !!(cfg.server && x.url && !x.trans), next: x.nx ? x.nx.name : '', sleep: sleepAt ? Math.max(1, Math.round((sleepAt - Date.now()) / 60000)) : 0 };
}
export function remoteCmd(e) {
  const x = X; if (!x) return;
  if (typeof e.seek === 'number' && len()) { clearTimeout(x.st); seekTo(e.seek); wake(); }
  if (typeof e.off === 'number') x.off = e.off ? clamp(Math.round((x.off + e.off) * 10) / 10, -60, 60) : 0;
  if (typeof e.size === 'number') { cfg.size = clamp(Math.round((cfg.size + e.size) * 100) / 100, 0.6, 2); C.saveCfg(); x.subs.style.fontSize = 5 * cfg.size + 'rem'; }
  if (typeof e.sub === 'string') { x.touched = true; const t = /^t(\d+)$/.exec(e.sub), q = x.sl.filter((y) => y.id === e.sub)[0]; useSub(t ? { track: +t[1] } : q || null); }
  if (typeof e.aud === 'number') { if (x.hls && x.hls.audioTracks.length) x.hls.audioTrack = e.aud; else pickAudio(e.aud); }
  if (e.fix && cfg.server && x.url && !x.trans) repairAudio();
  if (e.next && x.nx) goNext();
  if (typeof e.sleep === 'number') sleepAt = e.sleep > 0 ? Date.now() + Math.min(e.sleep, 600) * 60000 : 0;
  if (x.panel) x.panel();
}
function pickAudio(k) { tracks('audioTracks').forEach((q, j) => { try { q.t.enabled = j === k; } catch (e) { /* tylko do odczytu */ } }); }
// w profilu "Po polsku" lektor lub dubbing wlacza sie sam, jesli film go ma
function polishAudio() {
  const x = X; if (C.P.cur.kind !== 'pl' || x.polished === x.o.src.key + x.trans) return; x.polished = x.o.src.key + x.trans;
  const pick = (l, on, set) => { const i = l.findIndex((q) => C.lang3(q.lang) === 'pol'); if (i >= 0 && i !== on) { set(i); toast('Włączono polską ścieżkę dźwiękową'); } };
  if (x.hls) { pick(x.hls.audioTracks || [], x.hls.audioTrack, (i) => { x.hls.audioTrack = i; }); return; }
  const l = tracks('audioTracks'); pick(l, l.findIndex((q) => q.on), pickAudio);
}
function repairAudio() {
  const x = X; if (x.codec) { const m = db.get('mute', []); if (m.indexOf(x.codec) < 0) db.set('mute', m.concat(x.codec)); }
  fixAudio('Naprawiam dźwięk przez komputer');
}

const words = (s) => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
function findSubs() {
  const x = X, o = x.o, id = o.ep ? o.ep.id : o.it.id, type = o.it.type === 'movie' ? 'movie' : 'series';
  const add = (list, a) => {
    if (X !== x) return;
    list.forEach((s) => { if (s && s.url && s.lang != null) x.sl.push({ id: 's' + (++sid), url: s.url, lang: C.lang3(s.lang), n: C.txt(s.movieReleaseName || s.subtitleFileName || s.title || a), fps: s.fpsMilli ? s.fpsMilli / 1000 : 0 }); });
    orderSubs();
  };
  add(o.src.s.subtitles || [], o.src.addon);
  Promise.all(C.addonsFor('subtitles', type, id).map((a) => C.getJSON(`${a.url}/subtitles/${type}/${encodeURIComponent(id)}.json`, 15000, true).then((r) => add(r.subtitles || [], a.name)).catch(() => {}))).then(() => {
    if (C.P.cur.kind === 'pl' && !o.it.pl) setTimeout(() => { if (X === x && !x.sub && !x.touched) toast('Nie znalazłem polskich napisów do tego tytułu'); }, 9000);
  });
}
function orderSubs() {
  const x = X, w = {}; words(x.o.src.file).forEach((q) => { w[q] = 1; });
  x.sl.forEach((s, i) => {
    let c = 0; const ws = words(s.n); ws.forEach((q) => { if (w[q]) c++; });
    // napisy z pliku zawsze pasuja czasowo; "forced" to tylko tlumaczenia obcych kwestii
    const own = s.emb == null ? 0 : /forced|wymusz|signs|songs/i.test(s.n) ? -5e3 : 5e3;
    s.k = (s.lang === cfg.sub ? 1e6 : s.lang === 'pol' ? 5e5 : s.lang === 'eng' ? 1e5 : 0) + own + c * 10 - Math.abs(ws.length - c) - i / 1000;
  });
  x.sl.sort((p, q) => q.k - p.k);
  if (x.panel) x.panel();
  const best = x.sl[0];
  if (cfg.sub && !x.touched && !x.o.it.pl && best && best.lang === cfg.sub && (!x.sub || best.emb != null && x.sub !== best)) useSub(best);
}
function useSub(s) {
  const x = X; x.sub = s; x.cues = null; x.subs.textContent = ''; x.off = 0; clearInterval(x.t3);
  tracks('textTracks').forEach((q) => { try { q.t.mode = s && s.track === q.i ? 'showing' : 'disabled'; } catch (e) { /* ok */ } });
  if (!s || s.track != null) return;
  if (s.emb != null) {
    const e = C.embedded(x.url, s.emb);
    e.ready.then(() => {
      if (X !== x || x.sub !== s) return;
      x.cues = e.cues; x.ci = 0; let k = 0;
      const more = () => e.near(Math.max(0, x.v.currentTime - x.off), () => { x.ci = 0; });
      more(); x.t3 = setInterval(() => { if (++k % 10 === 0) more(); cue(); }, 100);
    }, () => { if (X === x && x.sub === s) { x.sub = null; x.sl = x.sl.filter((q) => q !== s); toast('Nie udało się wyjąć napisów z pliku'); if (!x.touched) orderSubs(); else if (x.panel) x.panel(); } });
    return;
  }
  C.getText(s.url, 20000, true).then((b) => {
    if (X !== x || x.sub !== s) return;
    x.cues = C.parseSubs(C.decodeSubs(b), s.fps); x.ci = 0;
    if (!x.cues.length) { toast('Te napisy są puste lub w nieznanym formacie'); return; }
    x.t3 = setInterval(cue, 100);
  }, () => { if (X === x && x.sub === s) { x.sub = null; toast('Nie udało się pobrać napisów'); if (x.panel) x.panel(); } });
}
function cue() {
  const x = X; if (!x || !x.cues || !x.cues.length || x.v.paused) return;
  const t = x.v.currentTime - x.off, c = x.cues; let i = x.ci;
  if (i >= c.length || c[i][0] > t) i = 0;
  if (t - c[i][0] > 60) { let a = 0, b = c.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (c[m][0] <= t) a = m; else b = m - 1; } i = Math.max(0, a - 2); }
  while (i < c.length && c[i][1] <= t) i++;
  x.ci = i;
  let s = ''; for (let j = i; j < c.length && c[j][0] <= t; j++) if (c[j][1] > t) s += (s ? '\n' : '') + c[j][2];
  if (s !== x.shown) { x.shown = s; x.subs.textContent = s; }
}
function panel(title, build, top) {
  const x = X, s = new Screen(), sub = h('div', 'sub');
  const v = new Virt({ axis: 'y', w: 86, h: 9, iw: 86, ih: 8, vis: 9.4, lead: 3, ok: (i) => { i.fn(); if (x.panel) draw(); },
    make: () => { const e = h('div', 'li'); e.style.cssText = 'width:86rem;height:8rem'; e.b = h('b', 'cut'); e.s = h('small', 'cut'); e.r = h('div', 'r'); e.appendChild(h('div', 'l', e.b, e.s)); e.appendChild(e.r); return e; },
    fill: (e, i) => { e.b.textContent = i.b; e.s.textContent = i.d || ''; e.s.style.display = i.d ? '' : 'none'; clear(e.r); if (i.on) e.r.appendChild(ic('check')); } });
  const draw = (first) => { const l = build(sub); v.set(l, first === true ? Math.max(0, l.findIndex((q) => q.on)) : v.i); };
  const c = h('div', 'clip', v.el); c.style.top = top ? '23.6rem' : '16rem';
  const el = h('div', 'side', h('h2', 'wide', title), sub, top && top.el, c);
  s.zones(top ? [top, v] : [v], top ? 1 : 0); draw(true);
  const L = layer(el, s); x.panel = draw; x.pdraw = draw; L.onclose = () => { x.panel = null; if (X === x) wake(); };
  return draw;
}
function subPanel() {
  const x = X, step = (d) => () => { x.off = Math.round((x.off + d) * 10) / 10; x.pdraw(); }, sz = (d) => () => { cfg.size = clamp(Math.round((cfg.size + d) * 100) / 100, 0.6, 2); C.saveCfg(); x.subs.style.fontSize = 5 * cfg.size + 'rem'; x.pdraw(); };
  const top = new Btns([{ t: 'Wcześniej 0,5 s', fn: step(-0.5) }, { t: 'Później 0,5 s', fn: step(0.5) }, { t: 'Mniejsze', fn: sz(-0.1) }, { t: 'Większe', fn: sz(0.1) }], 'chips', 86);
  panel('Napisy', (sub) => {
    sub.textContent = `Przesunięcie ${String(x.off).replace('.', ',')} s · rozmiar ${Math.round(cfg.size * 100)}%` + (x.pict && x.pict.length ? ` · obrazkowe w pliku (${x.pict.map(C.langName).join(', ')}) nie działają` : '');
    const l = [{ b: 'Wyłączone', on: !x.sub, fn: () => { x.touched = true; useSub(null); } }];
    if (!x.hasEmb) tracks('textTracks').forEach((q) => l.push({ b: C.langName(q.lang), d: 'W pliku' + (q.label ? ' · ' + q.label : ''), on: x.sub && x.sub.track === q.i, fn: () => { x.touched = true; useSub({ track: q.i }); } }));
    x.sl.forEach((s) => l.push({ b: C.langName(s.lang), d: s.n, on: x.sub === s, fn: () => { x.touched = true; useSub(s); } }));
    return l;
  }, top);
}
function audioPanel() {
  const x = X;
  panel('Dźwięk', (sub) => {
    const l = [];
    if (x.hls && x.hls.audioTracks.length) x.hls.audioTracks.forEach((t, i) => l.push({ b: C.langName(t.lang), d: t.name, on: x.hls.audioTrack === i, fn: () => { x.hls.audioTrack = i; } }));
    else tracks('audioTracks').forEach((q, k) => l.push({ b: C.langName(q.lang), d: q.label, on: q.on, fn: () => pickAudio(k) }));
    if (cfg.server && x.url && !x.trans) l.push({ b: 'Napraw dźwięk', d: 'Gdy film nie ma dźwięku. Komputer zamieni sam dźwięk, obraz zostanie bez zmian', fn: () => {
      if (layers.length) layers[layers.length - 1].close(); repairAudio();
    } });
    sub.textContent = l.length ? '' : 'Telewizor nie udostępnia ścieżek dźwiękowych tego pliku.';
    return l;
  });
}
addEventListener('visibilitychange', () => { if (X && document.hidden) { save(); X.v.pause(); } });
addEventListener('pagehide', () => { if (X) save(); });
void T;
