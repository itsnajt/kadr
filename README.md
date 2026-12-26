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
