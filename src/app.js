import * as C from './core.js';
import { Virt, Btns, Keys, Screen, shelf, cardFill, pic, setPic, backdrop, freeBackdrop, layers, layer, dialog, ask, rawType, applyLook, TV } from './ui.js';
import { scan, ipOf } from './find.js';
import { play, playerKey, playing, remoteState, remoteCmd } from './player.js';
const { $, h, ic, clear, T, cfg, db, prog, mine, hms, toast } = C;

// ---------- nawigacja ----------
let root = null, stack = [], railOn = false, railI = 0;
const top = () => stack[stack.length - 1] || root;
const NAV = [['home', 'Start', Home], ['find', 'Szukaj', Search], ['film', 'Filmy', () => Browse('movie')], ['tv', 'Seriale', () => Browse('series')], ['star', 'Anime', () => Browse('anime')], ['list', 'Moja lista', Mine], ['set', 'Ustawienia', Settings], ['user', 'Profil', null], ['yt', 'YouTube', null, openYT], ['tw', 'Twitch', null, openTw], ['sp', 'Spotify', null, openSp]];
// Telewizor to wszystko, co nie jest wyraznie komputerem ani telefonem: VIDAA roznie sie przedstawia
const onTV = TV || Object.keys(window).some((k) => /^(Hisense_|vidaa)/i.test(k)) || !/Windows|Macintosh|CrOS|iPhone|iPad|Android|x86_64|i686/i.test(navigator.userAgent);
const onPhone = !onTV && /iPhone|iPad|Android/i.test(navigator.userAgent);
function openYT() {
  if (onPhone) { window.open('https://www.youtube.com/', '_blank'); return; }
  if (!onTV) { // przegladarka na komputerze nie wpuszcza wersji z telewizora na youtube.com, robi to osobny program
    dialog('YouTube', 'YouTube z telewizora, bez reklam, działa na komputerze w osobnym programie na Windows. Wypakuj go i uruchom „YouTube TV lekki”. W samej przeglądarce otworzy się zwykły YouTube.', [{ t: 'Zwykły YouTube', ic: 'play', fn: () => window.open('https://www.youtube.com/', '_blank') }, { t: 'Pobierz program', fn: () => { location.href = 'https://itsnajt.github.io/kadr/youtube-tv-lekki.zip'; } }, { t: 'Anuluj' }]);
    return;
  }
  toast('Otwieram YouTube…'); location.href = 'https://itsnajt.github.io/kadr/yt/index.html?back=' + encodeURIComponent(location.href.split(/[?#]/)[0]);
}
function openTw() {
  if (onPhone) { window.open('https://www.twitch.tv/', '_blank'); return; }
  toast('Otwieram Twitcha…'); location.href = 'https://itsnajt.github.io/kadr/twitch/index.html?back=' + encodeURIComponent(location.href.split(/[?#]/)[0]);
}
function openSp() { toast('Otwieram Spotify…'); location.href = 'https://itsnajt.github.io/kadr/spotify/index.html?back=' + encodeURIComponent(location.href.split(/[?#]/)[0]); }
const kept = {};
let navEls = [], curNav = 0;
function buildRail() {
  const r = $('rail'), n = h('nav');
  r.appendChild(h('div', 'logo', $('splash').firstChild.cloneNode(true)));
  navEls = NAV.map((x, i) => { const a = h('a', '', h('span', '', x[1]), ic(x[0])); a.addEventListener('click', () => { railI = i; openNav(i); }); n.appendChild(a); return a; });
  r.appendChild(n);
  r.addEventListener('mouseenter', () => { if (mouse) rail(true); });
  r.addEventListener('mouseleave', () => { if (railOn) rail(false); });
}
function paintRail() { navEls[7].firstChild.textContent = C.P.cur.name; navEls.forEach((a, i) => { a.className = (i === curNav ? 'cur ' : '') + (railOn && i === railI ? 'f' : ''); }); }
function rail(on) { railOn = on; if (on) railI = curNav; $('rail').className = on ? 'on' : ''; paintRail(); if (top()) top().focus(!on); }
function openNav(i, quiet) {
  if (NAV[i][3]) { if (railOn) rail(false); NAV[i][3](); return; }
  if (!NAV[i][2]) { if (railOn) rail(false); picker(); return; }
  while (stack.length) drop();
  if (root) { root.hide(); if (!root.keep) { $('view').removeChild(root.el); delete kept[curNav]; } }
  curNav = i;
  root = kept[i];
  if (!root) { root = NAV[i][2](); kept[i] = root; claim(root); $('view').appendChild(root.el); }
  root.show(); if (root.enter) root.enter();
  railOn = false; $('rail').className = ''; paintRail(); chrome(); root.focus(!quiet);
}
function claim(s) { s.claim = () => { if (railOn) rail(false); }; }
function chrome() { $('rail').style.display = stack.length ? 'none' : ''; $('clock').style.display = stack.length ? 'none' : ''; }
function push(s) { top().hide(); top().focus(false); stack.push(s); claim(s); $('view').appendChild(s.el); chrome(); if (s.enter) s.enter(); s.focus(true); }
function drop() { const s = stack.pop(); if (s.leave) s.leave(); $('view').removeChild(s.el); }
function pop() { drop(); const s = top(); s.show(); chrome(); if (s.enter) s.enter(); s.focus(true); }
function back() {
  if (layers.length) return layers[layers.length - 1].back();
  if (stack.length) return pop();
  if (railOn) { if (curNav) return openNav(0); return exitAsk(); }
  rail(true);
}
function exitAsk() {
  dialog('Zamknąć Kadr?', '', [{ t: 'Zostań' }, { t: 'Zamknij', fn: exit }]);
}
function exit() {
  for (const n of ['Hisense_Exit', 'Hisense_CloseApp']) try { if (typeof window[n] === 'function') return window[n](); } catch (e) { /* dalej */ }
  window.close();
}

// ---------- start ----------
function heroBox() {
  const im = pic(), t = h('div', 'wide cl2'), m = h('div', 'm'), p = h('p', 'cl3'), el = h('div', 'hero', im, t, m, p);
  im.onload = () => { im.style.opacity = 1; im.style.display = ''; t.style.display = 'none'; };
  im.onerror = () => { im.style.display = 'none'; t.style.display = ''; };
  return { el, m, p, set(it, extra) {
    t.textContent = it.name; t.style.display = ''; im.style.display = 'none'; im._u = 0;
    setPic(im, it.logo); if (it.logo && im.complete && im.naturalWidth) im.onload();
    clear(m);
    if (it.pl && it.logo) it.logo = '';
    if (it.rate) { m.appendChild(h('b', '', '★ ' + it.rate)); m.appendChild(document.createTextNode('   ')); }
    m.appendChild(document.createTextNode([it.rel, it.rt, (it.gen || []).map(genre).join(', '), extra].filter(Boolean).join('  ·  ')));
    p.textContent = it.desc || '';
  } };
}
const YEAR = new Date().getFullYear();
const ROWS = [
  ['Popularne filmy', { base: C.CINE, type: 'movie', id: 'top' }], ['Popularne seriale', { base: C.CINE, type: 'series', id: 'top' }],
  ['Nowe filmy', { base: C.CINE, type: 'movie', id: 'year', ex: { genre: YEAR } }], ['Popularne anime', { base: C.KITSU, type: 'anime', id: 'kitsu-anime-popular' }],
  ['Najwyżej oceniane filmy', { base: C.CINE, type: 'movie', id: 'imdbRating' }], ['Najwyżej oceniane seriale', { base: C.CINE, type: 'series', id: 'imdbRating' }],
];
function userCats() {
  const o = [];
  C.addons().forEach((a) => { if (!a.sys) a.catalogs.forEach((c) => { if (!c.extra.some((x) => x.isRequired) && !(c.extraRequired || []).length) o.push([(c.name || a.name) + ' · ' + a.name, { base: a.url, type: c.type, id: c.id }]); }); });
  return o.slice(0, 14);
}
// wiersze zalezne od rodzaju profilu; load/stream zastepuja zwykly katalog
const own = (t, type, f) => [t, { key: 'pl' + t, load: () => C.polish(type, f) }];
const subbed = (t, type, n) => [t, { key: 'sub' + type, stream: (cb) => C.subbed(type, n, cb) }];
const kids = (t, type, g, id) => [t, { base: C.CINE, type, id: id || 'top', ex: { genre: g } }];
function homeRows() {
  const k = C.P.cur.kind;
  if (k === 'pl') return [own('Polskie seriale', 'series'), subbed('Zagraniczne seriale z polskimi napisami', 'series', 60), own('Nowsze polskie seriale', 'series', (y) => y >= 2012), own('Klasyka polskich seriali', 'series', (y) => y < 1990), own('Polskie filmy', 'movie'), subbed('Filmy z polskimi napisami', 'movie', 40), own('Klasyka polskiego kina', 'movie', (y) => y < 1990)];
  if (k === 'kids') return [kids('Filmy animowane', 'movie', 'Animation'), kids('Seriale animowane', 'series', 'Animation'), kids('Filmy familijne', 'movie', 'Family'), kids('Seriale familijne', 'series', 'Family'), kids('Najwyżej oceniane animacje', 'movie', 'Animation', 'imdbRating')];
  return ROWS;
}
const fetchRow = (c, ex) => (c.load ? c.load() : C.catalog(c, ex));
const contItems = () => prog.list().slice(0, 20).map((p) => Object.assign({}, p.it, { p: p.dur ? Math.min(1, p.pos / p.dur) : 0, tag: p.s ? `S${p.s} O${p.e}` : p.e ? 'O' + p.e : '' }));
function Home() {
  const s = new Screen(), hero = heroBox(), inn = h('div', 'in');
  s.keep = true;
  s.el.appendChild(hero.el); s.el.appendChild(h('div', 'rows', inn));
  let rows = [], sig = null, ht, mt, streams = [];
  // polska lista nie ma opisow, dociagamy je dopiero dla zaznaczonego tytulu
  const fillDesc = (it) => C.meta(it).then((m) => { const f = C.slim(m, it.type); ['desc', 'rate', 'rt'].forEach((k) => { it[k] = f[k]; }); it.gen = f.gen; const c = s.cur; if (top() === s && c && c.items[c.i] === it) hero.set(it); }, () => { it.desc = ' '; });
  const sel = (it) => { if (!it || top() !== s) return; clearTimeout(ht); ht = setTimeout(() => { hero.set(it); }, 90); backdrop(it.bg, 'on'); if (it.pl && !it.desc) { clearTimeout(mt); mt = setTimeout(() => fillDesc(it), 500); } };
  const make = (title) => { const v = shelf({ title, ok: (it) => push(Detail(it)), onsel: sel }); v.live = false; v.box.style.display = 'none'; v.box.className = 'row'; inn.appendChild(v.box); return v; };
  const layout = () => {
    const act = s.z.indexOf(s.cur);
    s.z.forEach((r, k) => { r.box.style.transform = T(0, k * 42.5); r.box.className = 'row' + (k === act ? ' act' : k < act ? ' up' : ''); r.show(k >= act && k <= act + 1 || k === act - 1); });
    inn.style.transform = T(0, -act * 42.5);
  };
  s.onzone = layout;
  const base = s.key.bind(s); s.key = (k) => { s.used = true; return base(k); };
  const sync = () => {
    const c = s.cur, z = rows.filter((r) => !r.empty), i = z.indexOf(c);
    rows.forEach((r) => { if (r.empty) r.show(false); });
    s.zones(z, i < 0 || !s.used ? 0 : i); layout();
    if (z.length) s.focus(!railOn && top() === s && !layers.length); 
    if (z.length) $('splash').style.display = 'none';
  };
  const build = () => {
    clear(inn); s.zones([], 0);
    const cont = make('Oglądaj dalej'), my = make('Moja lista'), cache = db.get(C.P.key('home'), {});
    streams.forEach((x) => x.stop()); streams = [];
    rows = [cont, my]; s.cont = cont; s.my = my;
    const kind = C.P.cur.kind, defs = homeRows().concat(kind === 'std' ? userCats() : []), store = {};
    let left = defs.length, fail = 0;
    defs.forEach(([t, c]) => {
      const r = make(t), key = c.key || c.base + c.type + c.id + (c.ex ? c.ex.genre : ''); rows.push(r);
      let page = 0, busy = false, end = false;
      if (cache[key]) r.set(cache[key]);
      r.more = () => {
        if (busy || end || !r.items.length || !page) return; busy = true;
        fetchRow(c, { skip: r.items.length }).then((a) => { const ids = {}; r.items.forEach((x) => { ids[x.id] = 1; }); a = a.filter((x) => !ids[x.id]); busy = false; if (!a.length || r.items.length > 300) end = true; else r.set(r.items.concat(a)); }, () => { end = true; });
      };
      if (c.base !== C.CINE && c.base !== C.KITSU || c.id === 'year') end = true;
      const put = (a) => {
        page = 1; const cur = r.items[r.i];
        let i = r.i; if (cur) { const j = a.findIndex((x) => x.id === cur.id); if (j >= 0) i = j; }
        r.set(a, i); store[key] = a.slice(0, 24); sync();
      };
      let job;
      if (c.stream) { const x = c.stream((a) => { if (a.length) put(a); }); streams.push(x); job = x.done; } else job = fetchRow(c).then(put);
      job.then(() => {}, () => { fail++; if (cache[key]) store[key] = cache[key]; }).then(() => {
        if (--left) return;
        db.set(C.P.key('home'), store);
        $('splash').style.display = 'none';
        if (fail === defs.length && !s.z.length) dialog('Brak połączenia', 'Nie udało się pobrać katalogu. Sprawdź internet w telewizorze. Jeśli przed chwilą zmieniałeś DNS do instalacji, ustaw go z powrotem na automatyczny.', [{ t: 'Spróbuj ponownie', fn: build }, { t: 'Zamknij okno' }]);
      });
    });
    s.fresh(); sync();
  };
  s.fresh = () => { s.cont.set(contItems()); s.my.set(mine.all); };
  s.enter = () => {
    const n = cfg.addons.join();
    if (n !== sig) { sig = n; build(); return; }
    const c = s.cur; s.fresh(); sync(); if (c && !c.empty && c.items[c.i]) backdrop(c.items[c.i].bg, 'on');
  };
  return s;
}

// ---------- przegladanie ----------
const G = { Action: 'Akcja', Adventure: 'Przygodowe', Animation: 'Animacja', Biography: 'Biograficzne', Comedy: 'Komedia', Crime: 'Kryminał', Documentary: 'Dokument', Drama: 'Dramat', Family: 'Familijne', Fantasy: 'Fantasy', History: 'Historyczne', Horror: 'Horror', Mystery: 'Tajemnica', Romance: 'Romans', 'Sci-Fi': 'Sci-Fi', Sport: 'Sport', Sports: 'Sport', Thriller: 'Thriller', War: 'Wojenne', Western: 'Western', 'Slice of Life': 'Okruchy życia', Supernatural: 'Nadprzyrodzone', Psychological: 'Psychologiczne', Mecha: 'Mecha', Music: 'Muzyczne', 'Reality-TV': 'Reality', 'Talk-Show': 'Talk-show', 'Game-Show': 'Teleturniej' };
function genre(g) { return G[g] || g; }
const GL = { movie: ['Action', 'Comedy', 'Drama', 'Thriller', 'Sci-Fi', 'Horror', 'Animation', 'Crime', 'Family', 'Fantasy', 'Adventure', 'Mystery', 'Romance', 'War', 'History', 'Documentary', 'Western', 'Sport'], anime: ['Action', 'Adventure', 'Comedy', 'Drama', 'Sci-Fi', 'Fantasy', 'Mystery', 'Romance', 'Slice of Life', 'Supernatural', 'Psychological', 'Thriller', 'Horror', 'Mecha', 'Sports', 'Music'] };
GL.series = GL.movie;
const gridOpt = (o) => Object.assign({ axis: 'y', cols: 7, w: 24.6, h: 36, iw: 22, ih: 33, vis: 2.45, lead: 1, make: cardMake, fill: cardFill, ok: (it) => push(Detail(it)) }, o);
import { cardMake } from './ui.js';
function clip(v, x, y, w) { const c = h('div', 'clip', v.el); c.style.left = x - 1.4 + 'rem'; c.style.top = y - 1.4 + 'rem'; c.style.width = w + 2.8 + 'rem'; c.style.bottom = 0; c.style.padding = '1.4rem'; return c; }
function Browse(type) {
  const s = new Screen(), msg = h('div', 'msg'), anime = type === 'anime';
  const base = anime ? C.KITSU : C.CINE, name = { movie: 'Filmy', series: 'Seriale', anime: 'Anime' }[type];
  let tok = 0, end = false, busy = false, g = '', id = anime ? 'kitsu-anime-popular' : 'top';
  const grid = new Virt(gridOpt({ more: () => load() }));
  const load = (reset) => {
    if (reset) { tok++; end = busy = false; grid.set([], 0); msg.textContent = 'Wczytuję…'; if (live) { live.stop(); live = null; } if (id === 'pl' || id === 'sub') { special(); return; } }
    if (busy || end) return; busy = true;
    const my = tok;
    C.catalog({ base, type, id }, { genre: g, skip: grid.items.length || '' }).then((a) => {
      if (my !== tok) return; busy = false;
      const ids = {}; grid.items.forEach((x) => { ids[x.id] = 1; });
      a = a.filter((x) => !ids[x.id]);
      if (!a.length) end = true; else grid.set(grid.items.concat(a));
      msg.textContent = grid.items.length ? '' : 'Pusto w tej kategorii.';
    }, (e) => { if (my !== tok) return; busy = false; end = true; if (!grid.items.length) msg.textContent = 'Nie udało się wczytać katalogu: ' + e.message; });
  };
  const kind = C.P.cur.kind, extra = anime ? [] : [['pl', 'Polskie'], ['sub', 'Z polskimi napisami']];
  let live = null;
  const special = () => {
    const my = tok; end = true;
    const put = (a, done) => { if (my !== tok) return; grid.set(a); msg.textContent = a.length ? '' : done ? 'Nic nie znalazłem.' : 'Sprawdzam, które mają polskie napisy…'; };
    const fail = () => { if (my === tok) msg.textContent = 'Nie udało się wczytać listy.'; };
    if (id === 'pl') C.polish(type).then((a) => put(a, true), fail); else { live = C.subbed(type, 100, (a) => put(a, false)); live.done.then(() => { if (my === tok && !grid.items.length) msg.textContent = 'Nic nie znalazłem.'; }, fail); }
  };
  let sorts = anime ? [['kitsu-anime-popular', 'Popularne'], ['kitsu-anime-airing', 'Emitowane'], ['kitsu-anime-rating', 'Najlepsze']] : [['top', 'Popularne'], ['imdbRating', 'Najwyżej oceniane']];
  sorts = kind === 'pl' ? extra.concat(sorts) : sorts.concat(extra); if (kind === 'kids' && !anime) g = 'Animation'; else id = sorts[0][0];
  const base0 = anime ? 'kitsu-anime-popular' : 'top';
  const chips = new Btns(sorts.map(([k, t], i) => ({ t, s: !i && !g, fn: () => { id = k; g = ''; chips.mark(i); load(true); } }))
    .concat(GL[type].map((k, i) => ({ t: genre(k), s: k === g, fn: () => { id = base0; g = k; chips.mark(sorts.length + i); load(true); } }))), 'chips');
  const tp = h('div', 'top', chips.el); msg.style.top = '24rem';
  s.el.appendChild(h('div', 'pg', h('h1', 'wide', name), tp, clip(grid, 0, 20.4, 172), msg));
  s.zones([chips, grid], 0);
  s.enter = () => backdrop('');
  s.keep = true;
  load(true);
  return s;
}
function Mine() {
  const s = new Screen(), msg = h('div', 'msg', 'Lista jest pusta. Otwórz film lub serial i wybierz „Do listy”.');
  const grid = new Virt(gridOpt({ vis: 2.7 }));
  s.el.appendChild(h('div', 'pg', h('h1', 'wide', 'Moja lista'), clip(grid, 0, 13, 172), msg)); msg.style.top = '13rem';
  s.zones([grid]);
  s.enter = () => { backdrop(''); grid.set(mine.all); msg.style.display = mine.all.length ? 'none' : ''; };
  return s;
}
function qrBox(t, d) {
  const im = new Image(); im.alt = 'Kod QR do pilota w telefonie'; im.style.cssText = 'width:30rem;height:30rem;display:block;border-radius:1rem';
  const b = h('b', '', t), p = h('div', 'dim', d), a = h('div'), tx = h('div', '', b, p, a);
  a.style.cssText = 'margin-top:2rem;font-size:2.2rem;word-break:break-all;white-space:pre-line';
  im.onerror = () => { im.style.display = 'none'; b.textContent = 'Pilot wymaga nowszego programu'; p.textContent = 'Na komputerze działa stara wersja Kadr.bat. Pobierz nową z github.com/itsnajt/kadr, folder komputer.'; };
  const fresh = () => { if (!C.viaPC()) return; im.src = '/r/qr.svg?' + Date.now(); C.getText('/r/url', 5000).then((u) => { a.textContent = 'Albo wpisz w telefonie:\n' + u.replace('http://', ''); }, () => {}); };
  fresh(); b.style.fontSize = '3.2rem'; tx.style.cssText = 'margin-left:4rem;width:48rem';
  const o = h('div', '', im, tx); o.style.cssText = 'display:flex;align-items:center'; const w = h('div', '', o); w.fresh = fresh; return w;
}
function phone() {
  if (!C.viaPC()) { dialog('Telefon jako pilot', 'Działa, gdy Kadr jest otwarty przez komputer. Włącz na nim Kadr.bat i połącz telewizor.', [C.pcBase() ? { t: 'Przejdź na komputer', fn: () => C.hop() } : { t: 'Połącz z komputerem', fn: () => askPC(() => { if (C.pcBase()) C.hop(); }) }, { t: 'Zamknij' }]); return; }
  const q = qrBox('Zeskanuj aparatem telefonu', 'Otworzy się pilot z klawiaturą. Telefon musi być w tym samym Wi-Fi co komputer.'); q.style.marginBottom = '4rem';
  dialog('Telefon jako pilot', '', [{ t: 'Gotowe' }], q);
}
function Search() {
  const s = new Screen(), val = h('span'), q = h('div', 'sq', val, h('i')), msg = h('div', 'msg'); let t, tok = 0;
  const grid = new Virt(gridOpt({ cols: 5, vis: 2.7, w: 24 }));
  const recent = db.get(C.P.key('find'), []);
  const hint = 'Wpisz tytuł. Wyniki pojawią się same.';
  const run = (v) => {
    v = v.trim(); const my = ++tok;
    if (v.length < 2) { grid.set([], 0); msg.textContent = hint; return; }
    msg.textContent = grid.items.length ? '' : 'Szukam…';
    const srcs = [{ base: C.CINE, type: 'movie', id: 'top' }, { base: C.CINE, type: 'series', id: 'top' }, { base: C.KITSU, type: 'anime', id: 'kitsu-anime-list' }];
    C.addons().forEach((a) => { if (!a.sys) a.catalogs.forEach((c) => { if (c.extra.some((x) => x.name === 'search')) srcs.push({ base: a.url, type: c.type, id: c.id }); }); });
    const res = []; let left = srcs.length, polish = [];
    const pv = C.plain(v);
    Promise.all([C.polish('series'), C.polish('movie')]).then((a) => { polish = a[0].concat(a[1]).filter((x) => C.plain(x.name).indexOf(pv) >= 0); }, () => {});
    srcs.forEach((c, i) => C.catalog(c, { search: v }).catch(() => []).then((a) => {
      if (my !== tok) return; res[i] = a; left--;
      const out = [], seen = {}, l = v.toLowerCase();
      polish.forEach((x) => { seen[x.id] = 1; out.push(x); });
      for (let k = 0; k < 30; k++) for (let j = 0; j < srcs.length; j++) { const it = res[j] && res[j][k]; if (it && !seen[it.id]) { seen[it.id] = 1; out.push(it); } }
      const hit = (x) => { const n = x.pl ? C.plain(x.name) : x.name.toLowerCase(), l = x.pl ? pv : v.toLowerCase(); return n === l ? 0 : n.indexOf(l) === 0 ? 1 : n.indexOf(l) > 0 ? 2 : 3; };
      out.forEach((x, k) => { x._k = hit(x) * 1000 + k; });
      out.sort((x, y) => x._k - y._k);
      const keepI = s.cur === grid ? grid.i : 0;
      if (out.length || !left) grid.set(out, keepI);
      msg.textContent = out.length ? '' : left ? 'Szukam…' : `Nic nie pasuje do „${v}”.`;
    }));
  };
  const kb = new Keys({ change: (v) => { val.textContent = v; clearTimeout(t); t = setTimeout(() => run(v), 450); } });
  const ok = grid.ok; grid.ok = (it) => { const v = kb.v.trim(), r = db.get(C.P.key('find'), []).filter((x) => x !== v); if (v) db.set(C.P.key('find'), [v].concat(r).slice(0, 5)); ok(it); };
  const sugg = new Virt({ axis: 'y', w: 50, h: 5.2, iw: 49.2, ih: 4.6, vis: 3, make: () => h('div', 'cut dim'), fill: (e, x) => { e.style.width = '49rem'; e.style.padding = '.5rem 1.4rem'; e.textContent = x; }, ok: (x) => { kb.v = x; kb.o.change(x); } });
  sugg.set(recent);
  const side = h('div', '', kb.el, sugg.el); kb.el.style.marginBottom = '1.6rem';
  side.style.cssText = 'position:absolute;left:0;top:22rem;width:50rem';
  const c = clip(grid, 56, 12, 118); msg.style.left = '56rem'; msg.style.top = '13rem'; msg.textContent = hint;
  s.el.appendChild(h('div', 'pg', h('h1', 'wide', 'Szukaj'), q, side, c, msg));
  s.zones([kb, sugg, grid], 0);
  const base = s.key.bind(s);
  s.key = (k) => { // klawiatura po lewej, wyniki po prawej
    const g = s.cur === grid;
    if (g) { if (grid.key(k)) return true; if (k === 'left') return s.at(0); return k !== 'left'; }
    if (s.cur.key(k)) return true;
    if (k === 'right') return grid.empty || s.at(2);
    if (k === 'left') return false;
    if (s.cur === kb && k === 'down') return sugg.empty || s.at(1);
    if (s.cur === sugg && k === 'up') return s.at(0);
    return k === 'down' || k === 'up' ? true : base(k);
  };
  s.raw = (e) => rawType(e, kb); s.kb = kb;
  s.results = () => { if (!grid.empty) s.at(2); };
  const qr = qrBox('Pisz na telefonie', 'Zeskanuj kod aparatem. Telefon musi być w tym samym Wi-Fi.');
  qr.style.cssText = 'position:absolute;left:56rem;top:20rem;display:none'; s.el.firstChild.appendChild(qr);
  const gs = grid.set.bind(grid); grid.set = (a, i) => { const r = gs(a, i); qr.style.display = C.viaPC() && !a.length && kb.v.trim().length < 2 ? '' : 'none'; return r; };
  s.enter = () => { backdrop(''); qr.fresh(); grid.set(grid.items, grid.i); };
  s.keep = true;
  return s;
}

// ---------- strona tytulu ----------
function Detail(it0) {
  const s = new Screen(), hero = heroBox(), box = h('div', 'det', hero.el), facts = h('div', 'facts z');
  const it = Object.assign({}, it0); delete it.p; delete it.tag;
  let eps = [], season = null, gone = false, vids = [];
  s.el.appendChild(box); hero.set(it); hero.p.className = 'cl4';
  const label = () => {
    const p = prog.get(it.id), ser = eps.length > 0, l = [];
    let t = 'Odtwórz', tgt = null;
    if (ser) {
      const last = p && eps.find((e) => e.id === p.vid), done = last && p.w[p.vid];
      tgt = done ? eps[eps.indexOf(last) + 1] || last : last || eps.find((e) => e.season > 0) || eps[0];
      t = (last && !done ? 'Wznów ' : 'Odtwórz ') + epn(tgt);
    } else if (p && p.pos > 30 && !p.hide) t = 'Wznów od ' + hms(p.pos);
    const resume = /^Wznów/.test(t);
    l.push({ t, ic: 'play', fn: () => start(tgt, false) });
    if (resume) l.push({ t: 'Od początku', ic: 'restart', fn: () => start(tgt, true) });
    l.push({ t: 'Źródła', ic: 'src', fn: () => Sources(it, tgt, vids, { pick: true }) });
    l.push({ t: mine.has(it.id) ? 'Na liście' : 'Do listy', ic: mine.has(it.id) ? 'check' : 'plus', fn: () => { mine.flip(it); btns.set(label()); } });
    if (p && !p.hide) l.push({ t: 'Usuń z „Oglądaj dalej”', fn: () => { p.hide = 1; p.t = Date.now(); prog.save(); btns.set(label(), 0); toast('Usunięto z „Oglądaj dalej”'); } });
    return l;
  };
  const epn = (e) => (e.season ? `S${e.season} O${e.episode}` : `odcinek ${e.episode}`);
  const start = (ep, zero) => Sources(it, ep, vids, { zero });
  const btns = new Btns([], 'z'); btns.set([{ t: 'Odtwórz', ic: 'play', fn: () => {} }]);
  const chips = new Btns([], 'chips z');
  const epv = new Virt({ axis: 'x', w: 43, h: 33, iw: 41, ih: 23, vis: 4.2, ok: (e) => start(e),
    make: () => { const c = h('div', 'epn'), b = h('div', 'ep'); c.im = pic(); c.u = h('u'); c.em = h('em', '', ic('check')); b.appendChild(c.im); b.appendChild(c.u); b.appendChild(c.em); c.b = h('b', 'cut'); c.s = h('small', 'cl2'); c.appendChild(b); c.appendChild(h('div', 'tx', c.b, c.s)); return c; },
    fill: (c, e) => {
      const p = prog.get(it.id) || { w: {} }, on = p.vid === e.id && p.dur && !p.w[e.id];
      setPic(c.im, e.thumb); c.b.textContent = `${e.episode}. ${e.name}`;
      const fut = e.released && new Date(e.released) > new Date();
      c.s.textContent = fut ? 'Premiera ' + new Date(e.released).toLocaleDateString('pl-PL') : e.over;
      c.u.style.display = on ? '' : 'none'; if (on) c.u.style.transform = `scaleX(${Math.min(1, p.pos / p.dur)})`;
      c.em.style.display = p.w[e.id] ? '' : 'none';
    } });
  epv.el.className += ' z';
  const cast = new Virt({ axis: 'x', title: 'Obsada', w: 20, h: 24, iw: 16, ih: 16, vis: 8.8, ok: () => {}, cls: 'cast',
    make: () => { const c = h('div', 'csn'), b = h('div', 'cs'); c.im = pic(); c.l = h('span'); b.appendChild(c.l); b.appendChild(c.im); c.s = h('small'); c.appendChild(b); c.appendChild(c.s); return c; },
    fill: (c, x) => { c.l.textContent = x.name[0]; setPic(c.im, x.img); clear(c.s); c.s.appendChild(document.createTextNode(x.name)); if (x.role) c.s.appendChild(h('i', 'cut', x.role)); } });
  const sim = shelf({ title: 'Podobne', ok: (x) => push(Detail(x)) });
  cast.box.className = 'z'; sim.box.className = 'z';
  [btns, chips, epv, cast, sim].forEach((z) => box.appendChild(z.box));
  box.insertBefore(facts, cast.box);
  const vis = () => { [chips, epv, cast, sim].forEach((z) => { z.box.style.display = z.empty ? 'none' : ''; }); };
  s.zones([btns, chips, epv, cast, sim], 0); vis();
  s.onzone = (i) => {
    const r = $('stage').clientWidth / 192, z = s.z[i];
    let y = 0;
    if (i > 0) { y = z.box.offsetTop / r - (z === chips ? 12 : z === epv ? 22 : 30); if (z === epv && chips.empty) y = z.box.offsetTop / r - 12; }
    y = Math.max(0, Math.min(y, box.offsetHeight / r - 104));
    box.style.transform = T(0, -y); backdrop(it.bg, y > 6 ? 'low' : 'on', true);
  };
  const setSeason = (n) => {
    season = n; const list = eps.filter((e) => e.season === n), p = prog.get(it.id);
    let i = p ? list.findIndex((e) => e.id === p.vid) : 0;
    if (i < 0) { i = p ? list.findIndex((e) => !p.w[e.id]) : 0; if (i < 0) i = 0; }
    epv.set(list, i);
  };
  s.enter = () => {
    backdrop(it.bg, s.a ? 'low' : 'on', true);
    btns.set(label(), 0); if (eps.length) { const p = prog.get(it.id), e = p && eps.find((x) => x.id === p.vid); if (e && e.season !== season) { setSeason(e.season); chips.i = seasons.indexOf(season); chips.mark(chips.i); } else if (season != null) setSeason(season); }
  };
  s.leave = () => { gone = true; };
  let seasons = [];
  C.meta(it).then((m) => {
    if (gone) return;
    const f = C.slim(m, it.type), old = it.type;
    for (const k in f) if (f[k] && (!Array.isArray(f[k]) || f[k].length)) it[k] = f[k];
    if (it.pl) { it.name = it0.name; it.logo = ''; }
    if (old === 'series' || old === 'movie') it.type = m.type || old;
    hero.set(it); backdrop(it.bg, 'on', true);
    vids = eps = (m.videos || []).filter((v) => v.id && (v.episode != null || v.number != null) && it.type !== 'movie').map((v) => ({ id: v.id, season: v.season || 0, episode: v.episode != null ? v.episode : v.number, name: C.txt(v.name || v.title || 'Odcinek ' + (v.episode || v.number)), over: C.txt(v.overview || v.description), thumb: v.thumbnail || '', released: v.released || v.firstAired }))
      .sort((a, b) => (a.season || 1e4) - (b.season || 1e4) || a.episode - b.episode);
    if (it.type !== 'movie' && !eps.length && m.behaviorHints && m.behaviorHints.defaultVideoId) it.vid = m.behaviorHints.defaultVideoId;
    if (eps.length) {
      eps.forEach((e) => { if (seasons.indexOf(e.season) < 0) seasons.push(e.season); });
      const p = prog.get(it.id), le = p && eps.find((e) => e.id === p.vid);
      setSeason(le ? le.season : seasons[0]);
      chips.set(seasons.map((n) => ({ t: n ? 'Sezon ' + n : seasons.length > 1 ? 'Dodatki' : 'Odcinki', s: n === season, fn: () => {} })), seasons.indexOf(season));
      chips.onsel = () => { const n = seasons[chips.i]; if (n !== season) { chips.mark(chips.i); setSeason(n); } };
      chips.items.forEach((b) => { b.fn = () => chips.onsel(); });
    }
    btns.set(label());
    const line = (k, v) => { if (v && v.length) { const d = h('div', 'cut', k + ': '); d.appendChild(h('b', '', C.txt([].concat(v).slice(0, 5).join(', ')))); facts.appendChild(d); } };
    clear(facts); line('Reżyseria', m.director); if (!cfg.tmdb) line('Obsada', m.cast); line('Scenariusz', m.writer); line('Kraj', m.country); line('Nagrody', m.awards);
    vis();
    const kind = it.type === 'movie' ? 'movie' : 'tv';
    if (m.moviedb_id && cfg.tmdb) C.tmdb(`/${kind}/${m.moviedb_id}?append_to_response=credits`).then((d) => {
      if (gone) return;
      if (d.overview) { it.desc = d.overview; hero.p.textContent = d.overview; }
      cast.set(((d.credits || {}).cast || []).slice(0, 20).map((x) => ({ name: x.name, role: x.character, img: x.profile_path ? 'https://image.tmdb.org/t/p/w185' + x.profile_path : '' })));
      vis();
    }).catch(() => {});
    const g = (m.genres || m.genre || [])[0];
    if (g && it.id.indexOf('tt') === 0) C.catalog({ base: C.CINE, type: it.type === 'movie' ? 'movie' : 'series', id: 'top' }, { genre: g }).then((a) => { if (!gone) { sim.set(a.filter((x) => x.id !== it.id).slice(0, 24)); vis(); } }).catch(() => {});
  }, (e) => { if (!gone) { btns.set(label()); toast(e.message || 'Nie udało się wczytać opisu'); } });
  return s;
}

// ---------- wybor zrodla ----------
const RES = { 2160: '4K', 1440: '1440p', 1080: '1080p', 720: '720p', 576: '576p', 480: '480p', 0: '?' };
export function Sources(it, ep, vids, o) {
  const s = new Screen(), id = ep ? ep.id : it.vid || it.id, type = it.type === 'movie' ? 'movie' : it.type === 'anime' ? 'series' : it.type;
  const sub = h('div', 'sub'), title = ep ? `${it.name}, ${ep.season ? `S${ep.season} O${ep.episode}` : 'odc. ' + ep.episode}` : it.name;
  let all = [], f = 0, moved = false, done = false;
  const saved = prog.get(it.id), last = saved && saved.src;
  const v = new Virt({ axis: 'y', w: 86, h: 11.4, iw: 88.8 - 2.8, ih: 10.4, vis: 7.4, lead: 2,
    make: () => { const e = h('div', 'li src'); e.style.cssText = 'width:86rem;height:10.4rem'; e.q = h('div', 'q'); e.b = h('b', 'cut'); e.s = h('small', 'tg'); e.r = h('small'); e.appendChild(e.q); e.appendChild(h('div', 'l', e.b, e.s, e.r)); return e; },
    fill: (e, x) => {
      e.className = 'li src n' + (x.ok ? '' : ' no'); e.q.textContent = RES[x.res] || x.res + 'p'; e.b.textContent = x.file; clear(e.s);
      [x.gb ? (x.gb < 1 ? Math.round(x.gb * 1024) + ' MB' : x.gb.toFixed(1).replace('.', ',') + ' GB') : '', x.seed ? x.seed + ' seedów' : ''].concat(x.tags).forEach((t) => { if (t) e.s.appendChild(h('span', '', t)); });
      x.warn.concat(x.why || []).forEach((t) => e.s.appendChild(h('span', 'w', t)));
      e.r.textContent = x.name.indexOf(x.addon) >= 0 ? x.name : x.addon + ' · ' + x.name;
    },
    ok: (x) => run(x) });
  const go = v.go.bind(v); v.go = (i) => { moved = true; return go(i); };
  const run = (x) => {
    if (!x.ok) { if (x.why === 'wymaga serwera strumieni') dialog('To źródło to torrent', 'Telewizor sam nie pobierze torrenta. Włącz na komputerze Kadr.bat i połącz z nim telewizor.', [{ t: 'Połącz z komputerem', fn: () => askPC(() => { L.close(); if (C.pcBase()) C.hop(it); }) }, { t: 'Wróć' }]); else toast('Tego źródła nie da się odtworzyć w tej aplikacji'); return; }
    if (!x.s.url && C.pcBase()) { dialog('Ten film pójdzie przez komputer', 'Kadr przejdzie na Twój komputer i otworzy ten sam tytuł. Na komputerze musi być włączony Kadr.bat.', [{ t: 'Przejdź', ic: 'play', fn: () => C.hop(it) }, { t: 'Wróć' }]); return; }
    done = true; stop(); L.close();
    launch(it, ep, vids, x, all.filter((y) => y.ok), o);
  };
  const flt = [['Wszystkie', () => true], ['4K', (x) => x.res >= 1440], ['1080p', (x) => x.res === 1080], ['720p i niżej', (x) => x.res && x.res <= 720]];
  const chips = new Btns(flt.map(([t], i) => ({ t, s: !i, fn: () => { f = i; chips.mark(i); draw(0); } })), 'chips', 86);
  const draw = (i) => { const c = v.items[v.i], l = all.filter(flt[f][1]); let j = i; if (j == null) { j = moved && c ? l.indexOf(c) : 0; if (j < 0) j = 0; } v.set(l, j); };
  const c = clip(v, 0, 0, 0); c.style.cssText = 'top:23.6rem';
  const el = h('div', 'side', h('h2', 'wide cut', title), sub, chips.el, c);
  s.zones([chips, v], 0);
  const L = layer(h('div', '', h('div', 'shade'), el), s); L.onclose = () => stop();
  let stop = () => {};
  let autoT;
  stop = C.streams(type, id, (list, left, errs, n) => {
    if (done) return;
    if (!n) {
      sub.textContent = 'Nie masz dodatku, który podaje źródła do tego tytułu.'; chips.set([{ t: 'Dodaj dodatek', ic: 'plus', fn: () => { L.close(); addAddon(); } }]); s.at(0); return;
    }
    all = list; const first = !v.items.length; draw();
    sub.textContent = (left ? `Szukam, zostało dodatków: ${left}. ` : '') + (list.length ? `Źródeł: ${list.length}.` : left ? '' : 'Brak źródeł.') + (errs.length ? ' Nie odpowiada: ' + errs.join(', ') : '');
    if (first && list.length) s.at(1);
    if (o.pick || moved) return;
    const same = last && list.find((x) => x.ok && (x.key === last.key || last.group && x.group === last.group));
    if (same) { sub.textContent = 'Włączam ostatnio używane źródło…'; run(same); return; }
    if (cfg.auto && list.some((x) => x.ok)) { clearTimeout(autoT); if (!left) run(list.find((x) => x.ok)); else autoT = setTimeout(() => { if (!done && !moved && layers.indexOf(L) >= 0) run(all.find((x) => x.ok)); }, 3500); }
  });
  if (!all.length && !chips.items[0].ic) sub.textContent = 'Szukam źródeł…';
}
function launch(it, ep, vids, src, list, o) {
  const p = prog.get(it.id), same = p && p.vid === (ep ? ep.id : it.id), pos = same && !(o && o.zero) && p.dur && p.pos / p.dur < 0.92 ? p.pos : 0;
  top().focus(false); $('view').style.display = 'none'; $('rail').style.display = $('clock').style.display = 'none'; freeBackdrop();
  play({ it, ep, vids, src, list, pos,
    end: () => { if (syncT) pushData(); $('view').style.display = ''; chrome(); const t = top(); if (t.enter) t.enter(); t.focus(true); },
    sources: () => Sources(it, ep, vids, { pick: true }), sourcesFor: (e) => () => Sources(it, e, vids, { pick: true }) });
}

// ---------- ustawienia ----------
function addAddon(then) {
  ask('Adres dodatku', 'Wklej lub wpisz adres manifestu dodatku Stremio, np. https://adres/manifest.json', '', (u) => {
    if (!u) return; u = C.cleanAddon(u); if (!/^https?:\/\//.test(u)) u = 'https://' + u;
    toast('Sprawdzam dodatek…');
    C.loadManifest(u).then((m) => { if (cfg.addons.indexOf(u) < 0) cfg.addons.push(u); C.saveCfg(); toast('Dodano: ' + m.name); if (then) then(); }, (e) => dialog('Nie udało się dodać dodatku', `${e.message}.\n${u}`, [{ t: 'Popraw adres', fn: () => addAddon(then) }, { t: 'Zamknij' }]));
  });
}
const found = (ip) => { cfg.server = `http://${ip}:8080/s`; C.saveCfg(); };
function askPC(then) { // najpierw szukamy sami, adres wpisuje sie tylko w ostatecznosci
  const i = h('i'), bar = h('div', 'bar', i); i.style.transform = 'scaleX(0)'; bar.style.marginBottom = '4rem';
  let stop;
  const L = dialog('Szukam komputera…', 'Na komputerze musi być włączony Kadr.bat, a telewizor musi być w tej samej sieci.', [{ t: 'Wpisz adres', fn: () => typePC(then) }, { t: 'Anuluj' }], bar);
  L.onclose = () => stop && stop();
  stop = scan({ last: ipOf(cfg.server), wide: true, step: (f) => { i.style.transform = `scaleX(${f})`; }, done: (ip) => {
    L.close();
    if (ip) { found(ip); toast('Znaleziono komputer: ' + ip); if (then) then(); return; }
    if (ip === null) { toast('Ta przeglądarka nie pozwala szukać w sieci, wpisz adres z okna Kadr.bat'); typePC(then); return; }
    dialog('Nie znalazłem komputera', 'Sprawdź, czy Kadr.bat jest włączony, i czy zapora Windows zezwala Pythonowi na dostęp w sieci prywatnej.', [{ t: 'Szukaj jeszcze raz', fn: () => askPC(then) }, { t: 'Wpisz adres', fn: () => typePC(then) }, { t: 'Zamknij' }]);
  } });
}
function typePC(then) {
  ask('Adres komputera', 'Adres IP z okna Kadr.bat, np. 192.168.1.10. Zostaw puste, żeby wyłączyć.', cfg.server.replace(/^http:\/\/([\d.]+):8080\/s$/, '$1') || '192.168.', (u) => {
    cfg.server = u === '192.168.' ? '' : C.cleanServer(u); C.saveCfg(); if (!cfg.server) db.set('pc', ''); if (then) then();
    if (cfg.server && !C.pcBase()) C.getJSON(cfg.server + '/settings', 5000, true).then(() => toast('Komputer odpowiada'), () => toast('Zapisano, ale komputer nie odpowiada'));
  });
}
const COL = [['#eee600', 'Żółty'], ['#ff9f0a', 'Pomarańczowy'], ['#ff6b5e', 'Koralowy'], ['#30d158', 'Zielony'], ['#64d2ff', 'Błękitny'], ['#f4f4f2', 'Biały']];
// ---------- profile ----------
function fresh() { // ekrany zbudowane dla poprzedniego profilu sa nieaktualne
  while (stack.length) drop();
  if (root) root.hide();
  clear($('view')); for (const k in kept) delete kept[k];
  root = null; curNav = 0; applyLook(); openNav(0);
}
function avatar(p) { const a = h('span', 'av', p ? p.name[0].toUpperCase() : '+'); a.style.background = p ? p.col : '#35353f'; if (!p) a.style.color = '#fff'; return a; }
function picker(first) {
  $('splash').style.display = 'none';
  const s = new Screen(), list = C.P.list;
  const go = (p) => { L.close(); if (p.id === C.P.act && !first) return; C.P.use(p.id); fresh(); };
  const who = new Btns(list.slice(0, 6).map((p) => ({ n: avatar(p), t: p.name, fn: () => go(p) })), 'wh', 190);
  who.i = Math.max(0, list.indexOf(C.P.cur)); who.paint();
  const more = new Btns([list.length < 6 && { t: 'Dodaj profil', ic: 'plus', fn: () => newProfile(() => { L.close(); fresh(); }) }, { t: 'Edytuj zaznaczony', ic: 'set', fn: () => editProfile(list[who.i], () => { L.close(); picker(first); }) }], 'sm', 190);
  s.zones([who, more], 0);
  const L = layer(h('div', 'who', h('h2', 'wide', 'Kto ogląda?'), who.el, more.el), s, () => { if (first) { go(C.P.cur); return true; } return false; });
}
const kindBtns = (cb) => Object.keys(C.KINDS).map((k) => ({ t: C.KINDS[k][0], fn: () => cb(k) }));
const kindText = () => Object.keys(C.KINDS).map((k) => C.KINDS[k][0] + ': ' + C.KINDS[k][1].toLowerCase() + '.').join('\n');
const nameOf = (v) => { v = v.trim().slice(0, 14); return v && v[0].toUpperCase() + v.slice(1); };
function newProfile(done) {
  ask('Nazwa profilu', 'Na przykład Rodzice.', '', (v) => {
    const n = nameOf(v); if (!n) return;
    dialog('Co pokazywać w profilu ' + n + '?', kindText(), kindBtns((k) => { C.P.use(C.P.add(n, k).id); toast('Utworzono profil ' + n); done(); }));
  }, true);
}
function editProfile(p, done) {
  const cur = p.id === C.P.act;
  dialog(p.name, C.KINDS[p.kind][0] + ': ' + C.KINDS[p.kind][1].toLowerCase() + '.', [
    { t: 'Zmień nazwę', fn: () => ask('Nazwa profilu', '', p.name, (v) => { const n = nameOf(v); if (n) { p.name = n; C.P.touch(p); paintRail(); done(); } }, true) },
    { t: 'Zmień rodzaj', fn: () => dialog('Co pokazywać w profilu ' + p.name + '?', kindText(), kindBtns((k) => { p.kind = k; if (k === 'pl') { p.set.sub = 'pol'; if (cur) { cfg.sub = 'pol'; C.saveCfg(); } } C.P.touch(p); if (cur) { while (layers.length) layers[layers.length - 1].close(); fresh(); } else done(); })) },
    C.P.list.length > 1 && { t: 'Usuń', fn: () => dialog('Usunąć profil ' + p.name + '?', 'Zniknie też jego historia i lista.', [{ t: 'Zostaw' }, { t: 'Usuń', fn: () => { C.P.remove(p.id); if (cur) { while (layers.length) layers[layers.length - 1].close(); C.P.use(C.P.list[0].id); fresh(); } else done(); } }]) },
    { t: 'Zamknij' }].filter(Boolean));
}
// wspolny zapis na komputerze, zeby kazde urzadzenie w domu mialo te same profile i historie
let syncT, syncOn = false;
const withCode = (f) => C.getText('/r/url', 4000).then((u) => f((/c=(\w+)/.exec(u) || [])[1]));
const pull = () => withCode((c) => C.getText('/r/data?c=' + c, 6000)).then((t) => { syncOn = true; C.P.merge(JSON.parse(t)); });
function pushData() {
  clearTimeout(syncT); syncT = 0; if (!syncOn) return;
  const act = C.P.act;
  pull().then(() => { if (C.P.act !== act) C.P.use(act); return withCode((c) => fetch('/r/data?c=' + c, { method: 'POST', body: JSON.stringify(C.P.doc()) })); }).catch(() => {});
}
C.P.dirty = () => { if (syncOn && !syncT) syncT = setTimeout(pushData, playing() ? 60000 : 2500); };

function Settings() {
  const s = new Screen(); s.el.appendChild(h('div', 'pg', h('h1', 'wide', 'Ustawienia')));
  const cyc = (k, vals) => () => { const i = vals.findIndex((x) => x[0] === cfg[k]); cfg[k] = vals[(i + 1) % vals.length][0]; C.saveCfg(); applyLook(); draw(); };
  const nm = (k, vals) => (vals.find((x) => x[0] === cfg[k]) || vals[0])[1];
  const row = (b, d, k, vals) => ({ b, d, r: nm(k, vals), fn: cyc(k, vals) });
  const YN = [[true, 'Tak'], [false, 'Nie']];
  const v = new Virt({ axis: 'y', w: 150, h: 10.6, iw: 150, ih: 9.6, vis: 8.6, lead: 3, skip: (x) => x.head, ok: (x) => x.fn && x.fn(),
    make: () => { const e = h('div', 'li'); e.style.cssText = 'width:150rem;height:9.6rem'; e.b = h('b', 'cut'); e.s = h('small', 'cut'); e.r = h('div', 'r'); e.l = h('div', 'l', e.b, e.s); e.appendChild(e.l); e.appendChild(e.r); return e; },
    fill: (e, x) => { e.className = 'li n' + (x.head ? ' head' : ''); e.b.textContent = x.b; e.s.textContent = x.d || ''; e.s.style.display = x.d ? '' : 'none'; e.r.textContent = x.r || ''; e.l.className = 'l' + (x.r ? ' hr' : ''); } });
  const draw = () => {
    const me = C.P.cur, l = [{ b: 'Profil', head: 1 }, { b: me.name, d: C.KINDS[me.kind][0] + '. Jakość, napisy, kolor i historia są osobne dla każdego profilu', r: 'Edytuj', fn: () => editProfile(me, draw) }, { b: 'Zmień lub dodaj profil', d: C.P.list.map((p) => p.name).join(', '), r: 'Otwórz', fn: () => picker() }, { b: 'Dodatki', head: 1 }];
    C.addons().filter((a) => !a.sys).forEach((a) => l.push({ b: a.name, d: a.url.replace(/^https?:\/\//, '').split('/')[0], r: 'Usuń', fn: () => dialog('Usunąć dodatek?', a.name, [{ t: 'Zostaw' }, { t: 'Usuń', fn: () => { cfg.addons = cfg.addons.filter((u) => u !== a.url); C.saveCfg(); draw(); } }]) }));
    l.push({ b: 'Dodaj dodatek', d: 'Dodatki Stremio podają źródła filmów, napisy i katalogi', r: '+', fn: () => addAddon(draw) });
    l.push({ b: 'Komputer', d: 'Pobiera torrenty i konwertuje pliki. Włącz na nim Kadr.bat, a Kadr sam go znajdzie', r: cfg.server ? cfg.server.replace(/^https?:\/\//, '').replace(/\/s$/, '') : 'Szukaj', fn: () => askPC(draw) });
    if (cfg.server && !C.viaPC()) l.push({ b: 'Odłącz komputer', fn: () => { cfg.server = ''; C.saveCfg(); draw(); } });
    if (C.pcBase()) l.push({ b: 'Przejdź na komputer', d: 'Potrzebne do oglądania torrentów', r: 'Otwórz', fn: () => C.hop() });
    l.push({ b: 'Klucz TMDB', d: 'Opcjonalny: polskie opisy i zdjęcia obsady', r: cfg.tmdb ? 'Ustawiony' : 'Brak', fn: () => ask('Klucz API TMDB', 'Darmowy klucz (v3) z themoviedb.org. Zostaw puste, żeby wyłączyć.', cfg.tmdb, (u) => { cfg.tmdb = u; C.saveCfg(); draw(); }) });
    l.push({ b: 'Odtwarzanie', head: 1 },
      row('Preferowana jakość', 'Te źródła są na górze listy', 'res', [['2160', '4K'], ['1080', '1080p'], ['720', '720p']]),
      row('Wybieraj źródło automatycznie', 'Pomija listę i włącza najlepsze', 'auto', YN),
      row('Następny odcinek sam', '', 'autoNext', YN),
      row('Ukrywaj nagrania z kina', 'CAM, TS i podobne', 'cam', YN),
      row('Język napisów', '', 'sub', [['pol', 'Polski'], ['eng', 'Angielski'], ['', 'Wyłączone']]),
      row('Rozmiar napisów', '', 'size', [[0.8, 'Małe'], [1, 'Średnie'], [1.25, 'Duże'], [1.5, 'Bardzo duże']]),
      { b: 'Wygląd', head: 1 },
      row('Kolor', '', 'ac', COL),
      row('Lżejsza grafika', 'Wyłącza animacje na wolniejszych telewizorach', 'lite', YN),
      { b: 'Inne', head: 1 },
      { b: 'Telefon jako pilot', d: 'Strzałki, sterowanie filmem i wpisywanie tytułów na telefonie', r: 'Pokaż kod', fn: phone },
      { b: 'Link do instalacji z tą konfiguracją', d: 'Skonfiguruj na komputerze i podaj ten adres w skrypcie, żeby nie pisać pilotem', r: 'Pokaż', fn: share },
      { b: 'Wyczyść historię oglądania', fn: () => dialog('Wyczyścić historię?', `Znikną postępy filmów i odcinków w profilu ${C.P.cur.name}. Lista zostanie.`, [{ t: 'Anuluj' }, { t: 'Wyczyść', fn: () => { C.P.wipe(); toast('Historia wyczyszczona'); } }]) },
      { b: 'O aplikacji', d: 'Kadr 1.0 · silnik ' + ((/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] || '?') + ' · ' + innerWidth + '×' + innerHeight });
    v.set(l, Math.max(1, v.i));
  };
  s.el.firstChild.appendChild(clip(v, 0, 13, 150));
  s.zones([v]); s.enter = () => { backdrop(''); draw(); };
  return s;
}
function share() {
  const ta = h('textarea'); ta.value = C.shareLink(); ta.readOnly = true; ta.addEventListener('click', () => ta.select());
  const local = /^(localhost|127\.|\[::1)/.test(location.hostname) || location.protocol === 'file:';
  dialog('Link do instalacji', 'Wklej go w polu „Adres aplikacji” w skrypcie. Zawiera Twoje dodatki i klucze, więc go nie udostępniaj.' + (local ? '\nUwaga: ten adres działa tylko na tym komputerze. Otwórz stronę pod adresem, który widzi telewizor.' : ''), [{ t: 'Kopiuj', keep: 1, fn: () => { ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* brak */ } toast(ok ? 'Skopiowano' : 'Zaznaczono, skopiuj Ctrl+C'); } }, { t: 'Gotowe' }], ta);
}

// ---------- klawisze ----------
const K = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 8: 'back', 27: 'back', 461: 'back', 10009: 'back', 166: 'back', 415: 'play', 19: 'pause', 463: 'pp', 179: 'pp', 10252: 'pp', 413: 'stop', 178: 'stop', 417: 'ff', 228: 'ff', 412: 'rw', 227: 'rw', 176: 'nx', 177: 'pv', 403: 'red', 404: 'green', 405: 'yellow', 406: 'blue' };
let lastK = 0, lastBack = 0, mouse = false;
function key(k, rep) {
  if (layers.length) { const L = layers[layers.length - 1]; if (k === 'back') return L.back(); return L.key(k); }
  if (playing()) return playerKey(k, rep);
  if (k === 'back') return back();
  if (k === 'blue') return openNav(1);
  if (railOn) {
    if (k === 'up' && railI > 0) railI--; else if (k === 'down' && railI < NAV.length - 1) railI++;
    else if (k === 'right') return rail(false); else if (k === 'ok') return railI === curNav ? rail(false) : openNav(railI);
    return paintRail();
  }
  const s = top();
  if (!s.key(k) && k === 'left' && !stack.length) rail(true);
}
addEventListener('keydown', (e) => {
  const k = K[e.keyCode] || { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', GoBack: 'back', BrowserBack: 'back' }[e.key];
  const r = layers.length ? layers[layers.length - 1].raw : !playing() && !railOn && top() && top().raw;
  if (r && (!k || e.keyCode === 8) && r(e)) { e.preventDefault(); return; }
  if (playing() && e.keyCode === 32) { e.preventDefault(); key('pp'); return; }
  if (!k) return;
  e.preventDefault();
  const n = performance.now();
  if (k === 'back') { if (e.repeat || n - lastBack < 250) return; lastBack = n; } else if (e.repeat) { if (k === 'ok' || n - lastK < 85) return; }
  lastK = n; key(k, e.repeat);
});
addEventListener('paste', (e) => { const r = layers.length ? layers[layers.length - 1].raw : top() && top().raw; if (r) r(e); });
addEventListener('mousemove', () => { mouse = true; });
let wl = 0;
addEventListener('wheel', (e) => { const n = performance.now(); if (n - wl < 130) return; wl = n; key(e.deltaY > 0 ? 'down' : 'up'); }, { passive: true });
// czesc firmware'ow zamiast klawisza Wstecz cofa historie przegladarki
try { history.pushState(1, ''); addEventListener('popstate', () => { history.pushState(1, ''); const n = performance.now(); if (n - lastBack > 400) { lastBack = n; key('back'); } }); } catch (e) { /* file:// */ }

// ---------- pilot w telefonie ----------
function fromPhone(e) {
  const L = layers[layers.length - 1];
  hi = Date.now();
  if (e.hi) { sent = ''; return; }
  if (e.p) { if (playing()) remoteCmd(e.p); return; }
  if (typeof e.t === 'string') {
    const v = e.t.slice(0, 500);
    if (L) { if (L.scr.kb) L.scr.kb.put(v); return; }
    if (playing()) { toast('Zatrzymaj film, żeby szukać'); return; }
    if (stack.length || curNav !== 1) openNav(1);
    if (railOn) rail(false);
    root.at(0); root.kb.put(v);
  } else if (e.go) {
    if (L && L.scr.kb && L.scr.kb.o.done) L.scr.kb.o.done(L.scr.kb.v);
    else if (!L && root.results && !stack.length && !playing()) { root.results(); if (root.cur === root.z[0]) setTimeout(() => { if (root.results && !stack.length) root.results(); }, 1500); }
  } else if (e.k === 'home') { if (!layers.length && !playing()) openNav(0); } else if (e.k) key(e.k, !!e.r);
}
// Stan dla telefonu. Wysylamy tylko, gdy ktos trzyma pilota i cos sie zmienilo.
let hi = 0, code = '', sent = '', sentAt = 0, sentPos = 0, busyS = false;
const ME = Math.random().toString(36).slice(2, 10); // kilka otwartych Kadrow nie moze nadpisywac sobie stanu
function pushState() {
  const t = Date.now(); if (!code || code === '-' || busyS || t - hi > 100000) return;
  const L = layers[layers.length - 1], kb = L ? L.scr.kb : !playing() && !stack.length && root && root.kb;
  const s = { text: kb ? kb.v : null, play: null, vis: !document.hidden, tv: TV };
  if (playing()) try { s.play = remoteState(); } catch (e) { s.play = { title: '', ep: '', pos: 0, dur: 0, subs: [], sub: '', off: 0, size: 100, aud: [], audOn: -1, next: '', sleep: 0, err: String(e && e.message).slice(0, 200) }; }
  const p = s.play, pos = p ? p.pos : 0;
  if (p) p.pos = 0;
  const sig = JSON.stringify(s), run = p && !p.paused && !p.wait ? (t - sentAt) / 1000 : 0;
  if (sig === sent && Math.abs(pos - sentPos - run) < 2 && t - sentAt < 20000) return;
  if (p) p.pos = pos;
  busyS = true; sent = sig; sentAt = t; sentPos = pos;
  const done = () => { busyS = false; };
  fetch(`/r/state?c=${code}&id=${ME}`, { method: 'POST', body: JSON.stringify(s) }).then((r) => { done(); if (r.status === 403) { sent = ''; newCode(); } }, () => { done(); sent = ''; });
}
function newCode() { C.getText('/r/url', 5000).then((u) => { code = (/c=(\w+)/.exec(u) || [])[1] || code; }, () => {}); }
addEventListener('pagehide', () => { if (code && navigator.sendBeacon) navigator.sendBeacon(`/r/state?c=${code}&id=${ME}`, '{"bye":1}'); });
document.addEventListener('visibilitychange', () => { sent = ''; });
function listen(n) {
  if (!code) { code = '-'; C.getText('/r/url', 5000).then((u) => { code = (/c=(\w+)/.exec(u) || [])[1] || ''; if (code) setInterval(pushState, 400); }, () => { code = ''; }); }
  C.getText(`/r/poll?n=${n}&id=${ME}`, 40000).then((t) => { const r = JSON.parse(t); r.e.forEach((e) => { try { fromPhone(e); } catch (x) { setTimeout(() => { throw x; }); } }); listen(r.n); }, () => setTimeout(() => { if (code && code !== '-') newCode(); listen(-1); }, 4000));
}

// ---------- rozruch ----------
function fit() { document.documentElement.style.fontSize = Math.min(innerWidth / 192, innerHeight / 108) + 'px'; }
addEventListener('resize', fit); fit();
const tick = () => { const d = new Date(), m = d.getMinutes(); $('clock').textContent = d.getHours() + ':' + (m < 10 ? '0' : '') + m; setTimeout(tick, 60500 - d.getSeconds() * 1000); };
const direct = /&p=|&w=1|&o=|#kadr/.test(location.hash); // przejscie z innej strony Kadru albo powrot z YouTube
if (location.hash === '#kadr') try { history.replaceState(history.state, '', location.href.split('#')[0]); } catch (e) { /* zostaje */ }
C.initProfiles(); const viaHop = C.importProfiles(); C.importLink(); applyLook(); buildRail(); tick();
const need = () => cfg.addons.some((u) => !db.get('man', {})[u]);
const many = () => C.P.list.length > 1;
const go = () => {
  const it = C.openedItem();
  if (many() && !it && !viaHop) { picker(true); return; }
  openNav(0);
  if (it) push(Detail(it));
};
// Ekran startowy: pokazuje sie od razu, gdy kiedykolwiek podano komputer.
// go() = dalej bez komputera
function startPC(go) {
  $('splash').style.display = 'none';
  const s = new Screen(), t = h('h2', 'wide'), d = h('p'), i = h('i'), bar = h('div', 'bar', i), im = pic(), btns = new Btns([], 'sm', 190);
  const link = h('div', 'lk', $('splash').firstChild.cloneNode(true), h('span', 'a', ic('tv')), h('u'), h('u'), h('u'), h('span', 'b', ic('pc')));
  const el = h('div', 'st', im, link, t, d, bar, btns.el);
  let ip = ipOf(C.lastPC()), dead = false, timer, looked = false, stop = null;
  const run = () => /run/.test(el.className);
  const halt = () => { clearTimeout(timer); C.unhop(); if (stop) stop(); stop = null; };
  const show = (c, title, text) => { el.className = 'st ' + c; t.textContent = title; d.textContent = text; };
  const skip = () => { if (dead) return; dead = true; halt(); if (!ip) db.set('nopc', 1); L.close(); go(); };
  const type = () => { halt(); el.className = 'st paused'; typePC(() => { const n = ipOf(cfg.server); if (!n) { ip = ''; skip(); return; } ip = n; looked = false; btns.set(list(), 0); now(); });
    const A = layers[layers.length - 1], c = A.onclose; A.onclose = () => { if (c) c(); setTimeout(() => { if (!dead && el.className === 'st paused') begin(false); }); }; };
  const look = () => { // router mogl dac komputerowi inny adres
    if (looked) return; looked = true; const old = ip;
    stop = scan({ last: old, skip: true, wide: !old, done: (n) => {
      stop = null; if (dead) return;
      if (n) { halt(); ip = n; btns.set(list(), 0); show('ok', old ? 'Komputer ma nowy adres' : 'Znaleziono komputer', `${n}. Naciśnij „Połącz”.`); } else if (!old) show('off', 'Nie znalazłem komputera', 'Włącz na nim Kadr.bat i wpisz adres, który pokaże jego okno.');
    } });
  };
  const attempt = () => {
    if (dead) return; found(ip);
    C.hop(null, true, () => { if (dead) return; show('off', 'Komputer nie odpowiada', `Włącz na nim Kadr.bat, a połączę się sam. Adres: ${ip}`); look(); timer = setTimeout(attempt, 4000); });
  };
  const now = () => { clearTimeout(timer); show('go', 'Łączę z komputerem', ip); attempt(); };
  const begin = (auto) => {
    halt();
    if (!ip) { show('', 'Szukam komputera', 'Włącz na nim Kadr.bat. Dzięki niemu działają torrenty.'); look(); } else if (auto) { show('run', 'Łączę z komputerem', ip); timer = setTimeout(now, 2000); } else show('ok', 'Połączyć z komputerem?', `Adres: ${ip}`);
  };
  const list = () => (ip ? [{ t: 'Połącz', ic: 'play', fn: now }, { t: 'Bez komputera', fn: skip }, { t: 'Zmień adres', fn: type }] : [{ t: 'Wpisz adres', fn: type }, { t: 'Bez komputera', fn: skip }]);
  btns.set(list());
  s.zones([btns]);
  const L = layer(el, s, () => { skip(); return true; });
  const key = L.key; L.key = (k) => { // ruszenie pilotem zatrzymuje samoczynne laczenie
    if (k !== 'ok') { if (run()) begin(false); else if (/off/.test(el.className) && ip) { clearTimeout(timer); C.unhop(); timer = setTimeout(attempt, 6000); } }
    return key(k);
  };
  const last = prog.list()[0], bg = last && last.it.bg;
  if (bg) { im.onload = () => { im.style.opacity = 0.2; }; im.src = bg; }
  // powrot przyciskiem Wstecz nie moze od razu przerzucac z powrotem
  const nav = performance.navigation;
  addEventListener('pageshow', (e) => { if (e.persisted && !dead) begin(false); });
  begin(!(nav && nav.type === 2));
}
// Pierwszy ekran: na telewizorze YouTube wlacza sie sam, chyba ze ktos ruszy pilotem. Na komputerze czeka na wybor.
function startYT(next) {
  $('splash').style.display = 'none';
  const s = new Screen(), t = h('h2', 'wide', onTV ? 'YouTube' : 'Kadr'), d = h('p'), btns = new Btns([], 'sm', 190);
  const el = h('div', 'st yt', h('div', 'lk', $('splash').firstChild.cloneNode(true), h('span', '', ic('yt'))), t, d, h('div', 'bar', h('i')), btns.el);
  let timer, end = 0, dead = false;
  const halt = () => { clearInterval(timer); el.className = 'st yt'; d.textContent = 'Wybierz, co włączyć'; };
  const start = () => { halt(); if (onTV) d.textContent = 'Otwieram…'; openYT(); };
  const other = () => { if (dead) return; dead = true; halt(); L.close(); next(); };
  const list = () => [{ t: 'YouTube', ic: 'play', fn: start }, { t: 'Twitch', ic: 'tw', fn: () => { halt(); openTw(); } }, { t: 'Spotify', ic: 'sp', fn: () => { halt(); openSp(); } }, { t: 'Filmy i seriale', ic: 'film', fn: other }].concat(!onTV ? [] : [{ t: db.get('noyt') ? 'Włączaj YouTube sam' : 'Nie włączaj sam', fn: () => { db.set('noyt', db.get('noyt') ? 0 : 1); halt(); btns.set(list()); toast(db.get('noyt') ? 'Od teraz Kadr zapyta, co włączyć' : 'Od teraz YouTube włączy się sam'); } }]);
  btns.set(list()); s.zones([btns]);
  const L = layer(el, s, () => { other(); return true; }), key = L.key;
  L.key = (k) => { if (k !== 'ok') halt(); return key(k); };
  addEventListener('pageshow', (e) => { if (e.persisted && !dead) halt(); });
  const nav = performance.navigation; halt();
  if (!onTV || db.get('noyt') || nav && nav.type === 2) return;
  // w czasie odliczania pobieramy pliki, zeby potem ruszyl od razu
  const yt = 'https://itsnajt.github.io/kadr/yt/', warm = (u, f) => { const x = new XMLHttpRequest(); x.open('GET', yt + u); if (f) x.onload = () => f(x.responseText.trim()); x.send(); }, pc = h('link');
  pc.rel = 'preconnect'; pc.href = 'https://www.youtube.com'; document.head.appendChild(pc);
  warm('index.html'); warm('version.txt', (v) => { if (/^[\w.-]{1,20}$/.test(v)) ['boot.js', 'userScript.js'].forEach((n) => warm(n + '?v=' + v)); });
  end = Date.now() + 3000; el.className = 'st yt run';
  const step = () => { const n = Math.ceil((end - Date.now()) / 1000); if (n > 0) d.textContent = 'Włączy się za ' + n + ' s'; else start(); };
  step(); timer = setInterval(step, 200);
}
const again = () => { if (root === kept[0] && !stack.length && !playing() && !layers.length) root.enter(); };
const boot = () => {
if (db.get('file') == null) C.importFile().then(() => (need() ? C.refreshManifests() : 0)).then(go, go);
else {
  if (need()) C.refreshManifests().then(go, go); else go();
  C.importFile().then((ch) => { if (ch) C.refreshManifests().then(again); else setTimeout(() => C.refreshManifests(), 8000); });
}
};
const main = () => {
if (C.viaPC()) Promise.race([pull(), new Promise((ok) => setTimeout(ok, 3000))]).then(boot, boot); else if (location.protocol === 'https:' && (C.lastPC() || TV && !cfg.server && !db.get('nopc'))) startPC(boot); else boot();
};
if (!onPhone && !direct) startYT(main); else main();
// strona podana przez program na komputerze, ale bez zapisanego (albo ze starym) adresem
if (C.viaPC()) listen(-1);
else if (location.protocol === 'http:') C.getText('/r/qr.svg', 4000).then((t) => { if (t.indexOf('<svg') !== 0) return; cfg.server = location.origin + '/s'; C.saveCfg(); listen(-1); if (root && root.enter && !stack.length && !layers.length) root.enter(); }, () => {});
