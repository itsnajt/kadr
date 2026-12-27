#!/usr/bin/env python3
"""Kadr na komputerze: udostepnia strone w sieci domowej i laczy ja ze Stremio.
Tylko biblioteka standardowa. Uruchom: python kadr_pc.py  (Ctrl+C konczy)"""
import array, base64, bisect, collections, glob, hashlib, http.client, json, math, operator, os, queue, re, secrets, select, shutil, socket, struct, subprocess, sys, threading, time, urllib.parse, urllib.request, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

VERSION = (2026, 12, 27, 7)  # wieksza liczba = program zaktualizuje sie sam
SITE = os.environ.get("KADR_SITE", "https://itsnajt.github.io/kadr/")
PORT = int(os.environ.get("KADR_PORT", 8080))
STREMIO = ("127.0.0.1", int(os.environ.get("STREMIO_PORT", 11470)))
FILES = {"index.html": "text/html; charset=utf-8", "pilot.html": "text/html; charset=utf-8", "dodatki.json": "application/json", "polskie.json": "application/json", "hls.min.js": "text/javascript",
         "archivo-a.woff2": "font/woff2", "archivo-b.woff2": "font/woff2", "icon-220.png": "image/png", "icon-400.png": "image/png"}
DIR = Path(__file__).resolve().parent / "kadr-pliki"
# profile i historia; poza folderem programu, zeby przetrwaly jego aktualizacje
DATA = Path(os.environ.get("APPDATA") or Path.home() / ".config") / "Kadr" / "dane.json"
DATA_LOCK = threading.Lock()
SKIP = {"connection", "keep-alive", "transfer-encoding", "te", "trailer", "upgrade", "host", "origin", "referer"}


# ---------- pilot w telefonie ----------
KEEP = DATA.with_name("kod-pilota.txt")  # po aktualizacji telefon nie musi skanowac od nowa
CODE = secrets.token_hex(4)  # nowy przy kazdym wlaczeniu, przekazywany w kodzie QR
EVENTS, COND = [], threading.Condition()
SEQ = 0
SEEN = set()  # urzadzenia, ktore juz sie polaczyly


CLIENTS, STATE_SEQ = {}, 0  # otwarte Kadry: id -> {seen, ip, pc, state, t}


def seen(cid, ip, pc):
    c = CLIENTS.setdefault(cid, {"state": {}, "t": 0.0})
    c.update(seen=time.time(), ip=ip, pc=pc)
    for k in [k for k, v in CLIENTS.items() if time.time() - v["seen"] > 60]:
        del CLIENTS[k]


def alive():
    return {k: v for k, v in CLIENTS.items() if time.time() - v["seen"] < 25}


def target(want=""):
    """Ktorym Kadrem steruje telefon: wybranym, a domyslnie tym, ktory cos odtwarza."""
    a = alive()
    if want in a:
        return want
    return max(a, key=lambda k: (bool(a[k]["state"].get("play")), a[k]["state"].get("vis", True), not a[k]["pc"], a[k]["t"]), default="")


def push_event(e, to=""):
    global SEQ
    with COND:
        SEQ += 1
        EVENTS.append((SEQ, e, None if e.get("hi") else target(to)))
        del EVENTS[:-60]
        COND.notify_all()


def wait_events(n, cid, ip, pc):
    """Telewizor czeka tu na polecenia. n < 0: zacznij od teraz, bez starych."""
    mine = lambda: [e for i, e, to in EVENTS if i > n and to in (None, cid)]
    with COND:
        if n < 0 or n > SEQ:
            n = SEQ
        new = cid not in alive()
        seen(cid, ip, pc)
        if new:
            bump()
        COND.wait_for(mine, timeout=20)  # bez odswiezania po czekaniu: zamknieta karta ma zniknac
        return {"n": SEQ, "e": mine()}


def bump():
    global STATE_SEQ
    STATE_SEQ += 1
    COND.notify_all()


def set_state(cid, st, ip, pc):
    with COND:
        if st.get("bye"):
            CLIENTS.pop(cid, None)
        else:
            seen(cid, ip, pc)
            CLIENTS[cid].update(state=st, t=time.time())
        bump()


def wait_state(n, want):
    with COND:
        COND.wait_for(lambda: STATE_SEQ != n, timeout=20)
        a, d = alive(), target(want)
        names = [[k, "Ten komputer" if v["pc"] else ("Telewizor " if v["state"].get("tv") else "Urzadzenie ") + v["ip"]] for k, v in a.items()]
        st = dict(a[d]["state"]) if d else {}
        p = st.get("play")
        if p and not p.get("paused") and not p.get("wait"):  # stan moze miec kilka sekund
            st["play"] = dict(p, pos=p.get("pos", 0) + time.time() - a[d]["t"])
        return {"n": STATE_SEQ, "tv": bool(a), "d": d, "l": names, "s": st}


def qr_matrix(text):
    """Kod QR wersja 3-L (do 53 bajtow), maska 0. Tyle wystarcza na adres pilota."""
    data = text.encode()
    if len(data) > 53:
        raise ValueError("za dlugi adres")
    bits = "0100" + f"{len(data):08b}" + "".join(f"{b:08b}" for b in data)
    bits += "0" * min(4, 440 - len(bits))
    bits += "0" * (-len(bits) % 8)
    cw = [int(bits[i:i + 8], 2) for i in range(0, len(bits), 8)]
    cw += [(0xEC, 0x11)[i % 2] for i in range(55 - len(cw))]
    exp, x = [], 1
    for _ in range(255):
        exp.append(x)
        x = x << 1 ^ (0x11D if x & 128 else 0)
    log = {v: i for i, v in enumerate(exp)}
    mul = lambda a, b: exp[(log[a] + log[b]) % 255] if a and b else 0
    gen = [1]
    for i in range(15):
        gen = [a ^ b for a, b in zip(gen + [0], [0] + [mul(g, exp[i]) for g in gen])]
    rem = cw + [0] * 15
    for i in range(55):
        f = rem[i]
        for j, g in enumerate(gen):
            rem[i + j] ^= mul(g, f)
    stream = "".join(f"{b:08b}" for b in cw + rem[55:]) + "0" * 7
    n = 29
    m = [[None] * n for _ in range(n)]
    for r0, c0 in ((0, 0), (0, n - 7), (n - 7, 0)):
        for r in range(-1, 8):
            for c in range(-1, 8):
                if 0 <= r0 + r < n and 0 <= c0 + c < n:
                    d = max(abs(r - 3), abs(c - 3))
                    m[r0 + r][c0 + c] = int(d in (0, 1, 3))
    for r in range(-2, 3):
        for c in range(-2, 3):
            m[22 + r][22 + c] = int(max(abs(r), abs(c)) != 1)
    for i in range(8, n - 8):
        m[6][i] = m[i][6] = int(i % 2 == 0)
    fmt = 0b111011111000100  # korekcja L, maska 0
    for i in range(15):
        b = fmt >> i & 1
        m[(0, 1, 2, 3, 4, 5, 7, 8)[i] if i < 8 else 8][8 if i < 8 else (7, 5, 4, 3, 2, 1, 0)[i - 8]] = b
        m[8 if i < 8 else n - 15 + i][n - 1 - i if i < 8 else 8] = b
    m[n - 8][8] = 1
    k, up, col = 0, True, n - 1
    while col > 0:
        col -= col == 6
        for r in (range(n - 1, -1, -1) if up else range(n)):
            for c in (col, col - 1):
                if m[r][c] is None:
                    m[r][c] = int(stream[k]) ^ ((r + c) % 2 == 0)
                    k += 1
        up, col = not up, col - 2
    return m


def qr_svg(text):
    path = "".join(f"M{c + 4} {r + 4}h1v1h-1z" for r, row in enumerate(qr_matrix(text)) for c, v in enumerate(row) if v)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" shape-rendering="crispEdges">'
            f'<path fill="#fff" d="M0 0h37v37H0z"/><path d="{path}"/></svg>').encode()


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def fetch(name):
    with urllib.request.urlopen(SITE + name, timeout=15) as r:
        return r.read()


def put(path, data):
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    tmp.replace(path)


def update():
    """Pobiera pliki strony. Zwraca liczbe zmienionych."""
    DIR.mkdir(exist_ok=True)
    new = {n: fetch(n) for n in FILES}  # najpierw wszystko, zeby nie mieszac wersji
    changed = [n for n in FILES if not (DIR / n).is_file() or (DIR / n).read_bytes() != new[n]]
    for n in changed:
        put(DIR / n, new[n])
    return len(changed)


def new_program():
    """Jesli na GitHubie jest nowszy program, sprawdza go i podmienia. Zwraca True, gdy trzeba uruchomic od nowa."""
    me = Path(__file__).resolve()
    data = fetch("komputer/kadr_pc.py")
    m = re.search(rb"^VERSION = \((\d+), (\d+), (\d+), (\d+)\)", data, re.M)
    if not m or tuple(map(int, m.groups())) <= VERSION:
        return False
    tmp = me.with_name("kadr_pc_nowy.py")
    tmp.write_bytes(data)
    try:  # nowa wersja musi sie w ogole uruchomic, inaczej zostaje stara
        t = subprocess.run([sys.executable, str(tmp), "--wersja"], capture_output=True, timeout=30, stdin=subprocess.DEVNULL)
        if t.returncode or not t.stdout.strip():
            note("Nowa wersja programu nie dziala na tym komputerze, zostaje obecna.")
            return False
        shutil.copyfile(me, me.with_name("kadr_pc_stary.py"))
        tmp.replace(me)
    finally:
        tmp.unlink(missing_ok=True)
    return True


LAST = [0.0]  # kiedy ostatnio telewizor cos pobieral
RESTART = 75  # Kadr.bat po tym kodzie uruchamia program jeszcze raz
UPD = threading.Lock()


def upgrade(ask=False):
    """Aktualizacja przy wlaczonym programie. ask: z menu, wiec mowimy tez, ze nic nie ma."""
    if not UPD.acquire(blocking=False):
        if ask:
            print("Aktualizacja juz jest pobrana i czeka na koniec filmu.")
        return
    try:
        try:
            n = update()
            if n:
                note("Nowa wersja Kadru pobrana. Telewizor wczyta ja przy nastepnym otwarciu.")
            again = new_program()
        except OSError as e:
            if ask:
                print(f"Nie udalo sie sprawdzic: {e}")
            return
        if not again:
            if ask and not n:
                print("Masz najnowsza wersje.")
            return
        if os.environ.get("KADR_LOOP") != "1":
            note("Nowa wersja programu zapisana. Zadziala po ponownym uruchomieniu.")
            return
        if not ask and time.time() - LAST[0] < 180:
            note("Nowa wersja programu gotowa. Uruchomie ja, gdy film sie skonczy.")
            while time.time() - LAST[0] < 180:
                time.sleep(5)
        note("Uruchamiam nowa wersje programu...")
        try:
            KEEP.parent.mkdir(parents=True, exist_ok=True)
            KEEP.write_text(CODE)
        except OSError:
            pass
        time.sleep(.3)
        os._exit(RESTART)
    finally:
        UPD.release()


def keep_code():
    global CODE
    try:
        if time.time() - KEEP.stat().st_mtime < 120 and re.fullmatch(r"[0-9a-f]{8}", KEEP.read_text()):
            CODE = KEEP.read_text()
        KEEP.unlink()
    except OSError:
        pass


def conf(**kv):
    f = DATA.with_name("program.json")
    try:
        c = json.loads(f.read_text())
    except (OSError, ValueError):
        c = {}
    if kv:
        c.update(kv)
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(c))
    return c


def updater():
    while True:
        time.sleep(float(os.environ.get("KADR_CO", 1800)))
        if conf().get("auto", True):
            upgrade()


RUN = r"Software\Microsoft\Windows\CurrentVersion\Run"


def autostart(on=None):
    """Start razem z Windowsem, tylko dla tego uzytkownika. on=None: tylko sprawdz."""
    if os.name != "nt":
        return False
    import winreg
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, RUN) as k:
        if on:
            bat = Path(__file__).resolve().parent / "Kadr.bat"
            winreg.SetValueEx(k, "Kadr", 0, winreg.REG_SZ, f'cmd.exe /c start "Kadr" /min "{bat}"')
        elif on is not None:
            try:
                winreg.DeleteValue(k, "Kadr")
            except FileNotFoundError:
                pass
        try:
            winreg.QueryValueEx(k, "Kadr")
            return True
        except FileNotFoundError:
            return False


def stremio_ok():
    try:
        c = http.client.HTTPConnection(*STREMIO, timeout=3)
        c.request("GET", "/settings")
        return c.getresponse().status == 200
    except (OSError, http.client.HTTPException):
        return False


def find_stremio():
    la = os.environ.get("LOCALAPPDATA", "")
    roots = [r for r in (la and la + "/Programs", os.environ.get("ProgramFiles"), os.environ.get("ProgramFiles(x86)")) if r]
    subs = ("StremioService/stremio-service.exe", "Stremio Service/stremio-service.exe", "LNV/Stremio-4/stremio.exe", "Stremio/stremio.exe")
    found = [os.path.join(r, *x.split("/")) for x in subs for r in roots]
    # winget rozpakowuje Stremio Service do wlasnego folderu; Links to tylko skrot, wiec na koncu
    for r in (la and la + "/Microsoft", os.environ.get("ProgramFiles")):
        if r:
            found += glob.glob(os.path.join(glob.escape(r), "WinGet", "Packages", "Stremio.StremioService*", "**", "stremio-service.exe"), recursive=True)
            found.append(os.path.join(r, "WinGet", "Links", "stremio-service.exe"))
    for p in found + [shutil.which("stremio-service"), shutil.which("stremio")]:
        if p and os.path.isfile(p):
            return os.path.realpath(p)  # Stremio szuka plikow obok wlasnego exe, wiec nie przez skrot
    return None


# Filmy wlaczone w samej aplikacji Stremio nie ida przez ten program. W jej pliku server.js liczba osob,
# ktorym wysyla kawalki, to "uploads" albo 5. Zmieniamy to 5 na 0. Obok zostaje kopia oryginalu.
UP_RE = re.compile(rb"(!1\s*===\s*(\w+)\.uploads\s*\|\|\s*0\s*===\s*\2\.uploads\s*\?\s*0\s*:\s*)(\+\s*\2\.uploads\s*\|\|\s*5)")
UP_NEW = b"0/*kadr*/"


def server_files():
    """Wszystkie server.js: obok znalezionych programow i obok tych, ktore teraz dzialaja."""
    dirs = [os.path.dirname(p) for p in (find_stremio(), os.environ.get("KADR_TEST_SERVER")) if p]
    la = os.environ.get("LOCALAPPDATA")
    if la:
        dirs += [os.path.join(la, "Programs", *x) for x in (("LNV", "Stremio-4"), ("Stremio",), ("StremioService",))]
    if os.name == "nt":
        ps = "Get-Process stremio* -ErrorAction SilentlyContinue | ForEach-Object { $_.Path }"
        try:
            t = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True, timeout=20).stdout
            dirs += [os.path.dirname(x.strip()) for x in t.splitlines() if x.strip()]
        except (OSError, subprocess.SubprocessError):
            pass
    out = []
    for d in dirs:
        f = os.path.realpath(os.path.join(d, "server.js"))
        if os.path.isfile(f) and f not in out:
            out.append(f)
    return out


# ---------- filmy tylko przez VPN ----------
# Ten kod dziala w srodku Stremio (server.js go wczytuje). Kazde polaczenie na zewnatrz przywiazuje do adresu
# karty VPN. Gdy karty nie ma, polaczenie nie powstaje, wiec zwykly adres IP nie moze wyjsc.
VPN_LINE = b'require("./kadr-vpn.js");\n'
VPN_JS = r"""'use strict';
// Kadr: torrenty tylko przez VPN. Plik tworzy kadr_pc.py, nazwa karty jest w kadr-vpn.json
var net = require('net'), dgram = require('dgram'), os = require('os'), fs = require('fs'), path = require('path'), http = require('http'), https = require('https');
var CONF = path.join(__dirname, 'kadr-vpn.json'), ip = null, pub = '', at = 0, asked = 0, open = new Set();
function look() {
  var found = null;
  try {
    var c = JSON.parse(fs.readFileSync(CONF, 'utf8')), l = c.testIp !== undefined ? [{ address: c.testIp, family: 'IPv4' }] : os.networkInterfaces()[c.name] || [];
    l.forEach(function (a) { if (!found && a.address && !a.internal && (a.family === 'IPv4' || a.family === 4) && !/^169\.254\./.test(a.address)) found = a.address; });
  } catch (e) { found = null; }
  if (found !== ip) { // VPN zniknal albo zmienil adres: zrywamy wszystko, co bylo otwarte
    ip = found; pub = ''; asked = 0;
    open.forEach(function (s) { try { s.destroy(new Error('Kadr: brak VPN')); } catch (e) {} }); open.clear();
  }
  at = Date.now();
  return ip;
}
function vpn() { return Date.now() - at > 1000 ? look() : ip; }
var LOCAL = process.env.KADR_VPN_TEST ? /^(localhost)$/ : /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0$|::1$|::ffff:127\.|fe80:|f[cd][0-9a-f]{2}:)/i;
var connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function () {
  var a = Array.isArray(arguments[0]) ? arguments[0] : arguments, o = a[0], cb = null, i, self = this;
  for (i = 0; i < a.length; i++) if (typeof a[i] === 'function') cb = a[i];
  if (typeof o !== 'object' || !o) {
    if (typeof o === 'string' && isNaN(o)) return connect.apply(this, arguments);
    o = { port: o, host: typeof a[1] === 'string' ? a[1] : 'localhost' };
  }
  if (o.path || LOCAL.test(String(o.host || 'localhost'))) return connect.apply(this, arguments);
  var me = vpn();
  if (!me || net.isIPv6(String(o.host))) {
    process.nextTick(function () { self.destroy(new Error('Kadr: brak VPN')); });
    return this;
  }
  open.add(this); this.once('close', function () { open.delete(self); });
  o = Object.assign({}, o, { localAddress: me, family: 4, autoSelectFamily: false });
  return cb ? connect.call(this, o, cb) : connect.call(this, o);
};
var bind = dgram.Socket.prototype.bind, send = dgram.Socket.prototype.send;
dgram.Socket.prototype.bind = function (port, addr) {
  var cb = null, o = {}, i;
  for (i = 0; i < arguments.length; i++) if (typeof arguments[i] === 'function') cb = arguments[i];
  if (port && typeof port === 'object') { o.port = port.port || 0; o.exclusive = port.exclusive; } else o.port = typeof port === 'function' ? 0 : port || 0;
  this._kadr = this.type === 'udp6' ? '' : vpn() || '';
  o.address = this._kadr || (this.type === 'udp6' ? '::1' : '127.0.0.1');
  return cb ? bind.call(this, o, cb) : bind.call(this, o);
};
dgram.Socket.prototype.send = function () {
  if (this._kadr === undefined) this.bind();
  if (this._kadr && this._kadr === vpn()) return send.apply(this, arguments);
  var cb = arguments[arguments.length - 1]; // bez VPN nic nie wychodzi
  if (typeof cb === 'function') process.nextTick(cb, new Error('Kadr: brak VPN'));
};
// program Kadr sprawdza po tym naglowku, czy to Stremio naprawde pilnuje VPN
var emit = http.Server.prototype.emit;
http.Server.prototype.emit = function (n, q, s) {
  if (n === 'request' && s && s.setHeader) try { s.setHeader('X-Kadr-Vpn', (vpn() || 'brak') + ' ' + pub); } catch (e) {}
  return emit.apply(this, arguments);
};
// jaki adres widza inni
function who() {
  if (!vpn() || (pub ? Date.now() - asked < 600000 : Date.now() - asked < 10000)) return;
  asked = Date.now(); var was = ip;
  https.get({ host: '1.1.1.1', path: '/cdn-cgi/trace', timeout: 8000, agent: false }, function (r) {
    var b = ''; r.on('data', function (d) { b += d; }); r.on('end', function () { var m = /^ip=([0-9a-fA-F.:]+)/m.exec(b); if (m && ip === was) pub = m[1]; });
  }).on('error', function () {}).on('timeout', function () { this.destroy(); });
}
setInterval(vpn, 1000).unref(); setInterval(who, 3000).unref(); look(); who();
"""


def patch_server(quiet=False):
    """Uklada server.js od oryginalu wedlug ustawien (noup, vpn). Zwraca (zmienione, wszystko sie udalo)."""
    c, files, changed, good = conf(), server_files(), False, True
    say = (lambda m: None) if quiet else print
    if not files:
        say("Nie znalazlem pliku server.js. Czy Stremio jest zainstalowane?")
        return False, False
    for f in files:
        p, old = Path(f), Path(f + ".kadr-oryginal")
        try:
            now = p.read_bytes()
            ours = UP_NEW in now or now.startswith(VPN_LINE)
            if ours and not old.is_file():
                say(f"Brakuje kopii oryginalu, nic nie zmieniam: {f}")
                good = False
                continue
            base = old.read_bytes() if ours else now
            new = base
            if c.get("noup"):
                new, n = UP_RE.subn(lambda m: m[1] + UP_NEW, new)
                if n != 1:
                    say(f"Ta wersja Stremio jest inna, nie umiem w niej zablokowac wysylania: {f}")
                    good = False
                    new = base
            if c.get("vpn"):
                put(p.with_name("kadr-vpn.js"), VPN_JS.encode())
                put(p.with_name("kadr-vpn.json"), json.dumps({"name": c["vpn"]}).encode())
                new = VPN_LINE + new
            if new != now:
                if new != base:
                    put(old, base)
                put(p, new)
                changed = True
                say(f"Zmieniono: {f}")
            if new == base and ours:
                old.unlink()
        except OSError as e:
            say(f"Brak dostepu do {f}: {e}")
            good = False
    return changed, good


def upload_state():
    s = [UP_NEW in Path(f).read_bytes() for f in server_files()]
    return "TAK" if s and all(s) else "CZESCIOWO" if any(s) else "NIE"


NOT_VPN = re.compile(r"wi-?fi|ethernet|loopback|vethernet|virtualbox|vmware|bluetooth|tailscale|zerotier|radmin|hamachi|po[lł][aą]czenie|\bwsl\b|docker", re.I)


def adapters(every=False):
    """Polaczone karty sieciowe, ktore wygladaja na VPN (every: wszystkie): [(nazwa, ip)]."""
    if os.name != "nt":
        return [tuple(x.split("=")) for x in os.environ.get("KADR_TEST_VPN", "").split(",") if x]
    ps = ("[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-NetIPAddress -AddressFamily IPv4 -AddressState Preferred | "
          "ForEach-Object { $_.InterfaceAlias + '|' + $_.IPAddress }")
    try:
        t = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, timeout=30).stdout.decode("utf-8", "replace")
    except (OSError, subprocess.SubprocessError):
        return []
    l = [tuple(x.strip().rsplit("|", 1)) for x in t.splitlines() if "|" in x]
    return [x for x in l if (every or not NOT_VPN.search(x[0])) and not x[1].startswith(("127.", "169.254."))]


def my_ip():
    try:
        with urllib.request.urlopen("https://1.1.1.1/cdn-cgi/trace", timeout=8) as r:
            return re.search(r"^ip=(\S+)", r.read().decode(), re.M)[1]
    except (OSError, TypeError):
        return ""


VPN_SEEN = [0.0, None]


def vpn_info():
    """Co mowi o VPN to Stremio, ktore teraz dziala: None = nie pilnuje, inaczej (adres karty albo "", adres widoczny dla innych)."""
    if time.time() - VPN_SEEN[0] > 1.5:
        got = None
        c = http.client.HTTPConnection(*STREMIO, timeout=5)
        try:
            c.request("GET", "/settings")
            r = c.getresponse()
            r.read()
            h = r.getheader("X-Kadr-Vpn")
            if h is not None:
                a, _, b = h.partition(" ")
                got = ("" if a == "brak" else a, b.strip())
        except (OSError, http.client.HTTPException):
            pass
        finally:
            c.close()
        VPN_SEEN[:] = [time.time(), got]
    return VPN_SEEN[1]


def vpn_ok():
    """Czy wolno puscic film. Bez wlaczonej opcji zawsze tak."""
    c = conf()
    if not c.get("vpn"):
        return True
    i = vpn_info()
    return bool(i and i[0] and not (i[1] and i[1] == c.get("home")))


def vpn_state():
    c = conf()
    if not c.get("vpn"):
        return "NIE"
    i = vpn_info()
    if not i:
        return "TAK, ale Stremio trzeba uruchomic od nowa. Filmy stoja"
    if not vpn_ok():
        return f"TAK, VPN ROZLACZONY ({c['vpn']}). Filmy stoja" if not i[0] else "TAK, ale VPN nie zmienia adresu. Filmy stoja"
    return f"TAK ({c['vpn']}), inni widza {i[1] or 'sprawdzam...'}"


def vpn_menu():
    if conf().get("vpn"):
        if input("Wylaczyc? Filmy pojda wtedy zwyklym laczem i bedzie widac Twoj adres IP. [t/n]: ").strip().lower() != "t":
            return
        conf(vpn="")
        if patch_server()[0]:
            restart_stremio()
        print("Wylaczone.")
        return
    l = adapters()
    if not l:
        home = my_ip()
        conf(home=home)
        print(f"Nie widze polaczonego VPN. Twoj zwykly adres to {home or 'nieznany'}.")
        input("Polacz sie teraz w swojej aplikacji VPN i nacisnij Enter. ")
        l = adapters()
        if not l:
            l = adapters(True)
            print("\nNie rozpoznaje go po nazwie, wiec pokazuje wszystkie. NIE wybieraj zwyklego Wi-Fi ani kabla.")
        if not l:
            print("Nie widze zadnych polaczen. Nic nie zmieniam.")
            return
    print("\nPolaczenia:")
    for n, (name, addr) in enumerate(l, 1):
        print(f"  {n}  {name}  ({addr})")
    k = input("Ktore to Twoj VPN? Numer, a potem Enter: ").strip()
    if not k.isdigit() or not 0 < int(k) <= len(l):
        print("Nic nie zmieniam.")
        return
    print("Uruchamiam Stremio od nowa...", flush=True)
    conf(vpn=l[int(k) - 1][0])
    good = patch_server()[1]
    if not good:
        conf(vpn="")
        patch_server(quiet=True)
        restart_stremio()
        print("Nie udalo sie zmienic Stremio, wiec nie moge tego zagwarantowac. Opcja zostaje WYLACZONA.")
        return
    restart_stremio()
    for _ in range(25):
        VPN_SEEN[0] = 0
        i = vpn_info()
        if i and i[1]:
            break
        time.sleep(1)
    print("\nFilmy tylko przez VPN: " + vpn_state())
    i, home = vpn_info(), conf().get("home")
    if i and i[1] and home and i[1] != home:
        print(f"Sprawdzone: zwykly adres {home}, a w torrentach {i[1]}.")
    elif i and i[1]:
        print("Otworz na telefonie w domowym Wi-Fi (bez VPN) strone 1.1.1.1/cdn-cgi/trace. Adres w linii ip= musi byc INNY niz powyzej.")
    print("Jesli masz otwarte okno Stremio, zamknij je calkiem i wlacz jeszcze raz.")


def restart_stremio():
    if os.name != "nt":
        return
    for n in ("stremio-service.exe", "stremio-runtime.exe"):
        subprocess.run(["taskkill", "/F", "/IM", n], capture_output=True)
    time.sleep(2)
    start_stremio()


def install_stremio():
    """Oficjalny pakiet Stremio Service przez winget, tylko za zgoda w oknie."""
    if os.name != "nt" or not sys.stdin.isatty():
        return
    if not shutil.which("winget"):
        print("Nie moge zainstalowac Stremio sam (brak winget). Pobierz je z https://www.stremio.com/downloads")
        return
    print("\nNa tym komputerze nie ma Stremio, a ono pobiera torrenty dla telewizora.")
    if input("Zainstalowac teraz oficjalne Stremio Service? [t/n]: ").strip().lower() not in ("t", "tak", "y"):
        return
    subprocess.run(["winget", "install", "-e", "--id", "Stremio.StremioService", "--source", "winget"])


# Paczka Stremio Service 0.1.22 na Windows nie zawiera bibliotek, bez ktorych jej ffmpeg i ffprobe
# nie startuja (konwersja konczy sie kodem 500). Te same pliki sa w oficjalnym repozytorium Stremio.
FF_URL = "https://raw.githubusercontent.com/Stremio/stremio-service/1891799734acba88904f9f62cb8ca491873b36fb/resources/bin/windows/"
FFPROBE = "b6d63e805aaf9a07008b7ef88cfeee3e910410cbb1af216d965096d90181ce5f"
FF_DLL = {
    "avcodec-58.dll": "be1443a4e7adfee366612175bf24f37c82694da058bdd3926cec3b07f5772076",
    "avdevice-58.dll": "7a5a43715acb6272df237a6212fd92dec66469c9afda1fd120315d28e690e52a",
    "avfilter-7.dll": "28f08919868802f792d2ba7e35b352fcd2d835142820a8b73fe6ca870ec32116",
    "avformat-58.dll": "55d3d2e5e7d47adb799fd05f9732124475a56f4281fcb6b594b80eb555a1ec2c",
    "avutil-56.dll": "ed5204555abfbf6a46360037da9cd8b8900bad595267047094dc683eb383efe9",
    "postproc-55.dll": "82c64ba1678d261eea3689ecdcf3889bd3875401a0d850167858bfc4e2771ee9",
    "swresample-3.dll": "d826aff5851ec89fa3a8cfee2fa2fbe016c44663cc8ff7288d6c1bf20fd2af70",
    "swscale-5.dll": "1af16094c5b2249bdade328e38fa8b4437eef2dfd13525765d5d222cd822ca6f",
}


def repair_ffmpeg():
    """Doklada brakujace biblioteki obok ffmpeg.exe. Kazdy plik jest sprawdzany suma kontrolna."""
    exe = find_stremio() if os.name == "nt" else None
    if not exe:
        return
    d = Path(exe).parent
    probe = d / "ffprobe.exe"
    missing = [n for n in FF_DLL if not (d / n).is_file()]
    if not missing or not probe.is_file() or hashlib.sha256(probe.read_bytes()).hexdigest() != FFPROBE:
        return
    print("\nW tej wersji Stremio brakuje plikow do konwersji filmow (znany blad paczki 0.1.22).")
    if not sys.stdin.isatty() or input("Dolozyc je z oficjalnego repozytorium Stremio, ok. 61 MB? [t/n]: ").strip().lower() not in ("t", "tak", "y"):
        return
    try:
        for i, n in enumerate(missing, 1):
            print(f"  {i}/{len(missing)} {n}", flush=True)
            with urllib.request.urlopen(FF_URL + n, timeout=60) as r:
                data = r.read()
            if hashlib.sha256(data).hexdigest() != FF_DLL[n]:
                print("  Plik ma zla sume kontrolna, przerywam.")
                return
            tmp = d / (n + ".tmp")
            tmp.write_bytes(data)
            tmp.replace(d / n)
        print("Gotowe, konwersja powinna juz dzialac.")
    except OSError as e:
        print(f"Nie udalo sie: {e}")


RULE = "Kadr (siec domowa)"


def open_firewall():
    """Windows domyslnie nie wpuszcza telefonu i telewizora. Regula tylko dla portu Kadru i tylko z tej samej sieci."""
    if os.name != "nt" or not sys.stdin.isatty():
        return
    no = DIR / "zapora-nie"
    if no.exists() or subprocess.run(["netsh", "advfirewall", "firewall", "show", "rule", f"name={RULE}"], capture_output=True).returncode == 0:
        return
    print(f"\nZapora Windows moze blokowac telefon i telewizor. Moge dodac regule: tylko port {PORT},")
    print("tylko urzadzenia z Twojej sieci. Wylacze tez wczesniejsza blokade dla tego Pythona, jesli jest.")
    if input("Dodac? Windows poprosi o zgode administratora [t/n]: ").strip().lower() not in ("t", "tak", "y"):
        no.write_text("usun ten plik, zeby program zapytal ponownie")
        return
    exes = {sys.executable, os.path.realpath(sys.executable), getattr(sys, "_base_executable", None) or sys.executable}
    ps = "".join(
        "Get-NetFirewallApplicationFilter -Program '" + e.replace("'", "''") + "' -ErrorAction SilentlyContinue | Get-NetFirewallRule | "
        "Where-Object { $_.Direction -eq 'Inbound' -and $_.Action -eq 'Block' } | Disable-NetFirewallRule; " for e in sorted(exes))
    ps += (f"New-NetFirewallRule -DisplayName '{RULE}' -Direction Inbound -Action Allow -Protocol TCP "
           f"-LocalPort {PORT} -RemoteAddress LocalSubnet -Profile Any")
    enc = base64.b64encode(ps.encode("utf-16-le")).decode()
    subprocess.run(["powershell", "-NoProfile", "-Command",
                    f"Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile','-EncodedCommand','{enc}'"])
    ok = subprocess.run(["netsh", "advfirewall", "firewall", "show", "rule", f"name={RULE}"], capture_output=True).returncode == 0
    print("Zapora ustawiona." if ok else "Regula nie zostala dodana, telefon moze sie nie polaczyc.")


def start_stremio():
    p = find_stremio()
    if not p:
        install_stremio()
        p = find_stremio()
        if not p and os.name == "nt":
            print("Nie znalazlem programu Stremio na dysku.")
    if not p or stremio_ok():
        return
    print("Uruchamiam Stremio, to moze chwile potrwac...", flush=True)
    try:
        subprocess.Popen([p], cwd=os.path.dirname(os.path.realpath(p)), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError as e:
        print(f"Nie udalo sie uruchomic Stremio: {e}")
        return
    for _ in range(30):
        if stremio_ok():
            return
        time.sleep(1)
    print(f"Stremio nie wystartowalo w 30 s. Uruchom recznie: {p}")


LOG = queue.Queue(500)


def note(msg):
    # Klikniecie w okno Windowsa wstrzymuje wypisywanie. Pisze osobny watek, zeby film wtedy nie stawal.
    try:
        LOG.put_nowait(time.strftime("%H:%M:%S  ") + msg)
    except queue.Full:
        pass


def writer():
    while True:
        print(LOG.get(), flush=True)


threading.Thread(target=writer, daemon=True).start()


def call(method, path, body=None, headers=None, timeout=30, limit=300000):
    c = http.client.HTTPConnection(*STREMIO, timeout=timeout)
    try:
        c.request(method, path, body, headers or {})
        r = c.getresponse()
        return r.status, r.read(limit)
    finally:
        c.close()


def self_test():
    """Sprawdza kolejne ogniwa na filmie z domeny publicznej (Night of the Living Dead, 1968)."""
    h, out = "11ea02584fa6351956f35671962ab46354d99060", []

    def step(name, fn):
        t = time.time()
        try:
            ok, info = fn()
        except (OSError, ValueError, http.client.HTTPException) as e:
            ok, info = False, f"{type(e).__name__}: {e}"
        out.append(f"[{'OK' if ok else 'BLAD'}] {name}: {info} ({time.time() - t:.0f} s)")
        note(out[-1])
        return ok

    def settings():
        st, b = call("GET", "/settings", timeout=5)
        return st == 200, "wersja " + str((json.loads(b).get("values") or {}).get("serverVersion", "?")) if st == 200 else f"kod {st}"

    def create():
        body = json.dumps({"torrent": {"infoHash": h}, "guessFileIdx": {}, **OPTS})
        st, b = call("POST", f"/{h}/create", body, {"Content-Type": "application/json"}, 60)
        return st == 200, f"kod {st}, osob: {json.loads(b).get('peers', '?')}" if st == 200 else f"kod {st}"

    def data():
        st, b = call("GET", f"/{h}/0", headers={"Range": "bytes=0-299999"}, timeout=90)
        return st in (200, 206) and len(b) > 0, f"kod {st}, pobrano {len(b) // 1024} KB"

    def speed():
        s = json.loads(call("GET", "/stats.json", timeout=10, limit=20000000)[1])
        l = [f"{k[:6]}: {(v.get('downloadSpeed') or 0) / 1e6:.1f} MB/s, osob {v.get('peers')} z {v.get('unique')}" for k, v in s.items() if v]
        v = json.loads(call("GET", "/settings", timeout=5)[1])["values"]
        return True, (" | ".join(l) or "nic nie pobiera") + f" | konwersji naraz {v.get('transcodeConcurrency')}, wysylanie wylaczone"

    def probe():
        u = urllib.parse.quote(f"http://127.0.0.1:{STREMIO[1]}/{h}/0", safe="")
        st, b = call("GET", "/hlsv2/probe?mediaURL=" + u, timeout=60)
        return st == 200, f"kod {st}" + ("" if st == 200 else ", " + b.decode("utf-8", "replace")[:200].replace("\n", " "))

    if step("Stremio", settings) and step("Torrent", create) and step("Pobieranie", data):
        step("Konwersja", probe)
    step("Torrenty teraz", speed)
    return "\n".join(out)


# ---------- obraz z jednego zrodla, dzwiek z drugiego ----------
# Stremio zamienia kazdy plik na osobne kawalki obrazu i dzwieku. Skladamy z nich jedna liste,
# a przesuniecie dzwieku robimy zmiana znacznika czasu w kawalkach, bez ponownego kodowania.
def local_url(u):
    return re.sub(r"^http://[^/]+/s/", f"http://127.0.0.1:{PORT}/s/", u)


def sget(path, timeout=120):
    c = http.client.HTTPConnection(*STREMIO, timeout=timeout)
    try:
        c.request("GET", path)
        r = c.getresponse()
        b = r.read()
        if r.status != 200:
            raise OSError(f"kod {r.status}")
        return b
    finally:
        c.close()


def prepare():
    """Raz po starcie. Fabrycznie Stremio robi jedna konwersje naraz, wiec napisy z pliku wylaczaly dzwiek
    tego samego filmu. Zamykamy tez torrenty otwarte wczesniej, bo dzialaja jeszcze bez naszych parametrow."""
    want = {"transcodeConcurrency": 4, "btDownloadSpeedSoftLimit": 100000000, "btDownloadSpeedHardLimit": 200000000}  # fabrycznie 2,6 i 3,7 MB/s, za malo na 4K
    have = json.loads(sget("/settings", 10)).get("values", {})
    if any(have.get(k) != v for k, v in want.items()):
        c = http.client.HTTPConnection(*STREMIO, timeout=10)
        c.request("POST", "/settings", json.dumps(want), {"Content-Type": "application/json"})
        c.getresponse().read()
        c.close()
    sget("/removeAll", 10)


# ---------- parametry torrentow ----------
# Stremio pozwala je podac tylko przy otwieraniu torrenta, wiec pilnujemy, zeby kazdy otwieral ten program.
OPTS = {
    "uploads": 0,  # nic nie wysylamy innym
    "buffer": 150000000,  # pobieraj tylko to, co zaraz bedzie potrzebne, a nie caly film
}
OPTS.update(json.loads(os.environ.get("KADR_OPTS", "{}")))
KNOWN, KNOWN_LOCK = {}, collections.defaultdict(threading.Lock)


def ensure(h, trackers=()):
    """Otwiera torrent z naszymi parametrami, jesli Stremio jeszcze go nie ma."""
    h = h.lower()
    if time.time() - KNOWN.get(h, 0) < 5:
        return
    with KNOWN_LOCK[h]:
        if json.loads(sget(f"/{h}/stats.json", 10)) is None:
            open_torrent(h, {"peerSearch": {"sources": list(trackers), "min": 40, "max": 150}} if trackers else {})
        KNOWN[h] = time.time()


def open_torrent(h, body):
    c = http.client.HTTPConnection(*STREMIO, timeout=120)
    try:
        c.request("POST", f"/{h}/create", json.dumps({"torrent": {"infoHash": h}, "guessFileIdx": False, **body, **OPTS}), {"Content-Type": "application/json"})
        r = c.getresponse()
        return r.status, r.read()
    finally:
        c.close()


def boxes(b, a=0, end=None):
    end = len(b) if end is None else end
    while a + 8 <= end:
        n = struct.unpack_from(">I", b, a)[0]
        if n < 8:
            return
        yield b[a + 4:a + 8], a, min(a + n, end)
        a += n


def shift(seg, ms):
    """Przesuwa kawalek fMP4 o ms milisekund."""
    b, rate = bytearray(seg), 48000
    for t, i, e in boxes(seg):
        if t == b"sidx":
            rate = struct.unpack_from(">I", b, i + 16)[0]
            f, at = (">Q" if b[i + 8] else ">I"), i + 20
            struct.pack_into(f, b, at, max(0, struct.unpack_from(f, b, at)[0] + ms * rate // 1000))
    for t, i, e in boxes(seg):
        if t == b"moof":
            for t2, i2, e2 in boxes(seg, i + 8, e):
                if t2 == b"traf":
                    for t3, i3, _ in boxes(seg, i2 + 8, e2):
                        if t3 == b"tfdt":
                            f = ">Q" if b[i3 + 8] else ">I"
                            struct.pack_into(f, b, i3 + 12, max(0, struct.unpack_from(f, b, i3 + 12)[0] + ms * rate // 1000))
    return bytes(b)


def silence(init, a, b):
    """Kawalek ciszy od a do b (ms) w formacie zgodnym z init."""
    m, k = init.find(b"mdhd"), init.find(b"mp4a")
    rate = struct.unpack_from(">I", init, m + (24 if init[m + 4] else 16))[0]
    frame = bytes.fromhex("00c800802380" if struct.unpack_from(">H", init, k + 20)[0] == 1 else "210049900219002380")
    t0 = a * rate // 1000
    n = max(1, (b * rate // 1000 - t0) // 1024)
    box = lambda t, d: struct.pack(">I", len(d) + 8) + t + d
    tfhd = box(b"tfhd", struct.pack(">IIIII", 0x020038, 1, 1024, len(frame), 0x02000000))
    tfdt = box(b"tfdt", struct.pack(">IQ", 0x01000000, t0))
    size = 8 + 16 + 8 + len(tfhd) + len(tfdt) + 20
    moof = box(b"moof", box(b"mfhd", struct.pack(">II", 0, 1)) + box(b"traf", tfhd + tfdt + box(b"trun", struct.pack(">III", 1, n, size + 8))))
    return moof + box(b"mdat", frame * n)


def mix(name, q):
    """q: i id, v obraz, a dzwiek, t numer sciezki, o przesuniecie ms, d dlugosc obrazu s, c kodeki, f wymus konwersje"""
    if not re.fullmatch(r"\w{1,40}", q["i"]) or not q["t"].isdigit():
        raise ValueError
    off, enc = int(q["o"]), urllib.parse.quote
    if not all(re.match(r"https?://", q[k]) for k in "va"):
        raise ValueError
    aq = f"mediaURL={enc(local_url(q['a']), safe='')}&videoCodecs=h264&audioCodecs=aac&maxAudioChannels=2"
    aud = f"/hlsv2/{q['i']}a/audio{q['t']}"
    if name == "master.m3u8":
        cs = "".join(f"&videoCodecs={c}" for c in q["c"].split(",") if c in ("h264", "h265"))
        f = q.get("f") == "1"
        v = f"/hlsv2/{q['i']}{'f' if f else 'v'}/video0.m3u8?mediaURL={enc(local_url(q['v']), safe='')}{'&forceTranscoding=1' if f else ''}{cs}&audioCodecs=aac&maxAudioChannels=2"
        lang = re.sub(r"\W", "", q.get("l", "")) or "und"
        return "application/vnd.apple.mpegurl", ("#EXTM3U\n#EXT-X-VERSION:7\n"
            f'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="{lang}",LANGUAGE="{lang}",AUTOSELECT=YES,DEFAULT=YES,URI="audio.m3u8?{urllib.parse.urlencode(q)}"\n'
            f'#EXT-X-STREAM-INF:BANDWIDTH=8000000,AUDIO="audio"\n{v}\n').encode()
    if name == "audio.m3u8":
        at, d, n, segs = 0.0, 0.0, 0, []
        end = float(q.get("d") or 0) or 1e9
        for l in sget(f"{aud}.m3u8?{aq}").decode().splitlines():
            if l.startswith("#EXTINF:"):
                d = float(l[8:].split(",")[0])
            elif l and l[0] != "#":
                n += 1
                if at + off / 1000 > -0.002 and at + off / 1000 < end:
                    segs.append((at + off / 1000, d, f"n={n}"))
                at += d
        gap, pre = int(segs[0][0] * 1000) if segs else 0, []
        for a in range(0, gap if gap > 25 else 0, 4000):
            b = min(gap, a + 4000)
            pre.append((a / 1000, (b - a) / 1000, f"z={a}&y={b}"))
        base = urllib.parse.urlencode({k: q[k] for k in "ivato"})
        out = ["#EXTM3U", "#EXT-X-VERSION:7", f"#EXT-X-TARGETDURATION:{math.ceil(max(x[1] for x in pre + segs))}", "#EXT-X-MEDIA-SEQUENCE:1", "#EXT-X-PLAYLIST-TYPE:VOD", f'#EXT-X-MAP:URI="{aud}/init.mp4?{aq}"']
        for _, d, u in pre + segs:
            out += [f"#EXTINF:{d:.6f},", f"seg.m4s?{base}&{u}"]
        return "application/vnd.apple.mpegurl", ("\n".join(out + ["#EXT-X-ENDLIST", ""])).encode()
    if name == "seg.m4s":
        if "z" in q:
            return "video/mp4", silence(sget(f"{aud}/init.mp4?{aq}"), int(q["z"]), int(q["y"]))
        return "video/mp4", shift(sget(f"{aud}/segment{int(q['n'])}.m4s?{aq}"), off)
    raise ValueError


def ffmpeg():
    exe = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    p = find_stremio()
    p = p and os.path.join(os.path.dirname(p), exe)
    return p if p and os.path.isfile(p) else shutil.which("ffmpeg")


HZ = 50
ALIGN = threading.Lock()


def loudness(url, track, a, n):
    """Zmiany glosnosci w dwoch pasmach (basy i wysokie), bo tam jest muzyka i efekty, a mniej mowy."""
    cmd = [ffmpeg(), "-v", "error", "-nostdin", "-protocol_whitelist", "http,https,tcp,tls,crypto", "-ss", str(a), "-t", str(n), "-i", local_url(url),
           "-filter_complex", f"[0:a:{track}]aresample=12000:async=1:first_pts=0,pan=mono|c0=c0+c1,asplit[l][h];[l]lowpass=160,lowpass=160[l];[h]highpass=3400,highpass=3400[h];[l][h]amerge=inputs=2",
           "-f", "s16le", "-ar", "12000", "-"]
    one = [x.replace("pan=mono|c0=c0+c1,", "") for x in cmd]
    for c in (cmd, one):  # sciezki mono nie maja drugiego kanalu
        r = subprocess.run(c, capture_output=True, timeout=100, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        if r.stdout:
            break
    pcm = array.array("h")
    pcm.frombytes(r.stdout[:len(r.stdout) // 4 * 4])
    step, out = 12000 // HZ, []
    for ch in (0, 1):
        x = pcm[ch::2]
        e = [math.log(sum(map(abs, x[i:i + step])) / step + 2) for i in range(0, len(x) - step, step)]
        w, acc = HZ, [0.0]  # odejmujemy srednia z okolicy, zeby liczyly sie zmiany, nie poziom
        for v in e:
            acc.append(acc[-1] + v)
        out.append([v - (acc[min(len(e), i + w)] - acc[max(0, i - w)]) / (min(len(e), i + w) - max(0, i - w)) for i, v in enumerate(e)])
    return out


def match(A, B):
    """Najlepsze przesuniecie B wzgledem A w probkach i pewnosc (ile odchylen ponad tlo)."""
    n, tot = len(A[0]), None
    for a, b in zip(A, B):
        ea = math.sqrt(sum(map(operator.mul, a, a))) or 1
        sq = [0.0]
        for v in b:
            sq.append(sq[-1] + v * v)
        r = [sum(map(operator.mul, a, b[k:k + n])) / ea / (math.sqrt(sq[k + n] - sq[k]) or 1) for k in range(len(b) - n + 1)]
        tot = r if tot is None else [x + y for x, y in zip(tot, r)]
    k = max(range(len(tot)), key=tot.__getitem__)
    rest = [v for i, v in enumerate(tot) if abs(i - k) > HZ // 2]
    mean = sum(rest) / len(rest)
    sd = math.sqrt(sum((v - mean) ** 2 for v in rest) / len(rest)) or 1
    f = 0.0
    if 0 < k < len(tot) - 1:  # dokladniej niz jedna probka: wierzcholek paraboli
        y0, y1, y2 = tot[k - 1:k + 2]
        f = (y0 - y2) / (2 * (y0 - 2 * y1 + y2) or 1)
    return k + f, (tot[k] - mean) / sd, (max(rest) - mean) / sd


def align(q):
    """Ile sekund przesunac dzwiek z a, zeby pasowal do obrazu z v (porownanie obu sciezek dzwiekowych)."""
    if not ffmpeg():
        return {"err": "brak ffmpeg"}
    dur, t = float(q.get("d") or 0), max(30.0, float(q["p"]))
    if not all(re.match(r"https?://", q[k]) for k in "va") or not q["t"].isdigit() or not q["w"].isdigit():
        raise ValueError
    best = None
    if dur:
        t = max(0.0, min(t, dur - 100))
    for at in (t, t + 240 if not dur or t + 340 < dur else t - 120):
        if at < 0:
            break
        r = max(0.0, at - 40)
        A, B = loudness(q["v"], q["w"], at, 80), loudness(q["a"], q["t"], r, 160)
        n = min(map(len, A))
        if n < 30 * HZ or min(map(len, B)) < n + HZ:
            continue
        k, z, z2 = match([x[:n] for x in A], B)
        off = round(at - r - k / HZ, 2)
        note(f"Dopasowanie dzwieku: {off:+.2f} s, pewnosc {z:.1f} (nastepne {z2:.1f})")
        if z > 7 and z > z2 * 1.35:
            return {"off": off, "ok": True}
        if best is not None and z > 4.5 and abs(best - off) < 0.1:  # dwa miejsca filmu daja to samo
            return {"off": off, "ok": True}
        best = off
    return {"ok": False}


def watch():
    was, bad = None, 0
    while True:
        ok = stremio_ok()
        bad = 0 if ok else bad + 1
        if ok and was is not True:
            if was is None:
                try:
                    prepare()
                except (OSError, ValueError, http.client.HTTPException):
                    pass
            note("Stremio: polaczone.")
            was = True
        elif bad == 4 or not ok and was is None and bad == 1:  # chwilowe zajecie to nie awaria
            note("Stremio: nie dziala. Probuje je uruchomic." if find_stremio() else "Stremio: nie dziala. Wlacz Stremio (stremio.com), polacze sie samo.")
            was = False
            if find_stremio():
                start_stremio()
        time.sleep(5)


# Po przewinieciu telewizor prosi najpierw o obraz, a o dzwiek dopiero, gdy obraz przyjdzie. Do tego czasu
# konwersja dzwieku pobiera dalej stare miejsce i zabiera lacze. Przestawiamy ja od razu.
HLS, HLS_LOCK = {}, threading.Lock()


def hls_list(path, text):
    m = re.match(r"/hlsv2/(\w+)/((?:video|audio)\d+)\.m3u8\?(.*)", path)
    if not m:
        return
    at, starts = 0.0, []
    for l in text.splitlines():
        if l.startswith("#EXTINF:"):
            starts.append(at)
            at += float(l[8:].split(",")[0])
    with HLS_LOCK:
        while len(HLS) > 20:
            HLS.pop(next(iter(HLS)))
        HLS.setdefault(m[1], {})[m[2]] = [starts, m[3], 0]


def hls_seek(path):
    m = re.match(r"/hlsv2/(\w+)/(video\d+)/segment(\d+)\.m4s", path)
    with HLS_LOCK:
        d = HLS.get(m[1]) if m else None
        v = d and d.get(m[2])
        if not v:
            return
        n, last = int(m[3]), v[2]
        v[2] = n
        if n in (last, last + 1) or not 0 < n <= len(v[0]):
            return
        t = v[0][n - 1]
        todo = [f"/hlsv2/{m[1]}/{k}/segment{max(1, bisect.bisect_right(a[0], t))}.m4s?{a[1]}" for k, a in d.items() if k.startswith("audio")]

    def get(u):
        try:
            sget(u, 60)
        except (OSError, http.client.HTTPException):
            pass
    for u in todo:
        threading.Thread(target=get, args=(u,), daemon=True).start()


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def plain(self, code, body=b"", **h):
        self.send_response(code)
        for k, v in h.items():
            self.send_header(k.replace("_", "-"), v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def pilot_url(self):
        # adres, pod ktorym otwarto Kadr, na pewno dziala w sieci; zgadujemy tylko dla localhost
        h = (self.headers.get("Host") or "").split(":")[0]
        if not re.fullmatch(r"\d+\.\d+\.\d+\.\d+", h) or h.startswith("127."):
            h = lan_ip()
        return f"http://{h}:{PORT}/pilot.html?c={CODE}"

    def do_GET(self):
        path = self.path.split("?")[0]
        ip = self.client_address[0]
        if ip not in SEEN and not ip.startswith("127.") and ip != lan_ip():
            SEEN.add(ip)
            note(f"Polaczylo sie urzadzenie {ip}" + (" (pilot w telefonie)" if path == "/pilot.html" else ""))
        if path.startswith("/s/"):
            return self.proxy(self.path[2:])
        if path.startswith("/hlsv2/"):
            return self.proxy(self.path)
        if path.startswith("/mix/"):
            return self.mixed(path[5:])
        if path == "/":  # adres serwera strumieni trafia do Kadru sam
            host = self.headers.get("Host") or f"{lan_ip()}:{PORT}"
            c = base64.urlsafe_b64encode(json.dumps({"server": f"http://{host}/s"}).encode()).decode().rstrip("=")
            return self.plain(302, Location="/index.html#c=" + c, Cache_Control="no-store")
        if path == "/r/poll":
            m = re.search(r"[?&]n=(-?\d+)", self.path)
            body = json.dumps(wait_events(int(m[1]) if m else -1, self.arg("id"), ip, self.is_pc())).encode()
            return self.plain(200, body, Content_Type="application/json", Cache_Control="no-store")
        if path == "/r/state":
            if not self.code_ok():
                return self.plain(403)
            m = re.search(r"[?&]n=(-?\d+)", self.path)
            return self.plain(200, json.dumps(wait_state(int(m[1]) if m else -1, self.arg("d"))).encode(), Content_Type="application/json", Cache_Control="no-store")
        if path == "/r/data":
            if not self.code_ok():
                return self.plain(403)
            with DATA_LOCK:
                body = DATA.read_bytes() if DATA.is_file() else b"{}"
            return self.plain(200, body, Content_Type="application/json", Cache_Control="no-store")
        if path == "/r/qr.svg":
            return self.plain(200, qr_svg(self.pilot_url()), Content_Type="image/svg+xml", Cache_Control="no-store")
        if path == "/r/url":
            return self.plain(200, self.pilot_url().encode(), Content_Type="text/plain", Cache_Control="no-store")
        if path == "/test":
            return self.plain(200, self_test().encode(), Content_Type="text/plain; charset=utf-8", Cache_Control="no-store")
        n = path[1:]
        if n in FILES and (DIR / n).is_file():
            return self.plain(200, (DIR / n).read_bytes(), Content_Type=FILES[n], Cache_Control="no-cache")
        self.plain(404)

    do_HEAD = do_GET

    def mixed(self, name):
        LAST[0] = time.time()
        q = dict(urllib.parse.parse_qsl(self.path.partition("?")[2]))
        try:
            if name == "align":
                with ALIGN:
                    r = align(q)
                return self.plain(200, json.dumps(r).encode(), Content_Type="application/json", Cache_Control="no-store")
            ct, body = mix(name, q)
        except (ValueError, KeyError, IndexError, struct.error):
            return self.plain(400)
        except (OSError, http.client.HTTPException, subprocess.SubprocessError) as e:
            note(f"laczenie zrodel: {type(e).__name__}: {e}")
            return self.plain(502)
        self.plain(200, body, Content_Type=ct, Cache_Control="no-store")

    def do_POST(self):
        if self.path.startswith("/s/"):
            return self.proxy(self.path[2:])
        if self.path.startswith(("/r/send", "/r/state", "/r/data")):
            return self.remote()
        self.plain(404)

    def arg(self, name):
        m = re.search(rf"[?&]{name}=(\w{{1,40}})", self.path)
        return m[1] if m else ""

    def is_pc(self):
        return self.client_address[0] in ("127.0.0.1", self.connection.getsockname()[0])

    def code_ok(self):
        m = re.search(r"[?&]c=(\w+)", self.path)
        return bool(m) and secrets.compare_digest(m[1], CODE)

    def remote(self):
        state, data = self.path.startswith("/r/state"), self.path.startswith("/r/data")
        n = int(self.headers.get("Content-Length") or 0)
        if n > (5000000 if data else 60000 if state else 4000):
            self.close_connection = True
            return self.plain(413)
        raw = self.rfile.read(n)
        if not self.code_ok():
            return self.plain(403)
        try:
            e = json.loads(raw)
        except ValueError:
            return self.plain(400)
        if not isinstance(e, dict):
            return self.plain(400)
        if data:
            try:
                with DATA_LOCK:
                    DATA.parent.mkdir(parents=True, exist_ok=True)
                    tmp = DATA.with_suffix(".tmp")
                    tmp.write_bytes(raw)
                    tmp.replace(DATA)
            except OSError as x:
                note(f"Nie moge zapisac profili: {x}")
                return self.plain(500)
            return self.plain(204)
        if state:
            set_state(self.arg("id"), e, self.client_address[0], self.is_pc())
            return self.plain(204)
        if e:
            push_event(e, self.arg("d"))
        self.plain(200, json.dumps({"tv": bool(alive())}).encode(), Content_Type="application/json", Cache_Control="no-store")

    def stream(self, path):
        """Film z torrenta. Prosba "od X do konca" (bytes=X-) dopisuje w Stremio kolejne zadanie pobrania calego
        pliku, ktore nigdy nie znika: po chwili sa ich dziesiatki, zabieraja lacze i zatykaja procesor.
        Podajemy wiec zawsze koniec zakresu, a gdy odtwarzacz sie rozlaczy, od razu zwalniamy tez Stremio."""
        me, rng = self.connection, (self.headers.get("Range") or "bytes=0-").strip()
        up = socket.create_connection(STREMIO, timeout=10)
        try:
            up.settimeout(None)
            if rng.endswith("-"):
                rng += "9007199254740991"
            up.sendall(f"{self.command} {path} HTTP/1.1\r\nHost: 127.0.0.1:{STREMIO[1]}\r\nRange: {rng}\r\nConnection: close\r\n\r\n".encode("latin-1"))
            head, t = b"", time.time()
            while b"\r\n\r\n" not in head:
                if self.gone(up, me):
                    return
                b = up.recv(65536)
                if not b:
                    raise OSError("Stremio przerwalo")
                head += b
            head, _, body = head.partition(b"\r\n\r\n")
            lines = head.decode("latin-1").split("\r\n")
            code = int(lines[0].split()[1])
            if code >= 400 or time.time() - t > 3:
                note(f"torrent {path[1:9]}: kod {code} po {time.time() - t:.0f} s")
            whole = code == 206 and not self.headers.get("Range")  # odtwarzacz nie prosil o zakres
            out = ["HTTP/1.1 200 OK" if whole else lines[0]]
            for l in lines[1:]:
                k = l.split(":")[0].lower()
                if k not in SKIP and not (whole and k == "content-range"):
                    out.append(l)
            me.sendall(("\r\n".join(out) + "\r\nConnection: close\r\n\r\n").encode("latin-1") + body)
            while self.command != "HEAD":
                if self.gone(up, me):
                    return
                b = up.recv(262144)
                if not b:
                    return
                me.sendall(b)
                LAST[0] = time.time()
        finally:
            up.close()

    @staticmethod
    def gone(up, me):
        """Czeka na dane ze Stremio. Zwraca True, gdy odtwarzacz sie w tym czasie rozlaczyl."""
        while True:
            ready = select.select([up, me], [], [], 60)[0]
            if me in ready:
                try:
                    if not me.recv(1, socket.MSG_PEEK):
                        return True
                except OSError:
                    return True
                if up not in ready:  # odtwarzacz cos dosyla, nie nasza sprawa
                    time.sleep(.05)
            if up in ready:
                return False

    def wait_vpn(self):
        """Trzyma prosbe o film, az VPN sie polaczy. Film rusza wtedy sam."""
        t = time.time()
        while not vpn_ok():
            if time.time() - t > 600:
                return False
            if select.select([self.connection], [], [], 1)[0]:
                try:
                    if not self.connection.recv(1, socket.MSG_PEEK):
                        return False
                except OSError:
                    return False
                time.sleep(1)
        return True

    def proxy(self, path):
        LAST[0] = time.time()
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else None
        if path.endswith("/stats.json") and not vpn_ok():
            return self.plain(200, b'{"vpn":false}', Content_Type="application/json", Access_Control_Allow_Origin="*", Cache_Control="no-store")
        if re.match(r"/([0-9a-fA-F]{40}/(create|-?\d+)|hlsv2/)", path) and not self.wait_vpn():
            return self.plain(503)
        sent, t = False, time.time()
        try:
            m = re.match(r"/([0-9a-fA-F]{40})/(create|-?\d+)", path)
            if m and m[2] == "create" and body:
                b = {**json.loads(body), **OPTS}
                if not any(str(x).startswith("tracker:") for x in (b.get("peerSearch") or {}).get("sources") or ()):
                    b.pop("peerSearch", None)  # dodatek nie podal trackerow: Stremio uzyje wlasnej listy
                body = json.dumps(b).encode()
                KNOWN[m[1].lower()] = time.time()
            elif m and self.command == "GET":
                ensure(m[1], urllib.parse.parse_qs(path.partition("?")[2]).get("tr", ()))
                return self.stream(path)
            elif path.startswith("/hlsv2/"):
                m = re.search(r"mediaURL=[^&]*?%2F([0-9a-fA-F]{40})%2F-?\d+([^&]*)", path)
                if m:
                    ensure(m[1], urllib.parse.parse_qs(urllib.parse.unquote(m[2]).lstrip("?")).get("tr", ()))
        except (OSError, ValueError, http.client.HTTPException):
            if self.wfile.closed or path.startswith('/') and re.match(r'/[0-9a-fA-F]{40}/-?\d+', path):
                return  # odtwarzacz sie rozlaczyl albo Stremio nie dziala
        c = http.client.HTTPConnection(*STREMIO, timeout=120)
        # konwersja tez czyta torrent przez ten program, bo to on pilnuje zakresow (patrz stream)
        path = re.sub(r"(mediaURL=)http%3A%2F%2F[^&]*?%2Fs%2F", rf"\g<1>http%3A%2F%2F127.0.0.1%3A{PORT}%2Fs%2F", path)
        hls_seek(path)
        plist = [] if re.match(r"/hlsv2/\w+/\w+\.m3u8", path) else None
        what = "konwersja" if "/hlsv2/" in path else "torrent " + path.strip("/")[:8]
        self.close_connection = True
        try:
            c.request(self.command, path, body, {k: v for k, v in self.headers.items() if k.lower() not in SKIP | {"content-length"}})
            r = c.getresponse()
            if r.status >= 400:
                note(f"{what}: Stremio odpowiedzialo kodem {r.status}")
            elif time.time() - t > 3:
                note(f"{what}: odpowiedz po {time.time() - t:.0f} s")
            self.send_response(r.status)
            for k, v in r.getheaders():
                if k.lower() not in SKIP:
                    self.send_header(k, v)
            self.send_header("Connection", "close")
            self.end_headers()
            sent = True
            while self.command != "HEAD":
                b = r.read1(262144)
                if not b:
                    if plist and r.status == 200:
                        hls_list(path, b"".join(plist).decode("utf-8", "replace"))
                    break
                if plist is not None:
                    plist.append(b)
                self.wfile.write(b)
                LAST[0] = time.time()
        except (OSError, http.client.HTTPException) as e:
            if not sent:
                note(f"{what}: brak odpowiedzi od Stremio ({type(e).__name__}: {e})")
                try:
                    self.plain(502)
                except OSError:
                    pass
        finally:
            c.close()


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != "nt"

    def handle_error(self, *a):  # telewizor zrywa polaczenia przy przewijaniu
        pass


def show_address():
    ip = lan_ip()
    print("\n" + "=" * 52 + f"\n  Adres na telewizor:  http://{ip}:{PORT}/\n" + "=" * 52)
    c = base64.urlsafe_b64encode(json.dumps({"server": f"http://{ip}:{PORT}/s"}).encode()).decode().rstrip("=")
    print(f"  Kafelek przez GitHub Pages, adres do vidaa_sideload.py:\n  {SITE}#c={c}")


def show_qr():
    u = f"http://{lan_ip()}:{PORT}/pilot.html?c={CODE}"
    m = qr_matrix(u)
    n = len(m)
    dark = lambda y, x: 0 <= y < n and 0 <= x < n and m[y][x]
    print()
    for y in range(-2, n + 2, 2):  # jeden znak = dwa kwadraty, jasne tlo rysujemy blokami
        print("  " + "".join(" \u2580\u2584\u2588"[(not dark(y, x)) + 2 * (not dark(y + 1, x))] for x in range(-2, n + 2)))
    print(f"  Zeskanuj aparatem telefonu albo wpisz:\n  {u}")


def menu(srv):
    yn = lambda v: "TAK" if v else "NIE"
    while True:
        print(f"""
  KADR {'.'.join(map(str, VERSION))}    dziala, mozesz ogladac

  1  Adres na telewizor
  2  Kod QR pilota do telefonu
  3  Sprawdz, czy wszystko dziala
  4  Aktualizuj teraz
  5  Aktualizuj sam: {yn(conf().get('auto', True))}
  6  Wlaczaj razem z Windowsem: {yn(autostart())}
  7  Otworz Kadr na tym komputerze
  8  Blokuj wysylanie filmow takze w aplikacji Stremio: {upload_state()}
  9  Filmy tylko przez VPN: {vpn_state()}
  0  Zakoncz
""", flush=True)
        try:
            k = input("Wybierz numer i nacisnij Enter: ").strip()
        except EOFError:
            threading.Event().wait()
        if k == "1":
            show_address()
        elif k == "2":
            show_qr()
        elif k == "3":
            print("Sprawdzam, to moze potrwac do minuty...\n", flush=True)
            print(self_test())
        elif k == "4":
            print("Sprawdzam...", flush=True)
            upgrade(True)
        elif k == "5":
            conf(auto=not conf().get("auto", True))
        elif k == "6":
            if os.name == "nt":
                autostart(not autostart())
            else:
                print("To dziala tylko w Windowsie.")
        elif k == "7":
            webbrowser.open(f"http://localhost:{PORT}/")
        elif k == "8":
            on = upload_state() != "TAK"
            print("Zmienie jedno ustawienie w pliku server.js programu Stremio. Kopia oryginalu zostanie obok." if on else "Cofne zmiane, Stremio znow bedzie wysylac.")
            if input("Stremio uruchomi sie od nowa, wiec film sie przerwie. Kontynuowac? [t/n]: ").strip().lower() in ("t", "tak", "y"):
                conf(noup=on)
                if patch_server()[0]:
                    restart_stremio()
                    print("Gotowe. Jesli masz otwarte okno Stremio, zamknij je calkiem i wlacz jeszcze raz.")
        elif k == "9":
            vpn_menu()
        elif k == "0":
            return
        if k in ("1", "2", "3", "4", "8", "9"):
            input("\nEnter wraca do menu. ")


def main():
    if "--wersja" in sys.argv:
        return print(".".join(map(str, VERSION)))
    keep_code()
    print("Sprawdzam aktualizacje...", flush=True)
    if conf().get("auto", True) or not (DIR / "index.html").exists():
        upgrade()
    if not (DIR / "index.html").exists():
        sys.exit("Nie udalo sie pobrac strony. Sprawdz internet i uruchom ponownie.")
    for i in range(10):
        try:
            srv = Server(("0.0.0.0", PORT), H)
            break
        except OSError:
            if i == 9:
                sys.exit(f"Port {PORT} jest zajety. Kadr juz dziala w innym oknie albo zajmuje go inny program.")
            time.sleep(.5)
    if (conf().get("noup") or conf().get("vpn")) and patch_server(quiet=True)[0]:
        note("Stremio sie zaktualizowalo, wlaczam ponownie blokady.")
        restart_stremio()
    if not stremio_ok():
        start_stremio()
    repair_ffmpeg()
    open_firewall()
    show_address()
    print("\n  Zostaw to okno otwarte podczas ogladania, mozesz je zminimalizowac.\n", flush=True)
    for f in (srv.serve_forever, watch, updater):
        threading.Thread(target=f, daemon=True).start()
    try:
        if sys.stdin and sys.stdin.isatty():
            menu(srv)
        else:
            threading.Event().wait()
    except KeyboardInterrupt:
        pass
    print("Zatrzymano.")


if __name__ == "__main__":
    main()
