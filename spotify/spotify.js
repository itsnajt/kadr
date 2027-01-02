/* Polaczenie ze Spotify: tylko oficjalne Web API i Web Playback SDK. Logowanie PKCE, bez zadnego tajnego klucza.
   Telefon oddaje telewizorowi jednorazowy kod; klucz, bez ktorego kod jest bezuzyteczny, nie opuszcza telewizora. */
(function (w) {
  'use strict';
  var SC = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing user-read-recently-played user-top-read user-library-read playlist-read-private playlist-read-collaborative';
  var DOM = location.origin + location.pathname.replace(/[^\/]*$/, ''), RED = DOM + 'telefon.html';
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var pc = /Windows|Macintosh|CrOS|X11; Linux x86_64/.test(navigator.userAgent) && !/vidaa|hisense|smart-?tv/i.test(navigator.userAgent);
  var tok = get('ks-tok'), S = w.Sp = { red: RED, pc: pc, zalogowany: function () { return !!(tok && tok.r); }, sdk: '', sdkId: '', wylogowano: null };
  function b64(a) { return btoa(String.fromCharCode.apply(null, new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function los(n) { return b64(crypto.getRandomValues(new Uint8Array(n))); }
  function form(o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); }
  function token(o, cb) {
    var x = new XMLHttpRequest(); x.open('POST', 'https://accounts.spotify.com/api/token'); x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded'); x.timeout = 15000;
    x.onload = function () { var j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} if (x.status === 200 && j.access_token) { tok = { c: o.client_id, a: j.access_token, r: j.refresh_token || o.refresh_token, e: Date.now() + (j.expires_in - 60) * 1000 }; set('ks-tok', tok); cb(true); } else cb(false, j.error || String(x.status), j.error_description || ''); };
    x.onerror = x.ontimeout = function () { cb(false, 'siec', ''); }; x.send(form(o));
  }
  var czeka = null;
  function swiezy(cb) {
    if (!tok) { cb(''); return; } if (tok.e > Date.now()) { cb(tok.a); return; } if (czeka) { czeka.push(cb); return; } czeka = [cb];
    token({ grant_type: 'refresh_token', refresh_token: tok.r, client_id: tok.c }, function (ok, bl) { var l = czeka; czeka = null; if (!ok && bl === 'invalid_grant') S.wyloguj(); l.forEach(function (f) { f(ok && tok ? tok.a : ''); }); });
  }
  S.wyloguj = function () { tok = null; set('ks-tok', null); if (gracz) { try { gracz.disconnect(); } catch (e) {} gracz = null; S.sdk = S.sdkId = ''; } if (S.wylogowano) S.wylogowano(); };
  var stop = 0;
  S.api = function (m, sc, b, cb, raz) {
    cb = cb || function () {}; if (Date.now() < stop) { cb(null, 429); return; }
    swiezy(function (t) {
      if (!t) { cb(null, 0); return; } var x = new XMLHttpRequest(); x.open(m, 'https://api.spotify.com/v1/' + sc); x.setRequestHeader('Authorization', 'Bearer ' + t); if (b) x.setRequestHeader('Content-Type', 'application/json'); x.timeout = 12000;
      x.onload = function () {
        if (x.status === 401 && !raz && tok) { tok.e = 0; S.api(m, sc, b, cb, 1); return; } if (x.status === 429) stop = Date.now() + (+x.getResponseHeader('Retry-After') || 5) * 1000;
        var j = null; try { j = x.responseText ? JSON.parse(x.responseText) : null; } catch (e) {} cb(j, x.status);
      };
      x.onerror = x.ontimeout = function () { cb(null, 0); }; x.send(b ? JSON.stringify(b) : null);
    });
  };
  /* ---- logowanie ---- */
  function skrot(v, cb) { crypto.subtle.digest('SHA-256', new Uint8Array(v.split('').map(function (c) { return c.charCodeAt(0); }))).then(function (h) { cb(b64(h)); }); }
  S.adres = function (cid, ch, st) { return 'https://accounts.spotify.com/authorize?' + form({ client_id: cid, response_type: 'code', redirect_uri: RED, code_challenge_method: 'S256', code_challenge: ch, state: st, scope: SC }); };
  S.paruj = function (qr, wynik) { // telefon: QR -> logowanie -> kod wraca zaszyfrowany przez most.js
    var v = los(48), tu = null, s = los(32), temat = 'kadr-' + los(18).replace(/[-_]/g, 'x'), es = null, koniec = false;
    skrot(v, function (ch) {
      if (koniec) return; qr(RED + '#p=' + temat + '&c=' + ch + '&s=' + s); es = w.Most.polacz(temat, function (x) { w.Most.odszyfruj(s, x, function (t) { var j; try { j = JSON.parse(t); } catch (e) { return; } mam(j); }); });
      function mam(j) {
        if (koniec || !j || !/^[0-9a-f]{32}$/.test(j.cid || '') || !j.kod) return;
        koniec = true; es.wyslij(temat, '', 1); es.wyslij(temat + '-ok', '1'); setTimeout(es.koniec, 1500); w.removeEventListener('storage', tu); token({ grant_type: 'authorization_code', code: j.kod, redirect_uri: RED, client_id: j.cid, code_verifier: v }, wynik);
      }
      // logowanie na tym samym komputerze: kod przychodzi z sasiedniej karty, bez zadnego serwera
      tu = function (e) { if (e.key !== 'ks-kod' || !e.newValue) return; var j = get('ks-kod'); if (!j || j.p !== temat) return; set('ks-kod', null); mam(j); };
      w.addEventListener('storage', tu);
    });
    return function () { koniec = true; if (es) es.koniec(); if (tu) w.removeEventListener('storage', tu); };
  };
  /* ---- granie na tym telewizorze ---- */
  var gracz = null;
  S.wlaczTv = function (zmiana, stan) {
    if (gracz || S.sdk === 'nie') return; if (!navigator.requestMediaKeySystemAccess) { S.sdk = 'nie'; S.czemu = (pc ? 'przeglądarka' : 'telewizor') + ' nie ma ochrony nagrań, której wymaga Spotify'; zmiana(); return; }
    S.sdk = 'czeka'; w.onSpotifyWebPlaybackSDKReady = function () {
      gracz = new w.Spotify.Player({ name: pc ? 'Komputer (Kadr)' : 'Telewizor (Kadr)', volume: 1, getOAuthToken: function (cb) { swiezy(cb); } });
      gracz.addListener('ready', function (e) { S.sdk = 'tak'; S.sdkId = e.device_id; zmiana(); }); gracz.addListener('not_ready', function () { S.sdk = 'czeka'; S.sdkId = ''; zmiana(); });
      function zle(t) { return function () { S.sdk = 'nie'; S.sdkId = ''; S.czemu = t; zmiana(); }; }
      gracz.addListener('initialization_error', zle('ta przeglądarka nie obsługuje odtwarzania Spotify')); gracz.addListener('authentication_error', zle('Spotify odrzuciło logowanie')); gracz.addListener('account_error', zle('potrzebne jest konto Premium'));
      gracz.addListener('playback_error', function () { stan(null, true); }); gracz.addListener('player_state_changed', function (s) { stan(s); }); gracz.connect();
    };
    var s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = function () { S.sdk = 'nie'; S.czemu = 'nie udało się wczytać odtwarzacza'; zmiana(); }; document.head.appendChild(s);
  };
  S.gracz = function () { return S.sdk === 'tak' ? gracz : null; };
  S.dotyk = function () { if (gracz && gracz.activateElement) try { gracz.activateElement(); } catch (e) {} };
})(window);
