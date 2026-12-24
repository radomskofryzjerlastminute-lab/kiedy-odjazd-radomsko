/* Kiedy odjazd? Radomsko. miasto.json = MPK Radomsko, okolice.json = pociągi i PKS */
(function () {
  "use strict";
  var M, U, C, cele = { z: [], do: [] }, idx = {}, nazwy = [], linie = [], ileP = 12, dzien = null, ok = { typ: "", cel: "", wcz: false, ile: 25, kier: "z" }, lin = null, gps = null;
  function $(i) { return document.getElementById(i); }
  function pam(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } return null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function norm(s) { return String(s).toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.,\/\-–]/g, " ").replace(/\s+/g, " ").trim(); }
  function teraz() {
    var p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var q = /^(\d{4}-\d\d-\d\d)(?:T(\d\d):(\d\d))?$/.exec(new URLSearchParams(location.search).get("teraz") || "");
    return q ? { d: q[1], m: q[2] ? +q[2] * 60 + +q[3] : +p.hour * 60 + +p.minute } : { d: p.year + "-" + p.month + "-" + p.day, m: +p.hour * 60 + +p.minute };
  }
  function utc(s) { return new Date(s + "T12:00:00Z"); }
  function plus(s, n) { var d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function dluga(s) { return new Intl.DateTimeFormat("pl", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(utc(s)); }
  function krotka(s) { return s.split("-").reverse().join("."); }
  function hm(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function za(m) { return m < 1 ? "teraz" : m < 60 ? "za " + m + " min" : "za " + Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : ""); }
  function data() { return dzien || teraz().d; }

  /* ---- autobusy miejskie ---- */
  var CENTRUM = "Plac 3 Maja";
  // odjazdy z przystanku (po nazwie) dla dnia rozkładowego; m liczone od północy dnia d
  function odj(naz, d, cel) {
    var out = [];
    [[-1440, plus(d, -1)], [0, d]].forEach(function (z) {
      (M.dni[z[1]] || []).forEach(function (u) {
        M.k[u].forEach(function (k) {
          var w = M.w[k[0]], s = w[3];
          for (var i = 0; i < s.length - 1; i++) {
            if (M.p[s[i]][0] !== naz) continue;
            var t = k[1] + w[4][i] + z[0]; if (t < 0) continue;
            var p = null; if (cel) { for (var j = i + 1; j < s.length; j++) if (M.p[s[j]][0] === cel) { p = k[1] + w[4][j] + z[0]; break; } if (p === null) continue; }
            var prz = false; if (naz !== CENTRUM) for (var c = i + 1; c < s.length - 1; c++) if (M.p[s[c]][0] === CENTRUM) prz = true;
            out.push({ t: t, l: w[0], k: w[2], s: M.p[s[i]][1], p: p, c: prz });
          }
        });
      });
    });
    return out.sort(function (a, b) { return a.t - b.t || parseInt(a.l, 10) - parseInt(b.l, 10); });
  }
  function wyborDnia() {
    var t = teraz().d, d = data();
    return '<div class="rz">' + [[t, "Dziś"], [plus(t, 1), "Jutro"]].map(function (x) { return '<button type="button" class="ch" data-d="' + x[0] + '" aria-pressed="' + (d === x[0]) + '">' + x[1] + "</button>"; }).join("") + '<input type="date" aria-label="Inny dzień" value="' + d + '" min="' + t + '"></div>';
  }
  function pozaMiasto(d) {
    if (d > M.do) return '<p class="uw">Rozkład MPK mamy do ' + krotka(M.do) + ". Nowy dodamy, gdy MPK go ogłosi.</p>";
    if (d < M.od) return '<p class="uw">Dla tego dnia nie mamy rozkładu.</p>'; return "";
  }
  // komunikaty MPK na dany dzień; te z polem "l" tylko przy wymienionych liniach
  function uwagiMiasto(d, lin) {
    return pozaMiasto(d) + M.uwagi.filter(function (u) { return d >= u.od && d <= u.do && (!u.l || u.l.some(function (x) { return lin.indexOf(x) >= 0; })); }).map(function (u) { return '<p class="uw">' + esc(u.t) + "</p>"; }).join("");
  }
  function ulub() { try { return JSON.parse(pam("rad_ulub")) || []; } catch (e) { return []; } }
  function przystanek() {
    var n = stan.p, box = $("przyst"); $("start").hidden = !!n; if (!n) { box.innerHTML = ""; return; }
    var t = teraz(), d = data(), all = odj(n, d, stan.c), l = d === t.d ? all.filter(function (x) { return x.t >= t.m; }) : all, u = ulub().indexOf(n) >= 0;
    var h = '<div class="gora"><h2>' + esc(n) + '</h2><button type="button" class="ch" data-u aria-pressed="' + u + '">' + (u ? "★ Ulubiony" : "☆ Dodaj") + "</button></div>" + wyborDnia() +
      (stan.c ? '<div class="gora"><p>Tylko kursy przez: <b>' + esc(stan.c) + '</b></p><button type="button" class="ch" data-bezcelu>Wszystkie</button></div>'
        : '<div class="pole"><label for="cel">Dokąd? (niekoniecznie)</label><input id="cel" type="search" autocomplete="off" placeholder="Pokaże kursy bez przesiadki"><div class="podp" id="podpC" hidden></div></div>') + uwagiMiasto(d, l.map(function (x) { return x.l; }));
    var ce = stan.c && cenaMpk(n, stan.c); h += '<p>' + (ce ? "Bilet normalny: <b>" + zl(ce) + "</b>" : stan.c || C.strefy[n] === "n" ? "Tej trasy nie ma w cenniku, o cenę zapytaj w MPK" : C.strefy[n] === "p" ? "Bilet normalny: <b>6 zł</b>" : "Bilet normalny: <b>4 zł</b> w mieście, <b>6 zł</b> poza miasto") + '. <button type="button" class="tx" data-v="bilety">Ulgi i darmowe przejazdy</button></p>';
    if (l.length) h += '<ul class="lista">' + l.slice(0, ileP).map(function (x) {
      return '<li><span class="nr">' + esc(x.l) + "</span><span>" + esc(x.k) + (x.c ? ", przez Plac 3 Maja" : "") + "<small>przystanek nr " + esc(x.s) + (x.p !== null ? ", na miejscu " + hm(x.p) : "") + '</small></span><span class="t">' + hm(x.t) + (d === t.d ? "<small>" + za(x.t - t.m) + "</small>" : "") + "</span></li>";
    }).join("") + "</ul>" + (l.length > ileP ? '<button type="button" class="ch" data-wiecej>Pokaż więcej</button>' : "");
    else if (!pozaMiasto(d)) h += "<p>" + (stan.c && !all.length ? "Tego dnia nie ma bezpośredniego kursu." : d === t.d ? "Dziś nie ma już odjazdów. Sprawdź jutro." : "Tego dnia nie ma odjazdów.") + "</p>";
    box.innerHTML = h;
    if ($("cel")) podpowiedzi($("cel"), $("podpC"), function (x) { ileP = 12; ustaw({ p: n, c: x }); }, n);
  }
  function startOdj() {
    var u = ulub().filter(function (n) { return idx[n]; }), h = "";
    var g = function (n, d) { return '<button type="button" class="ch" data-p="' + esc(n) + '">' + esc(n) + (d ? "<br><small>" + d + " m</small>" : "") + "</button>"; };
    if (u.length) h += "<h2>Ulubione</h2><div class=\"rz\">" + u.map(function (n) { return g(n); }).join("") + "</div>";
    if (gps && gps.length) h += '<h2 style="margin-top:18px">Najbliżej Ciebie</h2><div class="rz">' + gps.map(function (x) { return g(x[0], x[1]); }).join("") + '</div><p class="cicho">Odległość w linii prostej.</p>';
    else h += '<button type="button" class="ch glowny" data-gps style="margin-top:12px"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>Najbliższe przystanki</button>' + (gps ? '<p class="cicho">' + (gps.brak || "") + "</p>" : "");
    h += '<h2 style="margin-top:18px">Często szukane</h2><div class="rz">' + ["Dworzec PKP/PKS", "Plac 3 Maja", "Jagiellońska Szpital", "Jagiellońska Pętla", "Kamieńsk Pętla"].filter(function (n) { return idx[n]; }).map(function (n) { return g(n); }).join("") + "</div>";
    $("start").innerHTML = h;
  }
  function podpowiedzi(inp, box, wyb, bez, skad, brak) {
    var tr = [];
    inp.oninput = function () {
      var q = norm(inp.value); if (!q) { box.hidden = true; return; }
      tr = (skad ? skad() : nazwy).map(function (n) { var k = norm(n); return [k.indexOf(q) === 0 ? 0 : (" " + k).indexOf(" " + q) >= 0 ? 1 : k.indexOf(q) > 0 ? 2 : 9, n]; }).filter(function (x) { return x[0] < 9 && x[1] !== bez; }).sort(function (a, b) { return a[0] - b[0] || a[1].localeCompare(b[1], "pl"); }).slice(0, 7);
      box.innerHTML = tr.length ? tr.map(function (x) { return '<button type="button">' + esc(x[1]) + "</button>"; }).join("") : "<p>" + (brak || "Nie ma takiego przystanku MPK. Pociągi i PKS są w zakładce „Pociągi i PKS”.") + "</p>"; box.hidden = false;
    };
    inp.onkeydown = function (e) { if (e.key === "Enter" && tr.length) { e.preventDefault(); inp.blur(); box.hidden = true; inp.value = ""; wyb(tr[0][1]); } };
    box.onclick = function (e) { var b = e.target.closest("button"); if (!b) return; box.hidden = true; inp.value = ""; wyb(b.textContent); };
  }
  function lokalizuj() {
    if (!navigator.geolocation) { gps = []; gps.brak = "Ten telefon nie udostępnia lokalizacji."; startOdj(); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      var a = p.coords.latitude, o = p.coords.longitude, best = {};
      M.p.forEach(function (s) { if (s[2] === null) return; var y = (s[2] - a) * 111200, x = (s[3] - o) * 111200 * Math.cos(a * Math.PI / 180), d = Math.sqrt(x * x + y * y); if (!(best[s[0]] <= d)) best[s[0]] = d; });
      gps = Object.keys(best).map(function (n) { return [n, Math.round(best[n] / 10) * 10]; }).sort(function (x, y) { return x[1] - y[1]; }).slice(0, 5);
      if (gps[0][1] > 8000) { gps = []; gps.brak = "W pobliżu nie ma przystanków MPK Radomsko."; }
      startOdj();
    }, function () { gps = []; gps.brak = "Nie udało się pobrać lokalizacji. Wpisz nazwę przystanku."; startOdj(); }, { timeout: 12000, maximumAge: 120000 });
  }

  /* ---- pociągi i PKS z Radomska ---- */
  // U.k: [przewoźnik, numer, kategoria, nazwa, odjazd, miejsce, [[stacja, przyjazd|null], ...], dopisek]
  var GLOWNE = ["Łódź Fabryczna", "Łódź Kaliska", "Warszawa Centralna", "Warszawa Gdańska", "Bełchatów Szpital"];
  // gdzie kurs mija szukaną miejscowość; "Łódź" pasuje do każdej stacji w Łodzi, godzina jest dla głównej
  function stacja(k, cel) {
    var w = k[6].filter(function (s) { return s[0] === cel; }); if (w.length) return w[0];
    w = k[6].filter(function (s) { return s[0].indexOf(cel + " ") === 0; });
    return w.filter(function (s) { return GLOWNE.indexOf(s[0]) >= 0; }).sort(function (a, b) { return GLOWNE.indexOf(a[0]) - GLOWNE.indexOf(b[0]); })[0] || w[w.length - 1] || null;
  }
  // Kursy na dzień d jako [godzina, kurs, stacja]. Z Radomska: godzina odjazdu z Radomska.
  // Do Radomska (U.p): godzina wyjazdu z wybranej stacji, a bez stacji godzina przyjazdu. Godziny stacji są liczone od północy
  // dnia przyjazdu, więc wyjazd dzień wcześniej jest ujemny i trafia na listę dnia wyjazdu.
  function kursy(d) {
    var pow = ok.kier === "do", K = pow ? U.p : U.k, dni = pow ? U.dniP : U.dni, typy = pow ? U.typyP : U.typy, out = [];
    (pow && ok.cel ? [d, plus(d, 1)] : [d]).forEach(function (x, j) {
      (x in dni ? typy[dni[x]] : []).forEach(function (i) {
        var k = K[i], c = ok.cel ? stacja(k, ok.cel) : null; if (ok.cel && !c || ok.typ && U.przew[k[0]].t !== ok.typ) return;
        var t = pow && c ? c[1] : k[4]; if (j ? t >= 0 : t < 0) return; out.push([t + j * 1440, k, c]);
      });
    });
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  function okolice() {
    var t = teraz(), d = data(), dzis = d === t.d, ma = d in U.dni, pow = ok.kier === "do", l = kursy(d);
    var m = dzis ? t.m : -1, juz = l.filter(function (x) { return x[0] < m; }).length, w = l.filter(function (x) { return x[0] >= m || ok.wcz; }), ost = l[l.length - 1];
    var btn = function (a, v, tx, on) { return '<button type="button" class="ch" data-' + a + '="' + esc(v) + '" aria-pressed="' + on + '">' + esc(tx) + "</button>"; };
    var h = '<div class="rz">' + btn("kier", "z", "Z Radomska", !pow) + btn("kier", "do", "Do Radomska", pow) + "</div>" + wyborDnia() + '<div class="rz">' + btn("t", "", "Wszystkie", !ok.typ) + btn("t", "pociag", "Pociągi", ok.typ === "pociag") + btn("t", "autobus", "PKS", ok.typ === "autobus") + "</div>" +
      (ok.cel ? '<div class="gora"><p>' + (pow ? "Skąd" : "Dokąd") + ": <b>" + esc(ok.cel) + '</b></p><button type="button" class="ch" data-cel="">Wszystkie kierunki</button></div>'
        : '<div class="pole"><label for="dokad">' + (pow ? "Skąd?" : "Dokąd?") + '</label><input id="dokad" type="search" autocomplete="off" placeholder="Np. Częstochowa, ' + (pow ? "Łódź" : "Przedbórz") + '"><div class="podp" id="podpO" hidden></div></div><div class="rz tasma">' + ["Częstochowa", "Piotrków Trybunalski", "Łódź", "Warszawa", "Bełchatów", pow ? "Kraków" : "Przedbórz"].map(function (c) { return btn("cel", c, c, false); }).join("") + "</div>");
    var pks = !pow && ok.typ !== "pociag" && (!ok.cel || U.k.some(function (k) { return U.przew[k[0]].t === "autobus" && stacja(k, ok.cel); }));
    U.uwagi.forEach(function (u) { if (d >= u.od && d <= u.do && (u.a ? pks : u.p ? pow : ok.typ !== "autobus")) h += '<p class="uw">' + esc(u.t) + "</p>"; });
    if (!ma) h += '<p class="uw">Dla tego dnia nie mamy rozkładu pociągów i PKS. Dane sięgają do ' + krotka(U.do) + ".</p>";
    if (pow && !ok.cel && w.length) h += '<p class="cicho">Po prawej jest godzina przyjazdu do Radomska. Wybierz stację, aby zobaczyć godziny wyjazdu.</p>';
    if (juz && !ok.wcz) h += '<button type="button" class="ch" data-wcz>Pokaż wcześniejsze (' + juz + ")</button>";
    if (w.length) h += '<ul class="lista">' + w.slice(0, ok.ile).map(function (x) {
      var k = x[1], p = U.przew[k[0]], st = k[6], kon = pow ? st[0] : st[st.length - 1], c = x[2] || kon, min = x[0] < m, poc = p.t === "pociag", g = "";
      if (pow) g = (x[2] ? (c[0] !== ok.cel ? "stacja " + esc(c[0]) + ", " : "") + "w Radomsku " + hm(k[4]) : "wyjazd " + hm(kon[1]));
      else if (c[1] !== null) g = (c === kon ? "na miejscu " : esc(c[0]) + " ") + hm(c[1]);
      var przez = !poc && st.length > 1 && st[0][1] === null ? "Przez: " + st.slice(0, -1).map(function (s) { return s[0]; }).join(", ") : "";
      var tr = pow ? st.concat([["Radomsko", k[4]]]) : st;
      return "<li" + (min ? ' class="minelo"' : "") + '><span class="nr p' + k[0] + '">' + (k[0] === 1 ? "ŁKA" : esc(poc ? k[2] : "PKS")) + "</span><span>" + (pow ? "z: " : "") + esc(kon[0]) + "<small>" + esc(p.n) + (poc ? " " + esc(k[1]) + (k[3] ? " " + esc(k[3]) : "") : "") + (pow ? "" : ", " + esc(k[5])) + "</small>" +
        (g ? "<small>" + g + "</small>" : "") + (przez ? "<small>" + esc(przez) + "</small>" : "") + (k[7] ? '<small class="ost">' + esc(k[7]) + "</small>" : "") + (x === ost ? '<small class="ost">Ostatni tego dnia' + (ok.typ || ok.cel ? " na tej liście" : "") + "</small>" : "") +
        (tr.length > 1 && tr[0][1] !== null ? "<details><summary>Trasa</summary>" + tr.map(function (s) { return "<small><b>" + hm(s[1]) + "</b> " + esc(s[0]) + "</small>"; }).join("") + "</details>" : "") + (min || pow && poc && (x[2] ? x[0] : c[1]) < m ? "" : poc ? link(pow ? koleo(c[0], "Radomsko", d, x[2] ? x[0] : c[1]) : koleo("Radomsko", c[0], d, x[0]), "Cena i bilet") : '<button type="button" class="tx" data-v="bilety">Ceny PKS</button>') +
        '</span><span class="t">' + hm(x[0]) + (dzis && !min ? "<small>" + za(x[0] - t.m) + "</small>" : "") + "</span></li>";
    }).join("") + "</ul>" + (w.length > ok.ile ? '<button type="button" class="ch" data-dalej>Pokaż więcej</button>' : "");
    else if (ma) h += "<p>" + (l.length ? "Dziś nie ma już takich kursów. Sprawdź jutro." : "Tego dnia nie ma takich kursów bez przesiadki.") + "</p>";
    h += '<p class="cicho">Pociągi według plakatów stacji z ' + krotka(U.stan) + ", PKS sprawdzony " + krotka(U.spr) + ". " + (pow ? "Z PKS są tu tylko powroty z Bełchatowa. Powrotów PKS Radomsko jeszcze nie mamy." : "Większość kursów PKS Radomsko jeździ tylko w dni nauki szkolnej.") + "</p>";
    $("okolice").innerHTML = h;
    if ($("dokad")) podpowiedzi($("dokad"), $("podpO"), function (x) { ustaw({ v: "okolice", c: x, w: ok.kier }); }, null, function () { return cele[ok.kier]; }, "Nie ma na liście bezpośredniego kursu " + (pow ? "z tego miejsca do Radomska." : "z Radomska w to miejsce."));
  }

  /* ---- linie ---- */
  function linia() {
    var box = $("linie"), d = data();
    if (!lin) { box.innerHTML = '<h2>Linie MPK Radomsko</h2><div class="kaf">' + linie.map(function (l) { return '<button type="button" data-l="' + esc(l) + '">' + esc(l) + "</button>"; }).join("") + '</div>'; return; }
    var h = '<button type="button" class="ch" data-wstecz>‹ ' + (lin.s ? "Trasa" : "Wszystkie linie") + '</button><div class="gora"><h2>Linia ' + esc(lin.l) + "</h2></div>" + wyborDnia() + uwagiMiasto(d, [lin.l]);
    var K = [];
    (M.dni[d] || []).forEach(function (u) { M.k[u].forEach(function (k) { var w = M.w[k[0]]; if (w[0] === lin.l) K.push([w, k[1]]); }); });
    var kier = [0, 1].map(function (r) { // najdłuższa trasa danego kierunku
      var b = null, c = {}; K.forEach(function (x) { if (x[0][1] !== r) return; c[x[0][2]] = (c[x[0][2]] || 0) + 1; if (!b || x[0][3].length > b[3].length) b = x[0]; });
      return b && { w: b, n: Object.keys(c).sort(function (x, y) { return c[y] - c[x]; }).slice(0, 2).join(" / ") };
    });
    if (!K.length) { box.innerHTML = h + (pozaMiasto(d) ? "" : "<p>Tego dnia linia nie kursuje.</p>"); return; }
    if (!kier[lin.r]) lin.r = 1 - lin.r;
    h += '<div class="rz">' + kier.map(function (x, i) { return x ? '<button type="button" class="ch" data-r="' + i + '" aria-pressed="' + (lin.r === i) + '">' + esc(x.n) + "</button>" : ""; }).join("") + "</div>";
    if (!lin.s) {
      var S = kier[lin.r].w[3].slice(); // przystanki wariantów, których nie ma na głównej trasie, dopisujemy na końcu
      K.forEach(function (x) { if (x[0][1] === lin.r) x[0][3].forEach(function (s) { if (S.indexOf(s) < 0) S.push(s); }); });
      var g = kier[lin.r].w[3].length, li = function (s) { return '<li><button type="button" data-s="' + s + '">' + esc(M.p[s][0]) + "</button></li>"; };
      h += '<p>Wybierz przystanek, aby zobaczyć godziny.</p><ul class="lista trasa">' + S.slice(0, g).map(li).join("") + "</ul>" + (S.length > g ? '<h3>Tylko w części kursów</h3><ul class="lista trasa">' + S.slice(g).map(li).join("") + "</ul>" : "");
    } else {
      var s = +lin.s, T = [], t = teraz();
      K.forEach(function (x) { if (x[0][1] !== lin.r) return; for (var i = 0; i < x[0][3].length - 1; i++) if (x[0][3][i] === s) T.push([x[1] + x[0][4][i], x[0][2]]); });
      T.sort(function (a, b) { return a[0] - b[0]; }); var gl = {}, zn = [], cz = {};
      T.forEach(function (x) { cz[x[1]] = (cz[x[1]] || 0) + 1; }); Object.keys(cz).sort(function (a, b) { return cz[b] - cz[a]; }).forEach(function (n, i) { gl[n] = i ? "abcdefghij"[i - 1] : ""; zn.push([gl[n], n]); });
      var H = {}; T.forEach(function (x) { var k = Math.floor(x[0] / 60); (H[k] = H[k] || []).push(x); });
      h += "<h3>" + esc(M.p[s][0]) + ", przystanek nr " + esc(M.p[s][1]) + '</h3><p class="cicho">' + dluga(d) + "</p>" + (T.length ? '<ul class="lista godz">' + Object.keys(H).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return "<li><b>" + k % 24 + "</b><div>" + H[k].map(function (x) { return "<span" + (d === t.d && x[0] < t.m ? ' class="minelo"' : "") + ">" + String(x[0] % 60).padStart(2, "0") + gl[x[1]] + "</span>"; }).join(" ") + "</div></li>"; }).join("") + '</ul><p class="cicho">' + zn.map(function (z) { return (z[0] ? z[0] + " – " : "bez litery – ") + "kierunek " + esc(z[1]); }).join("<br>") + "</p>" : "<p>Tu nie ma odjazdów w tym kierunku (przystanek końcowy).</p>");
    }
    box.innerHTML = h;
  }
  function zrodla() {
    $("zrodla").innerHTML = '<ul class="lista">' + [["Autobusy miejskie MPK Radomsko", "Z tabel PDF przewoźnika, sprawdzone " + krotka(M.wydanie) + ". Pokazujemy do " + krotka(M.do), M.url], ["Pociągi: POLREGIO, ŁKA, PKP Intercity", "Plakaty odjazdów i przyjazdów stacji Radomsko (PKP PLK), stan na " + krotka(U.stan) + ". Pokazujemy do " + krotka(U.do), U.przew[0].url]].concat(U.przew.filter(function (p) { return p.t === "autobus"; }).map(function (p) { return [p.n, "Sprawdzone " + krotka(U.spr) + ". Pokazujemy do " + krotka(U.do), p.url]; })).map(function (x) { return '<li style="display:block"><b>' + esc(x[0]) + "</b><small>" + esc(x[1]) + '</small><small><a target="_blank" rel="noopener" href="' + esc(x[2]) + '">Otwórz źródło</a></small></li>'; }).join("") + "</ul>";
  }

  /* ---- bilety ---- */
  function zl(g) { return (g % 100 ? (g / 100).toFixed(2).replace(".", ",") : g / 100) + " zł"; }
  // cena normalna MPK w groszach; null, gdy przystanek leży w gminie, której nie ma w cenniku
  function cenaMpk(a, b) { var x = C && C.strefy[a], y = C && C.strefy[b]; return !x || !y || x === "n" || y === "n" ? null : C.mpk[x === "p" || y === "p" ? "p" : "m"]; }
  function link(u, t, k) { return '<a class="kup' + (k ? " " + k : "") + '" target="_blank" rel="noopener" href="' + esc(u) + '">' + t + "</a>"; }
  // KOLEO otwarte od razu na tej trasie, w tym dniu i o tej godzinie; m liczone od północy dnia d
  function koleo(z, na, d, m) {
    var s = function (n) { return C && n in C.slug ? C.slug[n] : norm(n).replace(/ /g, "-"); }, a = s(z), b = s(na), dz = plus(d, Math.floor(m / 1440));
    return "https://koleo.pl/" + (a && b ? "rozklad-pkp/" + a + "/" + b + "/" + dz.split("-").reverse().join("-") + "_" + hm(m) : "");
  }
  function bilety() {
    var tab = function (g, w) { return '<table class="ceny"><thead><tr>' + g.map(function (x) { return '<th scope="col">' + x + "</th>"; }).join("") + "</tr></thead><tbody>" + w.map(function (r) { return "<tr>" + r.map(function (x, i) { return i ? "<td>" + x + "</td>" : '<th scope="row">' + x + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>"; };
    var t = teraz();
    $("bilety").innerHTML = "<h2>Pociągi</h2><p>Bilet kupisz przez internet. Cena zależy od pociągu i dnia.</p>" +
      '<div class="rz">' + ["Częstochowa", "Piotrków Trybunalski", "Łódź", "Warszawa"].map(function (c) { return link(koleo("Radomsko", c, t.d, t.m), "Kup: " + c); }).join("") + "</div>" +
      tab(["Przykład z Radomska", "POLREGIO, ŁKA", "PKP Intercity"], [["Częstochowa", "18,20 zł", "6–13,43 zł"], ["Piotrków Tryb.", "18,20 zł", "11,05–17 zł"], ["Łódź Fabryczna", "33,70 zł", "–"], ["Warszawa", "–", "54 zł"]]) +
      '<p class="cicho">Bilety normalne bez przesiadki, poranne pociągi w poniedziałek 28.12.2026. Sprawdzone ' + krotka(C.spr) + " w KOLEO. PKP Intercity zmienia ceny, zwykle taniej jest z wyprzedzeniem.</p>" +
      "<h3>Inne miejsca zakupu</h3><div class=\"rz\">" + link("https://koleo.pl/", "KOLEO (wszystkie pociągi)", "dr") + link("https://bilety.polregio.pl/", "POLREGIO", "dr") + link("https://ebilet.intercity.pl/", "PKP Intercity", "dr") + link("https://lka.lodzkie.pl/aplikacje/", "ŁKA (aplikacje)", "dr") + "</div>" +
      "<h2>Autobusy MPK</h2>" +
      tab(["Bilet", "Miasto", "Poza miasto"], [["Jednorazowy", "4 zł", "6 zł"], ["Ulgowy 50%", "2 zł", "3 zł"], ["Ulgowy, 70% ceny", "2,80 zł", "4,20 zł"], ["30 dni", "120 zł", "180 zł"], ["30 dni, ulgowy 50%", "60 zł", "90 zł"], ["30 dni, 70% ceny", "84 zł", "126 zł"], ["90 dni", "320 zł", "480 zł"], ["90 dni, ulgowy 50%", "160 zł", "240 zł"], ["90 dni, 70% ceny", "224 zł", "336 zł"]]) +
      '<p><b>Miasto</b> to Radomsko i gmina Radomsko, na przykład Strzałków, Kietlin, Lipie, Dziepółć. <b>Poza miasto</b> to między innymi Kamieńsk i Gomunice. Dobryszyc i Dmenina nie ma w cenniku, więc o cenę zapytaj w MPK.</p>' +
      '<p><b>Gdzie kupić:</b> bilet jednorazowy u kierowcy albo z doładowanej karty MPK. Bilety okresowe są tylko na karcie. Na stronie MPK nie ma sprzedaży przez internet.</p>' +
      '<p><b>Przesiadka:</b> w cenniku nie ma biletu przesiadkowego, więc liczymy osobny bilet na każdy autobus.</p>' +
      '<p class="uw"><b>Mieszkańcy Radomska mogą jeździć za darmo.</b> Potrzebna jest imienna karta MPK. Dostają ją między innymi uczniowie, osoby od 70 lat i mieszkańcy, którzy rozliczają PIT w Radomsku. Dzieci do 4 lat jeżdżą bez karty.</p>' +
      '<p>Kartę wyrobisz w Urzędzie Miasta (ul. Tysiąclecia 5) lub w MPK (ul. Narutowicza 59). Telefon do MPK: <a href="tel:+48446835430">44 683 54 30</a>. Za darmo dla wszystkich: 22 września i 1 listopada.</p>' +
      '<div class="rz">' + link("https://mpk-radomsko.pl/dokumenty/cennik/", "Cennik MPK", "dr") + link("https://mpk-radomsko.pl/wp-content/uploads/2023/09/Uchwala_darmowe_przejazdy_od_01.01.2023.pdf", "Kto jeździ za darmo", "dr") + link("https://mpk-radomsko.pl/wp-content/uploads/2023/09/Wniosek_o_wydanie_karty_2023.pdf", "Wniosek o kartę", "dr") + "</div>" +
      "<h2>PKS Radomsko</h2><p>Bilet jednorazowy normalny, ceny od 1 lipca 2026.</p>" + tab(["Odległość", "Cena"], C.pks.map(function (x) { return [x[0] + " km", zl(x[1])]; })) +
      "<p>Nie znaleźliśmy sprzedaży biletów PKS Radomsko przez internet.</p><div class=\"rz\">" + link("http://www.pksradomsko.pl/ceny-biletow/", "Ulgi i bilety miesięczne", "dr") + "</div>" +
      '<h2>PKS Bełchatów</h2><p>Przewoźnik nie podaje cen na swojej stronie i nie znaleźliśmy tam sprzedaży przez internet. Zapytaj: <a href="tel:+48446333708">44 633 37 08</a>.</p><div class="rz">' + link("https://www.pks.belchatow.pl/kasa-biletow-miesiecznych/", "Bilety miesięczne", "dr") + "</div>" +
      '<p class="cicho">Ceny MPK i PKS sprawdzone ' + krotka(C.spr) + ". Bilety kupujesz u przewoźnika lub w KOLEO, my ich nie sprzedajemy.</p>";
  }

  /* ---- nawigacja: stan w adresie, więc działa „wstecz” ---- */
  var stan = { v: "odjazdy" };
  function rysuj() {
    ["dojazd", "odjazdy", "okolice", "bilety", "linie", "pomoc"].forEach(function (v) { $(v).hidden = v !== stan.v; });
    document.querySelectorAll("nav button").forEach(function (b) { if (b.dataset.v === stan.v) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    if (stan.v === "odjazdy") { startOdj(); przystanek(); } else if (stan.v === "okolice") okolice(); else if (stan.v === "bilety") bilety(); else if (stan.v === "linie") linia(); else if (stan.v === "dojazd" && window.DOJAZD) DOJAZD.pokaz();
  }
  function hash() { return "#" + stan.v + (stan.v === "odjazdy" && stan.p ? "=" + encodeURIComponent(stan.p) + (stan.c ? "&do=" + encodeURIComponent(stan.c) : "") : stan.v === "okolice" ? "=" + encodeURIComponent(ok.cel) + (ok.kier === "do" ? "&do=1" : "") : "="); }
  function ustaw(o) { stan = Object.assign({ v: "odjazdy" }, o); if (stan.v === "okolice") { ok.kier = stan.w || ok.kier; ok.cel = stan.c || ""; ok.wcz = false; ok.ile = 25; } try { history.pushState(null, "", hash()); } catch (e) { } rysuj(); window.scrollTo(0, 0); }
  function zHash() {
    var m = /^#(dojazd|odjazdy|okolice|bilety|linie|pomoc)(?:=([^&]*))?(?:&do=(.*))?$/.exec(location.hash) || [], dk = function (x) { try { return decodeURIComponent(x || ""); } catch (e) { return ""; } };
    stan = { v: m[1] || pam("rad_widok") || "dojazd" }; if (["dojazd", "odjazdy", "okolice", "bilety", "linie", "pomoc"].indexOf(stan.v) < 0) stan.v = "dojazd";
    if (stan.v === "odjazdy") { if (idx[dk(m[2])]) stan.p = dk(m[2]); if (stan.p && idx[dk(m[3])]) stan.c = dk(m[3]); }
    if (stan.v === "okolice") { var ce = dk(m[2]); if (m[1]) ok.kier = m[3] ? "do" : "z"; ok.cel = cele[ok.kier].indexOf(ce) >= 0 ? ce : ""; } if (stan.v === "linie") lin = null; if (!m[1]) { try { history.replaceState(null, "", hash()); } catch (e) { } } rysuj();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b || !M) return; var x = b.dataset;
    if (x.v) { dzien = null; lin = null; if (x.v !== "pomoc" && x.v !== "bilety") pam("rad_widok", x.v); ustaw({ v: x.v }); }
    else if (x.p) { ileP = 12; ustaw({ p: x.p }); }
    else if ("gps" in x) { b.textContent = "Szukam…"; lokalizuj(); }
    else if (x.d) { dzien = x.d === teraz().d ? null : x.d; ileP = 12; ok.wcz = false; rysuj(); }
    else if ("u" in x) { var u = ulub(), i = u.indexOf(stan.p); if (i < 0) u.push(stan.p); else u.splice(i, 1); pam("rad_ulub", JSON.stringify(u)); przystanek(); }
    else if ("bezcelu" in x) ustaw({ p: stan.p });
    else if ("wiecej" in x) { ileP += 20; przystanek(); }
    else if (x.kier) ustaw({ v: "okolice", w: x.kier, c: cele[x.kier].indexOf(ok.cel) >= 0 ? ok.cel : "" });
    else if ("cel" in x) ustaw({ v: "okolice", c: x.cel });
    else if ("dalej" in x) { ok.ile += 40; okolice(); }
    else if ("t" in x) { ok.typ = x.t; ok.ile = 25; okolice(); }
    else if ("wcz" in x) { ok.wcz = true; okolice(); }
    else if (x.l) { lin = { l: x.l, r: 0 }; linia(); window.scrollTo(0, 0); }
    else if (x.r) { lin.r = +x.r; lin.s = null; linia(); }
    else if (x.s) { lin.s = x.s; linia(); window.scrollTo(0, 0); }
    else if ("wstecz" in x) { if (lin.s) lin.s = null; else lin = null; linia(); }
  });
  document.addEventListener("change", function (e) { if (e.target.type === "date" && e.target.value && e.target.id !== "dData") { dzien = e.target.value === teraz().d ? null : e.target.value; ileP = 12; ok.wcz = false; rysuj(); } });
  window.addEventListener("popstate", function () { if (M) zHash(); });

  function zegar() { $("zegar").textContent = hm(teraz().m); }
  function pobierz(n) { return fetch(n, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  function wczytaj() {
    return Promise.all([pobierz("miasto.json"), pobierz("okolice.json"), pobierz("ceny.json")]).then(function (r) {
      M = r[0]; U = r[1]; C = r[2]; idx = {}; M.p.forEach(function (s) { idx[s[0]] = 1; }); nazwy = Object.keys(idx);
      linie = Object.keys(M.w.reduce(function (a, w) { a[w[0]] = 1; return a; }, {})).sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b); });
      [["z", U.k], ["do", U.p]].forEach(function (z) { var o = {}; z[1].forEach(function (k) { k[6].forEach(function (s) { o[s[0]] = 1; var m = /^(Łódź|Warszawa|Bełchatów|Kraków) /.exec(s[0]); if (m) o[m[1]] = 1; }); }); cele[z[0]] = Object.keys(o); }); zrodla();
    });
  }
  if (/^#\w+$/.test(location.hash)) { try { history.replaceState(null, "", location.hash + "="); } catch (e) { } }
  zegar(); podpowiedzi($("skad"), $("podpS"), function (n) { ileP = 12; ustaw({ p: n }); });
  if (window.DOJAZD) DOJAZD.start({ M: function () { return M; }, U: function () { return U; }, teraz: teraz, plus: plus, hm: hm, za: za, esc: esc, cenaMpk: cenaMpk, zl: zl, koleo: koleo, link: link, pobierz: pobierz, uwagi: function (d, l) { var h = uwagiMiasto(d, l); return h ? [h] : []; } });
  wczytaj().then(zHash).then(function () { window.scrollTo(0, 0); }).catch(function () { $("odjazdy").hidden = false; $("start").innerHTML = '<p class="uw">Nie udało się wczytać rozkładu. Sprawdź internet i otwórz aplikację ponownie.</p>'; });
  var ost = Date.now(), pop = "";
  setInterval(function () { // co minutę odświeżamy listy, ale nie w trakcie pisania
    zegar(); var t = teraz().m; if (!M || t === pop) return; pop = t;
    var a = document.activeElement; if (stan.v === "dojazd") { if (!a || a.tagName !== "INPUT") DOJAZD.minuta(); return; } if (a && a.tagName === "INPUT" || document.querySelector("details[open]")) return;
    if (stan.v === "okolice") okolice(); else if (stan.v === "odjazdy" && stan.p) przystanek();
  }, 5000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && Date.now() - ost > 36e5) { ost = Date.now(); wczytaj().then(rysuj).catch(function () { }); } });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () { });
})();
