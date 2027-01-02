/* Spotify w Kadrze: start, szukanie i ekran „Teraz gra” z tekstem podswietlanym slowo po slowie. */
(function (w, d) {
  'use strict';
  var A = d.getElementById('app'), H = d.documentElement, Sp = w.Sp, DEMO = /[?&]demo/.test(location.search), back = '';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function el(t, c, p, x) { var e = d.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (p) p.appendChild(e); return e; }
  function text(e, t) { if (e.textContent !== t) e.textContent = t; }
  function cls(e, c) { if (e.className !== c) e.className = c; }
  try { back = decodeURIComponent((/[?&]back=([^&]+)/.exec(location.search) || [])[1] || '') || sessionStorage.getItem('ks-back') || ''; } catch (e) {}
  if (!/^(https:\/\/itsnajt\.github\.io\/kadr\/|http:\/\/(127\.0\.0\.1|localhost|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})(:\d{1,5})?\/)(index\.html)?$/.test(back)) back = '';
  try { sessionStorage.setItem('ks-back', back); } catch (e) {}
  var cfg = { fx: 1, tl: 1, tekst: 1 }; try { var z = JSON.parse(ls('ks-ust') || '{}'); for (var k in z) cfg[k] = z[k]; } catch (e) {}
  function zapisz() { ls('ks-ust', JSON.stringify(cfg)); H.classList.toggle('fx', !!cfg.fx); } H.classList.toggle('fx', !!cfg.fx);
  var dym = null, dymT = 0; function toast(t, ms) { if (!dym) dym = el('div', 'dym', A); dym.textContent = t; dym.style.opacity = 1; clearTimeout(dymT); dymT = setTimeout(function () { dym.style.opacity = 0; }, ms || 3500); }
  function obr(l, min) { l = (l || []).slice().sort(function (a, b) { return (a.width || 0) - (b.width || 0); }); for (var i = 0; i < l.length; i++) if ((l[i].width || 640) >= min) return l[i].url; return l.length ? l[l.length - 1].url : ''; }
  function kto(l) { return (l || []).map(function (a) { return a.name; }).join(', '); }
  function czas(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  /* ================= stan odtwarzania ================= */
  var G = { id: '', gra: false, poz: 0, kiedy: 0, dl: 0, dev: '', devN: '', los: false, pow: 'off', gl: -1, t: null }, wst = false;
  function zeg() { return w.performance.now(); }
  function teraz() { return Math.min(G.dl || 1e9, G.gra ? G.poz + zeg() - G.kiedy : G.poz); }
  function ustaw(t, poz, gra, at) {
    var nowy = t && t.id !== G.id, roz = Math.abs(poz - teraz()), zm = gra !== G.gra;
    if (nowy && G.t && !wst) { byly.push(G.t); byly = byly.slice(-20); } if (t) { G.t = t; G.id = t.id || t.uri; G.uri = t.uri; G.tyt = t.name; G.art = kto(t.artists) || t.show && t.show.name || ''; G.arty = (t.artists || []).map(function (a) { return a.name; }); G.dl = t.duration_ms; G.img = obr(t.album && t.album.images || t.images, 300); G.img2 = obr(t.album && t.album.images || t.images, 60); }
    if (nowy || zm || roz > 350) { G.poz = poz; G.kiedy = at || zeg(); G.gra = gra; if (!nowy) { skacz = roz > 2500; if (skacz && wyb >= 0) { clearTimeout(wybT); wyb = -1; if (S2.z === 'ly') S2.z = 'g'; uloz(idx); } przelicz(); skacz = false; } }
    if (nowy) { if (kol[0] && kol[0].id === t.id) kol.shift(); nowyUtwor(); if (kol.length < 3 || !ocz) kolejka(); } rysujStan();
  }
  var zwolnij = 0, skacz = false, pollT = 0, cicho = 0, ocz = null, kol = [], byly = [], kolT = 0;
  function oczekuj(o) { ocz = ocz || {}; for (var k in o) ocz[k] = o[k]; ocz.do = zeg() + 4000; }
  function zgodne(j) { return !(ocz.id && j.item.id !== ocz.id || ocz.gra !== undefined && j.is_playing !== ocz.gra || ocz.los !== undefined && j.shuffle_state !== ocz.los || ocz.pow !== undefined && j.repeat_state !== ocz.pow || ocz.poz && Math.abs(j.progress_ms - teraz()) > 2500 || ocz.gl !== undefined && j.device && Math.abs(j.device.volume_percent - ocz.gl) > 3); }
  // Nastepne utwory bierzemy z wyprzedzeniem, wiec „dalej” zmienia ekran od razu
  function kolejka() { clearTimeout(kolT); if (DEMO) return; var id = G.id; kolT = setTimeout(function () { Sp.api('GET', 'me/player/queue', null, function (j, st) { if (st === 200 && j && id === G.id) kol = (j.queue || []).filter(function (x) { return x && x.id; }).slice(0, 12); }); }, 1200); }
  function poll() {
    clearTimeout(pollT); if (DEMO || !Sp.zalogowany() || d.hidden) { pollT = setTimeout(poll, 3000); return; }
    var t0 = zeg(); Sp.api('GET', 'me/player?additional_types=track,episode', null, function (j, st) {
      var t1 = zeg(), zost = G.gra ? G.dl - teraz() : 1e9; pollT = setTimeout(poll, Math.max(700, Math.min(Date.now() < zwolnij ? 6000 : np.on ? 1500 : 5000, zost + 400))); if (st === 429) zwolnij = Date.now() + 120000; if (t0 < cicho) return;
      if (ocz && st === 200 && j && j.item) { if (zeg() < ocz.do && !zgodne(j)) { clearTimeout(pollT); pollT = setTimeout(poll, 900); return; } ocz = null; } else if (ocz && zeg() < ocz.do) return;
      if (st === 204 || st === 200 && (!j || !j.item)) { if (j && j.device) { G.dev = j.device.id; G.devN = j.device.name; } if (G.gra) { G.gra = false; przelicz(); rysujStan(); } return; } if (st !== 200) return;
      G.dev = j.device && j.device.id || ''; G.devN = j.device && j.device.name || ''; G.los = j.shuffle_state; G.pow = j.repeat_state; G.gl = j.device && j.device.supports_volume !== false && j.device.volume_percent != null ? j.device.volume_percent : -1; if (G.dev && G.dev === Sp.sdkId) { rysujStan(); return; }
      ustaw(j.item, j.progress_ms + (j.is_playing ? (t1 - t0) / 2 : 0), j.is_playing, t1); pierwsze();
    });
  }
  function sdkStan(s, blad) { if (blad) { toast('Spotify nie odtworzyło tu tego utworu.'); return; } if (!s || !s.track_window || !s.track_window.current_track) return; var t = s.track_window.current_track; G.dev = Sp.sdkId; G.devN = Sp.pc ? 'Komputer (Kadr)' : 'Telewizor (Kadr)'; G.los = s.shuffle; G.pow = ['off', 'context', 'track'][s.repeat_mode] || 'off'; t.duration_ms = s.duration; if (ocz && zeg() < ocz.do && ocz.id && t.id !== ocz.id) return; if (G.gl < 0) G.gl = 100; ustaw(t, s.position, !s.paused); }
  // Polecenia ida po kolei. Nowsze tego samego rodzaju zastepuje to, ktore jeszcze czeka.
  var czk = [], leci = false;
  function cmd(m, sc, b, po) {
    cicho = zeg() + 400; if (DEMO) return; var p = sc.split('?')[0], rod = p === 'me/player/pause' ? 'me/player/play' : p;
    if (!/next|previous/.test(p)) czk = czk.filter(function (x) { return x.rod !== rod || x.b && !b; }); czk.push({ m: m, sc: sc, b: b, po: po, rod: rod, p: p }); dalej();
  }
  function dalej() {
    if (leci || !czk.length) return; leci = true; var x = czk.shift(), id = G.dev || Sp.sdkId, g = id && id === Sp.sdkId && Sp.gracz && Sp.gracz();
    function kon(bl) { leci = false; cicho = zeg(); if (bl) { ocz = null; czk = []; } if (czk.length) dalej(); else { clearTimeout(pollT); pollT = setTimeout(poll, bl ? 200 : 700); } }
    // ta karta gra sama: odtwarzacz slucha od razu, bez drogi przez internet
    var me = g && !x.b && { 'me/player/play': 'resume', 'me/player/pause': 'pause', 'me/player/next': 'nextTrack', 'me/player/previous': 'previousTrack', 'me/player/seek': 'seek', 'me/player/volume': 'setVolume' }[x.p];
    if (me) { var a = +(/=(\d+)/.exec(x.sc) || [])[1]; (me === 'seek' ? g.seek(a) : me === 'setVolume' ? g.setVolume(a / 100) : g[me]()).then(function () { kon(); if (x.po) x.po(); }, function () { kon(true); }); return; }
    Sp.api(x.m, x.sc + (id ? (x.sc.indexOf('?') < 0 ? '?' : '&') + 'device_id=' + id : ''), x.b, function (j, st) {
      if (st === 404 || !id && st >= 400) { kon(true); urzadzenia('Gdzie ma grać?', function (y) { G.dev = y; cmd(x.m, x.sc, x.b, x.po); }); return; }
      var er = j && j.error || {}, pr = /premium/i.test((er.reason || '') + (er.message || ''));
      if (st === 403) { if (pr) toast('Sterowanie wymaga Spotify Premium.'); else if (x.rod !== 'me/player/play' || x.b) toast('To urządzenie na to nie pozwala.'); } else if (st === 429) toast('Spotify prosi o chwilę przerwy.'); else if (!st) toast('Brak połączenia ze Spotify.'); else if (st < 300 && x.po) x.po();
      kon(!(st >= 200 && st < 300));
    });
  }
  function pauza() { wcisnij('gra'); var g = !G.gra; G.poz = teraz(); G.kiedy = zeg(); G.gra = g; przelicz(); rysujStan(); oczekuj({ gra: g }); cmd('PUT', g ? 'me/player/play' : 'me/player/pause'); }
  // Przewijanie: ekran reaguje od razu, a do Spotify leci tylko miejsce, na ktorym sie skonczylo
  var przT = 0;
  function przewin(ms, czekaj) {
    ms = Math.max(0, Math.min(G.dl - 500, ms)); G.poz = ms; G.kiedy = zeg(); if (czekaj) krok(); else { przelicz(); rysujStan(); } oczekuj({ poz: 1 }); clearTimeout(przT);
    function wyslij() { if (czekaj) przelicz(); cmd('PUT', 'me/player/seek?position_ms=' + Math.round(teraz())); } if (czekaj) przT = setTimeout(wyslij, 450); else wyslij();
  }
  function skok(n) {
    wcisnij(n > 0 ? 'dal' : 'wst'); clearTimeout(przT); if (DEMO) { przewin(0); return; } if (n < 0 && teraz() > 4000) { przewin(0); return; }
    var t = n > 0 ? G.pow === 'track' ? null : kol.shift() : byly.pop(), st = G.t; if (t) { if (n < 0 && st) kol.unshift(st); ocz = null; oczekuj({ id: t.id, gra: true }); wst = n < 0; ustaw(t, 0, true); wst = false; } else if (st) { ocz = null; G.poz = 0; G.kiedy = zeg(); przelicz(); }
    cmd('POST', n > 0 ? 'me/player/next' : 'me/player/previous');
  }
  function losowo() { wcisnij('los'); G.los = !G.los; kol = []; oczekuj({ los: G.los }); rysujStan(); cmd('PUT', 'me/player/shuffle?state=' + G.los); kolejka(); }
  function powtarzaj() { wcisnij('pow'); G.pow = { off: 'context', context: 'track', track: 'off' }[G.pow]; oczekuj({ pow: G.pow }); rysujStan(); toast({ off: 'Bez powtarzania', context: 'Powtarzam wszystko', track: 'Powtarzam ten utwór' }[G.pow], 1500); cmd('PUT', 'me/player/repeat?state=' + G.pow); }
  var glT = 0;
  function glosn(n) { if (G.gl < 0) { toast('Głośność tego urządzenia zmienisz tylko na nim.'); return; } G.gl = Math.max(0, Math.min(100, Math.round((G.gl + n) / 5) * 5)); oczekuj({ gl: G.gl }); toast('Głośność ' + G.gl + '%', 1200); clearTimeout(glT); glT = setTimeout(function () { cmd('PUT', 'me/player/volume?volume_percent=' + G.gl); }, 250); }

  /* ================= teraz gra ================= */
  var np = { on: false }, N = {}, L = null, idx = -2, lnE = [], okno = 0, wyb = -1, wybT = 0, pop = 0;
  function budujNp() {
    N.r = el('div', 'np', A); N.t = [el('div', 'np-tlo', N.r), el('div', 'np-tlo', N.r)]; N.t.forEach(function (t) { t.c = [el('canvas', '', t), el('canvas', '', t), el('canvas', '', t)]; }); el('div', 'np-cien', N.r);
    var l = el('div', 'np-l', N.r); N.ok = el('div', 'np-ok', l); N.ty = el('div', 'np-t', l); N.ar = el('div', 'np-a', l); N.p = el('div', '', el('div', 'np-p', l)); var c = el('div', 'np-c', l); N.c1 = el('span', '', c); N.c2 = el('span', '', c); 
    var g = el('div', 'np-g', l); N.g = {}; [['los', 'm', 'M17 3l5 4-5 4V8.2h-1.6c-1.2 0-2 .5-2.8 1.6l-4 5.6C7.500 17 6 17.800 4 17.800H2v-2.200h2c1.200 0 2-.5 2.800-1.600l4-5.600C11.900 6.800 13.400 6 15.400 6H17zM2 6h2c2 0 3.500.8 4.700 2.400l.3.4-1.400 1.900-.8-1.100C6 8.600 5.200 8.200 4 8.200H2zM17 13l5 4-5 4v-3h-1.600c-2 0-3.500-.8-4.600-2.400l-.3-.4 1.400-1.900.8 1.100c.7 1.100 1.500 1.600 2.700 1.600H17z'], ['wst', '', 'M12 5.800v12.400c0 .8-.9 1.300-1.600.8L1.700 12.800a1 1 0 0 1 0-1.600L10.400 5c.7-.5 1.600 0 1.600.8zM22.500 5.800v12.400c0 .8-.9 1.300-1.600.8l-8.700-6.200a1 1 0 0 1 0-1.600L20.900 5c.7-.5 1.600 0 1.600.8z'], ['gra', 's', ''], ['dal', '', 'M12 5.800v12.400c0 .8.9 1.300 1.600.8l8.700-6.200a1 1 0 0 0 0-1.600L13.600 5c-.7-.5-1.600 0-1.600.8zM1.500 5.800v12.400c0 .8.9 1.300 1.600.8l8.700-6.200a1 1 0 0 0 0-1.600L3.100 5c-.7-.5-1.600 0-1.600.8z'], ['pow', 'm', 'M7 5h10a5 5 0 0 1 5 5v1h-2.200v-1A2.800 2.800 0 0 0 17 7.200H7V10L2.500 6.100 7 2.200zM17 19H7a5 5 0 0 1-5-5v-1h2.200v1A2.800 2.800 0 0 0 7 16.800h10V14l4.500 3.900L17 21.800z'], ['opc', 'm', 'M5 9.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM12 9.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM19 9.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z']].forEach(function (x) { var b = el('div', x[1], g); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + x[2] + '"/></svg>'; N.g[x[0]] = b; });
    N.d = el('div', 'np-d', l); N.ly = el('div', 'ly', N.r);
  }
  // Tlo z okladki: zmniejszamy ja do kilku plam i powiekszamy, wiec rozmycie nic nie kosztuje telewizora
  function tlo(src) {
    var im = new Image(), id = G.id; im.onload = function () {
      if (id !== G.id) return; var t = N.t[1]; N.t.reverse(); t.c.forEach(function (c, i) {
        c.width = c.height = 160; var x = c.getContext('2d'), m = d.createElement('canvas'), y; m.width = m.height = 10; y = m.getContext('2d'); y.imageSmoothingQuality = 'high';
        // kazda warstwa bierze inny wycinek okladki, wiec plamy mieszaja sie jak ciecz
        var W = im.naturalWidth || im.width, H2 = im.naturalHeight || im.height, cz = [[0, 0, 1], [.35, .1, .6], [.05, .4, .55]][i]; y.drawImage(im, W * cz[0], H2 * cz[1], W * cz[2], H2 * cz[2], 0, 0, 10, 10);
        var a = d.createElement('canvas'); a.width = a.height = 40; var b = a.getContext('2d'); b.imageSmoothingQuality = 'high'; b.drawImage(m, 0, 0, 40, 40); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, 160, 160);
        x.globalCompositeOperation = 'saturation'; x.globalAlpha = .22; x.fillStyle = '#f30'; x.fillRect(0, 0, 160, 160); x.globalCompositeOperation = 'source-over'; x.globalAlpha = .2; x.fillStyle = '#000'; x.fillRect(0, 0, 160, 160);
        x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; if (i) { var g = x.createRadialGradient(80, 80, 12, 80, 80, 79); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(0, 0, 160, 160); }
      }); t.className = 'np-tlo on'; N.t[1].className = 'np-tlo';
    }; im.src = src;
  }
  function nowyUtwor() {
    N.ok.style.backgroundImage = G.img ? 'url("' + G.img + '")' : ''; text(N.ty, G.tyt); text(N.ar, G.art); if (G.img2 || G.img) tlo(G.img2 || G.img); L = null; lnE = []; N.ly.textContent = ''; idx = -2; wyb = -1; if (S2.z === 'ly') S2.z = 'g'; pop = +ls('ks-pop-' + G.id) || 0; N.r.classList.remove('bez');
    if (!cfg.tekst) { N.r.classList.add('bez'); return; } var id = G.id; el('div', 'ly-brak', N.ly, 'Szukam tekstu…');
    if (DEMO) { tekst(Teksty.test.gotowe({ zrodlo: 'Demo', slowa: null, linie: Teksty.test.lrc(DEMOT) })); return; }
    Teksty.szukaj({ id: id, tytul: G.tyt, artysci: G.arty, czas: G.dl }, function (r, blad) { if (id === G.id) tekst(r, blad); });
  }
  function slowa(p, l) { var rtl = /[\u0590-\u08ff]/.test(l.map(function (s) { return s.x; }).join('')); if (rtl) p.dir = 'rtl'; return l.map(function (s) { var e = el('span', 'w' + (rtl ? ' r' : ''), p, s.x); e.s = s; return e; }); }
  function tekst(r, blad) {
    N.ly.textContent = ''; lnE = []; idx = -2; L = null;
    if (!r.linie) { if (r.stale) { N.st = el('div', 'ly-st', N.ly, r.stale); N.st.y = 0; } else if (r.instr) el('div', 'ly-brak', N.ly, 'Utwór instrumentalny'); else if (blad) el('div', 'ly-brak', N.ly, 'Nie udało się pobrać tekstu'); else N.r.classList.add('bez'); G.zr = r.stale ? r.zrodlo + ', bez czasu' : ''; rysujStan(); return; }
    G.zr = r.zrodlo + (r.slowa === 'dokladne' ? ', słowo po słowie' : ', czas słów szacowany'); L = []; var k0 = 0;
    r.linie.forEach(function (l) { if (l.t - k0 > 4500) L.push({ t: k0 + (k0 ? 300 : 0), k: l.t - 250, kr: 1 }); L.push(l); k0 = Math.max(k0, l.k); });
    L.forEach(function (l) {
      var e = el('div', 'ln', N.ly), t = el('div', 'tx', e); e.w = [];
      if (l.kr) t.className = 'tx kro'; if (l.kr) for (var i = 0; i < 3; i++) { var k = el('span', 'kr', t), c = (l.k - l.t) / 3; k.s = { t: l.t + c * i, k: l.t + c * (i + 1) }; e.w.push(k); }
      else { e.w = slowa(t, l.s); if (l.bg) e.w = e.w.concat(slowa(el('div', 'bg', t), l.bg)); if (l.tl && cfg.tl) el('div', 'tl', t, l.tl); } lnE.push(e);
    });
    wys(); rysujStan(); H.classList.add('zaraz'); uloz(-1); krok(); void N.ly.offsetWidth; H.classList.remove('zaraz'); // pierwsze ulozenie bez animacji
  }
  function wys() { var y = 0, odst = w.innerWidth * .027; lnE.forEach(function (e) { e.y = y; e.h = e.offsetHeight; y += e.h + odst; }); }
  function anim(i) { var e = lnE[i], t = teraz() - pop; if (!e) return; e.w.forEach(function (x) { var s = x.s, dl = Math.max(60, s.k - s.t); x.classList.remove('a'); x.classList.toggle('dl', dl > 850); }); void e.offsetWidth; e.w.forEach(function (x) { var s = x.s, dl = Math.max(60, s.k - s.t), op = s.t - t; x.style.animationDuration = dl + 'ms,' + Math.max(450, Math.min(1400, dl)) + 'ms'; x.style.animationDelay = op + 'ms,' + op + 'ms'; x.classList.add('a'); }); }
  function przelicz() { if (!L) return; if (idx >= 0) anim(idx); krok(); }
  function uloz(cel, przegl) {
    var c = lnE[Math.max(0, cel)]; if (!c) return; var sr = przegl ? w.innerHeight * .44 - c.h / 2 : w.innerHeight * .3, vh = w.innerHeight; cls(N.ly, 'ly' + (przegl ? ' przegl' : ''));
    lnE.forEach(function (e, i) {
      var y = e.y - c.y + sr, r = i - cel, a = Math.abs(r), vis = y > -e.h - vh * .5 && y < vh * 1.4; cls(e, 'ln' + (i === idx ? ' on' : '') + (a && !przegl ? ' d' + Math.min(5, a) : '') + (przegl && i === cel ? ' wyb' : '') + (r < 0 ? ' po' : '') + (vis ? '' : ' ukryta'));
      e.style.transitionDelay = cfg.fx && vis && !przegl && !skacz && r > 0 ? Math.min(r, 7) * 52 + 'ms' : ''; e.style.transform = 'translate3d(0,' + Math.round(y) + 'px,0)';
    });
  }
  function krok() {
    if (!L) return; var t = teraz() - pop, i = idx; if (i < 0 || !L[i] || L[i].t > t) i = -1; while (i + 1 < L.length && L[i + 1].t - 60 <= t) i++;
    if (i !== idx) { var s = lnE[idx]; idx = i; if (s) s.w.forEach(function (x) { x.classList.remove('a'); }); if (i >= 0) anim(i); if (wyb < 0) uloz(i); else uloz(wyb, true); }
  }
  function petla() { if (np.on && !d.hidden) { krok(); var t = teraz(); N.p.style.transform = 'scaleX(' + (G.dl ? t / G.dl : 0) + ')'; text(N.c1, czas(t)); text(N.c2, '-' + czas(G.dl - t)); if (DEMO && t >= G.dl - 300) przewin(0); } setTimeout(petla, G.gra ? 50 : 250); }
  var IKG = 'M6 3.600h4a.9.9 0 0 1 .9.9v15a.9.9 0 0 1-.9.9H6a.9.9 0 0 1-.9-.9v-15A.9.9 0 0 1 6 3.600zM14 3.600h4a.9.9 0 0 1 .9.9v15a.9.9 0 0 1-.9.9h-4a.9.9 0 0 1-.9-.9v-15a.9.9 0 0 1 .9-.9z', IKS = 'M6 4.300v15.400c0 1 1 1.600 1.900 1.100l13-7.700a1.300 1.300 0 0 0 0-2.200l-13-7.700C7 2.700 6 3.300 6 4.300z';
  function wcisnij(k) { var b = N.g[k]; b.classList.add('wc'); setTimeout(function () { b.classList.remove('wc'); }, 140); }
  function rysujStan() { var ik = G.gra ? IKG : IKS, p = N.g.gra.querySelector('path'); if (p.getAttribute('d') !== ik) p.setAttribute('d', ik); N.g.los.classList.toggle('on', G.los); N.g.pow.classList.toggle('on', G.pow !== 'off'); N.g.pow.classList.toggle('jeden', G.pow === 'track'); N.r.classList.toggle('pauza', !G.gra); text(N.d, [G.devN, G.zr].filter(Boolean).join('  ·  ')); if (!np.on) rysuj(); }
  // Pilot w „Teraz gra”: rzad przyciskow, nad nim pasek, z prawej tekst
  var GUZ = ['los', 'wst', 'gra', 'dal', 'pow', 'opc'], S2 = { z: 'g', i: 2 }, sT = 0;
  function rysS(on) { GUZ.forEach(function (k, i) { N.g[k].classList.toggle('wyb', on && S2.z === 'g' && S2.i === i); }); N.p.parentNode.classList.toggle('wyb', on && S2.z === 'p'); }
  function ster() { rysS(true); clearTimeout(sT); sT = setTimeout(spocz, 6000); }
  function spocz() { clearTimeout(sT); S2.z = 'g'; S2.i = 2; rysS(false); }
  function nacisnij(k) { if (k === 'gra') pauza(); else if (k === 'wst') skok(-1); else if (k === 'dal') skok(1); else if (k === 'los') losowo(); else if (k === 'pow') powtarzaj(); else ustawienia(); }
  function npKlaw(c, e) {
    var l = c === 37, p = c === 39, g = c === 38, dl = c === 40, txt = L || N.st && N.st.parentNode;
    if (c === 32) { if (!e.repeat) pauza(); return; }
    if (WST[c]) { if (S2.z === 'ly') { doPrz(); ster(); } else { pokaz(false); wczytaj(); } return; }
    if (S2.z === 'ly') { if (g || dl) wybierz(g ? -1 : 1); else if (l) doPrz(); else if (c === 13 && wyb >= 0) { var t = L[wyb].t + pop; doPrz(); przewin(t); } ster(); return; }
    if (S2.z === 'p') { if (l || p) { powt = e.repeat ? powt + 1 : 0; przewin(teraz() + (l ? -1 : 1) * (powt > 25 ? 15000 : powt > 8 ? 10000 : 5000), true); } else if (dl) S2.z = 'g'; else if (g) { if (!e.repeat) doMenu(); return; } else if (c === 13 && !e.repeat) pauza(); ster(); return; }
    if (c === 13) { if (!e.repeat) { ster(); nacisnij(GUZ[S2.i]); } return; }
    if (l) S2.i = Math.max(0, S2.i - 1); else if (p && S2.i < 5) S2.i++; else if (p && e.repeat) return; else if (g) { powt = 0; S2.z = 'p'; } else if ((dl || p) && txt) { S2.z = 'ly'; wybierz(0); } ster();
  }
  function doMenu() { pokaz(false); strefa = 'nav'; NAV().forEach(function (x, i) { if (x[0] === 'np') navI = i; }); wczytaj(); rysuj(); }
  function doPrz() { S2.z = 'g'; S2.i = 2; clearTimeout(wybT); wyb = -1; uloz(idx); }
  function pokaz(on) { spocz(); np.on = on; N.r.classList.toggle('on', on); if (on) { bezR = 0; if (L) { wys(); uloz(idx); przelicz(); } } else rysuj(); }
  function wybierz(n) { if (!L) { if (N.st && N.st.parentNode) { N.st.y = Math.max(0, N.st.y + n * w.innerHeight * .3); N.st.style.transform = 'translateY(' + -N.st.y + 'px)'; } return; } var i = wyb < 0 ? Math.max(0, idx) : wyb; if (n || L[i] && L[i].kr) do i += n || 1; while (L[i] && L[i].kr); if (!L[i]) return; wyb = i; uloz(wyb, true); clearTimeout(wybT); wybT = setTimeout(function () { wyb = -1; if (S2.z === 'ly') spocz(); uloz(idx); }, 6000); }

  /* ================= start i szukanie ================= */
  var BR = ['abcdefghi', 'jklmnopqr', 'stuvwxyz0', 'ąćęłńóśźż'], BN = ['123456789', "0_-.,:!?&", "'+@#%()/*", '$€=;~^<>|'], FN = ['Spacja', 'Usuń', 'Wyczyść', '123'];
  var n = {}, kart = [], str = 'start', PG = { start: { w: [], r: 0 }, szukaj: { w: [], r: 0 } }, strefa = 'karty', navI = 0, F = { q: '', r: 0, c: 0, num: false, z: 'kl', s: 0 }, bg = '', bgT = 0, bezR = 0;
  function NAV() { var l = [['start', 'Start'], ['szukaj', 'Szukaj']]; if (G.id) l.push(['np', 'Teraz gra']); l.push(['dev', 'Urządzenia'], ['ust', 'Ustawienia']); if (back) l.push(['kadr', 'Kadr']); return l; }
  function buduj() {
    n.r = el('div', 'kl ks-kw', A); n.p1 = el('div', 'kl-pic', n.r); n.p2 = el('div', 'kl-pic', n.r); el('div', 'kl-dim', n.r); var i = el('div', 'kl-info', n.r); n.h = el('div', 'kl-h', i); n.m = el('div', 'kl-meta', i);
    n.kf = el('div', 'kf', n.r); var f = el('div', 'kf-field', n.kf); el('div', 'kf-lupa', f); n.tx = el('div', 'kf-tx', f); var ks = el('div', 'kf-keys', n.kf); n.k = [0, 1, 2, 3].map(function () { var r = el('div', 'kf-row', ks), a = []; for (var j = 0; j < 9; j++) a.push(el('div', 'kf-k', r)); return a; }); var fr = el('div', 'kf-row', ks); n.k.push(FN.map(function (x) { return el('div', 'kf-k kf-w', fr, x); })); n.hi = el('div', 'kf-hint', n.kf);
    n.lo = el('div', 'kl-low', n.r); n.rt = el('div', 'kl-rt', n.lo); n.cs = el('div', 'kl-cards', n.lo); for (var j = 0; j < 9; j++) { var c = el('div', 'kl-card', n.cs); c.b = el('div', 'kl-box', c); c.im = el('img', '', c.b); c.im.onload = function () { this.style.opacity = 1; }; c.t = el('div', 'kl-t', c); c.s = el('div', 'kl-s', c); kart.push(c); } n.nx = el('div', 'kl-next', n.lo); n.nav = el('div', 'kl-nav-in', el('div', 'kl-nav', n.r));
  }
  function utw(t, kon) { return t && t.id && { uri: t.uri, kon: kon, t: t.name, s: kto(t.artists), i: obr(t.album && t.album.images, 300), d: obr(t.album && t.album.images, 600), typ: 'Utwór', r: t }; }
  function zb(a, typ) { return a && a.uri && { uri: a.uri, t: a.name, s: a.artists ? kto(a.artists) : a.owner ? a.owner.display_name || '' : '', i: obr(a.images, 300), d: obr(a.images, 600), typ: typ }; }
  function bezP(l) { var j = {}; return l.filter(function (x) { if (!x || j[x.uri]) return false; return j[x.uri] = 1; }); }
  function wczytaj() {
    var P = PG.start; if (P.bz || Date.now() - (P.at || 0) < 240000) return; P.bz = 1; if (DEMO) { P.w = demoRz(); P.bz = 0; P.at = Date.now(); rysuj(); return; }
    var wy = [], ile = 5, zle = 0; function daj(i, t, l, st) { if (st !== 200) zle++; l = bezP(l || []); if (l.length) wy[i] = { t: t, k: l, c: 0 }; if (--ile) return; P.bz = 0; var s = P.w; P.w = wy.filter(Boolean); P.w.forEach(function (r) { s.forEach(function (o) { if (o.t === r.t) { r.c = Math.min(o.c, r.k.length - 1); r.off = o.off; } }); }); P.r = Math.min(P.r, Math.max(0, P.w.length - 1)); P.bl = zle === 5; P.at = zle === 5 ? 0 : Date.now(); rysuj(); }
    function it(j, f) { return (j && j.items || []).map(f); }
    Sp.api('GET', 'me/player/recently-played?limit=40', null, function (j, s) { daj(0, 'Ostatnio słuchane', it(j, function (x) { return utw(x.track, x.context && /playlist|album/.test(x.context.uri) ? x.context.uri : ''); }), s); });
    Sp.api('GET', 'me/playlists?limit=40', null, function (j, s) { daj(1, 'Twoje playlisty', it(j, function (x) { return zb(x, 'Playlista'); }), s); });
    Sp.api('GET', 'me/top/tracks?limit=40&time_range=short_term', null, function (j, s) { daj(2, 'Najczęściej słuchane', it(j, function (x) { return utw(x); }), s); });
    Sp.api('GET', 'me/tracks?limit=40', null, function (j, s) { daj(3, 'Polubione', it(j, function (x) { return utw(x.track || x.item); }), s); });
    Sp.api('GET', 'me/albums?limit=40', null, function (j, s) { daj(4, 'Zapisane albumy', it(j, function (x) { return zb(x.album, 'Album'); }), s); });
  }
  function szukaj() { var P = PG.szukaj, q = F.q.trim(), me = ++F.s; clearTimeout(F.t); if (q.length < 2) { P.w = []; P.bz = 0; rysuj(); return; } P.bz = 1; rysuj(); F.t = setTimeout(function () { Sp.api('GET', 'search?type=track,album,playlist,artist&limit=10&q=' + encodeURIComponent(q), null, function (j, st) { if (me !== F.s) return; function l(k, f) { return bezP((j && j[k] && j[k].items || []).map(f)); } P.bz = 0; P.r = 0; P.bl = st !== 200; P.w = [{ t: 'Utwory', k: l('tracks', function (x) { return utw(x, x && x.album && x.album.uri); }) }, { t: 'Wykonawcy', o: 1, k: l('artists', function (x) { return zb(x, 'Wykonawca'); }) }, { t: 'Albumy', k: l('albums', function (x) { return zb(x, 'Album'); }) }, { t: 'Playlisty', k: l('playlists', function (x) { return zb(x, 'Playlista'); }) }].filter(function (r) { r.c = 0; return r.k.length; }); rysuj(); }); }, 400); }
  function rz() { var P = PG[str]; return P.w[P.r]; }
  function tloK(it) { var u = it && it.d || ''; if (u === bg) return; bg = u; clearTimeout(bgT); bgT = setTimeout(function () { var a = n.p1, b = n.p2; if (!u) { a.className = b.className = 'kl-pic'; return; } var im = new Image(); im.onload = function () { if (bg !== u) return; b.style.backgroundImage = 'url("' + u + '")'; b.className = 'kl-pic kl-in'; a.className = 'kl-pic'; n.p1 = b; n.p2 = a; }; im.src = u; }, 280); }
  function rysuj() {
    if (np.on) return; var P = PG[str], R = rz(), fi = str === 'szukaj', nv = NAV(), i; cls(n.r, 'kl ks-kw' + (fi ? ' kl-find' : '') + (R ? '' : ' kl-pusto') + (R && R.o ? ' ks-okr' : '')); navI = Math.min(navI, nv.length - 1);
    if (n.nt !== nv.join()) { n.nt = nv.join(); n.nav.textContent = ''; nv.forEach(function (x) { el('div', 'kl-tab', n.nav, x[1]); }); } nv.forEach(function (x, j) { cls(n.nav.childNodes[j], 'kl-tab' + (strefa === 'nav' && j === navI ? ' kl-f' : x[0] === str ? ' kl-cur' : '')); });
    var kf = fi && F.z === 'kl' && strefa === 'karty', it = R && R.k[R.c];
    if (R) { var il = fi ? 8 : 6, off = Math.max(0, Math.min(R.off || 0, R.c)); if (R.c >= off + il) off = R.c - il + 1; R.off = off; text(n.rt, R.t); for (i = 0; i < kart.length; i++) { var c = kart[i], x = i <= il ? R.k[off + i] : null; c.style.visibility = x ? '' : 'hidden'; c.style.display = i <= il ? '' : 'none'; cls(c, 'kl-card' + (strefa === 'karty' && !kf && x && off + i === R.c ? ' kl-f' : '')); if (!x || c.it === x) continue; c.it = x; if (c.src !== x.i) { c.src = x.i; c.im.style.opacity = 0; if (x.i) c.im.src = x.i; else c.im.removeAttribute('src'); } text(c.t, x.t); text(c.s, x.s); } text(n.nx, P.w[P.r + 1] ? P.w[P.r + 1].t : ''); }
    if (fi) { cls(n.tx, 'kf-tx' + (F.q ? ' kf-jest' : '')); text(n.tx, F.q || 'Szukaj muzyki'); n.k.forEach(function (r, y) { r.forEach(function (e, x) { if (y < 4) text(e, (F.num ? BN : BR)[y][x]); else if (x === 3) text(e, F.num ? 'ABC' : '123'); cls(e, 'kf-k' + (y === 4 ? ' kf-w' : '') + (kf && F.r === y && F.c === x ? ' kl-f' : '')); }); }); text(n.hi, F.q.length < 2 ? '' : P.bz ? 'Szukam…' : P.bl ? 'Brak połączenia ze Spotify.' : P.w.length ? '' : 'Brak wyników.'); }
    else { text(n.h, it ? it.t : P.bz ? 'Wczytuję…' : P.bl ? 'Brak połączenia ze Spotify' : 'Nic tu jeszcze nie ma'); text(n.m, it ? [it.typ, it.s].filter(Boolean).join(' · ') : P.bl ? 'Naciśnij OK, żeby spróbować ponownie.' : ''); } tloK(fi ? null : it);
  }
  function graj(it, R) {
    if (DEMO) { pokaz(true); return; } var b; if (/:track:/.test(it.uri)) { if (it.kon) b = { context_uri: it.kon, offset: { uri: it.uri } }; else b = { uris: R.k.slice(R.k.indexOf(it)).concat(R.k.slice(0, R.k.indexOf(it))).map(function (x) { return x.uri; }) }; } else b = { context_uri: it.uri };
    kol = []; ocz = null; if (it.r) { oczekuj({ id: it.r.id, gra: true }); ustaw(it.r, 0, true); pokaz(true); } else toast('Włączam: ' + it.t, 2000); cmd('PUT', 'me/player/play', b, function () { if (!it.r) setTimeout(function () { pokaz(true); }, 900); });
  }
  function ok() {
    if (strefa === 'nav') { var x = NAV()[navI][0]; if (x === 'np') pokaz(true); else if (x === 'dev') urzadzenia('Gdzie ma grać?', przenies); else if (x === 'ust') ustawienia(); else if (x === 'kadr') location.href = back; else { str = x; strefa = 'karty'; if (x === 'start') wczytaj(); else F.z = 'kl'; rysuj(); } return; }
    if (str === 'szukaj' && F.z === 'kl') { if (F.r < 4) F.q += (F.num ? BN : BR)[F.r][F.c]; else if (F.c === 0) F.q += ' '; else if (F.c === 1) F.q = F.q.slice(0, -1); else if (F.c === 2) F.q = ''; else { F.num = !F.num; rysuj(); return; } F.q = F.q.slice(0, 60); szukaj(); return; }
    var R = rz(); if (R) graj(R.k[R.c], R); else if (PG.start.bl) wczytaj();
  }
  function klawisz(c, e) {
    var P = PG[str], R = rz(), l = c === 37, p = c === 39, g = c === 38, dl = c === 40, B = WST[c], fi = str === 'szukaj', nv = NAV();
    if (fi && strefa === 'karty' && e.key && e.key.length === 1) { F.q += e.key.toLowerCase(); szukaj(); return; } if (fi && c === 8 && F.q && F.z === 'kl') { F.q = F.q.slice(0, -1); szukaj(); return; }
    if (c === 32 && G.id) { pauza(); return; }
    if (B) { if (fi && F.z !== 'kl') F.z = 'kl'; else if (fi) str = 'start'; else if (P.r) P.r = 0; else { wyjscie(); return; } strefa = 'karty'; rysuj(); return; }
    function doNav() { strefa = 'nav'; nv.forEach(function (x, i) { if (x[0] === str) navI = i; }); }
    if (strefa === 'nav') { if (l) navI = Math.max(0, navI - 1); else if (p) navI = Math.min(nv.length - 1, navI + 1); else if (dl && (R || fi)) strefa = 'karty'; rysuj(); return; }
    if (fi && F.z === 'kl') { if (l) F.c = Math.max(0, F.c - 1); else if (p) F.c = Math.min(n.k[F.r].length - 1, F.c + 1); else if (g) { if (!F.r) doNav(); else { if (F.r === 4) F.c = Math.min(8, F.c * 2); F.r--; } } else if (dl) { if (F.r < 4) { F.r++; if (F.r === 4) F.c = Math.min(3, F.c >> 1); } else if (R) F.z = 'kr'; } rysuj(); return; }
    if (l && R) R.c = Math.max(0, R.c - 1); else if (p && R) R.c = Math.min(R.k.length - 1, R.c + 1); else if (dl && P.r < P.w.length - 1) P.r++; else if (g) { if (P.r) P.r--; else if (fi) F.z = 'kl'; else doNav(); } rysuj();
  }
  function wyjscie() { lista(back ? 'Wrócić do Kadru?' : 'Zamknąć Spotify?', function () { return [{ t: 'Zostań', f: zamknij }, { t: back ? 'Wróć do Kadru' : 'Zamknij', f: function () { zamknij(); if (back) location.href = back; else { w.close(); toast('Aby wyjść, naciśnij przycisk Home na pilocie.'); } } }]; }); }

  /* ================= okna z lista ================= */
  var O = null;
  function lista(t, poz, info) { zamknij(); O = { t: t, poz: poz, info: info, i: 0, r: el('div', 'ok', A) }; O.l = el('div', 'ok-l', O.r); O.rys = function () { var l = poz(); O.i = Math.min(O.i, l.length - 1); O.l.textContent = ''; el('div', 'ok-t', O.l, O.t); l.forEach(function (x, i) { var e = el('div', 'ok-p' + (i === O.i ? ' kl-f' : ''), O.l); el('span', '', e, x.t); el('em', '', e, x.v || ''); }); var s = typeof info === 'function' ? info() : info; if (s) el('div', 'ok-i', O.l, s); }; O.rys(); }
  function zamknij() { if (O) { A.removeChild(O.r); O = null; } }
  function przenies(id) { G.dev = id; Sp.api('PUT', 'me/player', { device_ids: [id], play: true }, function (j, st) { toast(st < 300 && st ? 'Gram na wybranym urządzeniu.' : 'Nie udało się przełączyć.'); setTimeout(poll, 800); }); }
  function urzadzenia(t, f) {
    var l = null; if (DEMO) { toast('To tylko pokaz, bez konta.'); return; }
    lista(t, function () { return (l || []).map(function (x) { return { t: x.id === Sp.sdkId ? (Sp.pc ? 'Ten komputer' : 'Ten telewizor') : x.name, v: x.is_active ? 'gra' : '', f: function () { zamknij(); f(x.id); } }; }).concat([{ t: 'Odśwież', f: bierz }]); }, function () { return !l ? 'Szukam urządzeń…' : (l.length ? '' : 'Nie widzę żadnego urządzenia. Otwórz Spotify na telefonie albo komputerze i naciśnij „Odśwież”. ') + (Sp.sdk === 'nie' ? (Sp.pc ? 'Ta karta' : 'Ten telewizor') + ' nie zagra sama: '.replace('sama', Sp.pc ? 'sama' : 'sam') + Sp.czemu + '. Może za to pokazywać okładkę i tekst, a muzyka poleci z innego urządzenia.' : Sp.sdk === 'czeka' ? 'Odtwarzacz jeszcze się łączy.' : ''); });
    function bierz() { Sp.api('GET', 'me/player/devices', null, function (j) { l = (j && j.devices || []).filter(function (x) { return x.id && !x.is_restricted; }); if (O && O.t === t) O.rys(); }); } bierz();
  }
  function tn(k, po) { return function () { cfg[k] = cfg[k] ? 0 : 1; zapisz(); if (po) po(); }; }
  function odn() { var s = G.id; G.id = ''; G.id = s; if (s) nowyUtwor(); }
  function ustawienia() {
    lista(np.on ? 'Odtwarzanie' : 'Ustawienia', function () {
      var l = []; if (G.id) l.push({ t: 'Losowo', v: G.los ? 'Tak' : 'Nie', f: losowo }, { t: 'Powtarzanie', v: { off: 'Nie', context: 'Wszystko', track: 'Utwór' }[G.pow], f: powtarzaj }); if (G.id && G.gl >= 0) l.unshift({ t: 'Głośność', v: '‹ ' + G.gl + '% ›', f: function (k) { glosn(k ? k * 5 : G.gl >= 100 ? -90 : 10); } });
      l.push({ t: 'Gdzie gra', v: G.devN, f: function () { urzadzenia('Gdzie ma grać?', przenies); } }, { t: 'Tekst piosenki', v: cfg.tekst ? 'Tak' : 'Nie', f: tn('tekst', odn) });
      if (L) l.push({ t: 'Przesuń tekst', v: (pop > 0 ? '+' : '') + (pop / 1000).toFixed(1).replace('.', ',') + ' s', f: function (k) { pop = Math.max(-5000, Math.min(5000, pop + (k || 1) * 100)); ls('ks-pop-' + G.id, pop); przelicz(); } });
      l.push({ t: 'Tłumaczenie', v: cfg.tl ? 'Jeśli jest' : 'Nie', f: tn('tl', odn) }, { t: 'Efekty', v: cfg.fx ? 'Pełne' : 'Lekkie', f: tn('fx') }); if (!DEMO) l.push({ t: 'Wyloguj', f: function () { zamknij(); Sp.wyloguj(); } }); return l;
    }, function () { return 'Jeśli obraz się tnie, ustaw efekty na lekkie.' + (L ? ' Gdy tekst się rozjeżdża, przesuń go strzałkami w lewo lub prawo.' : ''); });
  }

  /* ================= pilot ================= */
  var WST = { 8: 1, 27: 1, 461: 1, 10009: 1 }, powt = 0;
  function jedz(e) { if (e.ctrlKey || e.metaKey || e.altKey || e.keyCode > 111 && e.keyCode < 124) return; e.preventDefault(); e.stopPropagation(); }
  d.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; H.classList.remove('mysz'); var c = e.keyCode; Sp.dotyk(); bezR = Date.now(); jedz(e);
    if (c === 406 || c === 405) { if (e.repeat) return; if (O) zamknij(); else if (!lg.on) ustawienia(); return; }
    if (O) { var l = O.poz(); if (c === 38) O.i = (O.i + l.length - 1) % l.length; else if (c === 40) O.i = (O.i + 1) % l.length; else if ((c === 37 || c === 39) && l[O.i].v) l[O.i].f(c === 37 ? -1 : 1); else if (WST[c]) { zamknij(); if (np.on) ster(); return; } else if (c === 13 && !e.repeat) { var x = l[O.i], o = O; if (x) x.f(); if (O !== o) return; } if (O) O.rys(); return; }
    if (lg.on) { if (c === 13) { if (!e.repeat) lgOk(); } else lgKlaw(c, e); return; } if (c === 179 || c === 10252) { pauza(); return; } if (c === 415 && !G.gra || c === 19 && G.gra || c === 413 && G.gra) { pauza(); return; } if (c === 417 || c === 176 || c === 425) { skok(1); return; } if (c === 412 || c === 177 || c === 424) { skok(-1); return; }
    if (np.on) npKlaw(c, e); else if (c === 13) { if (!e.repeat || str === 'szukaj' && F.z === 'kl' && F.r === 4 && F.c === 1) ok(); } else klawisz(c, e);
  }, true);
  setInterval(function () { if (!np.on && !O && !lg.on && G.gra && !d.hidden && str === 'start' && Date.now() - bezR > 45000) pokaz(true); }, 5000);

  /* ================= logowanie ================= */
  var lg = { on: false, i: 0 }, prz = null;
  function lgRys() { if (!lg.r) { lg.r = el('div', 'lg', A); var i = el('div', 'lg-i', lg.r); lg.h = el('h1', '', i); lg.p = [el('p', '', i), el('p', '', i), el('p', '', i)]; lg.b = el('div', 'lg-b', i); lg.q = el('div', 'lg-q', lg.r); } lg.r.classList.toggle('on', lg.on); }
  function guz() { var l = Sp.pc ? [{ t: 'Zaloguj się', f: function () { if (lg.u) w.open(lg.u + '&k=1', '_blank'); } }] : []; l.push({ t: 'Zobacz pokaz', f: function () { location.search = '?demo'; } }); if (back) l.push({ t: 'Kadr', f: function () { location.href = back; } }); return l; }
  function lgGuz() { lg.b.textContent = ''; guz().forEach(function (x, i) { el('div', 'kl-btn' + (i === lg.i ? ' kl-f' : ''), lg.b, x.t); }); }
  function logowanie(bl) {
    lg.on = true; lgRys(); pokaz(false); text(lg.h, Sp.pc ? 'Spotify w Kadrze' : 'Spotify na telewizorze'); text(lg.p[0], bl || (Sp.pc ? 'Naciśnij „Zaloguj się”. Otworzy się nowa karta, a Kadr połączy się sam. Możesz też zeskanować kod telefonem.' : '') || 'Zeskanuj kod telefonem i zaloguj się w Spotify. Telewizor połączy się sam.'); text(lg.p[1], 'Za pierwszym razem zobaczysz, jak założyć darmowy Client ID. Trwa to ok. 2 minuty.'); text(lg.p[2], 'Potrzebne jest konto Premium, tego wymaga Spotify.'); lgGuz(); lg.q.textContent = '';
    if (prz) prz(); var s = function () { prz = Sp.paruj(function (u) { lg.u = u; var q = w.qrcode(0, 'M'); q.addData(u); q.make(); lg.q.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }, function (ok, b, o) { if (ok) wejdz(); else logowanie(b === 'siec' ? 'Brak połączenia ze Spotify. Zeskanuj nowy kod.' : 'Spotify odrzuciło logowanie (' + (o || b) + '). Zeskanuj nowy kod.'); }); };
    if (w.qrcode) s(); else { var x = d.createElement('script'); x.src = 'qr.min.js'; x.onload = s; d.head.appendChild(x); }
  }
  function lgKlaw(c) { var l = guz(); if (c === 37) lg.i = Math.max(0, lg.i - 1); else if (c === 39) lg.i = Math.min(l.length - 1, lg.i + 1); else if (WST[c] && back) { location.href = back; return; } lgGuz(); }
  function lgOk() { guz()[lg.i].f(); }
  var raz = false; function pierwsze() { if (!raz) { raz = true; if (G.gra && !O) pokaz(true); } }
  function wejdz() { if (prz) { prz(); prz = null; } lg.on = false; lgRys(); PG.start.at = 0; wczytaj(); rysuj(); poll(); Sp.wlaczTv(function () { if (O) O.rys(); }, sdkStan); }
  Sp.wylogowano = function () { G.id = ''; G.gra = false; G.devN = ''; PG.start = { w: [], r: 0 }; raz = false; logowanie(); };

  /* ================= pokaz bez konta ================= */
  // Tekst i okladki napisane na potrzeby pokazu, to nie jest zadna prawdziwa piosenka
  var DEMOT = '[00:05.50]Wieczór zapala okna na osiedlu\n[00:09.20]i każde świeci trochę inaczej\n[00:13.10]ktoś nuci refren stojąc przy oknie\n[00:17.00]a całe miasto cicho mu wtóruje\n[00:21.40]Słowo po słowie robi się jaśniej\n[00:25.30]aż cały ekran płynie kolorem\n[00:29.40]i nawet pilot\n[00:31.60]tańczy na stole\n[00:40.00]Słowo po słowie robi się jaśniej\n[00:44.00]a potem\n[00:46.00]cisza\n';
  function demoOk(i, s) { var c = d.createElement('canvas'); c.width = c.height = s; var x = c.getContext('2d'), P = [['#ff5e3a', '#ff2a68', '#5856d6'], ['#1d976c', '#93f9b9', '#0b486b'], ['#f7971e', '#ffd200', '#d53369'], ['#00c6ff', '#0072ff', '#7b2ff7'], ['#ee9ca7', '#b24592', '#333399'], ['#34e89e', '#0f3443', '#f9d423'], ['#c31432', '#240b36', '#ff9966']][i % 7], g = x.createLinearGradient(0, 0, s, s); g.addColorStop(0, P[0]); g.addColorStop(1, P[2]); x.fillStyle = g; x.fillRect(0, 0, s, s); x.fillStyle = P[1]; x.globalAlpha = .85; x.beginPath(); x.arc(s * (.3 + .07 * i), s * .62, s * .27, 0, 7); x.fill(); x.fillStyle = '#fff'; x.globalAlpha = .28; x.beginPath(); x.arc(s * .7, s * (.25 + .04 * i), s * .14, 0, 7); x.fill(); return c.toDataURL(); }
  function demoRz() { var t = ['Okna', 'Neon', 'Piasek', 'Fala', 'Zmierzch', 'Las', 'Żar'], im = t.map(function (x, i) { return demoOk(i, 400); }); function r(n, s, o) { return { t: n, c: 0, k: t.map(function (x, i) { var j = (i + o) % 7; return { uri: 'demo:' + n + i, t: t[j] + s, s: 'Pokaz', i: im[j], d: im[j], typ: 'Pokaz' }; }) }; } return [r('Ostatnio słuchane', '', 0), r('Twoje playlisty', ' mix', 2), r('Zapisane albumy', ' LP', 4)]; }

  buduj(); budujNp();
  /* ================= mysz i komputer ================= */
  if (Sp.pc) H.classList.add('pc');
  function ktory(e, c) { while (e && e !== A && e.classList) { if (e.classList.contains(c)) return e; e = e.parentNode; } return null; }
  function nr(e) { return [].indexOf.call(e.parentNode.childNodes, e); }
  function pelny() { if (d.fullscreenElement) d.exitFullscreen(); else if (H.requestFullscreen) H.requestFullscreen(); }
  function wroc() { if (O) zamknij(); else if (lg.on) { if (back) location.href = back; } else if (np.on) { pokaz(false); wczytaj(); } else klawisz(27, {}); }
  var ms = el('div', 'ms', A), kolo = 0, myszT = 0;
  [['Wróć', wroc], ['Opcje', function () { if (O) zamknij(); else if (!lg.on) ustawienia(); }, ' ms-op'], ['Pełny ekran', pelny]].forEach(function (x) { el('div', 'ms-b' + (x[2] || ''), ms, x[0]).fn = x[1]; });
  n.str = el('div', 'kl-str', n.lo); el('div', '', n.str, '‹').k = 37; el('div', '', n.str, '›').k = 39;
  d.addEventListener('mousemove', function (e) {
    if (!e.movementX && !e.movementY) return; H.classList.add('mysz'); clearTimeout(myszT); myszT = setTimeout(function () { H.classList.remove('mysz'); }, 3000); bezR = Date.now();
    var x; if (O) { if ((x = ktory(e.target, 'ok-p')) && nr(x) - 1 !== O.i) { O.i = nr(x) - 1; [].forEach.call(O.l.querySelectorAll('.ok-p'), function (p, i) { p.classList.toggle('kl-f', i === O.i); }); } return; }
    if (lg.on) { if ((x = ktory(e.target, 'kl-btn')) && nr(x) !== lg.i) { lg.i = nr(x); [].forEach.call(lg.b.childNodes, function (p, i) { p.classList.toggle('kl-f', i === lg.i); }); } return; }
    if (np.on) return; if ((x = ktory(e.target, 'kl-tab'))) { if (strefa !== 'nav' || navI !== nr(x)) { strefa = 'nav'; navI = nr(x); rysuj(); } return; }
    if ((x = ktory(e.target, 'kl-card'))) { var R = rz(), i = kart.indexOf(x); if (R && i < (str === 'szukaj' ? 8 : 6) && R.k[R.off + i] && (strefa !== 'karty' || R.c !== R.off + i || str === 'szukaj' && F.z === 'kl')) { strefa = 'karty'; F.z = 'kr'; R.c = R.off + i; rysuj(); } return; }
  });
  d.addEventListener('click', function (e) {
    var t = e.target, x, i; Sp.dotyk(); bezR = Date.now(); if ((x = ktory(t, 'ms-b'))) { x.fn(); return; }
    if (O) { if ((x = ktory(t, 'ok-p'))) { var o = O, z; O.i = nr(x) - 1; z = O.poz()[O.i]; if (z) z.f(); if (O === o) O.rys(); } else if (!ktory(t, 'ok-l')) zamknij(); return; }
    if (lg.on) { if ((x = ktory(t, 'kl-btn'))) { lg.i = nr(x); lgOk(); } return; }
    if (np.on) {
      for (i in N.g) if (N.g[i].contains(t)) { nacisnij(i); return; } if (ktory(t, 'np-p')) return; if (N.ok === t) { pauza(); return; }
      if (L && (x = ktory(t, 'ln')) && (i = lnE.indexOf(x)) >= 0 && !L[i].kr) { clearTimeout(wybT); wyb = -1; przewin(L[i].t + pop); uloz(idx); } return;
    }
    if (t.k && t.parentNode === n.str) { strefa = 'karty'; if (str === 'szukaj') F.z = 'kr'; klawisz(t.k, {}); return; }
    if ((x = ktory(t, 'kl-tab'))) { strefa = 'nav'; navI = nr(x); ok(); return; }
    if ((x = ktory(t, 'kf-k'))) { strefa = 'karty'; F.z = 'kl'; n.k.forEach(function (r, y) { var j = r.indexOf(x); if (j >= 0) { F.r = y; F.c = j; } }); ok(); return; }
    if ((x = ktory(t, 'kl-card'))) { var R = rz(); i = (R.off || 0) + kart.indexOf(x); if (R.k[i]) { strefa = 'karty'; F.z = 'kr'; R.c = i; rysuj(); graj(R.k[i], R); } return; }
    if (t === n.nx) { strefa = 'karty'; klawisz(40, {}); return; } if (PG.start.bl && str === 'start') wczytaj();
  });
  // pasek: klikniecie albo przeciagniecie
  var ciag = false; function zPaska(e, kon) { var b = N.p.parentNode.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * G.dl; if (kon) przewin(t); else { G.poz = t; G.kiedy = zeg(); krok(); } }
  d.addEventListener('mousedown', function (e) { if (np.on && !O && !e.button && ktory(e.target, 'np-p')) { ciag = true; e.preventDefault(); oczekuj({ poz: 1 }); zPaska(e); } });
  w.addEventListener('mousemove', function (e) { if (ciag) { oczekuj({ poz: 1 }); zPaska(e); } });
  w.addEventListener('mouseup', function (e) { if (ciag) { ciag = false; zPaska(e, true); } });
  d.addEventListener('contextmenu', function (e) { e.preventDefault(); wroc(); });
  d.addEventListener('wheel', function (e) {
    var t = Date.now(), v = Math.abs(e.deltaX) > Math.abs(e.deltaY), k = v ? e.deltaX : e.deltaY; if (Math.abs(k) < 4 || t - kolo < (np.on ? 110 : 170) || lg.on || O) return; kolo = t; bezR = t;
    if (np.on) { if (v) return; if (ktory(e.target, 'np-l')) glosn(k > 0 ? -5 : 5); else wybierz(k > 0 ? 1 : -1); return; } if (strefa === 'nav') strefa = 'karty'; var P = PG[str]; if (v) { if (str === 'szukaj') F.z = 'kr'; klawisz(k > 0 ? 39 : 37, {}); } else if (k > 0) { if (str === 'szukaj') F.z = 'kr'; klawisz(40, {}); } else if (P.r) klawisz(38, {});
  }, { passive: true });
  petla(); w.addEventListener('resize', function () { odNowa(); });
  // Czcionka wczytuje sie przy pierwszym tekscie i zmienia wysokosci linijek
  function odNowa() { if (!L) return; H.classList.add('zaraz'); wys(); uloz(wyb >= 0 ? wyb : idx, wyb >= 0); void N.ly.offsetWidth; H.classList.remove('zaraz'); }
  if (d.fonts) { if (d.fonts.load) d.fonts.load('700 40px InterV', 'aą').then(odNowa, function () {}); if (d.fonts.addEventListener) d.fonts.addEventListener('loadingdone', odNowa); }
  d.addEventListener('visibilitychange', function () { if (!d.hidden) { poll(); przelicz(); } });
  if (DEMO) { wczytaj(); var o = demoOk(0, 640); G.devN = 'Pokaz'; ustaw({ id: 'demo', uri: 'demo', name: 'Okna', artists: [{ name: 'Pokaz Kadru' }], album: { images: [{ url: o, width: 640 }] }, duration_ms: 52000 }, 0, true); pokaz(true); }
  else if (Sp.zalogowany()) wejdz(); else logowanie();
})(window, document);
