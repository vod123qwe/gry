# Gry

Prywatna półka z grami w przeglądarce: https://vod123qwe.github.io/gry/

Strona prosi o hasło. Pliki gier leżą w `f/` zaszyfrowane (AES-GCM, klucz z hasła przez PBKDF2), a odszyfrowuje je `sw.js` w przeglądarce. Bez hasła nie widać nawet listy gier.

## Jak dodać albo odświeżyć grę
1. Dopisz grę do `gry.json` (plik lokalny): `dir` to folder z gotowym `index.html`, a `url` to gra, która jest już pod innym adresem.
2. Wrzuć okładkę do `okladki/`. Najlepiej 1400 na 1400 px, z ważnym elementem w górnej połowie.
3. `node tools/wydaj.mjs <slug>` szyfruje jedną grę, a resztę półki zostawia bez zmian. `node tools/pack.mjs` pakuje od nowa wszystkie gry, także te niedokończone.
4. `node tools/serve.mjs` pokazuje całość pod http://localhost:8988/gry/.
5. Commit i push na `main`, strona odświeża się sama.

Hasło jest w pliku `.haslo`. Pliki `.haslo`, `gry.json` i `okladki/` zostają na komputerze. Po zmianie hasła uruchom `node tools/pack.mjs`: wszystko zaszyfruje się od nowa.

Gra musi używać adresów względnych (`js/main.js`, nie `/js/main.js`) i nie może mieć własnego service workera.

Czcionka Barlow: licencja OFL (`fonts/OFL.txt`).
