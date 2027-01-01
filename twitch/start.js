/* Lekki start Twitcha na TV, ten sam uklad co w YouTube (yt/zrodla/start.js). Rysuje najwyzej kilka kart naraz, wiec jest lzejszy niz strona Twitcha. */
(function (w, d) {
  'use strict';
  var S = w.__KS = { on: false }, api, el, KT = w.__KT;
  var BR = { ABC: ['abcdefghi', 'jklmnopqr', 'stuvwxyz_', 'ąćęłńóśźż'], NUM: ['123456789', '0_-.,:!?&', "'+@#%()/*", '$€=;~^<>|'] };
  var FN = [['space', 'Spacja'], ['del', 'Usuń'], ['clear', 'Wyczyść'], ['num', '123']];
  var page = 'start', pages = {}, zone = 'karty', navI = 0, n = {}, cards = [], bgT = 0, bg = '', shownAt = 0, ask = 0, pend = null, F = { q: '', r: 1, c: 0, num: false, z: 'keys', t: 0, seq: 0 };
  function NAV() { var l = [['start', 'Start'], ['obs', 'Obserwowane'], ['gry', 'Kategorie'], ['szukaj', 'Szukaj']]; if (!api.token()) l.push(['/login', 'Zaloguj się']); l.push(['menu', 'Czat i dodatki'], ['/settings', 'Ustawienia']); if (KT.back) l.push(['kadr', 'Kadr']); return l; }
  function tys(x) { return x == null ? '' : (x < 10000 ? x.toLocaleString('pl-PL') : x < 1e6 ? Math.round(x / 1000) + ' tys.' : (x / 1e6).toFixed(1).replace('.', ',') + ' mln') + (x === 1 ? ' widz' : ' widzów'); }
  var ST = 'title viewersCount createdAt previewImageURL(width:640,height:360) broadcaster{login displayName} game{displayName}';
  function live(s, b) { b = s.broadcaster || b; return { k: 'live', id: b.login, title: s.title || b.displayName, a: b.displayName, b: s.game && s.game.displayName || '', v: s.viewersCount, at: s.createdAt, img: s.previewImageURL }; }
  function edges(c) { return (c && c.edges || []).map(function (e) { return e.node; }).filter(Boolean); }
  function gra(g) { return { k: 'gra', id: g.name, title: g.displayName, a: tys(g.viewersCount), b: '', img: g.boxArtURL }; }
  function lives(c) { return edges(c).filter(function (s) { return s.broadcaster; }).map(function (s) { return live(s); }); }
  function followed(x) { return edges(x && x.followedLiveUsers).filter(function (u) { return u.stream; }).map(function (u) { return live(u.stream, u); }).sort(function (a, b) { return b.v - a.v; }); }
  var FQ = 'currentUser{id followedLiveUsers(first:50){edges{node{login displayName stream{title viewersCount createdAt previewImageURL(width:640,height:360) game{displayName}}}}}', GQ = '{edges{node{name displayName viewersCount boxArtURL(width:285,height:380)}}}';
  function load(p) {
    var P = pages[p] = pages[p] || { rows: [], r: 0, at: 0 }; if (P.busy || Date.now() - P.at < 120000) return; P.busy = 1;
    function done(rows, err) { P.busy = 0; P.at = err ? 0 : Date.now(); P.err = err && !rows.length; if (rows.length || !err) { rows = rows.filter(function (r) { return r.i.length; }); rows.forEach(function (r, i) { var o = P.rows.filter(function (x) { return x.t === r.t; })[0]; r.c = o ? Math.min(o.c, r.i.length - 1) : 0; }); P.rows = rows; P.r = Math.min(P.r, Math.max(0, rows.length - 1)); } if (page === p) draw(); }
    function row(t, i, gry) { return { t: t, i: i, gry: gry }; }
    if (p === 'start') api.gql('{pl:streams(first:24,options:{broadcasterLanguages:[PL]}){edges{node{' + ST + '}}} top:streams(first:24){edges{node{' + ST + '}}} g:games(first:30,options:{sort:VIEWER_COUNT})' + GQ + (api.token() ? FQ + '}' : '') + '}', {}, function (x, e) { done([row('Obserwowane na żywo', followed(x.currentUser)), row('Na żywo po polsku', lives(x.pl)), row('Popularne kategorie', edges(x.g).map(gra), 1), row('Najpopularniejsze na Twitchu', lives(x.top))], e); }, 1);
    else if (p === 'obs') { if (!api.token()) { done([]); return; } api.gql('{' + FQ + ' follows(first:60,order:DESC){edges{node{login displayName profileImageURL(width:300)}}}}}', {}, function (x, e) { var u = x.currentUser || {}; done([row('Na żywo', followed(u)), row('Wszystkie kanały', edges(u.follows).map(function (c) { return { k: 'kanal', id: c.login, title: c.displayName, a: '', b: '', img: c.profileImageURL, ava: 1 }; }))], e); }, 1); }
    else if (p === 'gry') api.gql('{g:games(first:60,options:{sort:VIEWER_COUNT})' + GQ + '}', {}, function (x, e) { var l = edges(x.g).map(gra); done([row('Najpopularniejsze kategorie', l.slice(0, 30), 1), row('Więcej kategorii', l.slice(30), 1)], e); });
    else if (p.slice(0, 4) === 'gra:') api.gql('query($n:String!){game(name:$n){displayName pl:streams(first:30,options:{sort:VIEWER_COUNT,broadcasterLanguages:[PL]}){edges{node{' + ST + '}}} streams(first:30,options:{sort:VIEWER_COUNT}){edges{node{' + ST + '}}}}}', { n: p.slice(4) }, function (x, e) { var g = x.game || {}; done([row((g.displayName || p.slice(4)) + ' po polsku', lives(g.pl)), row(g.displayName || p.slice(4), lives(g.streams))], e); });
  }
  function build() {
    el = api.el; n.root = el('div', 'kl', api.root); n.p1 = el('div', 'kl-pic', n.root); n.p2 = el('div', 'kl-pic', n.root); el('div', 'kl-dim', n.root);
    n.info = el('div', 'kl-info', n.root); n.h = el('div', 'kl-h', n.info); n.m = el('div', 'kl-meta', n.info);
    n.kf = el('div', 'kf', n.root); var f = el('div', 'kf-field', n.kf); el('div', 'kf-lupa', f); n.tx = el('div', 'kf-tx', f);
    var ks = el('div', 'kf-keys', n.kf); n.k = [0, 1, 2, 3].map(function () { var r = el('div', 'kf-row', ks), a = []; for (var i = 0; i < 9; i++) a.push(el('div', 'kf-k', r)); return a; });
    var fr = el('div', 'kf-row', ks); n.k.push(FN.map(function (x) { return el('div', 'kf-k kf-w', fr, x[1]); })); n.hint = el('div', 'kf-hint', n.kf);
    n.low = el('div', 'kl-low', n.root); n.rt = el('div', 'kl-rt', n.low); n.cs = el('div', 'kl-cards', n.low);
    for (var i = 0; i < 8; i++) { var c = el('div', 'kl-card', n.cs); c.box = el('div', 'kl-box', c); c.im = el('img', '', c.box); c.im.onload = function () { this.style.opacity = 1; }; c.tag = el('div', 'kl-tag kl-live', c.box, 'NA ŻYWO'); c.t = el('div', 'kl-t', c); c.s = el('div', 'kl-s', c); c.s2 = el('div', 'kl-s', c); cards.push(c); }
    n.nx = el('div', 'kl-next', n.low); n.nav = el('div', 'kl-nav', n.root); n.navIn = el('div', 'kl-nav-in', n.nav);
    n.ask = el('div', 'kl-ask', n.root); var a = el('div', 'kl-ask-in', n.ask); el('div', 'kl-ask-h', a, KT.back ? 'Wrócić do Kadru?' : 'Zamknąć Twitcha?'); n.b = [el('div', 'kl-btn', a, 'Zostań'), el('div', 'kl-btn', a, KT.back ? 'Wróć' : 'Zamknij')];
  }

  /* ---- mysz ---- */
  function wsp(e, c) { while (e && e !== n.root && e.classList) { if (e.classList.contains(c)) return e; e = e.parentNode; } return null; }
  function nr(e) { return [].indexOf.call(e.parentNode.childNodes, e); }
  var kolo = 0;
  function myszka() {
    n.str = el('div', 'kl-str', n.low); el('div', '', n.str, '‹').k = 37; el('div', '', n.str, '›').k = 39;
    n.root.addEventListener('mousemove', function (e) {
      if (!e.movementX && !e.movementY || zone === 'ask') return; var x, R = cur(), i;
      if ((x = wsp(e.target, 'kl-tab'))) { if (zone !== 'nav' || navI !== nr(x)) { zone = 'nav'; navI = nr(x); draw(); } return; }
      if ((x = wsp(e.target, 'kl-card')) && R) { i = cards.indexOf(x); if (i < (R.gry ? 7 : 4) && R.i[R.off + i] && (zone !== 'karty' || R.c !== R.off + i || page === 'szukaj' && F.z === 'keys')) { zone = 'karty'; F.z = 'karty'; R.c = R.off + i; draw(); } }
    });
    n.root.addEventListener('click', function (e) {
      var t = e.target, x, R = cur(), i; if (zone === 'ask') { i = n.b.indexOf(t); if (i >= 0) { ask = i; S.ok(); } else if (t === n.ask) { zone = 'karty'; draw(); } return; }
      if (t.k && t.parentNode === n.str) { zone = 'karty'; if (page === 'szukaj') F.z = 'karty'; S.key(t.k, {}); return; }
      if ((x = wsp(t, 'kl-tab'))) { zone = 'nav'; navI = nr(x); S.ok(); return; }
      if ((x = wsp(t, 'kf-k'))) { zone = 'karty'; F.z = 'keys'; n.k.forEach(function (r, y) { var j = r.indexOf(x); if (j >= 0) { F.r = y; F.c = j; } }); S.ok(); return; }
      if ((x = wsp(t, 'kl-card')) && R) { i = (R.off || 0) + cards.indexOf(x); if (R.i[i]) { zone = 'karty'; F.z = 'karty'; R.c = i; draw(); S.ok(); } return; }
      if (t === n.nx) { zone = 'karty'; S.key(40, {}); return; } if (!R && page !== 'szukaj') { zone = 'karty'; S.ok(); }
    });
    n.root.addEventListener('wheel', function (e) {
      var t = Date.now(), v = Math.abs(e.deltaX) > Math.abs(e.deltaY), k = v ? e.deltaX : e.deltaY, P = pages[page]; if (Math.abs(k) < 4 || t - kolo < 170 || zone === 'ask' || !cur()) return; kolo = t; zone = 'karty'; if (page === 'szukaj') F.z = 'karty';
      if (v) S.key(k > 0 ? 39 : 37, {}); else if (k > 0) S.key(40, {}); else if (P.r) S.key(38, {});
    }, { passive: true });
  }
  function text(e, t) { if (e.textContent !== t) e.textContent = t; }
  function cls(e, c) { if (e.className !== c) e.className = c; }
  function cur() { var P = pages[page]; return P && P.rows[P.r]; }
  function czas(s) { var m = Math.max(0, Math.floor((Date.now() - new Date(s)) / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + m % 60 + ' min'; }
  function setBg(it) {
    var u = !it || it.k === 'kanal' ? '' : it.img.replace('640x360', '1280x720').replace('285x380', '600x800'); if (u === bg) return; bg = u; clearTimeout(bgT);
    bgT = setTimeout(function () { var a = n.p1, b = n.p2, c = 'kl-pic kl-in' + (it && it.k === 'gra' ? ' kl-soft' : ''); if (!u) { a.className = b.className = 'kl-pic'; return; } var im = new Image(); im.onload = function () { if (bg !== u) return; b.style.backgroundImage = 'url("' + u + '")'; b.className = c; a.className = 'kl-pic'; n.p1 = b; n.p2 = a; }; im.src = u; }, 300);
  }
  function draw() {
    if (!S.on) return; var P = pages[page] || { rows: [] }, R = cur(), find = page === 'szukaj', nav = NAV(), i;
    cls(n.root, 'kl' + (find ? ' kl-find' : '') + (R && R.gry ? ' kl-gry' : '') + (R ? '' : ' kl-pusto'));
    if (n.navIn.childNodes.length !== nav.length || n.navT !== nav.join()) { n.navT = nav.join(); n.navIn.textContent = ''; nav.forEach(function (x) { el('div', 'kl-tab', n.navIn, x[1]); }); }
    navI = Math.min(navI, nav.length - 1); var base = page.slice(0, 4) === 'gra:' ? 'gry' : page;
    nav.forEach(function (x, j) { cls(n.navIn.childNodes[j], 'kl-tab' + (zone === 'nav' && j === navI ? ' kl-f' : x[0] === base ? ' kl-cur' : '')); });
    var it = R && R.i[R.c];
    if (R) {
      var show = R.gry ? 7 : 4, off = Math.max(0, Math.min(R.off || 0, R.c)); if (R.c >= off + show) off = R.c - show + 1; R.off = off; text(n.rt, R.t);
      for (i = 0; i < cards.length; i++) {
        var c = cards[i], x = i < show + 1 ? R.i[off + i] : null; c.style.display = i <= show ? '' : 'none'; c.style.visibility = x ? '' : 'hidden'; cls(c, 'kl-card' + (zone === 'karty' && x && off + i === R.c ? ' kl-f' : '')); if (!x || c.it === x) continue; c.it = x;
        if (c.src !== x.img) { c.src = x.img; c.im.style.opacity = 0; c.im.src = x.img; } cls(c.im, x.ava ? 'kl-ava' : ''); c.tag.style.display = x.k === 'live' ? '' : 'none'; text(c.t, x.title); text(c.s, x.k === 'live' ? x.a + (x.v != null ? ' · ' + tys(x.v) : '') : x.a); text(c.s2, '');
      }
      var nx = P.rows[P.r + 1]; text(n.nx, nx ? nx.t : '');
    }
    if (find) drawFind(); else {
      text(n.h, it ? it.title : P.busy ? 'Wczytuję…' : P.err ? 'Brak połączenia' : page === 'obs' ? (api.token() ? 'Nic tu jeszcze nie ma' : 'Zaloguj się, żeby zobaczyć obserwowane kanały') : 'Pusto');
      text(n.m, it ? (it.k === 'live' ? [it.a, it.b, tys(it.v), it.at && czas(it.at)] : [it.a]).filter(Boolean).join(' · ') : P.err ? 'Naciśnij OK, żeby spróbować ponownie.' : '');
      setBg(it);
    }
    n.ask.style.display = zone === 'ask' ? 'block' : 'none'; n.b.forEach(function (b, j) { cls(b, 'kl-btn' + (j === ask ? ' kl-f' : '')); });
  }
  function drawFind() {
    cls(n.tx, 'kf-tx' + (F.q ? ' kf-jest' : '')); text(n.tx, F.q || 'Szukaj kanałów i kategorii'); var L = F.num ? BR.NUM : BR.ABC, on = zone === 'karty' && F.z === 'keys';
    n.k.forEach(function (r, y) { r.forEach(function (k, x) { if (y < 4) text(k, L[y][x]); else if (x === 3) text(k, F.num ? 'ABC' : '123'); cls(k, 'kf-k' + (y === 4 ? ' kf-w' : '') + (on && F.r === y && F.c === x ? ' kl-f' : '')); }); });
    if (on) cards.forEach(function (c) { c.className = 'kl-card'; }); var P = pages.szukaj; text(n.hint, !F.q ? '' : P.busy ? 'Szukam…' : P.rows.length ? '' : F.q.length > 1 ? 'Brak wyników.' : '');
  }
  function find() {
    clearTimeout(F.t); var P = pages.szukaj, q = F.q.trim(), me = ++F.seq; if (q.length < 2) { P.rows = []; P.busy = 0; draw(); return; } P.busy = 1; draw();
    F.t = setTimeout(function () { api.gql('query($q:String!){searchFor(userQuery:$q,platform:"web"){channels{items{... on User{login displayName profileImageURL(width:300) stream{' + ST + '}}}} games{items{... on Game{name displayName viewersCount boxArtURL(width:285,height:380)}}}}}', { q: q }, function (x) {
      if (me !== F.seq) return; var r = x.searchFor || {}, ch = (r.channels && r.channels.items || []).filter(function (u) { return u.login; }), g = (r.games && r.games.items || []).filter(function (y) { return y.name; });
      ch = ch.map(function (u) { return u.stream ? live(u.stream, u) : { k: 'kanal', id: u.login, title: u.displayName, a: 'Offline', b: '', img: u.profileImageURL, ava: 1 }; }).sort(function (a, b) { return (b.k === 'live') - (a.k === 'live'); });
      P.busy = 0; P.r = 0; P.rows = [{ t: 'Kanały', i: ch, c: 0 }, { t: 'Kategorie', i: g.map(gra), c: 0, gry: 1 }].filter(function (y) { return y.i.length; }); draw();
    }); }, 350);
  }
  function type(c) { F.q = (F.q + c).slice(0, 40); find(); }
  function go(p) { if (p.charAt(0) === '/') { router(p); return; } page = p; zone = 'karty'; if (p === 'szukaj') { pages.szukaj = pages.szukaj || { rows: [], r: 0 }; F.z = 'keys'; } else load(p); draw(); }
  function router(p) { if (w.next && w.next.router && KT.gotowe) w.next.router.push(p); else { if (!pend) { api.toast('Jeszcze chwila, Twitch się wczytuje…', 3000); } var t = !pend; pend = p; if (t) var iv = setInterval(function () { if (w.next && w.next.router && KT.gotowe) { clearInterval(iv); var q = pend; pend = null; w.next.router.push(q); } }, 150); } }
  function exit() { if (KT.back) { location.href = KT.back; return; } w.close(); setTimeout(function () { zone = 'karty'; draw(); api.toast('Aby wyjść, naciśnij przycisk Home na pilocie.'); }, 500); }
  S.ok = function () {
    if (zone === 'ask') { if (ask) exit(); else { zone = 'karty'; draw(); } return; }
    if (zone === 'nav') { var x = NAV()[navI][0]; if (x === 'menu') api.menu(); else if (x === 'kadr') location.href = KT.back; else go(x); return; }
    if (page === 'szukaj' && F.z === 'keys') { if (F.r < 4) type((F.num ? BR.NUM : BR.ABC)[F.r][F.c]); else if (F.c === 0) type(' '); else if (F.c === 1) { F.q = F.q.slice(0, -1); find(); } else if (F.c === 2) { F.q = ''; find(); } else { F.num = !F.num; draw(); } return; }
    var R = cur(), it = R && R.i[R.c]; if (!it) { if (pages[page] && pages[page].err) load(page); else if (page === 'obs' && !api.token()) router('/login'); return; }
    if (it.k === 'live') router('/' + it.id); else if (it.k === 'kanal') router('/' + it.id + '/home'); else go('gra:' + it.id);
  };
  S.key = function (c, e) {
    var P = pages[page], R = cur(), L = c === 37, Rr = c === 39, U = c === 38, D = c === 40, B = c === 27 || c === 461 || c === 10009 || c === 8, find1 = page === 'szukaj', nav = NAV();
    if (find1 && zone === 'karty' && e.key && e.key.length === 1 && c !== 13) { type(e.key.toLowerCase()); return; }
    if (find1 && c === 8 && F.q && zone === 'karty' && F.z === 'keys') { F.q = F.q.slice(0, -1); find(); return; }
    if (zone === 'ask') { if (L || Rr) ask = 1 - ask; else if (B) zone = 'karty'; draw(); return; }
    if (B) { if (find1 && F.z === 'karty') F.z = 'keys'; else if (page.slice(0, 4) === 'gra:') page = pages.gry ? 'gry' : 'start'; else if (page !== 'start') page = 'start'; else { zone = 'ask'; ask = 0; } if (zone === 'nav') zone = 'karty'; if (page !== 'szukaj') load(page); draw(); return; }
    if (zone === 'nav') { if (L) navI = Math.max(0, navI - 1); else if (Rr) navI = Math.min(nav.length - 1, navI + 1); else if (D && (R || find1 || page === 'obs' || P && P.err)) zone = 'karty'; draw(); return; }
    function toNav() { zone = 'nav'; var b = page.slice(0, 4) === 'gra:' ? 'gry' : page; nav.forEach(function (x, i) { if (x[0] === b) navI = i; }); }
    if (find1 && F.z === 'keys') { var len = n.k[F.r].length; if (L) F.c = Math.max(0, F.c - 1); else if (Rr) F.c = Math.min(len - 1, F.c + 1); else if (U) { if (!F.r) toNav(); else { if (F.r === 4) F.c = Math.min(8, F.c * 2); F.r--; } } else if (D) { if (F.r < 4) { F.r++; if (F.r === 4) F.c = Math.min(3, Math.floor(F.c / 2)); } else if (R) F.z = 'karty'; } draw(); return; }
    if (L && R) R.c = Math.max(0, R.c - 1); else if (Rr && R) R.c = Math.min(R.i.length - 1, R.c + 1); else if (D && P && P.r < P.rows.length - 1) P.r++; else if (U) { if (P && P.r) P.r--; else if (find1) F.z = 'keys'; else toNav(); } draw();
  };
  var MAP = { '/': '', '/following': 'obs', '/directory': 'gry', '/search': 'szukaj' };
  S.route = function (p) {
    var g = /^\/directory\/game\/([^\/]+)$/.exec(p), t = g ? 'gra:' + decodeURIComponent(g[1]) : MAP[p]; if (t === undefined) { S.on = false; n.root.style.display = 'none'; d.documentElement.classList.remove('kt-start'); return; }
    S.on = true; n.root.style.display = 'block'; d.documentElement.classList.add('kt-start'); var tk = !!api.token(); if (tk !== S.tk) { S.tk = tk; pages.start = pages.obs = null; zone = 'karty'; if (page === 'obs' || page === 'start') page = 'start'; } if (t) page = t; if (zone === 'ask') zone = 'karty'; go(page);
  };
  S.draw = draw; S.init = function (a) { api = a; S.tk = !!a.token(); build(); myszka(); };
  setInterval(function () { if (S.on && !d.hidden && page !== 'szukaj') load(page); }, 60000);
})(window, document);
