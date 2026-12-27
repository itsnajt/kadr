import { h, clear, clamp, T, $, cfg, db, hms, hist, later, subs, many, ago } from './core.js';
import { Btns, layers, dialog } from './ui.js';

// Oficjalny odtwarzacz YouTube w ramce. Nic na niego nie nakladamy: gdy pokazuja sie przyciski, film sie zmniejsza.
let X = null, yt = null, ready = null, nav = {};
export const playing = () => !!X;
export const hooks = (o) => { nav = o; };
const S = () => { try { return yt.getPlayerState(); } catch (e) { return -1; } };
const num = (f) => { try { return +yt[f]() || 0; } catch (e) { return 0; } };

function load() { // pobierany dopiero przy pierwszym filmie
  if (ready) return ready;
  ready = new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('Odtwarzacz YouTube się nie wczytał.')), 20000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(t); ok(); };
    const s = h('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { clearTimeout(t); no(new Error('Nie mogę połączyć się z YouTube.')); }; document.head.appendChild(s);
  });
  ready.catch(() => { ready = null; });
  return ready;
}
const VARS = () => ({ autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, fs: 0, iv_load_policy: 3, hl: 'pl', cc_lang_pref: 'pl', cc_load_policy: cfg.cc ? 1 : 0, origin: location.origin });

export function play(it, list) {
  const old = hist.get(it.id), at = old && old.pos > 15 && old.pos < (it.dur || old.dur) * 0.95 ? old.pos : 0;
  if (!X) build();
  const x = X; x.it = it; x.list = list || []; x.err = false; x.started = false; x.seek = null;
  x.h.textContent = it.name; x.sub(); x.note = '';
  btns(); show(6000);
  load().then(() => {
    if (X !== x) return;
    if (yt && x.up) { yt.loadVideoById({ videoId: it.id, startSeconds: at }); return; }
    if (yt) return;
    x.up = false;
    yt = new window.YT.Player(x.slot, { width: '100%', height: '100%', videoId: it.id, playerVars: Object.assign(VARS(), at ? { start: Math.floor(at) } : {}),
      events: { onReady: () => { if (X !== x) return; x.up = true; if (x.it.id !== it.id) yt.loadVideoById({ videoId: x.it.id }); else yt.playVideo(); }, onStateChange: (e) => state(e.data), onError: (e) => fail(e.data) } });
  }).catch((e) => { if (X === x) fail(0, e.message); });
}
function build() {
  const p = $('player'), x = X = {}; clear(p); yt = null;
  x.slot = h('div'); x.bar = h('div', 'bar', x.buf = h('s'), x.fil = h('i'), x.knob = h('b'));
  x.bs = new Btns([], 'chips', 142);
  const ui = h('div', 'pui', x.h = h('h2', 'cut'), x.ps = h('div', 'ps cut'), x.bar, h('div', 'tm', x.t1 = h('span'), x.t2 = h('span')), x.bs.el);
  p.appendChild(h('div', '', h('div'))); p.firstChild.id = 'yt'; clear(p.firstChild); p.firstChild.appendChild(x.slot); p.appendChild(ui);
  x.sub = () => { x.ps.textContent = x.note || [x.it.ch, x.it.views && many(x.it.views) + ' wyświetleń', ago(x.it.at)].filter(Boolean).join(' · '); };
  x.zone = 1; x.iv = setInterval(tick, 500); x.sv = setInterval(save, 8000);
  x.bar.addEventListener('click', (e) => { const r = x.bar.getBoundingClientRect(); go((e.clientX - r.left) / r.width * num('getDuration')); });
  p.style.display = 'block'; $('view').style.visibility = 'hidden';
}
const say = (m) => { const x = X; if (!x) return; x.note = m; x.sub(); show(5000); clearTimeout(x.nt); x.nt = setTimeout(() => { if (X === x) { x.note = ''; x.sub(); } }, 5000); };
function show(ms) {
  const x = X; $('player').className = 'ui'; x.on = true; paint(); clearTimeout(x.hide);
  x.hide = setTimeout(() => { if (X === x && S() === 1 && !layers.length && x.seek == null) { x.on = false; $('player').className = ''; } else if (X === x) show(3000); }, ms || 5000);
}
function paint() { const x = X; x.bar.className = 'bar' + (x.zone === 0 ? ' f' : ''); x.bs.focus(x.zone === 1); }
function btns(i) {
  const x = X, it = x.it, ch = { cid: it.cid, name: it.ch }, nx = after();
  x.bs.set([
    { t: S() === 2 ? 'Odtwórz' : 'Pauza', ic: S() === 2 ? 'play' : 'pause', fn: toggle },
    nx && { t: 'Następny', ic: 'next', fn: () => play(nx, x.list) },
    it.cid && { t: subs.has(ch) ? 'Obserwujesz' : 'Obserwuj', ic: subs.has(ch) ? 'check' : 'plus', fn: () => { nav.follow(ch, (on) => { say(on ? 'Obserwujesz kanał ' + it.ch : 'Nie obserwujesz już kanału ' + it.ch); btns(); }); } },
    { t: later.has(it) ? 'Zapisany' : 'Na później', ic: 'list', fn: () => { say(later.flip(it) ? 'Zapisano na później' : 'Usunięto z zapisanych'); btns(); } },
    it.cid && { t: 'Kanał', ic: 'user', fn: () => { stop(); nav.channel(ch); } },
    { t: 'Tempo ' + String(cfg.rate).replace('.', ',') + '×', fn: () => { const l = [1, 1.25, 1.5, 1.75, 2, 0.75]; cfg.rate = l[(l.indexOf(cfg.rate) + 1) % l.length]; db.set('cfg', cfg); rate(); btns(); show(); } },
    { t: 'Od początku', ic: 'restart', fn: () => go(0) },
    { t: 'Przyciski YouTube’a', ic: 'out', fn: handOver },
  ], i);
}
const rate = () => { try { yt.setPlaybackRate(cfg.rate); } catch (e) { /* na zywo sie nie da */ } };
const after = () => { const x = X, i = x.list.map((v) => v.id).indexOf(x.it.id); return i >= 0 ? x.list.slice(i + 1).filter((v) => v.id)[0] : null; };
function toggle() { if (S() === 1 || S() === 3) yt.pauseVideo(); else if (yt && yt.playVideo) yt.playVideo(); show(); }
// Reklam nie da sie obsluzyc z zewnatrz: na chwile oddajemy pilota ramce, np. zeby pominac reklame
function handOver() {
  const x = X, f = $('yt').getElementsByTagName('iframe')[0]; if (!f) return;
  x.hand = Date.now() + 10000; say('Przez 10 sekund pilot steruje samym odtwarzaczem YouTube.'); f.focus();
  setTimeout(() => { if (X === x) { x.hand = 0; window.focus(); f.blur(); say('Pilot wrócił do przycisków poniżej.'); } }, 10000);
}
function state(s) {
  const x = X; if (!x) return;
  if (s === 1) { if (!x.started) { x.started = true; if (x.it.name === 'Film z linku') { try { const d = yt.getVideoData(); if (d.title) { x.it.name = x.h.textContent = d.title; x.it.ch = d.author || ''; x.sub(); } } catch (e) { /* zostaje nazwa zastepcza */ } } rate(); hist.put(Object.assign({}, x.it, { pos: 0, seen: Date.now(), t0: 1 })); save(); show(3500); } }
  btns(); if (s === 2) show();
  if (s === 0) { save(true); const n = after(); if (cfg.autoNext && n) play(n, x.list); else { x.zone = 1; say(n ? 'Koniec. Wybierz „Następny” albo wróć.' : 'Koniec filmu.'); } }
}
function fail(c, m) {
  const x = X; if (!x || x.err) return; x.err = true; const n = after();
  dialog('Nie mogę tego odtworzyć', m || (c === 101 || c === 150 ? 'YouTube nie zgadza się odtworzyć tego filmu tutaj. Zwykle autor wyłączył oglądanie poza YouTube. Jeśli dzieje się tak przy każdym filmie, YouTube blokuje to połączenie, np. przez VPN.' : c === 100 ? 'Film usunięto albo jest prywatny.' : c === 153 ? 'YouTube nie rozpoznał tej strony. Otwórz Tubę przez GitHub Pages.' : 'Odtwarzacz YouTube zgłosił błąd ' + c + '. Ten telewizor może mieć zbyt starą przeglądarkę.'),
    [n && { t: 'Następny film', ic: 'next', fn: () => play(n, x.list) }, { t: 'Wróć', ic: 'back', fn: stop }].filter(Boolean)).onclose = () => { if (X === x && x.err) setTimeout(() => { if (X === x && x.err) stop(); }); };
}
function tick() {
  const x = X; if (!x) return;
  if (document.activeElement && document.activeElement.tagName === 'IFRAME' && !(x.hand > Date.now())) { document.activeElement.blur(); window.focus(); }
  if (!x.on) return;
  const d = num('getDuration'), t = x.seek != null ? x.seek : num('getCurrentTime');
  x.t1.textContent = hms(t); x.t2.textContent = x.it.live === 'live' ? 'Na żywo' : hms(d);
  const p = d ? clamp(t / d, 0, 1) : 0; x.fil.style.transform = `scaleX(${p})`; x.buf.style.transform = `scaleX(${num('getVideoLoadedFraction')})`; x.knob.style.transform = `translate3d(${p * 100}%,0,0)`;
}
function save(end) {
  const x = X, e = x && hist.get(x.it.id); if (!e || !x.started) return;
  const d = num('getDuration'), t = end === true ? d : num('getCurrentTime'); if (!d) return;
  hist.put(Object.assign(e, { pos: t, dur: Math.round(d), seen: Date.now() }));
}
function go(t) { const x = X; yt.seekTo(clamp(t, 0, Math.max(0, num('getDuration') - 1)), true); x.seek = null; show(); tick(); }
function jump(d, rep) {
  const x = X, len = num('getDuration'); if (!len) return;
  x.n = rep ? (x.n || 0) + 1 : 0; const st = d * (x.n > 25 ? 60 : x.n > 10 ? 30 : 10);
  x.seek = clamp((x.seek != null ? x.seek : num('getCurrentTime')) + st, 0, len - 1); show(); tick();
  clearTimeout(x.sk); x.sk = setTimeout(() => { if (X === x && x.seek != null) go(x.seek); }, 500);
}
export function playerKey(k, rep) {
  const x = X;
  if (k === 'back') { if (x.on && S() === 1 && x.started) { clearTimeout(x.hide); x.on = false; $('player').className = ''; return; } return stop(); }
  if (k === 'stop') return stop();
  if (k === 'pp' || k === 'play' && S() !== 1 || k === 'pause' && S() === 1) return toggle();
  if (k === 'nx') { const n = after(); if (n) play(n, x.list); return; }
  if (k === 'ff' || k === 'rw') return jump(k === 'ff' ? 1 : -1, rep);
  if (!x.on) { if (k === 'left' || k === 'right') { x.zone = 0; return jump(k === 'right' ? 1 : -1, rep); } if (k === 'ok') { x.zone = 1; x.bs.i = 0; x.bs.paint(); return toggle(); } x.zone = 1; return show(); }
  if (k === 'up') x.zone = 0; else if (k === 'down') x.zone = 1;
  else if (x.zone === 0) { if (k === 'ok') { if (x.seek != null) { clearTimeout(x.sk); go(x.seek); } else toggle(); } else if (k === 'left' || k === 'right') jump(k === 'right' ? 1 : -1, rep); } else x.bs.key(k);
  if (X) show();
}
export function stop() {
  const x = X; if (!x) return; save(); X = null;
  [x.iv, x.sv].forEach(clearInterval); [x.hide, x.nt, x.sk].forEach(clearTimeout);
  try { if (yt) yt.destroy(); } catch (e) { /* ramka juz zniknela */ }
  yt = null; const p = $('player'); clear(p); p.className = ''; p.style.display = 'none'; $('view').style.visibility = ''; window.focus();
  if (nav.back) nav.back();
}
