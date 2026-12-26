#!/usr/bin/env python3
"""Kadr na komputerze: udostepnia strone w sieci domowej i laczy ja ze Stremio.
Tylko biblioteka standardowa. Uruchom: python kadr_pc.py  (Ctrl+C konczy)"""
import base64, glob, hashlib, http.client, json, os, re, secrets, shutil, socket, subprocess, sys, threading, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = "https://itsnajt.github.io/kadr/"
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


def update():
    DIR.mkdir(exist_ok=True)
    try:
        for n in FILES:
            with urllib.request.urlopen(SITE + n, timeout=15) as r:
                data = r.read()
            tmp = DIR / (n + ".tmp")
            tmp.write_bytes(data)
            tmp.replace(DIR / n)
        print("Pobrano aktualna wersje strony.")
    except OSError as e:
        if not (DIR / "index.html").exists():
            sys.exit(f"Nie udalo sie pobrac strony: {e}\nSprawdz internet i uruchom ponownie.")
        print("Brak internetu albo strony, uzywam zapisanej wersji.")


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


def note(msg):
    print(time.strftime("%H:%M:%S  ") + msg, flush=True)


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
        body = json.dumps({"torrent": {"infoHash": h}, "peerSearch": {"sources": ["dht:" + h], "min": 40, "max": 150}, "guessFileIdx": {}})
        st, b = call("POST", f"/{h}/create", body, {"Content-Type": "application/json"}, 60)
        return st == 200, f"kod {st}, osob: {json.loads(b).get('peers', '?')}" if st == 200 else f"kod {st}"

    def data():
        st, b = call("GET", f"/{h}/0", headers={"Range": "bytes=0-299999"}, timeout=90)
        return st in (200, 206) and len(b) > 0, f"kod {st}, pobrano {len(b) // 1024} KB"

    def probe():
        u = urllib.parse.quote(f"http://127.0.0.1:{STREMIO[1]}/{h}/0", safe="")
        st, b = call("GET", "/hlsv2/probe?mediaURL=" + u, timeout=60)
        return st == 200, f"kod {st}" + ("" if st == 200 else ", " + b.decode("utf-8", "replace")[:200].replace("\n", " "))

    if step("Stremio", settings) and step("Torrent", create) and step("Pobieranie", data):
        step("Konwersja", probe)
    return "\n".join(out)


def watch():
    was = None
    while True:
        ok = stremio_ok()
        if ok != was:
            print("Stremio: polaczone." if ok else "Stremio: nie dziala. Wlacz Stremio (stremio.com), polacze sie samo.", flush=True)
            was = ok
        time.sleep(5)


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

    def proxy(self, path):
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else None
        c = http.client.HTTPConnection(*STREMIO, timeout=120)
        sent, t = False, time.time()
        # konwersja: niech Stremio czyta plik bezposrednio, a nie przez ten program
        path = re.sub(r"(mediaURL=)http%3A%2F%2F[^&]*?%2Fs%2F", rf"\g<1>http%3A%2F%2F127.0.0.1%3A{STREMIO[1]}%2F", path)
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
                    break
                self.wfile.write(b)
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


def main():
    update()
    try:
        srv = Server(("0.0.0.0", PORT), H)
    except OSError:
        sys.exit(f"Port {PORT} jest zajety. Zamknij drugi egzemplarz programu.")
    if not stremio_ok():
        start_stremio()
    repair_ffmpeg()
    open_firewall()
    print("\n" + "=" * 52 + f"\n  Na telewizorze otworz:  http://{lan_ip()}:{PORT}/\n" + "=" * 52)
    c = base64.urlsafe_b64encode(json.dumps({"server": f"http://{lan_ip()}:{PORT}/s"}).encode()).decode().rstrip("=")
    print(f"  Kafelek przez GitHub Pages, adres do vidaa_sideload.py:\n  {SITE}#c={c}\n")
    print(f"  Test polaczenia:        http://localhost:{PORT}/test\n  Zostaw to okno otwarte podczas ogladania. Ctrl+C konczy.\n", flush=True)
    threading.Thread(target=watch, daemon=True).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("Zatrzymano.")


if __name__ == "__main__":
    main()
