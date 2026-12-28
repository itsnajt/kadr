# Kadr

Lekki odtwarzacz na telewizory VIDAA, obsługiwany pilotem. Korzysta z dodatków w protokole Stremio; sam nie zawiera ani nie udostępnia żadnych filmów.

Strona: https://itsnajt.github.io/kadr/

- `dodatki.json`: lista adresów dodatków wczytywanych przy starcie. Repozytorium jest publiczne, więc bez adresów z kluczem.
- `polskie.json`: polskie seriale i filmy do profilu „Po polsku”. Identyfikatory można odświeżyć przez `narzedzia/polskie.html`.
- `CZYTAJ.txt`: instalacja na telewizorze i sterowanie.
- `komputer/`: program na komputer. Udostępnia Kadr w sieci domowej i łączy go z zainstalowanym Stremio. Windows: `Kadr.bat`, inne systemy: `python3 kadr_pc.py`. Test połączenia: `http://localhost:8080/test`.
- `pilot.html`: pilot w telefonie. W Kadrze otwartym przez komputer: Szukaj albo Ustawienia > Telefon jako pilot, potem zeskanuj kod.
- `src/`: kod źródłowy. Budowanie: `npm i esbuild && node build.mjs`.

hls.js: licencja Apache 2.0. Czcionka Archivo: licencja OFL 1.1.

## Program na komputer

Pobierz [kadr-na-komputer.zip](https://itsnajt.github.io/kadr/kadr-na-komputer.zip), rozpakuj i uruchom `Kadr.bat` (potrzebny Python z python.org).
W oknie jest menu: adres na telewizor, kod QR pilota, test, aktualizacja, start razem z Windowsem.

Program co 30 minut sprawdza to repozytorium i sam pobiera nowszą stronę oraz `komputer/kadr_pc.py`, także gdy jest włączony. W trakcie filmu czeka z ponownym uruchomieniem. Wyłączysz to w menu punktem 5.
Przy zmianie programu zwiększ `VERSION` w `komputer/kadr_pc.py`, inaczej nikt nie dostanie nowej wersji. Paczkę zip trzeba wtedy też spakować od nowa.

## Dźwięk i napisy z innego źródła

W odtwarzaczu: Dźwięk > Z innego źródła. Obraz zostaje, a komputer dokłada dźwięk lub napisy z drugiego pliku i sam liczy przesunięcie.

## Tuba

Osobna strona do YouTube na pilota: https://itsnajt.github.io/kadr/tuba/. Używa oficjalnego odtwarzacza i YouTube Data API. Potrzebny własny darmowy klucz API; zostaje w przeglądarce, nie wpisuj go do repozytorium.

## yt

Kopia projektu [N1TR00C-n1tr0-247ad](https://github.com/N1TR00C/N1TR00C-n1tr0-247ad) (GPL-3.0; na bazie NicholasBly/youtube-webos i webwurm/vidaa-ytb) dla telewizorów VIDAA: https://itsnajt.github.io/kadr/yt/index.html. Zmiany: polskie napisy startowe, szybszy start, automatyczny wybór połączenia, pozycja „Better YouTube” w Ustawieniach YouTube (na wzór [TizenTube](https://github.com/reisxd/TizenTube), GPL-3.0). Projekt nieoficjalny, niezwiązany z YouTube.

## youtube-komputer

Mała przeglądarka na Windows, która otwiera youtube.com/tv ze skryptem z `yt/`. Budowanie: skopiuj `yt/userScript.js` i `yt/LICENSE` do `youtube-komputer`, potem `npx @electron/packager youtube-komputer "YouTube TV" --platform=win32 --arch=x64 --electron-version=45.8.2 --icon=youtube-komputer/icon.ico`. GPL-3.0.

## YouTube TV lekki (Windows)

[youtube-tv-lekki.zip](https://itsnajt.github.io/kadr/youtube-tv-lekki.zip): to samo okno bez własnej przeglądarki (Rust + WebView2 wbudowany w Windows), poniżej 1 MB. Źródła w `youtube-lekki/`. Budowanie: skopiuj `yt/userScript.js` do `youtube-lekki` i uruchom `buduj.sh` (Linux z `cargo-xwin`) albo `cargo build --release` w Windows. GPL-3.0.

## YouTube TV na komputer (Windows)

Gotowa paczka: [Releases](https://github.com/itsnajt/kadr/releases/latest). Rozpakuj cały folder i uruchom `YouTube TV.exe`. Źródła: `youtube-komputer/` (okno) i `yt/` (skrypt). Projekt nieoficjalny, licencja GPL-3.0.
