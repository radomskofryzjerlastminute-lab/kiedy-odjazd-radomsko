# Kiedy odjazd? – Radomsko i okolice

Adres: https://rozklad.radomskolastminute.pl (GitHub Pages, plik `CNAME` – nie usuwać).

- `miasto.json` – autobusy MPK Radomsko, przepisane z tabel PDF przewoźnika. Ważne do 30.06.2027.
- `okolice.json` – pociągi z Radomska i do Radomska (plakaty stacji, PKP PLK), PKS Radomsko (tabliczka na e-podroznik.pl) i PKS Bełchatów. Do 13.03.2027.
- `dojazd.json` – adresy, miejsca i sieć dojść pieszych z OpenStreetMap (23.12.2026), `dojazd.js` – planer podróży „od drzwi do drzwi” (do 2 przesiadek). Liczy w telefonie, nie wysyła położenia.
- `ceny.json` – strefy i ceny MPK, ceny PKS Radomsko (sprawdzone 23.12.2026), składa je `ceny.py`. Reszta cen jest wpisana w `bilety()` w `app.js`. Linki do pociągów otwierają KOLEO na wybranej trasie i godzinie. Ceny sprawdzić po każdej zmianie cennika na mpk-radomsko.pl i pksradomsko.pl.
- **Godziny nie aktualizują się same.** Zadanie „Czy MPK zmieniło rozkład” (`sprawdz.py`) raz dziennie porównuje pliki na stronie MPK z listą `pliki-mpk.txt` i zakłada zgłoszenie w zakładce **Issues**, gdy coś się zmieni.
- Godzin nie wolno zgadywać. Brak pewnych danych = komunikat w `uwagi`.
- Po zmianie `index.html`, `app.js` lub `style.css` podnieść `?v=` w `index.html` i `sw.js` oraz numer `CACHE` w `sw.js`.
- Test z inną datą: `?teraz=2027-01-04T07:00`.

## Kiedy sprawdzić ręcznie
- przed 24 i 31 grudnia 2026: komunikat MPK o świętach,
- przed 14 marca 2027: nowe plakaty pociągów i rozkład PKS,
- koniec remontu ul. Krasickiego: linie 3 i 14 wrócą na stałą trasę,
- przed 1 lipca 2027: wakacyjny rozkład MPK.

Aplikacja prywatna, niezwiązana z przewoźnikami. Położenie przystanków: © autorzy OpenStreetMap (ODbL).
