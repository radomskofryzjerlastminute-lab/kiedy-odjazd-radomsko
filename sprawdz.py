#!/usr/bin/env python3
"""Czy MPK Radomsko zmieniło pliki z rozkładem? Porównuje listę PDF na stronie z listą, z której powstał miasto.json.
Kod wyjścia 0 = bez zmian, 1 = są zmiany (GitHub zakłada wtedy zgłoszenie). Samych godzin nie zmienia."""
import os, re, sys, urllib.request
STRONA = "https://mpk-radomsko.pl/aktualny-rozklad-jazdy/szkolny-rozklad-jazdy/"
if len(sys.argv) > 1: h = open(sys.argv[1], encoding="utf-8").read()
else:
    try: h = urllib.request.urlopen(urllib.request.Request(STRONA, headers={"User-Agent": "Mozilla/5.0 (kiedy-odjazd-radomsko)"}), timeout=60).read().decode("utf-8", "replace")
    except OSError as e: print("Strona MPK nie odpowiada:", e); sys.exit(0)   # chwilowa awaria to nie zmiana rozkładu
teraz = {x for x in re.findall(r"/uploads/(\d{4}/\d\d/[^\"'<>]+?\.pdf)", h) if re.search(r"(RO|SO|ND)[-.]", x)}
TU = os.path.dirname(os.path.abspath(__file__))
mamy = set(open(os.path.join(TU, "pliki-mpk.txt"), encoding="utf-8").read().split())
if len(teraz) < 20: print("Nie udało się odczytać listy plików ze strony MPK (znaleziono %d). Sprawdź stronę: %s" % (len(teraz), STRONA)); sys.exit(1)
n, u = sorted(teraz - mamy), sorted(mamy - teraz)
if not n and not u: print("Bez zmian: %d plików." % len(teraz)); sys.exit(0)
print("MPK zmieniło pliki z rozkładem. Aplikacja pokazuje jeszcze poprzednie godziny.\n\nNowe:\n" + "\n".join("- " + x for x in n) + "\n\nZniknęły:\n" + "\n".join("- " + x for x in u) + "\n\nStrona: " + STRONA); sys.exit(1)
