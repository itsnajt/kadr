/* Twitch na telewizor: nakladka dla itsnajt/kadr. Aplikacja Twitcha wczytuje sie z serwera Twitcha, tu sa tylko dodatki:
   czat z emotkami 7TV, BTTV i FFZ, odbieranie punktow i dropow, wybor drogi obrazu, menu. Skladnia pod stare telewizory. */
(function (w, d) {
  'use strict';
  var pc = /Windows|Macintosh|CrOS|X11; Linux x86_64/.test(navigator.userAgent) && !/vidaa|hisense|smart-?tv/i.test(navigator.userAgent);
  var CID = 'ue6666qo983tsx6so1t0vnawi233wa', KT = w.__KT, HOME = KT.home;
  var DEF = { czat: 'obok', rozmiar: 1, seven: 1, bttv: 1, ffz: 1, ruch: 1, punkty: 1, dropy: 1, cisza: 1, wyglad: 'lekki', obraz: 'auto', jakosc: 'auto' };
  var cfg = {}, k;
  try { cfg = JSON.parse(localStorage.getItem('kt-ust') || '{}') || {}; } catch (e) {}
  for (k in DEF) if (cfg[k] === undefined) cfg[k] = DEF[k];
  function save() { try { localStorage.setItem('kt-ust', JSON.stringify(cfg)); } catch (e) {} }
  function get(n) { try { return localStorage.getItem(n); } catch (e) { return null; } }
  function set(n, v) { try { localStorage.setItem(n, v); } catch (e) {} }
  function el(t, c, p, txt) { var e = d.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; if (p) p.appendChild(e); return e; }
  function json(url, cb, opt) {
    var x = new XMLHttpRequest(), o = opt || {}; x.open(o.body ? 'POST' : 'GET', url); x.timeout = 15000;
    for (var h in o.h || {}) x.setRequestHeader(h, o.h[h]);
    x.onload = function () { var j = null; try { j = JSON.parse(x.responseText); } catch (e) {} cb(j, x.status); };
    x.onerror = x.ontimeout = function () { cb(null, 0); }; x.send(o.body || null);
  }
  function token() { var m = /(?:^|; )auth-token=([^;]+)/.exec(d.cookie); return m ? decodeURIComponent(m[1]).replace(/^"|"$/g, '') : ''; }
  function gql(q, v, cb, auth) {
    var h = { 'Client-Id': CID, 'Content-Type': 'application/json' }, t = auth && token(); if (t) h.Authorization = 'OAuth ' + t;
    json('https://gql.twitch.tv/gql', function (j, s) { cb(j && j.data || {}, j && j.errors || (j ? null : [{ message: 'HTTP ' + s }])); }, { body: JSON.stringify({ query: q, variables: v || {} }), h: h });
  }
  var root = el('div', '', d.body); root.id = 'kt';
  var toastEl = null, toastT = 0;
  function toast(t, ms) { if (!toastEl) toastEl = el('div', 'kt-toast', root); toastEl.textContent = t; toastEl.style.opacity = 1; root.classList.add('kt-tost'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.style.opacity = 0; root.classList.remove('kt-tost'); }, ms || 4500); }

  /* ---------- czat ---------- */
  var box = el('div', 'kt-czat', root), lines = el('div', 'kt-linie', box), chan = null, ws = null, wsT = 0, wsN = 0, wsPing = 0, queue = [], flushT = 0;
  var glob = {}, own = {}, badges = {}, ownBadges = {}, MAX = 60;
  function put(m, name, url, still, zero, src) { m[' ' + name] = { u: url, s: still, z: zero, k: src }; }
  function sevenSet(m, list) { (list || []).forEach(function (e) {
    var x = e.data || {}, h = x.host; if (!h) return; var u = 'https:' + h.url + '/';
    put(m, e.name, u + '2x.webp', u + (x.animated ? '2x_static.webp' : '2x.webp'), ((e.flags || 0) & 1) || ((x.flags || 0) & 256), 'seven'); }); }
  function bttvSet(m, list) { (list || []).forEach(function (e) { var u = 'https://cdn.betterttv.net/emote/' + e.id + '/'; put(m, e.code, u + '2x.webp', e.animated ? u + 'static/2x.webp' : u + '2x.webp', /^(SoSnowy|IceCold|SantaHat|TopHat|ReinDeer|CandyCane|cvMask|cvHazmat)$/.test(e.code), 'bttv'); }); }
  function ffzSets(m, j, only) { var s = j && j.sets || {}; Object.keys(s).forEach(function (id) { if (only && only.indexOf(+id) < 0) return; (s[id].emoticons || []).forEach(function (e) { var u = e.urls['2'] || e.urls['1'], a = e.animated && (e.animated['2'] || e.animated['1']); put(m, e.name, a || u, u, 0, 'ffz'); }); }); }
  function badgeSet(m, list) { (list || []).forEach(function (b) { m[b.setID + '/' + b.version] = b.imageURL; }); }
  var globOk = false;
  function loadGlobal() {
    if (globOk) return; globOk = true;
    json('https://api.frankerfacez.com/v1/set/global', function (j) { ffzSets(glob, j, j && j.default_sets); });
    json('https://api.betterttv.net/3/cached/emotes/global', function (j) { bttvSet(glob, j); });
    json('https://7tv.io/v3/emote-sets/global', function (j) { sevenSet(glob, j && j.emotes); });
    gql('{badges{setID version imageURL(size:DOUBLE)}}', {}, function (x) { badgeSet(badges, x.badges); });
  }
  function find(word) { var e = own[' ' + word] || glob[' ' + word]; return e && cfg[e.k] ? e : null; }
  function img(src, alt, cls) { var i = new Image(); i.className = cls || 'kt-e'; i.alt = alt; i.onerror = function () { if (i.parentNode) i.parentNode.replaceChild(d.createTextNode(cls === 'kt-b' ? '' : alt), i); }; i.src = src; return i; }
  function color(c, name) {
    if (!/^#[0-9a-f]{6}$/i.test(c || '')) { var p = ['#ff7f50', '#9acd32', '#ff69b4', '#5f9ea0', '#1e90ff', '#daa520', '#00ff7f', '#ff4500'], s = 0; for (var i = 0; i < name.length; i++) s += name.charCodeAt(i); return p[s % p.length]; }
    var r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16), n = 0;
    while (0.299 * r + 0.587 * g + 0.114 * b < 115 && n++ < 12) { r += (255 - r) * .15; g += (255 - g) * .15; b += (255 - b) * .15; }
    return 'rgb(' + [r, g, b].map(Math.round) + ')';
  }
  function words(p, text) {
    var last = null, buf = '';
    function flush() { if (buf) { p.appendChild(d.createTextNode(buf)); buf = ''; } }
    text.split(' ').forEach(function (t, i) {
      var e = t && find(t);
      if (!e) { buf += (i ? ' ' : '') + t; if (t) last = null; return; }
      if (e.z && last) { last.appendChild(img(cfg.ruch ? e.u : e.s, t, 'kt-e kt-z')); return; }
      buf += i ? ' ' : ''; flush(); last = el('span', 'kt-w', p); last.appendChild(img(cfg.ruch ? e.u : e.s, t));
    });
    flush(); return last;
  }
  function body(p, text, tag) {
    var pos = [], cp = Array.from(text), at = 0;
    (tag || '').split('/').forEach(function (g) { var a = g.split(':'); if (a[1]) a[1].split(',').forEach(function (r) { var q = r.split('-'); pos.push([+q[0], +q[1], a[0]]); }); });
    pos.sort(function (a, b) { return a[0] - b[0]; });
    pos.forEach(function (e) { if (e[0] < at) return; words(p, cp.slice(at, e[0]).join('')); p.appendChild(img('https://static-cdn.jtvnw.net/emoticons/v2/' + e[2] + (cfg.ruch ? '/default' : '/static') + '/dark/2.0', cp.slice(e[0], e[1] + 1).join(''))); at = e[1] + 1; });
    words(p, cp.slice(at).join(''));
  }
  function unesc(s) { return (s || '').replace(/\\(.)/g, function (a, c) { return { s: ' ', ':': ';', r: '', n: ' ', '\\': '\\' }[c] || c; }); }
  function line(m) {
    var p = el('div', 'kt-l' + (m.sys ? ' kt-sys' : '')); p.setAttribute('data-u', m.t['user-id'] || ''); p.setAttribute('data-m', m.t.id || '');
    if (m.sys) el('div', 'kt-info', p, m.sys);
    if (m.text) {
      if (m.t['reply-parent-display-name']) el('div', 'kt-odp', p, '↪ ' + unesc(m.t['reply-parent-display-name']) + ': ' + unesc(m.t['reply-parent-msg-body']).slice(0, 60));
      (m.t.badges || '').split(',').forEach(function (b) { var u = ownBadges[b] || badges[b]; if (u) p.appendChild(img(u, '', 'kt-b')); });
      var name = unesc(m.t['display-name']) || m.nick, c = color(m.t.color, name), n = el('b', '', p, name), act = /^\x01ACTION (.*)\x01$/.exec(m.text); n.style.color = c;
      var s = el('span', '', p); if (act) s.style.color = c; else p.insertBefore(d.createTextNode(': '), s); if (act) p.insertBefore(d.createTextNode(' '), s);
      body(s, act ? act[1] : m.text, act ? '' : m.t.emotes);
      if (act && m.t.emotes) { s.textContent = ''; body(s, act[1], m.t.emotes); }
    }
    return p;
  }
  function flush() {
    flushT = 0; if (!queue.length || cfg.czat === 'brak') { queue = []; return; }
    var f = d.createDocumentFragment(); queue.splice(0, Math.max(0, queue.length - 25)); // szybki czat: pokazujemy najnowsze, telewizor nie nadazy z reszta
    queue.forEach(function (m) { f.appendChild(line(m)); }); queue = []; lines.appendChild(f);
    while (lines.childNodes.length > MAX) lines.removeChild(lines.firstChild);
  }
  function add(m) { queue.push(m); if (!flushT) flushT = setTimeout(flush, 300); }
  function drop(attr, v) { queue = queue.filter(function (m) { return m.t[attr === 'data-u' ? 'user-id' : 'id'] !== v; }); [].slice.call(lines.childNodes).forEach(function (n) { if (n.getAttribute(attr) === v) lines.removeChild(n); }); }
  function parse(l) {
    var t = {}, m = /^(?:@(\S+) )?(?::(\S+) )?(\S+)(?: (?!:)(\S+))?(?: (?!:)[^:]*)?(?: ?:(.*))?$/.exec(l); if (!m) return;
    (m[1] || '').split(';').forEach(function (x) { var i = x.indexOf('='); if (i > 0) t[x.slice(0, i)] = x.slice(i + 1); });
    var c = m[3], r = { t: t, nick: (m[2] || '').split('!')[0], text: m[5] || '' };
    if (c === 'PING') ws.send('PONG :tmi.twitch.tv');
    else if (c === 'RECONNECT') ws.close();
    else if (c === 'PRIVMSG') add(r);
    else if (c === 'USERNOTICE') { r.sys = unesc(t['system-msg']); add(r); }
    else if (c === 'CLEARMSG') drop('data-m', t['target-msg-id']);
    else if (c === 'CLEARCHAT') { if (t['target-user-id']) drop('data-u', t['target-user-id']); else { queue = []; lines.textContent = ''; } }
  }
  function chatOff() { clearTimeout(wsT); clearInterval(wsPing); if (ws) { ws.onclose = ws.onmessage = null; ws.close(); ws = null; } queue = []; lines.textContent = ''; }
  function chatOn(login) {
    chatOff(); var me = ws = new WebSocket('wss://irc-ws.chat.twitch.tv/'), seen = Date.now();
    ws.onopen = function () { me.send('CAP REQ :twitch.tv/tags twitch.tv/commands'); me.send('NICK justinfan' + (10000 + Math.floor(Math.random() * 80000))); me.send('JOIN #' + login); };
    ws.onmessage = function (e) { seen = Date.now(); wsN = 0; e.data.split('\r\n').forEach(function (l) { if (l) try { parse(l); } catch (x) {} }); };
    ws.onclose = function () { clearInterval(wsPing); if (chan === login) wsT = setTimeout(function () { chatOn(login); }, Math.min(30000, 1500 * Math.pow(2, wsN++))); };
    wsPing = setInterval(function () { if (Date.now() - seen > 90000) me.close(); else if (me.readyState === 1) me.send('PING :kt'); }, 40000);
  }

  /* ---------- kanal, punkty, dropy ---------- */
  var info = null, pts = null, ptsStop = 0, dropList = [], dropStop = 0, done = {};
  function loadChannel(login) {
    own = {}; ownBadges = {}; info = null; pts = null;
    gql('query($l:String!){user(login:$l){id displayName broadcastBadges{setID version imageURL(size:DOUBLE)} stream{title viewersCount createdAt game{displayName}}}}', { l: login }, function (x) {
      if (chan !== login || !x.user) return; info = x.user; badgeSet(ownBadges, x.user.broadcastBadges); bar();
      var o = own, id = x.user.id;
      json('https://api.frankerfacez.com/v1/room/id/' + id, function (j) { ffzSets(o, j); });
      json('https://api.betterttv.net/3/cached/users/twitch/' + id, function (j) { if (j) { bttvSet(o, j.channelEmotes); bttvSet(o, j.sharedEmotes); } });
      json('https://7tv.io/v3/users/twitch/' + id, function (j) { sevenSet(o, j && j.emote_set && j.emote_set.emotes); });
      claimPoints();
    });
  }
  function claimPoints() {
    if (!cfg.punkty || !chan || !info || !token() || ptsStop > 2 || d.hidden) return; var login = chan;
    gql('query($l:String!){user(login:$l){id channel{self{communityPoints{balance availableClaim{id}}}}}}', { l: login }, function (x) {
      var c = x.user && x.user.channel && x.user.channel.self && x.user.channel.self.communityPoints; if (!c || chan !== login) return;
      pts = c.balance; if (!c.availableClaim) return;
      gql('mutation($i:ClaimCommunityPointsInput!){claimCommunityPoints(input:$i){claim{pointsEarnedTotal} currentPoints error{code}}}', { i: { channelID: x.user.id, claimID: c.availableClaim.id } }, function (y, err) {
        var r = y.claimCommunityPoints; if (err || !r || r.error) { if (++ptsStop === 3) toast('Twitch nie pozwala odbierać punktów z telewizora. Odbierz je w telefonie.', 8000); return; }
        ptsStop = 0; pts = r.currentPoints; toast('Odebrano punkty kanału' + (r.claim && r.claim.pointsEarnedTotal ? ': +' + r.claim.pointsEarnedTotal : ''));
      }, 1);
    }, 1);
  }
  function drops(cb) {
    if (!token()) { dropList = []; if (cb) cb(); return; }
    gql('{currentUser{id inventory{dropCampaignsInProgress{id name endAt game{displayName} timeBasedDrops{id name requiredMinutesWatched self{dropInstanceID isClaimed currentMinutesWatched}}}}}}', {}, function (x) {
      var inv = x.currentUser && x.currentUser.inventory; dropList = [];
      (inv && inv.dropCampaignsInProgress || []).forEach(function (c) { (c.timeBasedDrops || []).forEach(function (t) {
        var s = t.self; if (!s) return; dropList.push({ n: t.name, g: c.game && c.game.displayName || c.name, a: s.currentMinutesWatched, b: t.requiredMinutesWatched, c: s.isClaimed });
        if (cfg.dropy && dropStop < 3 && s.dropInstanceID && !s.isClaimed && !done[s.dropInstanceID] && s.currentMinutesWatched >= t.requiredMinutesWatched) {
          done[s.dropInstanceID] = 1;
          gql('mutation($i:ClaimDropRewardsInput!){claimDropRewards(input:$i){status}}', { i: { dropInstanceID: s.dropInstanceID } }, function (y, err) {
            if (err || !y.claimDropRewards) { if (++dropStop === 3) toast('Twitch nie pozwala odebrać dropa z telewizora. Odbierz go w telefonie.', 8000); return; }
            toast('Odebrano drop: ' + t.name, 8000);
          }, 1);
        }
      }); }); if (cb) cb();
    }, 1);
  }
  setInterval(claimPoints, 60000); setInterval(function () { if (cfg.dropy && !d.hidden && (chan || emb)) drops(); }, 300000);

  /* ---------- reklamy ---------- */
  // Reklamy wklejonej w transmisje nie da sie tu usunac, wiec jak w bttv-android: wyciszamy ja, a dzwiek wraca razem z transmisja.
  var adV = null, adLast = 0, adEnd = 0, adT = 0;
  function adStop() { clearInterval(adT); adT = 0; var v = adV; adV = null; if (v) v.muted = false; }
  function adTick() { var n = Date.now(); if (!cfg.cisza || n > adEnd || n - adLast > 4000 || !adV.isConnected) adStop(); else if (!adV.muted) adV.muted = true; }
  w.__ktAd = function (ad) {
    try {
      var n = Date.now(), s = +ad.remainingTimeSeconds; adLast = n; adEnd = n + (s === 0 ? 600 : Math.min(65, s > 0 ? s : 30) * 1000 + 1500);
      if (!cfg.cisza || adV || s === 0) return;
      var v = d.querySelector('#__next video'); if (!v || v.muted) return; // wyciszonego przez widza nie ruszamy
      adV = v; v.muted = true; adT = setInterval(adTick, 250);
    } catch (e) {}
  };

  /* ---------- obraz ---------- */
  var menu = null, emb = null, P = null, barEl = null, route = null;
  function mode() { return cfg.obraz !== 'auto' ? cfg.obraz : KT.silnik; }
  function ms(s) { s = Math.max(0, Math.floor((Date.now() - new Date(s)) / 60000)); return Math.floor(s / 60) + ' h ' + s % 60 + ' min'; }
  function bar() { // okienko Twitcha staje, gdy cos je zaslania, dlatego opis jest pod filmem, a nie na nim
    if (!emb) return; if (!barEl) { barEl = el('div', 'kt-pasek', emb); el('div', 'kt-t1', barEl); el('div', 'kt-t2', barEl); el('div', 'kt-t3', barEl); }
    var s = info && info.stream, c = barEl.childNodes;
    c[0].textContent = info ? info.displayName : (chan || ''); c[1].textContent = s ? s.title : '';
    c[2].textContent = (s ? [s.game && s.game.displayName, s.viewersCount.toLocaleString('pl-PL') + ' widzów', ms(s.createdAt)].filter(Boolean).join('  ·  ') + (pc ? '' : '  ·  ') : '') + (pc ? '' : 'OK: pauza, góra/dół: ' + (P && P.getMuted && P.getMuted() ? 'włącz dźwięk' : 'wycisz') + ', przytrzymaj OK: menu');
  }
  function quality(q) { if (!P || !P.getQualities) return; var l = P.getQualities().map(function (x) { return x.group || x.name; }), t = 'auto'; if (q === 'max') t = 'chunked'; else if (q !== 'auto') l.forEach(function (g) { if (t === 'auto' && g.indexOf(q + 'p') === 0) t = g; }); try { P.setQuality(t); } catch (e) {} }
  function embOpen(o) {
    embClose(); emb = el('div', 'kt-okno', root); var h = el('div', 'kt-gra', emb); h.id = 'kt-gra'; var me = emb;
    if (o.clip) { var f = el('iframe', '', h); f.allow = 'autoplay; fullscreen'; f.src = 'https://clips.twitch.tv/embed?autoplay=true&parent=' + location.hostname + '&clip=' + encodeURIComponent(o.clip); layout(); return; }
    function go() {
      if (emb !== me) return; o.width = '100%'; o.height = '100%'; o.parent = [location.hostname]; o.autoplay = true; o.controls = pc; o.muted = false;
      P = new w.Twitch.Player('kt-gra', o); var T = w.Twitch.Player;
      P.addEventListener(T.PLAYING, function () { if (cfg.jakosc !== 'auto' && !me.q) { me.q = 1; quality(cfg.jakosc); } });
      if (T.PLAYBACK_BLOCKED) P.addEventListener(T.PLAYBACK_BLOCKED, function () { P.setMuted(true); P.play(); toast('Start jest wyciszony. Naciśnij OK, żeby włączyć dźwięk.', 8000); me.cisza = 1; });
      P.addEventListener(T.OFFLINE, function () { toast('Kanał jest offline.', 8000); });
      P.addEventListener(T.READY, function () { try { d.activeElement.blur(); w.focus(); } catch (e) {} });
      bar();
    }
    if (w.Twitch && w.Twitch.Player) go();
    else { var s = d.createElement('script'); s.src = 'https://player.twitch.tv/js/embed/v1.js'; s.onload = go; s.onerror = function () { toast('Nie udało się wczytać odtwarzacza Twitcha. Sprawdź internet.', 8000); }; d.head.appendChild(s); }
    layout();
  }
  function embClose() { if (emb) { root.removeChild(emb); emb = null; P = null; barEl = null; layout(); } }
  function openEmb() {
    var m; if (!route) return;
    if (chan) embOpen({ channel: chan }); else if ((m = /^\/videos\/(\d+)$/.exec(route))) embOpen({ video: m[1] }); else if ((m = /^\/[^/]+\/clip\/([\w-]+)$/.exec(route))) embOpen({ clip: m[1] });
  }
  function pp() { if (!P) return; if (emb.cisza) { emb.cisza = 0; P.setMuted(false); return; } if (P.isPaused()) P.play(); else P.pause(); bar(); }
  function layout() {
    var on = chan && cfg.czat !== 'brak', nad = cfg.czat === 'nad' && !emb; box.style.display = on ? 'block' : 'none';
    box.className = 'kt-czat kt-r' + cfg.rozmiar + (nad ? ' kt-nad' : ''); d.documentElement.classList.toggle('kt-obok', !!(on && !nad)); root.classList.toggle('kt-emb', !!emb); root.classList.toggle('kt-zmenu', !!menu);
  }
  // Telewizor nie umie odtworzyc transmisji sam: od teraz oficjalne okienko Twitcha
  d.addEventListener('error', function (e) {
    var v = e.target; if (!v || v.tagName !== 'VIDEO' || KT.silnik !== 'native' || cfg.obraz !== 'auto' || !route || v.currentTime > 1 || (v.currentSrc || '').indexOf('usher.ttvnw.net') < 0) return;
    if (chan && !navigator.onLine) return;
    KT.silnik = 'okno'; set('kt-nat', Date.now()); openEmb();
  }, true);

  var RES = /^\/(following|directory|search|settings|login|broadcast|not-found|wrong-format|app-shell|_.*)?$/;
  function onRoute(p) {
    p = (p || '/').split(/[?#]/)[0]; if (p === route) return; route = p;
    var m = /^\/(\w+)$/.exec(p), c = m && !RES.test(p) ? m[1].toLowerCase() : null;
    if (c !== chan) { chan = c; ptsStop = 0; if (c) { hint(); loadGlobal(); loadChannel(c); chatOn(c); } else chatOff(); }
    embClose(); layout(); if (V) V.route(p); if (mode() === 'okno') openEmb();
  }
  var V = KT.lekki && w.__KS; if (V) V.init({ el: el, root: root, gql: gql, token: token, toast: toast, menu: function () { openMenu(); } });
  KT.onRoute = onRoute; onRoute(KT.path);

  /* ---------- menu ---------- */
  var items = [], cur = 0;
  function opt(t, key, vals, names, after) { return { t: t, v: function () { return names[Math.max(0, vals.indexOf(cfg[key]))]; }, f: function (dir) { var i = vals.indexOf(cfg[key]); cfg[key] = vals[(i + (dir || 1) + vals.length) % vals.length]; save(); if (after) after(); } }; }
  function yes(t, key, after) { return opt(t, key, [1, 0], ['Tak', 'Nie'], after); }
  function reload() { location.replace(HOME); }
  function build() {
    items = [
      emb ? { t: 'Czat', v: function () { return cfg.czat === 'brak' ? 'Wyłączony' : 'Obok filmu'; }, f: function () { cfg.czat = cfg.czat === 'brak' ? 'obok' : 'brak'; save(); layout(); } }
        : opt('Czat', 'czat', ['obok', 'nad', 'brak'], ['Obok filmu', 'Na filmie', 'Wyłączony'], layout),
      opt('Wielkość czatu', 'rozmiar', [0, 1, 2], ['Mała', 'Średnia', 'Duża'], layout),
      yes('Emotki 7TV', 'seven'), yes('Emotki BTTV', 'bttv'), yes('Emotki FFZ', 'ffz'), yes('Ruchome emotki', 'ruch'),
      yes('Odbieraj punkty kanału', 'punkty', claimPoints), yes('Odbieraj dropy', 'dropy', drops)];
    if (!emb) items.push(yes('Wyciszaj reklamy', 'cisza'));
    if (emb && P) items.push(opt('Jakość', 'jakosc', ['auto', 'max', '720', '480', '360'], ['Automatyczna', 'Najwyższa', '720p', '480p', '360p'], function () { quality(cfg.jakosc); }));
    items.push(opt('Wygląd', 'wyglad', ['lekki', 'zwykly'], ['Lekki', 'Zwykły Twitch'], function () { menu.zmiana = 1; }));
    items.push({ t: 'Obraz', v: function () { return { auto: 'Dobierany sam', hlsjs: 'Aplikacja Twitcha', native: 'Odtwarzacz telewizora', okno: 'Okienko Twitcha' }[cfg.obraz]; }, f: function (dir) { var l = ['auto', 'hlsjs', 'native', 'okno'], i = l.indexOf(cfg.obraz); cfg.obraz = l[(i + (dir || 1) + 4) % 4]; if (cfg.obraz === 'auto') set('kt-nat', ''); save(); menu.zmiana = 1; } });
    if (KT.back) items.push({ t: 'Wróć do Kadru', v: function () { return ''; }, f: function (dir) { if (!dir) location.href = KT.back; } });
  }
  function draw() {
    var l = menu.firstChild; l.textContent = ''; el('div', 'kt-mt', l, 'Lepszy Twitch');
    items.forEach(function (it, i) { var r = el('div', 'kt-poz' + (i === cur ? ' kt-on' : ''), l); el('span', '', r, it.t); el('em', '', r, it.v()); });
    var s = el('div', 'kt-stan', l), log = token();
    el('div', '', s, log ? (pts !== null ? 'Punkty na tym kanale: ' + pts.toLocaleString('pl-PL') : 'Zalogowano') : 'Zaloguj się w Twitchu, żeby zbierać punkty i dropy.');
    if (log && mode() === 'okno') el('div', '', s, 'W okienku Twitcha oglądanie nie liczy się do punktów i dropów na Twoim koncie.');
    dropList.filter(function (x) { return !x.c; }).slice(0, 3).forEach(function (x) { el('div', '', s, x.g + ': ' + x.n + ', ' + Math.min(x.a, x.b) + ' z ' + x.b + ' min'); });
  }
  function openMenu() { if (menu) return; cur = 0; menu = el('div', 'kt-menu', root); el('div', 'kt-lista', menu); build(); draw(); layout(); drops(function () { if (menu) draw(); }); }
  function closeMenu() { var z = menu && menu.zmiana; if (menu) root.removeChild(menu); menu = null; layout(); if (z) reload(); }

  var rep = 0, held = false, down = false, app = null, BACK = { 8: 1, 27: 1, 461: 1, 10009: 1 };
  function eat(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  function send(t, cel) {
    var e = new KeyboardEvent(t, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }); e.kt = 1;
    try { Object.defineProperty(e, 'keyCode', { value: 13 }); Object.defineProperty(e, 'which', { value: 13 }); } catch (x) {}
    (cel && cel.isConnected ? cel : d.body).dispatchEvent(e);
  }
  function key(e) {
    if (e.kt) return; var c = e.keyCode, tx = /INPUT|TEXTAREA/.test((e.target || {}).tagName || '');
    if (c === 13) { rep = e.repeat ? rep + 1 : 0; if (rep >= 5 && !menu && !tx) { rep = 0; held = true; eat(e); openMenu(); return; } if (held || e.repeat && (menu || emb || V && V.on)) { eat(e); return; } }
    if (c === 406 || c === 405) { eat(e); if (menu) closeMenu(); else openMenu(); return; }
    if (menu) {
      eat(e); if (c === 38) cur = (cur + items.length - 1) % items.length; else if (c === 40) cur = (cur + 1) % items.length; else if (c === 13) items[cur].f(); else if (c === 37) items[cur].f(-1); else if (c === 39) items[cur].f(1); else if (BACK[c]) { closeMenu(); return; }
      draw(); return;
    }
    if (V && V.on) { eat(e); if (c === 13) down = true; else V.key(c, e); return; }
    if (!emb && !tx && c === 13) { eat(e); if (!e.repeat) { app = e.target; } return; } // aplikacja dostaje OK dopiero po puszczeniu, bo przytrzymanie otwiera menu
    if (!emb || tx) return; eat(e);
    if (BACK[c]) { history.back(); return; }
    if ((c === 38 || c === 40) && P) { var cichy = !P.getMuted(); P.setMuted(cichy); emb.cisza = 0; if (!d.documentElement.classList.contains('kt-obok')) toast(cichy ? 'Dźwięk wyłączony' : 'Dźwięk włączony', 1200); setTimeout(bar, 400); return; }
    if (c === 13) down = true; // pauza dopiero po puszczeniu, bo przytrzymanie otwiera menu
    else if (c === 32 || c === 179 || c === 10252) pp();
    else if (c === 415 && P) P.play(); else if (c === 19 && P) P.pause();
    else if ((c === 37 || c === 39) && P && !chan) { P.seek(Math.max(0, P.getCurrentTime() + (c === 37 ? -10 : 10))); toast(c === 37 ? '10 s wstecz' : '10 s do przodu', 1200); }
    else if (c === 39 || c === 37) { cfg.czat = cfg.czat === 'brak' ? 'obok' : 'brak'; save(); layout(); }
  }

  /* ---------- mysz i komputer ---------- */
  var H = d.documentElement, msT = 0, pas = el('div', 'ms', root); if (pc) H.classList.add('kt-pc', 'pc');
  function wroc() { if (menu) closeMenu(); else if (V && V.on) V.key(27, {}); else history.back(); }
  [['Wróć', wroc], ['Opcje', function () { if (menu) closeMenu(); else openMenu(); }, 'ms-op'], ['Czat', function () { cfg.czat = cfg.czat === 'brak' ? 'obok' : 'brak'; save(); layout(); }, 'ms-cz'], ['Pełny ekran', function () { if (d.fullscreenElement) d.exitFullscreen(); else if (H.requestFullscreen) H.requestFullscreen(); }]].forEach(function (x) { var b = el('div', 'ms-b' + (x[2] ? ' ' + x[2] : ''), pas, x[0]); b.addEventListener('click', function (e) { e.stopPropagation(); x[1](); }); });
  ['mousedown', 'mouseup'].forEach(function (t) { pas.addEventListener(t, function (e) { e.stopPropagation(); }); });
  w.addEventListener('mousemove', function (e) {
    if (!e.movementX && !e.movementY) return; H.classList.add('mysz'); clearTimeout(msT); msT = setTimeout(function () { H.classList.remove('mysz'); }, 3000);
    var l = menu && menu.querySelectorAll('.kt-poz'); if (l) [].forEach.call(l, function (r, i) { if (r.contains(e.target) && i !== cur) { cur = i; [].forEach.call(l, function (q, j) { q.classList.toggle('kt-on', j === i); }); } });
  }, true);
  root.addEventListener('click', function (e) {
    if (!menu || !menu.contains(e.target)) return; e.stopPropagation(); var j = -1; [].forEach.call(menu.querySelectorAll('.kt-poz'), function (r, i) { if (r.contains(e.target)) j = i; });
    if (j >= 0) { cur = j; items[j].f(); if (menu) draw(); } else if (e.target === menu) closeMenu();
  });
  w.addEventListener('contextmenu', function (e) { e.preventDefault(); wroc(); });
  w.addEventListener('keydown', function (e) { if (e.ctrlKey || e.metaKey || e.altKey || e.keyCode > 111 && e.keyCode < 124) return; H.classList.remove('mysz'); key(e); }, true);
  w.addEventListener('keyup', function (e) { if (e.keyCode === 13 && held) { held = down = false; app = null; rep = 0; eat(e); } else if (e.kt) return; else if (e.keyCode === 13 && app) { var cel = app; app = null; eat(e); if (!menu) { send('keydown', cel); send('keyup', cel); } } else if (e.keyCode === 13 && down) { down = false; eat(e); if (!menu) { if (V && V.on) V.ok(); else pp(); } } else if (emb || menu || V && V.on) e.stopImmediatePropagation(); }, true);
  w.addEventListener('blur', function () { if (emb) setTimeout(function () { w.focus(); }, 50); }); // okienko nie moze zabrac pilota
function hint() { if (get('kt-info')) return; set('kt-info', 1); setTimeout(function () { toast((pc ? 'Porusz myszą i kliknij „Opcje” (albo przytrzymaj Enter)' : 'Przytrzymaj OK') + ', żeby otworzyć menu z czatem, emotkami, punktami i dropami.', 8000); }, 6000); }
})(window, document);
