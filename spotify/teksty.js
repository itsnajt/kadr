/* Teksty piosenek z czasem kazdego slowa. Zrodla: AMLL TTML DB (po numerze utworu ze Spotify), potem LRCLIB.
   Wynik: { zrodlo, slowa: 'dokladne'|'szacowane'|null, linie: [{ t, k, s: [{ t, k, x }], tl, bg }] } albo { stale: 'tekst bez czasu' } (czas w ms) */
(function (w) {
  'use strict';
  function get(u, cb) { var x = new XMLHttpRequest(); x.open('GET', u); x.timeout = 15000; x.onload = function () { cb(x.status === 200 ? x.responseText : '', x.status); }; x.onerror = x.ontimeout = function () { cb('', 0); }; x.send(); return x; }
  function ms(s) { if (!s) return NaN; var p = String(s).replace('s', '').split(':'), v = 0; p.forEach(function (x) { v = v * 60 + parseFloat(x); }); return Math.round(v * 1000); }
  function norm(s) { s = String(s || '').toLowerCase(); if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s.replace(/ł/g, 'l').replace(/[^\w\u0400-\uffff]+/g, ' ').trim(); }
  function czysty(t) { return String(t || '').replace(/\s+[-–]\s+.*(remaster|version|edit|mix|live|mono|stereo|single|from ).*$/i, '').replace(/\s*[([](feat|ft|with|from)\b[^)\]]*[)\]]/ig, '').trim(); }
  function slowaZTtml(el) {
    var out = [], n = el.firstChild;
    for (; n; n = n.nextSibling) {
      if (n.nodeType === 3) { if (out.length && /\s/.test(n.data)) out[out.length - 1].x = out[out.length - 1].x.replace(/\s+$/, '') + ' '; continue; }
      if (n.nodeType !== 1 || n.getAttribute('ttm:role') || !n.getAttribute('begin')) continue;
      out.push({ t: ms(n.getAttribute('begin')), k: ms(n.getAttribute('end')), x: n.textContent });
    }
    return out.filter(function (s) { return s.x && s.t >= 0; });
  }
  function ttml(txt) {
    var d = new DOMParser().parseFromString(txt, 'text/xml'), ps = d.getElementsByTagName('p'), out = [], dok = false;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], s = slowaZTtml(p), tl = '', bg = null, sp = p.getElementsByTagName('span'), l;
      for (var j = 0; j < sp.length; j++) { var r = sp[j].getAttribute('ttm:role'); if (sp[j].parentNode !== p) continue; if (r === 'x-translation' && (!tl || /^pl/i.test(sp[j].getAttribute('xml:lang') || ''))) tl = sp[j].textContent; if (r === 'x-bg') bg = slowaZTtml(sp[j]); }
      l = { t: ms(p.getAttribute('begin')), k: ms(p.getAttribute('end')), s: s, tl: tl, bg: bg && bg.length ? bg : null };
      if (!s.length) { if (bg && bg.length) { l.s = bg; l.bg = null; } else { var x = p.textContent.trim(); if (!x) continue; l.s = null; l.x = x; } } else dok = true;
      if (l.t >= 0) out.push(l);
    }
    return out.length ? { zrodlo: 'AMLL', slowa: dok ? 'dokladne' : null, linie: out } : null;
  }
  // LRCLIB zapisuje slowa w prostym YAML: czytamy tylko te pola, ktore tam sa
  function wart(s) { s = s.trim(); if (s.charAt(0) === "'") return s.slice(1, -1).replace(/''/g, "'"); if (s.charAt(0) === '"') { try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); } } return s; }
  function plik(txt) {
    var out = [], l = null, s = null, w1 = false, wl = -1;
    txt.split(/\r?\n/).forEach(function (r) {
      if (/^\S/.test(r) && r.charAt(0) !== '-') { w1 = /^lines:/.test(r); return; } if (!w1) return;
      var m = /^(\s*)(- )?(\w+):(.*)$/.exec(r); if (!m) return; var wc = m[1].length + (m[2] ? 2 : 0), v = wart(m[4]);
      if (m[2]) { if (wl < 0) wl = wc; if (wc === wl) { l = { s: [] }; s = null; out.push(l); } else { s = {}; l.s.push(s); } }
      var c = wc === wl ? l : s; if (!c) return;
      if (m[3] === 'text') c.x = v; else if (m[3] === 'start_ms') c.t = +v; else if (m[3] === 'end_ms') c.k = +v;
    });
    out = out.filter(function (x) { return x.t >= 0 && x.x; });
    out.forEach(function (x) { x.s = x.s.filter(function (y) { return y.t >= 0 && y.x; }); x.s.forEach(function (y, i) { var n = x.s[i + 1]; if (!(y.k > y.t)) y.k = n ? n.t : Math.max(y.t + 250, x.k || 0); }); if (!x.s.length) x.s = null; });
    return out;
  }
  function lrc(txt) {
    var out = [], off = 0;
    txt.split(/\r?\n/).forEach(function (r) { var o = /^\[offset:\s*([+-]?\d+)/.exec(r); if (o) off = +o[1]; var t = [], m, re = /\[(\d+):(\d+(?:\.\d+)?)\]/g, e = 0; while ((m = re.exec(r)) && m.index === e) { t.push(Math.round((+m[1] * 60 + +m[2]) * 1000)); e = re.lastIndex; while (r.charAt(e) === ' ' && r.charAt(e + 1) === '[') re.lastIndex = ++e; } var x = r.slice(e).replace(/<\d+:[\d.]+>/g, '').trim(); t.forEach(function (c) { out.push({ t: Math.max(0, c - off), x: x }); }); });
    out.sort(function (a, b) { return a.t - b.t; }); out.forEach(function (l, i) { l.k = out[i + 1] ? out[i + 1].t : l.t + 6000; }); return out.filter(function (l) { return l.x; });
  }
  // Gdy zrodlo zna tylko poczatek linii, dzielimy jej czas na slowa wedlug dlugosci
  function szacuj(l, nast) {
    var x = l.x.match(/\S+\s*/g) || [l.x], dl = x.reduce(function (a, b) { return a + b.trim().length + 1.6; }, 0), do1 = Math.max(400, (nast || l.k || l.t + 5000) - l.t - 120), d = Math.min(do1, dl * 92 + 350), t = l.t;
    l.s = x.map(function (y) { var c = d * (y.trim().length + 1.6) / dl, s = { t: Math.round(t), k: Math.round(t + c), x: y }; t += c; return s; });
    if (!(l.k > l.t) || l.k > t + 900) l.k = Math.round(t);
  }
  function gotowe(r) {
    var z = false; r.linie.sort(function (a, b) { return a.t - b.t; });
    r.linie.forEach(function (l, i) { if (!l.s || !l.s.length) { z = true; szacuj(l, r.linie[i + 1] && r.linie[i + 1].t); } else { var o = l.s[l.s.length - 1]; if (!(l.k >= o.k)) l.k = o.k; } });
    r.slowa = z && r.slowa !== 'dokladne' ? 'szacowane' : 'dokladne'; return r;
  }
  function lrclib(u, cb) {
    var ty = czysty(u.tytul), ar = u.artysci[0] || '';
    get('https://lrclib.net/api/search?track_name=' + encodeURIComponent(ty) + '&artist_name=' + encodeURIComponent(ar), function (txt, st) {
      var l = []; try { l = JSON.parse(txt) || []; } catch (e) {}
      var na = norm(ar), nt = norm(ty), sek = u.czas / 1000;
      l = l.filter(function (x) { var a = norm(x.artistName), t = norm(x.trackName); return Math.abs(x.duration - sek) <= 4 && (a.indexOf(na) >= 0 || na.indexOf(a) >= 0) && (t.indexOf(nt) >= 0 || nt.indexOf(t) >= 0); });
      function pkt(x) { return (x.hasWordSync && x.lyricsfile ? 100 : x.syncedLyrics ? 50 : x.plainLyrics ? 10 : 0) - Math.abs(x.duration - sek) * 8; }
      l.sort(function (a, b) { return pkt(b) - pkt(a); }); var x = l[0];
      if (!x) { cb(null, st === 0 || st >= 500); return; } if (x.instrumental && !x.syncedLyrics) { cb({ instr: true }); return; }
      if (x.hasWordSync && x.lyricsfile) { var p = plik(x.lyricsfile); if (p.length) { cb(gotowe({ zrodlo: 'LRCLIB', slowa: p.some(function (y) { return y.s; }) ? 'dokladne' : null, linie: p })); return; } }
      if (x.syncedLyrics) { var s = lrc(x.syncedLyrics); if (s.length) { cb(gotowe({ zrodlo: 'LRCLIB', slowa: null, linie: s })); return; } }
      cb(x.plainLyrics ? { zrodlo: 'LRCLIB', stale: x.plainLyrics } : null);
    });
  }
  var pam = {}, kol = [];
  // u: { id, tytul, artysci: [], czas }; cb dostaje wynik albo null; drugi argument true = blad sieci, warto sprobowac pozniej
  w.Teksty = { szukaj: function (u, cb) {
    if (pam[u.id]) { cb(pam[u.id]); return; }
    function daj(r, blad) { if (r || !blad) { pam[u.id] = r || {}; kol.push(u.id); if (kol.length > 30) delete pam[kol.shift()]; } cb(r || {}, blad); }
    if (!/^[A-Za-z0-9]{22}$/.test(u.id)) { lrclib(u, daj); return; }
    get('https://raw.githubusercontent.com/amll-dev/amll-ttml-db/main/spotify-lyrics/' + u.id + '.ttml', function (t) { var r = null; if (t) try { r = ttml(t); } catch (e) {} if (r) daj(gotowe(r)); else lrclib(u, daj); });
  }, test: { ttml: ttml, plik: plik, lrc: lrc, gotowe: gotowe, czysty: czysty } };
})(typeof window === 'undefined' ? globalThis : window);
