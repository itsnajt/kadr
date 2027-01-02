/* Most miedzy telefonem a telewizorem: malutki klient MQTT po WebSocket, przez dwa publiczne serwery naraz.
   Tresc jest zaszyfrowana (AES-GCM) kluczem z kodu QR, wiec serwery widza tylko losowy temat i szum. */
(function (w) {
  'use strict';
  var SER = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  function utf(s) { s = unescape(encodeURIComponent(s)); var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function tekst(a) { var s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return s; }
  function b64(a) { return btoa(tekst(a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function z64(s) { s = atob(s.replace(/-/g, '+').replace(/_/g, '/')); var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function pole(s) { var b = utf(s); return [b.length >> 8, b.length & 255].concat([].slice.call(b)); }
  function pakiet(t, b) { var n = b.length, l = []; do { var x = n % 128; n = n >> 7; l.push(n ? x | 128 : x); } while (n); return new Uint8Array([t].concat(l, b)); }
  // polacz(temat, odebrano(tekst), gotowe()) -> { wyslij(temat, tekst), koniec() }
  function polacz(temat, odebrano, gotowe) {
    var g = [], koniec = false, kol = [];
    function jeden(url) {
      if (koniec) return; var s, puls = 0, buf = []; try { s = new WebSocket(url, 'mqtt'); } catch (e) { return; } s.binaryType = 'arraybuffer'; s.ok = false; g.push(s);
      s.onopen = function () { s.send(pakiet(16, pole('MQTT').concat([4, 2, 0, 60], pole('kadr' + b64(crypto.getRandomValues(new Uint8Array(12))).replace(/[-_]/g, 'x'))))); };
      s.onmessage = function (e) {
        buf = buf.concat([].slice.call(new Uint8Array(e.data)));
        for (;;) {
          var n = 0, m = 1, i = 1; for (;;) { if (i >= buf.length) return; n += (buf[i] & 127) * m; m *= 128; if (!(buf[i++] & 128)) break; if (i > 5) { s.close(); return; } }
          if (buf.length < i + n) return; var t = buf[0] >> 4, b = buf.slice(i, i + n); buf = buf.slice(i + n);
          if (t === 2) { if (b[1]) { s.close(); return; } s.send(pakiet(130, [0, 1].concat(pole(temat), [0]))); puls = setInterval(function () { if (s.readyState === 1) s.send(new Uint8Array([192, 0])); }, 30000); }
          else if (t === 9) { s.ok = true; kol.forEach(function (p) { s.send(p); }); if (gotowe) gotowe(); }
          else if (t === 3) { var l = b[0] * 256 + b[1], x = tekst(b.slice(2 + l)); if (x) odebrano(x); }
        }
      };
      s.onclose = function () { clearInterval(puls); g.splice(g.indexOf(s), 1); if (!koniec) setTimeout(function () { jeden(url); }, 4000); };
    }
    SER.forEach(jeden);
    return {
      // zachowaj: serwer trzyma wiadomosc, az druga strona ja odbierze i skasuje (pusta tresc)
      wyslij: function (t, x, zachowaj) { var p = pakiet(zachowaj ? 49 : 48, pole(t).concat([].slice.call(utf(x)))); kol.push(p); g.forEach(function (s) { if (s.ok) s.send(p); }); },
      koniec: function () { koniec = true; g.slice().forEach(function (s) { s.close(); }); }
    };
  }
  function klucz(k, f) { return crypto.subtle.importKey('raw', z64(k), 'AES-GCM', false, [f]); }
  w.Most = {
    polacz: polacz,
    szyfruj: function (k, x, cb) { var iv = crypto.getRandomValues(new Uint8Array(12)); klucz(k, 'encrypt').then(function (c) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, c, utf(x)); }).then(function (r) { cb(b64(iv) + '.' + b64(new Uint8Array(r))); }); },
    odszyfruj: function (k, x, cb) { try { var p = x.split('.'); klucz(k, 'decrypt').then(function (c) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: z64(p[0]) }, c, z64(p[1])); }).then(function (r) { cb(decodeURIComponent(escape(tekst(new Uint8Array(r))))); }, function () {}); } catch (e) {} }
  };
})(window);
