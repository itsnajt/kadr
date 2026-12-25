#!/usr/bin/env python3
"""Kadr na komputerze: udostepnia strone w sieci domowej i laczy ja ze Stremio.
Tylko biblioteka standardowa. Uruchom: python kadr_pc.py  (Ctrl+C konczy)"""
import base64, glob, http.client, json, os, re, shutil, socket, subprocess, sys, threading, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = "https://itsnajt.github.io/kadr/"
PORT = int(os.environ.get("KADR_PORT", 8080))
STREMIO = ("127.0.0.1", int(os.environ.get("STREMIO_PORT", 11470)))
FILES = {"index.html": "text/html; charset=utf-8", "dodatki.json": "application/json", "hls.min.js": "text/javascript",
         "archivo-a.woff2": "font/woff2", "archivo-b.woff2": "font/woff2", "icon-220.png": "image/png", "icon-400.png": "image/png"}
DIR = Path(__file__).resolve().parent / "kadr-pliki"
SKIP = {"connection", "keep-alive", "transfer-encoding", "te", "trailer", "upgrade", "host", "origin", "referer"}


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
        return st == 200, f"kod {st}"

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

    def do_GET(self):
        path = self.path.split("?")[0]
        if path.startswith("/s/"):
            return self.proxy(self.path[2:])
        if path.startswith("/hlsv2/"):
            return self.proxy(self.path)
        if path == "/":  # adres serwera strumieni trafia do Kadru sam
            host = self.headers.get("Host") or f"{lan_ip()}:{PORT}"
            c = base64.urlsafe_b64encode(json.dumps({"server": f"http://{host}/s"}).encode()).decode().rstrip("=")
            return self.plain(302, Location="/index.html#c=" + c, Cache_Control="no-store")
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
        self.plain(404)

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
