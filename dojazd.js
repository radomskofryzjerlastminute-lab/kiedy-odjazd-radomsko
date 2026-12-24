/* Jak dojadę? Planer podróży. Liczy się w całości w telefonie, położenie nie jest nigdzie wysyłane.
   Dane: miasto.json i okolice.json (rozkłady), dojazd.json (adresy, miejsca i sieć dojść z OpenStreetMap). */
(function (glob) {
  "use strict";
  var TEMPO = 78, REZERWA = 1, PRZESIADKA = 2, MAKS_JAZD = 3;             // m/min, minuty zapasu, minuty na przesiadkę, liczba przejazdów
  function Planer(M, U, X, plus) {
    var q = X.g.q, n = X.g.n, k = X.g.k, N = n.length / 2, la = new Float64Array(N), lo = new Float64Array(N), i, p = 0, a;
    for (i = 0; i < N; i++) { p += n[2 * i]; la[i] = X.g.a + p * q; lo[i] = X.g.o + n[2 * i + 1] * q; }
    var S = []; for (i = 0; i < N; i++) S.push([]);
    for (i = 0, a = 0; i < k.length; i += 3) { a += k[i]; S[a].push(a + k[i + 1], k[i + 2]); S[a + k[i + 1]].push(a, k[i + 2]); }
    var spojna = new Int32Array(N).fill(-1); // spójne części sieci
    for (i = 0; i < N; i++) if (spojna[i] < 0) { var st = [i]; spojna[i] = i; while (st.length) { var x = st.pop(); for (var j = 0; j < S[x].length; j += 2) if (spojna[S[x][j]] < 0) { spojna[S[x][j]] = i; st.push(S[x][j]); } } }
    function metry(a1, o1, a2, o2) { var y = (a1 - a2) * 111200, z = (o1 - o2) * 69850; return Math.sqrt(y * y + z * z); }
    function wejscia(P) { // najbliższe węzły sieci: [węzeł, metry]
      if (P.we) return P.we; var b = [];
      for (var i = 0; i < N; i++) { var d = metry(P.la, P.lo, la[i], lo[i]); if (d < 900 && (b.length < 4 || d < b[b.length - 1][1])) { b.push([i, d]); b.sort(function (x, y) { return x[1] - y[1]; }); if (b.length > 4) b.pop(); } }
      return P.we = b.filter(function (x) { return x[1] <= b[0][1] + 60; }).map(function (x) { return [x[0], x[1] * 1.25]; });
    }
    function siec(P, limit) { // Dijkstra od punktu P
      var D = new Map(), H = [];
      function dodaj(v, d) { if (d > limit || D.get(v) <= d) return; D.set(v, d); H.push([d, v]); var i = H.length - 1; while (i > 0) { var r = (i - 1) >> 1; if (H[r][0] <= H[i][0]) break; var t = H[r]; H[r] = H[i]; H[i] = t; i = r; } }
      function zdejmij() { var g = H[0], o = H.pop(); if (H.length) { H[0] = o; var i = 0; for (;;) { var l = 2 * i + 1, m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (l + 1 < H.length && H[l + 1][0] < H[m][0]) m = l + 1; if (m === i) break; var t = H[m]; H[m] = H[i]; H[i] = t; i = m; } } return g; }
      wejscia(P).forEach(function (w) { dodaj(w[0], w[1]); });
      while (H.length) { var g = zdejmij(); if (g[0] > D.get(g[1])) continue; var s = S[g[1]]; for (var i = 0; i < s.length; i += 2) dodaj(s[i], g[0] + s[i + 1]); }
      return D;
    }
    function odl(P, D, Q, limit) { // metry pieszo z P (z policzoną siecią D) do Q albo null
      var pr = metry(P.la, P.lo, Q.la, Q.lo); if (pr < 60) return pr * 1.15; if (pr > limit) return null;
      var b = Infinity, wp = wejscia(P), wq = wejscia(Q); wq.forEach(function (w) { var d = D.get(w[0]); if (d !== undefined && d + w[1] < b) b = d + w[1]; });
      if (b === Infinity && !(wp.length && wq.length && wp.some(function (u) { return wq.some(function (w) { return spojna[u[0]] === spojna[w[0]]; }); }))) b = pr * 1.4; // poza siecią: przybliżenie
      return b <= limit ? b : null;
    }
    var min = function (m) { return Math.max(1, Math.ceil(m / TEMPO)); };

    /* węzły: przystanki MPK, potem stacje i przystanki PKS */
    var W = M.p.map(function (s) { return { n: s[0], kod: s[1], la: s[2], lo: s[3], mpk: true }; }), stacje = {};
    function stacja(nz) { if (!(nz in stacje)) { stacje[nz] = W.length; var m = X.m.filter(function (m) { return m[1] === "stacja kolejowa" && m[0] === nz; })[0]; W.push({ n: nz, la: m ? X.g.a + m[3] * q : null, lo: m ? X.g.o + m[4] * q : null }); } return stacje[nz]; }
    var RAD = stacja("Radomsko"); U.k.concat(U.p).forEach(function (c) { c[6].forEach(function (s) { stacja(s[0]); }); });
    var zPoz = []; W.forEach(function (w, i) { if (w.la !== null) zPoz.push(i); });
    var dojscia = null; // przejścia między przystankami do 450 m
    function przejscia() {
      if (dojscia) return dojscia; dojscia = W.map(function () { return []; });
      zPoz.forEach(function (i) { var D = null; zPoz.forEach(function (j) { if (i === j || metry(W[i].la, W[i].lo, W[j].la, W[j].lo) > 450) return; D = D || siec(W[i], 450); var d = odl(W[i], D, W[j], 450); if (d !== null) dojscia[i].push([j, min(d), d]); }); });
      W.forEach(function (w, i) { W.forEach(function (v, j) { if (i !== j && w.mpk && v.mpk && w.n === v.n && !dojscia[i].some(function (x) { return x[0] === j; })) dojscia[i].push([j, 2, 100]); }); });
      return dojscia;
    }
    var pamKursy = {};
    function kursy(D) { // wszystkie kursy z dnia D, z końcówki poprzedniego i z następnego; minuty od północy D
      if (pamKursy[D]) return pamKursy[D]; var out = [];
      [-1, 0, 1].forEach(function (o) {
        var d = plus(D, o), z = o * 1440;
        (M.dni[d] || []).forEach(function (u) { M.k[u].forEach(function (c) { var w = M.w[c[0]], t = w[4].map(function (x) { return x + c[1] + z; }); if (t[t.length - 1] >= 0) out.push({ w: w[3], t: t, l: w[0], k: w[2], typ: "mpk" }); }); });
        (d in U.dni ? U.typy[U.dni[d]] : []).forEach(function (i) { var c = U.k[i]; if (c[6][0][1] === null) return; out.push({ w: [RAD].concat(c[6].map(function (s) { return stacje[s[0]]; })), t: [c[4] + z].concat(c[6].map(function (s) { return s[1] + z; })), k: c[6][c[6].length - 1][0], typ: U.przew[c[0]].t, c: c }); });
        (d in U.dniP ? U.typyP[U.dniP[d]] : []).forEach(function (i) { var c = U.p[i]; out.push({ w: c[6].map(function (s) { return stacje[s[0]]; }).concat([RAD]), t: c[6].map(function (s) { return s[1] + z; }).concat([c[4] + z]), k: "Radomsko", typ: U.przew[c[0]].t, c: c }); });
      });
      return pamKursy[D] = out;
    }
    // przystanki w zasięgu miejsca: [węzeł, minuty, metry]
    function wZasiegu(P) {
      if (P.zas) return P.zas; var o = [];
      if (P.wezly) P.wezly.forEach(function (i) { o.push([i, 0, 0]); });
      if (P.la !== null && P.la !== undefined) [1200, 4500].forEach(function (lim, r) {
        if (r && o.length) return; var D = siec(P, lim), l = [];
        zPoz.forEach(function (i) { if (P.wezly && P.wezly.indexOf(i) >= 0) return; var d = odl(P, D, W[i], lim); if (d !== null) l.push([i, min(d), d]); });
        l.sort(function (a, b) { return a[2] - b[2]; }); o = o.concat(r ? l.slice(0, 5) : l);
      });
      return P.zas = o;
    }
    function pieszo(A, B) { if (A.la == null || B.la == null) return null; var d = odl(A, siec(A, 6000), B, 6000); return d === null ? null : { m: d, min: min(d) }; }

    function lepszy(a, b) { return !b || a.t < b.t || a.t === b.t && a.p < b.p; }
    function szukaj1(K, z, doc, dep) { // najwcześniejszy przyjazd przy wyjściu o dep; osobno dla 1, 2 i 3 przejazdów
      var best = {}, naJ = {}, akt = {}, wyn = [], pr = przejscia();
      z.forEach(function (s) { var e = { t: dep + s[1], p: s[1], zap: REZERWA, wyj: s }; if (lepszy(e, akt[s[0]])) akt[s[0]] = best[s[0]] = e; });
      for (var r = 0; r < MAKS_JAZD; r++) {
        var jaz = {};
        for (var c = 0; c < K.length; c++) {
          var kk = K[c], w = kk.w, t = kk.t, e = null, ei = 0;
          if (t[t.length - 1] < dep) continue;
          for (var i = 0; i < w.length; i++) {
            if (e) { var y = { t: t[i], p: e.p, zap: PRZESIADKA, skad: e, kurs: kk, od: ei, do: i }; if (lepszy(y, naJ[w[i]]) && lepszy(y, jaz[w[i]])) jaz[w[i]] = y; }
            var a = akt[w[i]]; if (a && a.t + a.zap <= t[i] && (!e || a.p < e.p)) { e = a; ei = i; }
          }
        }
        var nast = {}; Object.keys(jaz).forEach(function (v) { naJ[v] = jaz[v]; if (lepszy(jaz[v], best[v])) nast[v] = best[v] = jaz[v]; });
        Object.keys(jaz).forEach(function (v) { pr[v].forEach(function (f) { var y = { t: jaz[v].t + f[1], p: jaz[v].p + f[1], zap: REZERWA, skad: jaz[v], idz: f, z: +v }; if (lepszy(y, best[f[0]])) nast[f[0]] = best[f[0]] = y; }); });
        var b = null; doc.forEach(function (s) { var y = jaz[s[0]]; if (y) { y = { t: y.t + s[1], p: y.p + s[1], skad: y, cel: s, z: s[0] }; if (lepszy(y, b)) b = y; } });
        if (b && (!wyn.length || b.t < wyn[wyn.length - 1].t)) wyn.push(b); akt = nast;
      }
      return wyn;
    }
    function rozwin(e, A, B) { // etykieta -> lista etapów
      var o = []; if (e.cel[1]) o.unshift({ typ: "pieszo", z: e.z, do: null, min: e.cel[1], m: e.cel[2], od: e.t - e.cel[1], t: e.t });
      for (e = e.skad; e; e = e.skad) {
        if (e.kurs) o.unshift({ typ: "jazda", kurs: e.kurs, z: e.kurs.w[e.od], do: e.kurs.w[e.do], od: e.kurs.t[e.od], t: e.kurs.t[e.do], ile: e.do - e.od });
        else if (e.idz) o.unshift({ typ: "pieszo", z: e.z, do: e.idz[0], min: e.idz[1], m: e.idz[2], od: e.t - e.idz[1], t: e.t });
        else if (e.wyj[1]) o.unshift({ typ: "pieszo", z: null, do: e.wyj[0], min: e.wyj[1], m: e.wyj[2], od: e.t - e.wyj[1], t: e.t });
      }
      if (o[0].typ === "pieszo") { o[0].od = o[1].od - REZERWA - o[0].min; o[0].t = o[0].od + o[0].min; }
      return { od: o[0].od, t: o[o.length - 1].t, etapy: o, jazd: o.filter(function (x) { return x.typ === "jazda"; }).length, idzie: o.reduce(function (s, x) { return s + (x.typ === "pieszo" ? x.min : 0); }, 0) };
    }
    function szukaj(A, B, D, t0, ile) {
      var z = wZasiegu(A), c = wZasiegu(B), spacer = pieszo(A, B), wszystkie = kursy(D), opcje = [];
      var bliskie = function (l) { var m = l.length ? l[0][1] : 0; l.forEach(function (x) { m = Math.min(m, x[1]); }); return l.filter(function (x) { return x[1] <= Math.max(6, m + 3); }); };
      [[z, c], [bliskie(z), bliskie(c)]].forEach(function (para, nr) {
        var czas = {}; para[0].forEach(function (s) { czas[s[0]] = s[1]; });
        [420, 1500].some(function (hor) {
          var K = wszystkie.filter(function (k) { return k.t[k.t.length - 1] >= t0 && k.t[0] <= t0 + hor + 300; }), dep = {};
          K.forEach(function (k) { for (var i = 0; i < k.w.length - 1; i++) if (k.w[i] in czas) { var d = k.t[i] - czas[k.w[i]] - (czas[k.w[i]] ? REZERWA : 0); if (d >= t0 && d <= t0 + hor) dep[d] = 1; } });
          var przyj = {}, l = Object.keys(dep).map(Number).sort(function (a, b) { return a - b; });
          for (var i = 0; i < l.length; i++) { szukaj1(K, para[0], para[1], l[i]).forEach(function (e) { opcje.push(rozwin(e)); przyj[e.t] = 1; }); if (Object.keys(przyj).length > ile + 5) break; }
          return Object.keys(przyj).length > 0;
        });
      });
      opcje = opcje.filter(function (o) { return !(spacer && (o.t - o.od >= spacer.min || o.idzie >= spacer.min)); });
      var klucz = {}; opcje = opcje.filter(function (o) { var k = o.od + "/" + o.t + "/" + o.jazd + "/" + o.idzie; if (klucz[k]) return false; return klucz[k] = 1; });
      opcje = opcje.filter(function (a) { return !opcje.some(function (b) {
        if (a === b) return false;
        if (b.od >= a.od && b.t <= a.t && b.jazd <= a.jazd && b.idzie <= a.idzie + 2 && (b.od > a.od || b.t < a.t || b.jazd < a.jazd || b.idzie < a.idzie)) return true;   // gorsza pod każdym względem
        if (b.od >= a.od - 4 && b.t <= a.t + 5 && b.jazd <= a.jazd && b.idzie <= a.idzie - 6) return true;                                      // dużo więcej chodzenia dla paru minut
        return b.od >= a.od - 6 && b.t <= a.t + 6 && b.jazd < a.jazd && b.idzie <= a.idzie + 5;                                               // zbędna przesiadka
      }); }).sort(function (a, b) { return a.t - b.t || b.od - a.od; }).slice(0, ile);
      return { opcje: opcje, spacer: spacer, brakPrzyst: !z.length ? "skad" : !c.length ? "dokad" : "" };
    }

    /* wyszukiwarka miejsc (bez internetu) */
    var norm = function (s) { return String(s).toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.,\/\-–|]/g, " ").replace(/\b(ul|ulica|al|aleja|aleje|os|osiedle|nr)\b/g, " ").replace(/\s+/g, " ").trim(); };
    var spis = null;
    function indeks() {
      if (spis) return spis; spis = [];
      var gr = {}; W.forEach(function (w, i) { if (w.mpk) (gr[w.n] = gr[w.n] || []).push(i); });
      Object.keys(gr).forEach(function (nz) { spis.push({ w: 1, s: norm(nz), n: nz, o: "przystanek MPK", wezly: gr[nz] }); });
      X.m.forEach(function (m) { spis.push({ w: m[1] === "miejscowość" || m[1] === "stacja kolejowa" || m[1] === "szpital" || m[1] === "urząd" ? 0 : 2, s: norm(m[0] + " " + m[1]), n: m[0], o: m[1] + (m[2] ? ", " + m[2] : ""), la: X.g.a + m[3] * q, lo: X.g.o + m[4] * q, st: m[1] === "stacja kolejowa" }); });
      Object.keys(X.u).forEach(function (key) { var c = key.split("|"); if (!c[1] && !c[0]) return; spis.push({ w: c[0] === "Radomsko" ? 1 : 3, s: norm(c[0] + " " + c[1]), us: norm(c[1] || c[0]).replace(/^\S+ (?=\S+$)/, ""), n: c[1] || c[0], mi: c[1] ? c[0] : "", o: (c[1] && c[0] ? c[0] + ", " : "") + "adres", ul: key }); });
      var daleko = {}; W.forEach(function (w, i) { if (w.mpk || i === RAD || w.la !== null) return; (daleko[w.n] = daleko[w.n] || []).push(i); var m = /^(?:(Łódź) (?:Fabryczna|Kaliska)|(Warszawa) (?:Centralna|Gdańska|Główna)|(Kraków) Główny|(Bełchatów) .*|(Gdańsk) Główny|(Szczecin) Główny)$/.exec(w.n); m = m && [0, m.slice(1).filter(Boolean)[0]]; if (m) (daleko[m[1]] = daleko[m[1]] || []).push(i); });
      Object.keys(daleko).forEach(function (nz) { spis.push({ w: 1.5, s: norm(nz), n: nz, o: "pociąg lub PKS", wezly: daleko[nz] }); });
      return spis;
    }
    function adres(key, nr) { // współrzędne numeru; bez numeru środek ulicy
      var u = X.u[key], h = u[0].split(","), A = 0, O = 0, l = h.map(function (x, i) { A += u[1][2 * i]; O += u[1][2 * i + 1]; return [x, X.g.a + A * q, X.g.o + O * q]; });
      if (!nr) { l.sort(function (a, b) { return a[1] + a[2] - b[1] - b[2]; }); return { r: l[l.length >> 1], jak: "srodek" }; }
      var N1 = nr.toUpperCase(), d = l.filter(function (x) { return x[0] === N1; })[0]; if (d) return { r: d, jak: "" };
      var v = parseInt(nr, 10); l.sort(function (a, b) { return Math.abs(parseInt(a[0], 10) - v) - Math.abs(parseInt(b[0], 10) - v); }); return { r: l[0], jak: "blisko" };
    }
    function znajdz(txt, skad) {
      var t = norm(txt).split(" ").filter(Boolean), nr = null, out = []; if (!t.length) return [];
      var m = / (\d+)(?: ?([a-z]))?$/.exec(" " + t.join(" ")); // numer domu na końcu
      var bez = m ? (" " + t.join(" ")).slice(0, m.index).trim().split(" ").filter(Boolean) : null; if (m) nr = m[1] + (m[2] || "");
      function pas(s, tk) { var c = " " + s; return tk.length > 0 && tk.every(function (x) { return c.indexOf(" " + x) >= 0; }); }
      indeks().forEach(function (e) {
        var pe = pas(e.s, t), zn = e.ul && nr && !pe && pas(e.s, bez); if (!pe && !zn) return;
        var baza = e.us || e.s, pocz = baza.indexOf((zn ? bez : t).join(" ")) === 0 ? 0 : 1, rowne = baza === (zn ? bez : t).join(" ") ? 0 : 1;
        out.push({ e: e, nr: zn ? nr : null, r: (zn ? 0 : 1) + rowne * 1.2 + pocz + e.w, m: skad && e.la != null && skad.la != null ? metry(skad.la, skad.lo, e.la, e.lo) : 0 });
      });
      out.sort(function (a, b) { return a.r - b.r || (a.e.n === b.e.n ? a.m - b.m : 0) || a.e.n.length - b.e.n.length || a.e.n.localeCompare(b.e.n, "pl"); });
      return out.slice(0, 8).map(function (x) { return x.nr ? { n: x.e.n + " " + x.nr.toUpperCase(), o: x.e.mi || "adres", ul: x.e.ul, nr: x.nr } : x.e.la != null && !x.e.wezly && !x.e.st && x.e.o.indexOf(",") < 0 && x.e.w === 2 ? Object.assign({}, x.e, { o: x.e.o + przy(x.e) }) : x.e; });
    }
    function przy(e) { var b = null, m = 1500; zPoz.forEach(function (i) { if (!W[i].mpk) return; var d = metry(e.la, e.lo, W[i].la, W[i].lo); if (d < m) { m = d; b = i; } }); return b === null ? "" : ", przy: " + W[b].n; }
    function miejsce(e) { // pozycja z wyszukiwarki -> punkt do planowania
      if (e.ul) { var a = adres(e.ul, e.nr), mi = e.ul.split("|"); return { n: e.n + (e.nr && mi[1] && mi[0] && mi[0] !== "Radomsko" ? ", " + mi[0] : ""), la: a.r[1], lo: a.r[2], uw: a.jak === "srodek" ? "Bez numeru domu liczymy od środka ulicy. Dopisz numer, a wynik będzie dokładniejszy." : a.jak === "blisko" ? "Nie mamy numeru " + e.nr.toUpperCase() + ". Liczymy od numeru " + a.r[0] + "." : "" }; }
      if (e.wezly) { var z = e.wezly.filter(function (i) { return W[i].la !== null; }), s = function (p) { return z.reduce(function (x, i) { return x + W[i][p]; }, 0) / z.length; }; return { n: e.n, wezly: e.wezly, la: z.length ? s("la") : null, lo: z.length ? s("lo") : null }; }
      return { n: e.n, la: e.la, lo: e.lo };
    }
    function najblizsze(P, ile) { var u = {}; return wZasiegu(P).filter(function (x) { return W[x[0]].mpk && !u[W[x[0]].n] && (u[W[x[0]].n] = 1); }).slice(0, ile).map(function (x) { return { n: W[x[0]].n, min: x[1], m: x[2] }; }); }
    return { szukaj: szukaj, znajdz: znajdz, miejsce: miejsce, najblizsze: najblizsze, pieszo: pieszo, W: W, metry: metry, zPoz: zPoz, _t: { szukaj1: szukaj1, kursy: kursy, przejscia: przejscia, wZasiegu: wZasiegu } };
  }
  if (typeof module !== "undefined") { module.exports = Planer; return; }

  /* ---------- ekran ---------- */
  var A, P = null, S = { z: null, c: null, d: "", t: "" }, stan = "", wynik = null, licz = 0;
  function $(i) { return document.getElementById(i); }
  function esc(s) { return A.esc(s); }
  function pamiec(v) { try { if (v) localStorage.setItem("rad_cele", JSON.stringify(v)); else return JSON.parse(localStorage.getItem("rad_cele")) || []; } catch (e) { } return []; }
  function zapisz(e) { var k = { n: e.n, o: e.o, ul: e.ul, nr: e.nr, wezly: e.wezly ? 1 : 0 }, l = pamiec().filter(function (x) { return x.n !== k.n || x.o !== k.o; }); l.unshift(k); pamiec(l.slice(0, 6)); }
  function zPamieci(k) { return k.ul ? k : P.znajdz(k.n).filter(function (e) { return e.n === k.n && e.o === k.o; })[0] || P.znajdz(k.n)[0]; }
  function odleglosc(m) { return m < 950 ? Math.round(m / 10) * 10 + " m" : (Math.round(m / 100) / 10).toString().replace(".", ",") + " km"; }
  function mapa(a, b) { return a && b && a.la != null && b.la != null ? ' <a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&amp;travelmode=walking&amp;origin=' + a.la.toFixed(5) + "," + a.lo.toFixed(5) + "&amp;destination=" + b.la.toFixed(5) + "," + b.lo.toFixed(5) + '">Pokaż drogę na mapie</a>' : ""; }
  function znak(k) { return k.typ === "mpk" ? '<span class="nr">' + esc(k.l) + "</span>" : '<span class="nr p' + k.c[0] + '">' + (k.c[0] === 1 ? "ŁKA" : esc(k.typ === "pociag" ? k.c[2] : "PKS")) + "</span>"; }
  function czym(k) { return k.typ === "mpk" ? "Linia " + esc(k.l) : esc(A.U().przew[k.c[0]].n) + (k.typ === "pociag" ? " " + esc(k.c[1]) : ""); }
  function godz(m) { return A.hm(m) + (m >= 1440 ? " (jutro)" : ""); }
  function gps(cicho) {
    if (!navigator.geolocation) { stan = "Ten telefon nie udostępnia lokalizacji. Wpisz, skąd jedziesz."; rysuj(); return; }
    stan = "Ustalam Twoje położenie…"; if (!cicho) rysuj();
    navigator.geolocation.getCurrentPosition(function (p) {
      var z = { n: "Moja lokalizacja", gps: true, la: p.coords.latitude, lo: p.coords.longitude, dok: Math.round(p.coords.accuracy || 0) }; stan = "";
      if (Math.min.apply(null, P.zPoz.map(function (i) { return P.metry(z.la, z.lo, P.W[i].la, P.W[i].lo); })) > 8000) { S.z = null; stan = "Jesteś daleko od przystanków MPK Radomsko. Wpisz, skąd chcesz jechać."; }
      else { S.z = z; if (z.dok > 250) stan = "Położenie jest przybliżone (około " + odleglosc(z.dok) + "). Możesz wpisać adres ręcznie."; }
      policz();
    }, function (e) { stan = e.code === 1 ? "Nie ma zgody na lokalizację. Włącz ją w ustawieniach przeglądarki albo wpisz, skąd jedziesz." : "Nie udało się ustalić położenia. Wpisz, skąd jedziesz."; S.z = S.z && S.z.gps ? null : S.z; rysuj(); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 });
  }
  function chwila() { var t = A.teraz(); return S.d ? { d: S.d, m: +S.t.slice(0, 2) * 60 + +S.t.slice(3, 5), dzis: false } : { d: t.d, m: t.m, dzis: true }; }
  function policz() {
    wynik = null; if (!P || !S.z || !S.c) { rysuj(); return; }
    var nr = ++licz, c = chwila(), st0 = stan; stan = "Szukam połączeń…"; rysuj();
    setTimeout(function () { if (nr !== licz) return; try { wynik = P.szukaj(S.z, S.c, c.d, c.m, 5); wynik.c = c; stan = st0 === "Szukam połączeń…" ? "" : st0; } catch (e) { stan = "Nie udało się policzyć trasy. Odśwież stronę."; if (glob.console) console.error(e); } rysuj(); }, 30);
  }
  function opis(o) { // etapy podróży
    var W = P.W;
    return '<ol class="etapy">' + o.etapy.map(function (e, i) {
      var pop = o.etapy[i - 1];
      if (e.typ === "pieszo") {
        var a = e.z === null ? S.z : W[e.z], b = e.do === null ? S.c : W[e.do];
        return "<li><b>" + A.hm(e.od) + "</b><div>" + (e.z === null ? "Wyjdź i idź " : e.do === null ? "Idź " : "Przejdź ") + e.min + " min (" + odleglosc(e.m) + ")" + (e.do === null ? " do celu: " + esc(S.c.n) : " na przystanek " + esc(b.n) + (b.kod ? ", nr " + esc(b.kod) : "")) + "<small>" + mapa(a, b) + "</small></div></li>";
      }
      var cz = pop ? e.od - pop.t : 0, prz = o.etapy.slice(0, i).some(function (x) { return x.typ === "jazda"; }), z = W[e.z];
      return (prz ? '<li><b>' + A.hm(pop.t) + "</b><div>Przesiadka: " + esc(z.n) + ". Czekasz " + cz + " min</div></li>" : "") + "<li><b>" + A.hm(e.od) + "</b><div>" + znak(e.kurs) + " " + czym(e.kurs) + ", kierunek " + esc(e.kurs.k) + "<small>Wsiądź: " + (z.mpk ? "" : "stacja lub dworzec ") + esc(z.n) + "</small><small>Wysiądź o <b>" + A.hm(e.t) + "</b>: " + esc(W[e.do].n) + " (" + e.ile + (e.ile === 1 ? " przystanek" : e.ile % 10 > 1 && e.ile % 10 < 5 && (e.ile < 10 || e.ile > 20) ? " przystanki" : " przystanków") + ")</small></div></li>";
    }).join("") + "<li><b>" + A.hm(o.t) + "</b><div>Jesteś na miejscu: " + esc(S.c.n) + "</div></li></ol>";
  }
  function bilet(o) { // koszt i zakup dla całej trasy
    var W = P.W, mpk = [], h = [], pks = false;
    o.etapy.forEach(function (e) {
      if (!e.kurs) return; var a = W[e.z].n, b = W[e.do].n, t = e.kurs.typ;
      if (t === "mpk") mpk.push(A.cenaMpk(a, b));
      else if (t === "pociag") h.push(A.link(A.koleo(a, b, wynik.c.d, e.od), "Cena i bilet na pociąg " + A.hm(e.od)));
      else pks = true;
    });
    var s = mpk.reduce(function (x, y) { return x + y; }, 0);
    if (mpk.length) h.unshift("<span>" + (mpk.indexOf(null) >= 0 ? "MPK: tej trasy nie ma w cenniku" : "MPK: <b>" + A.zl(s) + "</b>" + (mpk.length > 1 ? " (" + mpk.length + " bilety)" : "")) + "</span>");
    if (pks) h.push("<span>PKS: zapytaj o cenę</span>");
    return h.length ? '<div class="bil">' + h.join("") + "</div>" : "";
  }
  function karta(o, i) {
    var za = wynik.c.dzis ? o.od - A.teraz().m : null, pas = o.etapy.map(function (e) { return e.typ === "pieszo" ? "<span>🚶 " + e.min + " min</span>" : znak(e.kurs); }).join('<i aria-hidden="true">›</i>');
    return '<li class="karta"><div class="gora"><strong>' + godz(o.od) + " – " + godz(o.t) + "</strong><span>" + (o.t - o.od) + " min</span></div><p class=\"pas\">" + pas + "</p><p>" + (za === null ? "Wyjdź o " + godz(o.od) : za < 1 ? "<b>Wyjdź teraz</b>" : "Wyjdź <b>" + A.za(za) + "</b>") + ", " + (o.jazd === 1 ? "bez przesiadki" : o.jazd === 2 ? "1 przesiadka" : "2 przesiadki") + "</p>" + bilet(o) + "<details" + (i ? "" : " open") + "><summary>Szczegóły</summary>" + opis(o) + "</details></li>";
  }
  function wyniki() {
    var h = stan ? '<p class="' + (/…$/.test(stan) ? "cicho" : "uw") + '" role="status">' + esc(stan) + "</p>" : "";
    if (!S.z && !stan) h += (S.c ? '<button type="button" class="ch glowny" data-polozenie><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>Jadę stąd, gdzie jestem</button>' : "");
    if (S.z && !S.c) { var b = P.najblizsze(S.z, 4); if (b.length) h += "<h2>Najbliższe przystanki</h2><div class=\"rz\">" + b.map(function (x) { return '<button type="button" class="ch" data-p="' + esc(x.n) + '">' + esc(x.n) + "<br><small>" + x.min + " min pieszo, " + odleglosc(x.m) + "</small></button>"; }).join("") + "</div>"; }
    if (!wynik) return h;
    [S.z.uw && "Start: " + S.z.uw, S.c.uw && "Cel: " + S.c.uw].filter(Boolean).forEach(function (u) { h += '<p class="uw">' + esc(u) + "</p>"; });
    A.uwagi(wynik.c.d, wynik.opcje.reduce(function (l, o) { o.etapy.forEach(function (e) { if (e.kurs && e.kurs.l) l.push(e.kurs.l); }); return l; }, [])).forEach(function (u) { h += u; });
    var s = wynik.spacer; if (s && s.min <= 60) h += '<div class="karta spacer"><div class="gora"><strong>Pieszo</strong><span>' + s.min + " min</span></div><p>" + odleglosc(s.m) + mapa(S.z, S.c) + "</p></div>";
    if (wynik.opcje.length) h += '<ul class="karty">' + wynik.opcje.map(karta).join("") + "</ul>";
    else h += "<p>" + (wynik.brakPrzyst === "skad" ? "W pobliżu startu nie ma przystanku." : wynik.brakPrzyst === "dokad" ? "W pobliżu celu nie ma przystanku." : s && s.min <= 20 ? "Najszybciej będzie pieszo." : "Nie znaleźliśmy połączenia w ciągu najbliższej doby.") + "</p>";
    return h + '<p class="cicho">Ceny MPK to bilety normalne. <button type="button" class="tx" data-v="bilety">Ulgi i darmowe przejazdy</button></p><p class="cicho">Czas dojścia liczymy po ulicach i chodnikach, zwykłym tempem. To godziny z rozkładu, bez opóźnień. Kursów PKS Radomsko tu nie ma, bo przewoźnik nie podaje godzin po drodze.</p>';
  }
  function rysuj() {
    if (!A || $("dojazd").hidden) return; if (!P) { $("dojWynik").innerHTML = '<p class="cicho" role="status">' + esc(stan || "Wczytuję mapę dojść…") + "</p>"; return; }
    var a = document.activeElement; if (a !== $("dSkad")) $("dSkad").value = S.z ? S.z.n : ""; if (a !== $("dDokad")) $("dDokad").value = S.c ? S.c.n : "";
    $("dTeraz").setAttribute("aria-pressed", String(!S.d)); $("dPozniej").setAttribute("aria-pressed", String(!!S.d)); $("dKiedy").hidden = !S.d; if (S.d) { $("dData").value = S.d; $("dGodz").value = S.t; }
    var c = S.c ? [] : pamiec(); $("dOstatnie").innerHTML = c.length ? "<h2>Ostatnio</h2><div class=\"rz\">" + c.map(function (x, i) { return '<button type="button" class="ch" data-cel-nr="' + i + '">' + esc(x.n) + "</button>"; }).join("") + "</div>" : "";
    $("dojWynik").innerHTML = wyniki(); if ($("minutekBox")) $("minutekBox").hidden = !!S.c; $("dSzybkie").hidden = !!S.c; // kotek tylko, zanim wybierzesz cel
  }
  function pole(inp, box, ktore) {
    var l = [], poz = -1;
    function wyb(e) { box.hidden = true; if (e === "gps") { inp.blur(); gps(); return; } S[ktore] = P.miejsce(e); if (ktore === "c") zapisz(e); stan = ""; inp.blur(); inp.value = S[ktore].n; policz(); }
    function lista() {
      if (!P) return; l = P.znajdz(inp.value, S.z); poz = -1; var h = ktore === "z" ? '<button type="button" data-i="gps"><b>Moja lokalizacja</b></button>' : "";
      h += l.map(function (e, i) { return '<button type="button" data-i="' + i + '">' + esc(e.n) + "<small>" + esc(e.o) + "</small></button>"; }).join("");
      if (inp.value.trim().length > 1 && !l.length) h += "<p>Nie znamy takiego miejsca. Spróbuj samej ulicy, miejscowości albo przystanku.</p>"; box.innerHTML = h; box.hidden = !h;
    }
    inp.addEventListener("focus", function () { inp.select(); if (ktore === "z" || inp.value && !S[ktore]) { if (S[ktore]) { box.innerHTML = '<button type="button" data-i="gps"><b>Moja lokalizacja</b></button>'; box.hidden = ktore !== "z"; } else lista(); } });
    inp.addEventListener("input", lista);
    inp.addEventListener("blur", function () { setTimeout(function () { box.hidden = true; if (S[ktore]) inp.value = S[ktore].n; }, 180); });
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); if (!box.hidden && l.length) wyb(l[Math.max(poz, 0)]); }
      else if (e.key === "Escape") box.hidden = true;
      else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && l.length) { e.preventDefault(); poz = (poz + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length; box.querySelectorAll("button").forEach(function (b) { b.classList.toggle("wsk", b.dataset.i === String(poz)); }); }
    });
    box.addEventListener("mousedown", function (e) { e.preventDefault(); });
    box.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) wyb(b.dataset.i === "gps" ? "gps" : l[+b.dataset.i]); });
  }
  glob.DOJAZD = {
    start: function (api) {
      A = api; pole($("dSkad"), $("podpSk"), "z"); pole($("dDokad"), $("podpDo"), "c");
      $("dojWynik").addEventListener("click", function (e) { if (e.target.closest("[data-polozenie]")) gps(); });
      $("dGps").onclick = function () { gps(); };
      $("dZamien").onclick = function () { var x = S.z; S.z = S.c; S.c = x; [S.z, S.c].forEach(function (m) { if (m) m.zas = null; }); stan = ""; policz(); };
      $("dSzybkie").addEventListener("click", function (e) { var b = e.target.closest("[data-szybki]"); if (!b || !P) return; var q = b.dataset.szybki, l = P.znajdz(q), k = l.filter(function (x) { return x.n === q || x.n.indexOf(q) === 0; })[0] || l[0]; if (!k) return; S.c = P.miejsce(k); zapisz(k); stan = ""; if (S.z) policz(); else gps(); window.scrollTo(0, 0); });
      $("dTeraz").onclick = function () { S.d = S.t = ""; policz(); };
      $("dPozniej").onclick = function () { if (!S.d) { var t = A.teraz(); S.d = t.d; S.t = A.hm(t.m); policz(); } };
      $("dData").onchange = function (e) { e.stopPropagation(); if (this.value) { S.d = this.value; policz(); } }; $("dGodz").onchange = function () { if (this.value) { S.t = this.value; policz(); } };
      $("dOstatnie").addEventListener("click", function (e) { var b = e.target.closest("[data-cel-nr]"); if (!b) return; var k = zPamieci(pamiec()[+b.dataset.celNr]); if (k) { S.c = P.miejsce(k); zapisz(k); policz(); } });
    },
    pokaz: function () {
      rysuj(); if (P || stan === "Wczytuję mapę dojść…") return; stan = "Wczytuję mapę dojść…"; rysuj();
      A.pobierz("dojazd.json").then(function (x) {
        P = Planer(A.M(), A.U(), x, A.plus); stan = ""; rysuj();
        // położenie pobieramy samo tylko wtedy, gdy zgoda była już wcześniej udzielona
        if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: "geolocation" }).then(function (p) { if (p.state === "granted" && !S.z) gps(); }).catch(function () { });
      }).catch(function () { stan = "Nie udało się wczytać mapy dojść. Sprawdź internet i odśwież stronę."; rysuj(); });
    },
    minuta: function () { if (P && wynik && wynik.c.dzis && !document.querySelector("#dojazd details[open] a:focus")) { var o = wynik.opcje[0]; if (o && o.od < A.teraz().m) policz(); else { var w = [].map.call(document.querySelectorAll("#dojWynik details"), function (d) { return d.open; }); rysuj(); [].forEach.call(document.querySelectorAll("#dojWynik details"), function (d, i) { d.open = w[i]; }); } } }
  };
})(typeof window !== "undefined" ? window : this);
