import { h, ic, clear, clamp, T, $, cfg } from './core.js';

// Wirtualna lista: w DOM sa tylko widoczne pozycje, wezly sa uzywane ponownie.
export class Virt {
  constructor(o) { // axis, cols, w, h (skok), iw, ih (rozmiar), vis (ile linii widac), lead, make, fill, ok, more, title
    Object.assign(this, { cols: 1, lead: 0, i: 0, items: [], live: true }, o);
    this.track = h('div', 't');
    this.ring = h('div', 'ring', h('i'));
    this.ring.style.width = o.iw + 'rem'; this.ring.style.height = o.ih + 'rem';
    this.track.appendChild(this.ring);
    this.el = h('div', 'v' + (o.cls ? ' ' + o.cls : ''), this.track);
    this.box = this.el;
    if (o.title) this.box = h('div', '', h('div', 'h', o.title), this.el);
    this.el.style.height = (o.axis === 'x' ? o.h : o.vis * o.h) + 'rem';
    this.pool = []; this.at = [];
    this.track.addEventListener('click', (e) => {
      let n = e.target;
      while (n && n.parentNode !== this.track) n = n.parentNode;
      if (!n || n._i == null) return;
      this.pick && this.pick(this);
      this.go(n._i); this.ok(this.items[n._i], n._i);
    });
  }
  set(items, i) {
    this.items = items; this.i = clamp(i == null ? this.i : i, 0, Math.max(0, items.length - 1));
    this.at = [];
    if (this.fixSel) this.fixSel();
    this.paint();
    return this;
  }
  show(on) {
    if (on === this.live) return;
    this.live = on; this.box.style.display = on ? '' : 'none';
    if (on) this.paint();
    else { this.pool.forEach((n) => this.track.removeChild(n)); this.pool = []; this.at = []; }
  }
  paint() {
    if (!this.live) return;
    const { cols, axis, items } = this, x = axis === 'x', n = items.length;
    const lines = Math.ceil(n / cols), line = Math.floor(this.i / cols);
    const top = x ? line : clamp(line - this.lead, 0, Math.max(0, lines - Math.floor(this.vis)));
    this.track.style.transform = x ? T(-top * this.w, 0) : T(0, -top * this.h);
    const L = Math.ceil(this.vis) + 2, size = L * cols, from = Math.max(0, top - 1) * cols;
    const want = Math.min(size, n);
    while (this.pool.length < want) { const e = this.make(); e.className += ' n'; e.style.display = 'none'; this.track.insertBefore(e, this.ring); this.pool.push(e); }
    for (let k = 0; k < this.pool.length; k++) {
      let j = from + ((k - (from % size)) % size + size) % size;
      if (j >= n) j = -1;
      if (this.at[k] === j && this.at.length > k) continue;
      this.at[k] = j;
      const e = this.pool[k];
      e._i = j < 0 ? null : j;
      e.style.display = j < 0 ? 'none' : '';
      if (j < 0) continue;
      e.style.transform = x ? T(j * this.w, 0) : T((j % cols) * this.w, Math.floor(j / cols) * this.h);
      this.fill(e, items[j], j);
    }
    this.ring.style.transform = x ? T(this.i * this.w, 0) : T((this.i % cols) * this.w, line * this.h);
    this.ring.style.display = n ? '' : 'none';
    if (this.more && this.i >= n - size) this.more();
  }
  go(i) { if (i !== this.i && i >= 0 && i < this.items.length) { this.i = i; this.paint(); } if (this.onsel) this.onsel(this.items[this.i], this.i); return true; }
  refresh() { this.at = []; this.paint(); }
  focus(on) { this.el.className = this.el.className.replace(/ f$/, '') + (on ? ' f' : ''); if (on && this.onsel && this.items.length) this.onsel(this.items[this.i], this.i); }
  get empty() { return !this.items.length; }
  key(k) {
    const { i, cols, items } = this, n = items.length;
    if (k === 'ok') { if (n) this.ok(items[i], i); return true; }
    if (this.axis === 'x') {
      if (k === 'left') return i > 0 && this.go(i - 1);
      if (k === 'right') { if (i < n - 1) this.go(i + 1); return true; }
      return false;
    }
    if (k === 'left') return i % cols > 0 && this.go(i - 1);
    if (k === 'right') { if (cols === 1) return false; if (i % cols < cols - 1 && i < n - 1) this.go(i + 1); return true; }
    if (k === 'up') { let j = i - cols; while (this.skip && j >= 0 && this.skip(items[j])) j -= cols; return j >= 0 && this.go(j); }
    if (k === 'down') {
      let j = i + cols;
      while (this.skip && j < n && this.skip(items[j])) j += cols;
      if (j < n) return this.go(j);
      if (Math.floor(i / cols) < Math.floor((n - 1) / cols)) return this.go(n - 1);
      return false;
    }
    return false;
  }
}

// Rzad przyciskow
export class Btns {
  constructor(items, cls, w) { this.i = 0; this.w = w || 172; this.inn = h('div', 'in'); this.el = this.box = h('div', 'hl' + (cls ? ' ' + cls : ''), this.inn); this.set(items); }
  set(items, i) {
    this.items = items.filter(Boolean); this.i = clamp(i == null ? this.i : i, 0, Math.max(0, this.items.length - 1));
    clear(this.inn);
    this.els = this.items.map((b, j) => {
      const a = h('a', b.s ? 's' : '', b.n, b.ic && ic(b.ic), b.t);
      a.addEventListener('click', () => { this.pick && this.pick(this); this.i = j; this.paint(); b.fn(b); });
      this.inn.appendChild(a); return a;
    });
    this.paint();
    return this;
  }
  mark(i) { this.items.forEach((b, j) => { b.s = j === i; }); this.paint(); }
  paint() {
    this.els.forEach((a, j) => { const c = (this.items[j].s ? 's ' : '') + (j === this.i ? 'f' : ''); if (a.className !== c) a.className = c; });
    const a = this.els[this.i];
    if (!a) return;
    const r = $('stage').clientWidth / 192, x = a.offsetLeft / r, end = x + a.offsetWidth / r;
    const cur = this.x || 0;
    let nx = cur;
    if (end - cur > this.w) nx = end - this.w + 8; if (x - cur < 0) nx = Math.max(0, x - 8);
    if (nx !== cur) { this.x = nx; this.inn.style.transform = T(-nx, 0); }
  }
  focus(on) { this.el.className = this.el.className.replace(/ f$/, '') + (on ? ' f' : ''); if (on) this.paint(); }
  get empty() { return !this.items.length; }
  key(k) {
    if (k === 'ok') { const b = this.items[this.i]; if (b) b.fn(b); return true; }
    if (k === 'left' && this.i > 0) { this.i--; this.paint(); if (this.onsel) this.onsel(this.items[this.i]); return true; }
    if (k === 'right') { if (this.i < this.items.length - 1) { this.i++; this.paint(); if (this.onsel) this.onsel(this.items[this.i]); } return true; }
    return false;
  }
}

// Klawiatura ekranowa (systemowa na VIDAA bywa zawodna)
const ABC = ['abcdef', 'ghijkl', 'mnopqr', 'stuvwx', 'yz1234', '567890', 'ąćęłńó', 'śźż-\':'];
const URLS = ['1234567890-_', 'qwertyuiop./', 'asdfghjkl:=?', 'zxcvbnm@&%|,'];
export class Keys {
  constructor(o) { // value, url, change, done
    this.v = o.value || ''; this.o = o; this.r = 0; this.c = 0; this.up = false;
    this.el = this.box = h('div', 'kb');
    this.build();
  }
  build() {
    clear(this.el);
    const u = this.o.url, W = u ? 7.6 : 8.2, H = u ? 7.2 : 7.4, n = u ? 12 : 6;
    this.rows = (u ? URLS : ABC).map((s) => s.split('').map((ch) => ({ t: this.up ? ch.toUpperCase() : ch, fn: () => this.type(this.up ? ch.toUpperCase() : ch), w: 1 })));
    this.rows.push(u
      ? [{ t: this.up ? 'abc' : 'ABC', w: 2, fn: () => { this.up = !this.up; this.build(); this.focus(true); } }, { t: 'https://', w: 3, fn: () => this.type('https://') }, { t: 'http://', w: 2, fn: () => this.type('http://') }, { ic: 'del', w: 2, fn: () => this.bs() }, { t: 'Gotowe', w: 3, fn: () => this.o.done(this.v) }]
      : [{ t: 'spacja', w: 2, fn: () => this.type(' ') }, { ic: 'del', w: 2, fn: () => this.bs() }, this.o.done ? { t: 'Gotowe', w: 2, fn: () => this.o.done(this.v) } : { t: 'czyść', w: 2, fn: () => { this.v = ''; this.o.change(''); } }]);
    this.rows.forEach((row, r) => { let x = 0; row.forEach((k, c) => {
      k.x = x; k.el = h('a', '', k.ic ? ic(k.ic) : k.t);
      const s = k.el.style; s.left = x * W + 'rem'; s.top = r * H + 'rem'; s.width = k.w * W - 0.8 + 'rem'; s.height = s.lineHeight = H - 0.8 + 'rem';
      if (k.t && k.t.length > 1) s.fontSize = '2.2rem';
      k.el.addEventListener('click', () => { this.pick && this.pick(this); this.mv(r, c); k.fn(); });
      this.el.appendChild(k.el); x += k.w;
    }); });
    this.el.style.width = n * W + 'rem'; this.el.style.height = this.rows.length * H + 'rem';
    this.mv(this.r, this.c);
  }
  mv(r, c) { const old = this.cur; this.r = r; this.c = clamp(c, 0, this.rows[r].length - 1); this.cur = this.rows[this.r][this.c]; if (old) old.el.className = ''; this.cur.el.className = 'f'; return true; }
  type(s) { this.v += s; this.o.change(this.v); }
  put(v) { this.phys = false; this.v = v; this.o.change(v); }
  bs() { this.v = this.v.slice(0, -1); this.o.change(this.v); }
  focus(on) { this.el.className = 'kb' + (on ? ' f' : ''); }
  key(k) {
    const x = this.cur.x;
    if (k === 'ok') { if (this.phys) { if (this.o.done) this.o.done(this.v); } else this.cur.fn(); return true; }
    this.phys = false;
    if (k === 'left') return this.c > 0 && this.mv(this.r, this.c - 1);
    if (k === 'right') return this.c < this.rows[this.r].length - 1 && this.mv(this.r, this.c + 1);
    const r = this.r + (k === 'down' ? 1 : -1);
    if ((k !== 'down' && k !== 'up') || r < 0 || r >= this.rows.length) return false;
    let c = 0; this.rows[r].forEach((q, j) => { if (q.x <= x) c = j; });
    return this.mv(r, c);
  }
}

// Ekran = pionowy stos stref
export class Screen {
  constructor(cls) { this.el = h('div', 'scr' + (cls ? ' ' + cls : '')); this.z = []; this.a = 0; }
  zones(list, a) {
    this.z = list; if (a != null) this.a = a;
    this.a = clamp(this.a, 0, Math.max(0, list.length - 1));
    list.forEach((z) => { z.pick = (q) => { const j = this.z.indexOf(q); if (j >= 0) this.at(j); if (this.claim) this.claim(); }; });
  }
  get cur() { return this.z[this.a]; }
  at(i) { if (this.cur) this.cur.focus(false); this.a = i; if (this.cur) this.cur.focus(!this.blur); if (this.onzone) this.onzone(i); return true; }
  focus(on) { this.blur = !on; if (this.cur) this.cur.focus(on); }
  key(k) {
    if (this.cur && this.cur.key(k)) return true;
    const d = k === 'down' ? 1 : k === 'up' ? -1 : 0;
    if (!d) return false;
    for (let j = this.a + d; j >= 0 && j < this.z.length; j += d) if (!this.z[j].empty) return this.at(j);
    return true;
  }
  show() { this.el.style.display = ''; }
  hide() { this.el.style.display = 'none'; }
}

// Obraz w wezle z odzysku: chowamy, az zaladuje sie wlasciwy
export function pic(cls) {
  const im = new Image(); im.decoding = 'async'; im.alt = ''; im.style.opacity = 0;
  im.onload = () => { im.style.opacity = 1; };
  im.onerror = () => { im.style.opacity = 0; };
  if (cls) im.className = cls;
  return im;
}
export function setPic(im, u) { if (im._u === u) return; im._u = u; im.style.opacity = 0; if (u) im.src = u; else im.removeAttribute('src'); }

export const cardMake = () => { const c = h('div', 'card'); c.s = h('span'); c.im = pic(); c.u = h('u'); c.em = h('em'); c.appendChild(c.s); c.appendChild(c.im); c.appendChild(c.u); c.appendChild(c.em); return c; };
export function cardFill(c, it) {
  c.s.textContent = it.name; setPic(c.im, it.poster);
  c.u.style.display = it.p ? '' : 'none'; if (it.p) c.u.style.transform = `scaleX(${it.p})`;
  c.em.style.display = it.tag ? '' : 'none'; c.em.textContent = it.tag || '';
}
export const shelf = (o) => new Virt(Object.assign({ axis: 'x', w: 24.2, h: 33, iw: 22, ih: 33, vis: 7.4, make: cardMake, fill: cardFill }, o));

// Tlo
let bdT, bdK = 0, bdU = '';
export function backdrop(u, mode, now) {
  const b = $('bd');
  b.className = u ? mode || 'on' : '';
  if (u === bdU) return;
  bdU = u; clearTimeout(bdT);
  if (!u) return;
  bdT = setTimeout(() => {
    const im = new Image();
    im.onload = () => { if (bdU !== u) return; const l = b.getElementsByTagName('i'); bdK ^= 1; l[bdK].style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; l[bdK].className = 'on'; l[bdK ^ 1].className = ''; };
    im.onerror = () => { if (bdU === u) b.className = ''; };
    im.src = u;
  }, now ? 0 : 260);
}
export function freeBackdrop() { bdU = ''; const l = $('bd').getElementsByTagName('i'); l[0].style.backgroundImage = l[1].style.backgroundImage = ''; $('bd').className = ''; }

// ---------- okna ----------
export const layers = []; // stos okien nad widokiem; ostatnie dostaje klawisze
export function layer(el, scr, onback) {
  const o = $('over');
  o.style.display = 'block'; o.appendChild(el);
  const L = { el, scr, key: (k) => scr.key(k), back: () => { if (!onback || !onback()) L.close(); }, raw: scr.raw,
    close: () => { const i = layers.indexOf(L); if (i < 0) return; layers.splice(i, 1); o.removeChild(el); if (!layers.length) o.style.display = 'none'; if (L.onclose) L.onclose(); } };
  layers.push(L); scr.focus(true);
  return L;
}
export function dialog(title, text, btns, extra) {
  const s = new Screen(), b = new Btns([], '', 90);
  const box = h('div', 'box', h('h2', 'wide', title), text && h('p', '', text), extra, b.el);
  s.zones([b]);
  const L = layer(h('div', '', h('div', 'shade'), box), s);
  b.set(btns.map((x) => ({ t: x.t, ic: x.ic, fn: () => { if (!x.keep) L.close(); if (x.fn) x.fn(); } })));
  return L;
}
export function ask(title, hint, value, cb, abc) {
  const s = new Screen(), sp = h('span'), kv = h('div', 'kv', sp, h('i'));
  const draw = (v) => { sp.textContent = v; kv.className = 'kv' + (v.length < 56 ? ' fit' : ''); };
  const k = new Keys({ value, url: !abc, change: draw, done: (v) => { L.close(); cb(v.trim()); } });
  draw(value || ''); s.zones([k]); s.kb = k;
  s.raw = (e) => rawType(e, k);
  const L = layer(h('div', '', h('div', 'shade'), h('div', 'box', h('h2', 'wide', title), h('p', '', hint), kv, k.el)), s);
}
export const TV = /vidaa|hisense|smart-?tv|omi\/|vewd|opr.*tv|hbbtv|odin/i.test(navigator.userAgent);
// zwykla klawiatura i wklejanie (wygodna konfiguracja na komputerze)
export function rawType(e, k) {
  if (e.type === 'paste') { const t = (e.clipboardData || window.clipboardData).getData('text').trim(); if (t) k.type(t); k.phys = true; return true; }
  if (e.keyCode === 8 && !TV && k.v) { k.bs(); return true; }
  if (e.ctrlKey || e.metaKey || e.altKey && !e.key) return false;
  if (e.key && e.key.length === 1) { k.phys = !TV; k.type(e.key); return true; }
  return false;
}
export const applyLook = () => { document.documentElement.style.setProperty('--ac', cfg.ac); document.body.className = cfg.lite ? 'lite' : ''; };
