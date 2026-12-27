import { h, ic, clear, clamp, T, $, cfg, db, saveCfg, toast, hms, popular, search, uploads, videos, channel, fresh, ok as good, hist, later, subs, pins, link, importLink, many, ago } from './core.js';
import { Virt, Btns, Keys, Screen, pic, setPic, layers, layer, dialog, ask, applyLook, rawType, TV } from './ui.js';
import { play, playing, playerKey, stop, hooks } from './player.js';

// ---------- karty ----------
const make = () => { const c = h('div', 'vc'); c.im = pic(); c.u = h('u'); c.em = h('em'); c.b = h('b', 'cl2'); c.sm = h('small'); c.appendChild(h('div', 'im', c.im, c.u, c.em)); c.appendChild(c.b); c.appendChild(c.sm); return c; };
const fillBig = (c, it) => fill(c, it, true);
function fill(c, it, big) {
  c.className = 'vc n' + (it.chan ? ' ch' : ''); setPic(c.im, big && it.img ? it.img.replace('/mqdefault', '/hqdefault') : it.img); c.b.textContent = it.name;
  const e = !it.chan && hist.get(it.id), p = e && e.dur ? clamp(e.pos / e.dur, 0, 1) : 0;
  c.u.style.display = p > 0.02 ? '' : 'none'; c.u.style.transform = `scaleX(${p})`;
  const lv = it.live === 'live'; c.em.style.display = lv || it.dur ? '' : 'none'; c.em.className = lv ? 'lv' : ''; c.em.textContent = lv ? 'NA ŻYWO' : hms(it.dur);
  c.sm.textContent = it.chan ? (it.subs ? many(it.subs) + ' subskrypcji' : 'Kanał') : [it.ch, it.views && many(it.views), ago(it.at)].filter(Boolean).join(' · ');
}
const open = (it, l) => { if (it.chan) push(Channel(it)); else play(it, l.filter((v) => v.id)); };
const row = (title) => { const v = new Virt({ axis: 'x', cls: 'xl', title, w: 57.5, h: 44, iw: 55, ih: 31, vis: 3.2, make, fill: fillBig, ok: (it) => open(it, v.items) }); return v; };
const grid = (vis, more, sm) => { const v = new Virt({ axis: 'y', cls: sm ? 'sm' : 'xl', cols: 3, w: sm ? 39 : 57.5, h: sm ? 34 : 46, iw: sm ? 36.4 : 55, ih: sm ? 20.4 : 31, vis, make, fill: sm ? (c, it) => fill(c, it) : fillBig, ok: (it) => open(it, v.items), more }); return v; };

// ---------- nawigacja ----------
let root = null, stack = [], railOn = false, railI = 0, cur = 0, navEls = [];
const top = () => (stack.length ? stack[stack.length - 1] : root);
const NAV = [['Start', 'home', Home], ['Szukaj', 'find', Search], ['Obserwowane', 'bell', Subs], ['Na później', 'list', () => Mine('Na później', later, 'Tu trafią filmy zapisane przyciskiem „Na później”.')], ['Historia', 'clock', () => Mine('Historia', hist, 'Tu pojawią się obejrzane filmy.')], ['Ustawienia', 'set', Settings]];
function buildRail() {
  const r = $('rail'), n = h('nav'); clear(r);
  r.appendChild(h('div', 'logo', $('splash').firstChild.cloneNode(true)));
  navEls = NAV.map((x, i) => { const a = h('a', '', h('span', '', x[0]), ic(x[1])); a.addEventListener('click', () => nav(i)); n.appendChild(a); return a; }); r.appendChild(n);
  r.addEventListener('mouseenter', () => { if (!railOn) rail(true); }); r.addEventListener('mouseleave', () => { if (railOn) rail(false); });
}
function paintRail() { navEls.forEach((a, i) => { a.className = (i === cur ? 'cur ' : '') + (railOn && i === railI ? 'f' : ''); }); }
function rail(on) { railOn = on; if (on) railI = cur; $('rail').className = on ? 'on' : ''; paintRail(); top().focus(!on); }
function nav(i) {
  while (stack.length) drop();
  if (root) { if (root.leave) root.leave(); $('view').removeChild(root.el); }
  cur = i; railOn = false; $('rail').className = ''; root = NAV[i][2](); claim(root); $('view').appendChild(root.el); if (root.enter) root.enter(); root.focus(true); paintRail(); $('rail').style.display = ''; $('splash').style.display = 'none';
}
function claim(s) { s.claim = () => { if (railOn) rail(false); }; }
function push(s) { top().hide(); top().focus(false); stack.push(s); claim(s); $('view').appendChild(s.el); $('rail').style.display = 'none'; if (s.enter) s.enter(); s.focus(true); }
function drop() { const s = stack.pop(); if (s.leave) s.leave(); $('view').removeChild(s.el); }
function pop() { drop(); const s = top(); s.show(); $('rail').style.display = stack.length ? 'none' : ''; if (s.enter) s.enter(); s.focus(true); }
function back() {
  if (stack.length) return pop();
  if (railOn) { if (cur) return nav(0); return dialog('Zamknąć Tubę?', '', [{ t: 'Zostań' }, { t: 'Zamknij', fn: () => { try { window.close(); } catch (e) { /* nie wszedzie sie da */ } history.go(-2); } }]); }
  rail(true);
}

// ---------- ekrany ----------
const TABS = [['Muzyka', 10], ['Gry', 20], ['Rozrywka', 24], ['Sport', 17], ['Komedia', 23], ['Wiadomości', 25], ['Technika', 28], ['Motoryzacja', 2], ['Filmy', 1]];
function Home() {
  const s = new Screen(), inn = h('div', 'in'), msg = h('div', 'msg'), rbox = h('div', 'rows', inn), gbox = h('div', 'clip'), cbox = h('div', 'cats'), STEP = 48;
  msg.style.cssText = 'left:14rem;top:17rem'; gbox.style.cssText = 'left:12.6rem;top:12.6rem;right:0;bottom:0;padding:1.4rem;display:none';
  const g = grid(2.05); gbox.appendChild(g.el);
  const src = pins.all().map((p) => [p.id, () => search(p.id).then((r) => r.l.filter((x) => x.id))]).concat(TABS.map((t) => [t[0], () => popular(t[1])]));
  let tab = 0, tm = 0, used = false, err = '';
  const pick = (i) => { clearTimeout(tm); if (i !== tab) { tab = i; chips.mark(i); draw(); } };
  const chips = new Btns(['Start'].concat(src.map((x) => x[0])).map((t, i) => ({ t, i, s: !i, fn: () => pick(i) })), 'chips', 156); cbox.appendChild(chips.el);
  chips.onsel = (b) => { clearTimeout(tm); tm = setTimeout(() => { if (top() === s && s.cur === chips) pick(b.i); }, 450); }; // kategoria wczytuje sie, gdy pilot sie zatrzyma
  [rbox, gbox, cbox, msg].forEach((x) => s.el.appendChild(x));
  const defs = [['Oglądaj dalej', () => hist.all().filter((e) => e.dur && e.pos > 15 && e.pos < e.dur * 0.95)], ['Nowe od obserwowanych', () => fresh(subs.all())]].concat(src.slice(0, pins.all().length)).concat([['Popularne', () => popular()], ['Muzyka', () => popular(10)], ['Gry', () => popular(20)]]);
  const rows = defs.map((d) => { const v = row(d[0]); v.box.className = 'row'; v.live = false; v.box.style.display = 'none'; inn.appendChild(v.box); return v; });
  let left = defs.length;
  const live = () => top() === s && !railOn && !layers.length && !playing();
  const layout = () => { if (tab) return; const a = Math.max(0, s.a - 1); s.z.slice(1).forEach((r, k) => { r.box.style.transform = T(0, k * STEP); r.box.className = 'row' + (s.a && k === a ? ' act' : k < a ? ' up' : ''); r.show(k >= a - 1 && k <= a + 2); }); inn.style.transform = T(0, -a * STEP); };
  s.onzone = layout; const base = s.key.bind(s); s.key = (k) => { used = true; return base(k); };
  const sync = () => {
    const c = s.cur, z = rows.filter((r) => !r.empty), i = z.indexOf(c); rows.forEach((r) => { if (r.empty) r.show(false); });
    if (c) c.focus(false); s.zones([chips].concat(z), used ? i + 1 : z.length ? 1 : 0); layout(); s.focus(live());
    msg.textContent = z.length ? '' : left ? 'Wczytuję…' : err || 'Pusto. Wyszukaj coś albo zacznij obserwować kanały.';
  };
  const load = () => { left = defs.length; defs.forEach((d, i) => { Promise.resolve().then(d[1]).then((l) => { rows[i].set(l); rows[i].refresh(); }, (e) => { if (!e.code || !/notFound|chart/i.test(e.code)) err = e.message; }).then(() => { left--; if (!tab && top() === s) sync(); }); }); sync(); };
  function draw() {
    const my = tab; rbox.style.display = my ? 'none' : ''; gbox.style.display = my ? '' : 'none';
    if (!my) return sync();
    g.set([], 0); msg.textContent = 'Wczytuję…'; s.zones([chips, g], 0);
    Promise.resolve().then(src[my - 1][1]).then((l) => { if (my !== tab) return; g.set(l, 0); g.refresh(); msg.textContent = l.length ? '' : 'Tu nic teraz nie ma.'; }, (e) => { if (my === tab) msg.textContent = /notFound|chart/i.test(e.code || '') ? 'YouTube nie podaje teraz listy popularnych filmów z tej kategorii.' : e.message; });
  }
  s.zones([chips]);
  s.enter = () => { if (tab) g.refresh(); else load(); };
  s.leave = () => clearTimeout(tm);
  return s;
}
function Mine(title, src, empty) {
  const s = new Screen('pg'), g = grid(2.05), m = h('div', 'msg'), box = h('div', 'clip'); m.style.top = '13rem';
  box.style.cssText = 'left:-1.4rem;top:12rem;right:0;bottom:0;padding:1.4rem'; box.appendChild(g.el);
  s.el.appendChild(h('h1', 'wide', title)); s.el.appendChild(m); s.el.appendChild(box);
  s.enter = () => { const l = src.all(); g.set(l); g.refresh(); m.textContent = l.length ? '' : empty; s.zones([g]); };
  return s;
}
function Subs() {
  const s = new Screen('pg'), g = grid(1.9), m = h('div', 'msg'), box = h('div', 'clip'), top2 = h('div', 'top'); m.style.top = '20rem';
  let tab = 0; box.style.cssText = 'left:-1.4rem;top:19rem;right:0;bottom:0;padding:1.4rem'; box.appendChild(g.el);
  const draw = () => {
    const mine = tab; m.textContent = ''; g.set([]);
    if (!subs.all().length) { m.textContent = 'Nie obserwujesz jeszcze żadnego kanału. Wyszukaj kanał albo wybierz „Obserwuj” podczas filmu.'; return; }
    if (tab) { g.set(subs.all().map((c) => Object.assign({ chan: true }, c)), 0); return; }
    m.textContent = 'Wczytuję…'; fresh(subs.all()).then((l) => { if (mine !== tab) return; g.set(l, 0); g.refresh(); m.textContent = l.length ? '' : 'Brak nowych filmów.'; if (top() === s) s.focus(!railOn); }, (e) => { m.textContent = e.message; });
  };
  const c = new Btns(['Najnowsze', 'Kanały'].map((t, i) => ({ t, s: !i, fn: () => { tab = i; c.mark(i); draw(); } })), 'chips'); top2.appendChild(c.el);
  s.el.appendChild(h('h1', 'wide', 'Obserwowane')); s.el.appendChild(top2); s.el.appendChild(m); s.el.appendChild(box); s.zones([c, g]); s.enter = draw;
  return s;
}
const follow = (c, cb) => { const on = subs.flip({ cid: c.cid, name: c.name, img: c.img || '' }); if (on && !c.img) channel(c.cid).then((x) => { if (x && subs.has(x)) subs.put({ cid: x.cid, name: x.name, img: x.img }); }).catch(() => {}); if (cb) cb(on); return on; };
function Channel(c) {
  const s = new Screen('pg'), m = h('div', 'msg'), box = h('div', 'clip'), top2 = h('div', 'top'), t = h('h1', 'wide cut', c.name); let next = null, busy = false, l = [];
  const more = () => { if (busy || !next && l.length) return; busy = true; uploads(c.cid, next).then((r) => videos(r.l.map((v) => v.id), 1).then((v) => { next = r.next || null; l = l.concat(good(v)); if (!r.next) next = null; busy = false; g.set(l); m.textContent = l.length ? '' : 'Ten kanał nie ma filmów.'; }), (e) => { busy = false; m.textContent = l.length ? '' : e.message; }); };
  const g = grid(1.9, () => { if (next) more(); }); m.style.top = '20rem'; m.textContent = 'Wczytuję…';
  box.style.cssText = 'left:-1.4rem;top:19rem;right:0;bottom:0;padding:1.4rem'; box.appendChild(g.el);
  const b = new Btns([], 'chips'), draw = () => b.set([{ t: subs.has(c) ? 'Obserwujesz' : 'Obserwuj', ic: subs.has(c) ? 'check' : 'plus', fn: () => { toast(follow(c) ? 'Obserwujesz ten kanał' : 'Już nie obserwujesz'); draw(); } }, { t: 'Odtwórz od najnowszego', ic: 'play', fn: () => { if (l.length) play(l[0], l); } }]);
  draw(); top2.appendChild(b.el); [t, top2, m, box].forEach((x) => s.el.appendChild(x)); s.zones([b, g], 0); more();
  s.enter = () => { draw(); g.refresh(); };
  channel(c.cid).then((x) => { if (x) { t.textContent = x.name; c.img = c.img || x.img; } }).catch(() => {});
  return s;
}
let lastQ = '';
function Search() {
  const s = new Screen('pg'), sp = h('span'), sq = h('div', 'sq', sp, h('i')), m = h('div', 'msg'), box = h('div', 'clip'), rec = h('div'); let next = null, q = '', busy = false;
  const kb = new Keys({ value: lastQ, change: (v) => { sp.textContent = v; }, done: (v) => run(v) }); sp.textContent = lastQ;
  const kbox = h('div', '', kb.el); kbox.style.cssText = 'position:absolute;left:0;top:22rem';
  const g = grid(2.75, () => { if (next && !busy) { busy = true; search(q, next).then((r) => { busy = false; next = null; g.set(g.items.concat(r.l)); }, () => { busy = false; }); } }, true);
  box.style.cssText = 'left:53.6rem;top:10.6rem;right:0;bottom:0;padding:1.4rem 1.4rem'; box.appendChild(g.el); m.style.cssText = 'left:55rem;top:13rem;width:100rem';
  const chips = new Btns([], 'chips', 122); rec.style.cssText = 'position:absolute;left:55rem;top:4rem;right:0'; rec.appendChild(chips.el);
  const recent = () => db.get('q', []);
  const draw = () => chips.set((q ? [{ t: pins.get(q) ? 'Odepnij ze Startu' : 'Przypnij na Start', ic: pins.get(q) ? 'check' : 'plus', fn: () => { toast(pins.flip({ id: q }) ? 'To wyszukiwanie będzie rzędem na Starcie' : 'Odpięto'); draw(); } }] : []).concat(recent().filter((x) => x !== q).slice(0, 8).map((x) => ({ t: x, fn: () => { kb.v = x; sp.textContent = x; run(x); } }))));
  function run(v) {
    v = v.trim(); if (!v) return;
    const id = /(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([\w-]{11})/.exec(v); if (id) { play({ id: id[1], name: 'Film z linku', ch: '', dur: 0 }, []); return; }
    q = lastQ = v; m.textContent = 'Szukam…'; g.set([]); next = null;
    search(v).then((r) => { if (q !== v) return; next = r.next; g.set(r.l, 0); m.textContent = r.l.length ? '' : 'Nic nie znalazłem.'; db.set('q', [v].concat(recent().filter((x) => x !== v)).slice(0, 12)); draw(); if (r.l.length && top() === s && !railOn) s.at(2); }, (e) => { if (q === v) m.textContent = e.message; });
  }
  s.raw = (e) => (s.cur === kb ? rawType(e, kb) : false);
  // uklad: klawiatura po lewej, po prawej ostatnie wyszukiwania i wyniki
  s.zones([kb, chips, g]); draw(); m.textContent = 'Wpisz, czego szukasz, i wybierz „Gotowe”. Masz 100 wyszukiwań dziennie; te same powtórzone tego dnia się nie liczą.';
  const base = s.key.bind(s);
  s.key = (k) => {
    if (s.cur === kb) { if (kb.key(k)) return true; if (k === 'right') { if (!g.empty) return s.at(2); if (!chips.empty) return s.at(1); } return k !== 'left'; }
    if (k === 'left') { if (s.cur.key(k)) return true; return s.at(0); }
    if (s.cur === chips && k === 'up') return true;
    return base(k);
  };
  [h('h1', 'wide', 'Szukaj'), sq, kbox, rec, m, box].forEach((x) => s.el.appendChild(x)); if (lastQ) run(lastQ);
  return s;
}
const askKey = () => ask('Klucz YouTube', 'Wklej klucz API (zaczyna się od AIza). Zostaje tylko w tej przeglądarce.', '', (v) => { if (!v) return; cfg.key = v; saveCfg(); popular().then(() => { toast('Klucz działa'); nav(0); }, (e) => dialog('Klucz nie działa', e.message, [{ t: 'OK' }])); });
const MAKE = 'https://console.cloud.google.com/apis/library/youtube.googleapis.com';
function Welcome() {
  const s = new Screen(), li = (...a) => h('li', '', ...a), b = (t) => h('b', '', t);
  const bs = new Btns([{ t: 'Wpisz klucz', ic: 'set', fn: askKey }, !TV && { t: 'Otwórz stronę Google', ic: 'out', fn: () => window.open(MAKE, '_blank') }, { t: 'Otwórz film z linku', ic: 'play', fn: linkAsk }]);
  s.el.appendChild(h('h1', 'wide hd', 'Potrzebny jest darmowy klucz')); 
  s.el.appendChild(h('div', 'how', h('p', '', TV ? 'Zrób to na komputerze, bo na pilocie wpisywanie trwa długo. Potem przenieś gotowy link na telewizor.' : 'YouTube udostępnia wyszukiwarkę tylko z kluczem. Robisz to raz, nie podajesz karty.'), h('br'),
    h('ol', '', li('Wejdź na ', b('console.cloud.google.com'), ' i utwórz projekt o dowolnej nazwie.'), li('Wyszukaj ', b('YouTube Data API v3'), ' i kliknij Włącz.'), li('Otwórz ', b('Dane logowania'), ' i wybierz Utwórz dane logowania, a potem Klucz interfejsu API.'), li('W ustawieniach klucza ogranicz go do stron (HTTP referrer): ', b(location.origin + '/*')), li('Skopiuj klucz i wklej go tutaj.')), bs.el));
  s.zones([bs]); return s;
}
const linkAsk = () => ask('Link do filmu', 'Wklej adres z YouTube.', '', (v) => { const id = /(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([\w-]{11})/.exec(v) || /^([\w-]{11})$/.exec(v); if (id) play({ id: id[1], name: 'Film z linku', ch: '', dur: 0 }, []); else if (v) toast('To nie wygląda na link do filmu'); });
function Settings() {
  const s = new Screen('pg'), box = h('div', 'clip'), yn = (v) => (v ? 'Tak' : 'Nie'), flip = (k) => () => { cfg[k] = !cfg[k]; saveCfg(); applyLook(); draw(); };
  box.style.cssText = 'left:-1.4rem;top:12rem;width:130rem;bottom:0;padding:1.4rem';
  const v = new Virt({ axis: 'y', w: 126, h: 10.4, iw: 126, ih: 9.4, vis: 8.6, lead: 3, make: () => { const e = h('div', 'li'); e.style.height = '9.4rem'; e.style.width = '126rem'; e.b = h('b'); e.s = h('small'); e.r = h('div', 'r'); e.appendChild(h('div', 'l hr', e.b, e.s)); e.appendChild(e.r); return e; }, fill: (e, x) => { e.b.textContent = x[0]; e.s.textContent = x[1]; e.r.textContent = x[2] || ''; }, ok: (x) => x[3]() });
  const COL = [['#eee600', 'Żółty'], ['#64d2ff', 'Niebieski'], ['#ff7a59', 'Koralowy'], ['#7ee787', 'Zielony'], ['#f4f4f2', 'Biały']];
  const sure = (t, f) => () => dialog(t, 'Tego nie da się cofnąć.', [{ t: 'Anuluj' }, { t: 'Wyczyść', fn: () => { f(); toast('Wyczyszczono'); } }]);
  const draw = () => v.set([
    ['Link na telewizor', 'Przenosi klucz, obserwowane kanały i przypięte wyszukiwania. Nikomu go nie wysyłaj.', '', () => { const u = link(), a = h('textarea'); a.value = u; a.readOnly = true; dialog('Link na telewizor', TV ? 'Użyj go na innym urządzeniu.' : 'Ten adres podaj w vidaa_sideload.py jako adres aplikacji.', [{ t: 'Kopiuj', keep: true, fn: () => { a.select(); let d = false; try { d = document.execCommand('copy'); } catch (e) { /* recznie */ } toast(d ? 'Skopiowano' : 'Zaznacz tekst i skopiuj go ręcznie'); } }, { t: 'Zamknij' }], a); }],
    ['Klucz YouTube', 'Darmowy klucz API', cfg.key ? '…' + cfg.key.slice(-4) : 'Brak', askKey],
    ['Otwórz film z linku', 'Działa też bez klucza', '', linkAsk],
    ['Kolejny film sam', 'Po końcu włącza następny z rzędu', yn(cfg.autoNext), flip('autoNext')],
    ['Ukryj krótkie filmy', 'Do minuty, czyli większość Shortsów', yn(cfg.noShort), flip('noShort')],
    ['Napisy', 'Włączaj po polsku, jeśli są', yn(cfg.cc), flip('cc')],
    ['Kolor', '', (COL.filter((c) => c[0] === cfg.ac)[0] || COL[0])[1], () => { const i = COL.map((c) => c[0]).indexOf(cfg.ac); cfg.ac = COL[(i + 1) % COL.length][0]; saveCfg(); applyLook(); draw(); }],
    ['Bez animacji', 'Gdy telewizor działa wolno', yn(cfg.lite), flip('lite')],
    ['Wyczyść historię', '', String(hist.all().length), sure('Wyczyścić historię?', () => { hist.wipe(); draw(); })],
  ]);
  box.appendChild(v.el); s.el.appendChild(h('h1', 'wide', 'Ustawienia')); s.el.appendChild(box); s.zones([v]); draw(); return s;
}

// ---------- start ----------
const K = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 8: 'back', 27: 'back', 461: 'back', 10009: 'back', 166: 'back', 415: 'play', 19: 'pause', 463: 'pp', 179: 'pp', 10252: 'pp', 413: 'stop', 178: 'stop', 417: 'ff', 228: 'ff', 412: 'rw', 227: 'rw', 176: 'nx', 406: 'blue' };
let lastK = 0, lastBack = 0;
function key(k, rep) {
  if (layers.length) { const L = layers[layers.length - 1]; return k === 'back' ? L.back() : L.key(k); }
  if (playing()) return playerKey(k, rep);
  if (k === 'back') return back();
  if (k === 'blue') return nav(1);
  if (railOn) { if (k === 'up' && railI > 0) railI--; else if (k === 'down' && railI < NAV.length - 1) railI++; else if (k === 'right') return rail(false); else if (k === 'ok') return railI === cur ? rail(false) : nav(railI); return paintRail(); }
  if (!top().key(k) && k === 'left' && !stack.length) rail(true);
}
addEventListener('keydown', (e) => {
  const k = K[e.keyCode] || { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', GoBack: 'back', BrowserBack: 'back' }[e.key];
  const r = layers.length ? layers[layers.length - 1].raw : !playing() && !railOn && top() && top().raw;
  if (r && (!k || e.keyCode === 8) && r(e)) { e.preventDefault(); return; }
  if (playing() && e.keyCode === 32) { e.preventDefault(); key('pp'); return; }
  if (!k) return;
  e.preventDefault(); const n = performance.now();
  if (k === 'back') { if (e.repeat || n - lastBack < 250) return; lastBack = n; } else if (e.repeat) { if (k === 'ok' || n - lastK < 85) return; }
  lastK = n; key(k, e.repeat);
});
addEventListener('paste', (e) => { const r = layers.length ? layers[layers.length - 1].raw : top() && top().raw; if (r && r(e)) e.preventDefault(); });
history.pushState(1, ''); addEventListener('popstate', () => { history.pushState(1, ''); const n = performance.now(); if (n - lastBack < 250) return; lastBack = n; key('back'); });
function fit() { document.documentElement.style.fontSize = Math.min(innerWidth / 192, innerHeight / 108) + 'px'; }
addEventListener('resize', fit); fit();
const tick = () => { const d = new Date(), m = d.getMinutes(); $('clock').textContent = d.getHours() + ':' + (m < 10 ? '0' : '') + m; }; tick(); setInterval(tick, 15000);
hooks({ follow, channel: (c) => push(Channel(c)), back: () => { const s = top(); if (s.enter) s.enter(); s.focus(!railOn); } });
NAV[0][2] = () => (cfg.key ? Home() : Welcome());
importLink(); applyLook(); buildRail(); nav(0);
