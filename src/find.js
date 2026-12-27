// Szukanie programu Kadr.bat w sieci domowej. Strona https moze co najwyzej wczytac obrazek
// z adresu IP (nowe Chromium blokuja i to), wiec sprawdzamy, kto podaje ikone Kadru na porcie 8080.
const COMMON = ['192.168.1', '192.168.0', '192.168.68', '192.168.100', '192.168.8', '192.168.2', '192.168.50', '192.168.18', '192.168.31', '192.168.178', '10.0.0', '192.168.10'];

// 1 = to Kadr, 0 = nikt nie odpowiada, -1 = odmowa od razu (blokada przegladarki albo brak programu)
export function probe(ip, ms) {
  return new Promise((ok) => {
    const im = new Image(), t0 = performance.now(); let t;
    const end = (r) => { clearTimeout(t); im.onload = im.onerror = null; im.src = 'data:,'; ok(r); };
    im.onload = () => end(im.naturalWidth === 220 ? 1 : 0);
    im.onerror = () => end(performance.now() - t0 < 700 ? -1 : 0);
    t = setTimeout(() => end(0), ms || 1500);
    im.src = `http://${ip}:8080/icon-220.png?${Date.now()}`;
  });
}
function ownNet() { // starsze silniki zdradzaja lokalny adres przez WebRTC
  return new Promise((ok) => {
    const R = window.RTCPeerConnection || window.webkitRTCPeerConnection;
    if (!R) { ok(''); return; }
    let pc, done = false;
    const end = (v) => { if (done) return; done = true; try { pc.close(); } catch (e) { /* ok */ } ok(v); };
    setTimeout(() => end(''), 1000);
    try {
      pc = new R({ iceServers: [] }); pc.createDataChannel('x');
      pc.onicecandidate = (e) => { const m = e.candidate && /(?:^| )((?:192\.168|10\.\d+|172\.(?:1[6-9]|2\d|3[01]))\.\d+)\.\d+ /.exec(e.candidate.candidate || ''); if (m) end(m[1]); };
      pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(() => end(''));
    } catch (e) { end(''); }
  });
}
export const ipOf = (server) => (/^http:\/\/(\d+\.\d+\.\d+\.\d+):8080\/s$/.exec(server) || [])[1] || '';

// o: last (ostatni adres), wide (wszystkie popularne sieci), step(ulamek), done(ip | '' | null = blokada)
export function scan(o) {
  let dead = false, busy = 0, tried = 0, fast = 0, list = [], total = 1;
  const fin = (r) => { if (!dead) { dead = true; o.done(r); } };
  const next = () => {
    if (dead) return;
    if (tried >= 40 && fast === tried) { fin(null); return; }
    if (!list.length) { if (!busy) fin(''); return; }
    const ip = list.shift(); busy++;
    probe(ip).then((r) => { busy--; tried++; if (r < 0) fast++; if (r > 0) fin(ip); else { if (o.step && !dead) o.step(tried / total); next(); } });
  };
  ownNet().then((own) => {
    if (dead) return;
    const nets = [], add = (n) => { if (n && nets.indexOf(n) < 0) nets.push(n); };
    add(own); add((o.last || '').replace(/\.\d+$/, ''));
    COMMON.slice(0, o.wide ? 99 : nets.length ? 0 : 3).forEach(add);
    if (o.last && !o.skip) list.push(o.last);
    nets.forEach((n) => { for (let i = 1; i < 255; i++) if (`${n}.${i}` !== o.last) list.push(`${n}.${i}`); });
    total = list.length;
    for (let i = 0; i < 32; i++) next();
  });
  return () => { dead = true; };
}
