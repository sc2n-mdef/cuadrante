// Lógica del cuadrante y pintado de la página.
(function () {
  "use strict";
  var DIA = 86400000, SEMANA = 7 * DIA;
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  // --- Fechas (todo en UTC para evitar líos de horario de verano) ---
  function parseISO(s) { var p = String(s).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function toISO(t) { return new Date(t).toISOString().slice(0, 10); }
  function lunesDe(t) { var d = new Date(t).getUTCDay(); return t - ((d + 6) % 7) * DIA; }
  function hoyUTC() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
  function fmt(t) { var d = new Date(t); return d.getUTCDate() + " " + MESES[d.getUTCMonth()]; }
  function fmtLargo(t) { var d = new Date(t); return d.getUTCDate() + " " + MESES[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  function rango(lunes) { return fmt(lunes) + " – " + fmtLargo(lunes + 6 * DIA); }
  function numSemanaISO(t) {
    var d = new Date(t + 3 * DIA);
    var y = Date.UTC(d.getUTCFullYear(), 0, 4);
    return 1 + Math.round((lunesDe(t) - lunesDe(y)) / SEMANA);
  }

  // --- Modelo a partir de los datos ---
  function Modelo(D) {
    var escalafon = D.escalafon.slice();
    var rotacion = (D.rotacion && D.rotacion.length ? D.rotacion : escalafon).slice();
    if (D.primeroDeServicio && rotacion.indexOf(D.primeroDeServicio) > 0) {
      var k = rotacion.indexOf(D.primeroDeServicio);
      rotacion = rotacion.slice(k).concat(rotacion.slice(0, k));
    }
    var inicio = lunesDe(parseISO(D.fechaInicio));
    var cambios = {};
    (D.cambios || []).forEach(function (c) { cambios[toISO(lunesDe(parseISO(c.semana)))] = c; });
    var ausencias = (D.ausencias || []).map(function (a) { return { a: a, d: parseISO(a.desde), h: parseISO(a.hasta) }; });

    function teorico(lunes) {
      var n = Math.round((lunes - inicio) / SEMANA), L = rotacion.length;
      return rotacion[((n % L) + L) % L];
    }
    function servicioDe(lunes) {
      var c = cambios[toISO(lunes)];
      return c ? { nombre: c.servicio, cambio: c } : { nombre: teorico(lunes), cambio: null };
    }
    function ausente(persona, lunes) {
      for (var i = 0; i < ausencias.length; i++) {
        var x = ausencias[i];
        if (x.a.persona === persona && x.d <= lunes + 6 * DIA && x.h >= lunes) return x.a;
      }
      return null;
    }
    function semana(lunes) {
      var s = servicioDe(lunes), r = servicioDe(lunes + SEMANA);
      return {
        lunes: lunes, iso: toISO(lunes), servicio: s.nombre, reserva: r.nombre, cambio: s.cambio, teorico: teorico(lunes),
        ausS: ausente(s.nombre, lunes), ausR: ausente(r.nombre, lunes)
      };
    }
    function serviciosDe(persona, desde, max) {
      var out = [];
      for (var i = 0; i < 156 && out.length < max; i++) { var w = semana(desde + i * SEMANA); if (w.servicio === persona) out.push(w); }
      return out;
    }
    function conflictos(desde, semanas) {
      var out = [];
      for (var i = 0; i < semanas; i++) { var w = semana(desde + i * SEMANA); if (w.ausS || w.ausR) out.push(w); }
      return out;
    }
    return { escalafon: escalafon, rotacion: rotacion, inicio: inicio, responsables: escalafon.slice(-2),
      semana: semana, serviciosDe: serviciosDe, conflictos: conflictos, ausente: ausente };
  }

  // --- DOM ---
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (x) { if (x) e.appendChild(typeof x === "string" ? document.createTextNode(x) : x); });
    return e;
  }
  function $(id) { return document.getElementById(id); }
  function iniciales(n) {
    return n.split(/\s+/).filter(function (w) { return /^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]/.test(w) && !/\.$/.test(w); })
      .slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
  }
  function tagAus(a, clase) { return el("span", { class: "tag " + clase, title: a.tipo + ": " + fmt(parseISO(a.desde)) + " – " + fmt(parseISO(a.hasta)) + (a.nota ? " · " + a.nota : ""), text: a.tipo.toLowerCase() }); }

  var D = null, M = null, filtro = "", listo = false;

  function renderHoy() {
    var hoy = hoyUTC(), w = M.semana(lunesDe(hoy));
    $("semana-actual").textContent = "Semana " + numSemanaISO(w.lunes) + " · " + rango(w.lunes);
    $("hoy-servicio").textContent = w.servicio;
    $("hoy-reserva").textContent = w.reserva;
    $("hoy-servicio-av").textContent = iniciales(w.servicio);
    $("hoy-reserva-av").textContent = iniciales(w.reserva);
    var quedan = Math.round((w.lunes + 7 * DIA - hoy) / DIA);
    $("hoy-relevo").textContent = quedan === 1 ? "El relevo es mañana (lunes)." : "Relevo el lunes " + fmt(w.lunes + SEMANA) + " (faltan " + quedan + " días).";
    $("hoy-cambio").textContent = w.cambio ? (w.cambio.tipo === "permuta" ? "Permuta" : "Cambio") + " esta semana" + (w.cambio.motivo ? ": " + w.cambio.motivo : "") : "";
    $("responsables").textContent = M.responsables.join(" y ");

    var conf = M.conflictos(lunesDe(hoy), 12), box = $("avisos");
    box.innerHTML = "";
    box.hidden = !conf.length;
    if (conf.length) {
      box.appendChild(el("h2", { text: "Avisos de ausencias" }));
      var ul = el("ul");
      conf.forEach(function (w) {
        if (w.ausS) ul.appendChild(el("li", {}, [el("strong", { text: rango(w.lunes) }), ": " + w.servicio + " tiene servicio y está de " + w.ausS.tipo.toLowerCase() + ". Hay que nombrar sustituto o hacer una permuta."]));
        if (w.ausR) ul.appendChild(el("li", { class: "leve" }, [el("strong", { text: rango(w.lunes) }), ": " + w.reserva + " está de reserva y de " + w.ausR.tipo.toLowerCase() + "."]));
      });
      box.appendChild(ul);
    }
  }

  function renderCuadrante() {
    var tb = $("tabla-cuadrante"); tb.innerHTML = "";
    var actual = lunesDe(hoyUTC()), desde = actual - 2 * SEMANA, n = +$("num-semanas").value;
    function marca(nombre) { return filtro && nombre === filtro ? el("mark", { text: nombre }) : document.createTextNode(nombre); }
    for (var i = 0; i < n + 2; i++) {
      var w = M.semana(desde + i * SEMANA);
      var tr = el("tr", { class: (w.lunes === actual ? "actual " : "") + (w.lunes < actual ? "pasada" : "") });
      tr.appendChild(el("td", {}, [el("span", { class: "sem", text: "S" + numSemanaISO(w.lunes) }), " " + rango(w.lunes)]));
      var tdS = el("td", {}, [marca(w.servicio)]);
      if (w.cambio) tdS.appendChild(el("span", { class: "tag tag-cambio", title: (w.cambio.motivo || "") + (w.teorico !== w.servicio ? " (le tocaba a " + w.teorico + ")" : ""), text: w.cambio.tipo === "permuta" ? "permuta" : "cambio" }));
      if (w.ausS) tdS.appendChild(tagAus(w.ausS, "tag-aus"));
      tr.appendChild(tdS);
      var tdR = el("td", { class: "res" }, [marca(w.reserva)]);
      if (w.ausR) tdR.appendChild(tagAus(w.ausR, "tag-aus-leve"));
      tr.appendChild(tdR);
      if (filtro && w.servicio !== filtro && w.reserva !== filtro) tr.classList.add("tenue");
      tb.appendChild(tr);
    }
  }

  function renderEscalafon() {
    var ol = $("lista-escalafon"); ol.innerHTML = "";
    M.escalafon.forEach(function (n, i) {
      var esResp = i >= M.escalafon.length - 2;
      ol.appendChild(el("li", { class: esResp ? "resp" : "" }, [
        el("span", { class: "pos", text: String(i + 1) }), el("span", { class: "nom", text: n }),
        esResp ? el("span", { class: "tag tag-resp", text: "nombramiento" }) : null
      ]));
    });
  }

  function renderPersona() {
    var box = $("persona-info"); box.innerHTML = "";
    if (!filtro) { box.hidden = true; return; }
    box.hidden = false;
    var prox = M.serviciosDe(filtro, lunesDe(hoyUTC()), 3);
    var txt = prox.length ? prox.map(function (w) { return rango(w.lunes); }) : ["sin servicios en los próximos 3 años"];
    box.appendChild(el("p", {}, [el("strong", { text: filtro }), " · próximos servicios: " + txt.join(" · ")]));
    if (prox.length) box.appendChild(el("p", { class: "nota", text: "De reserva la semana anterior a cada servicio (" + rango(prox[0].lunes - SEMANA) + ")." }));
    if (M.responsables.indexOf(filtro) >= 0) box.appendChild(el("p", { class: "nota", text: "Es uno de los dos responsables del nombramiento." }));
    var aus = (D.ausencias || []).filter(function (a) { return a.persona === filtro && parseISO(a.hasta) >= hoyUTC(); });
    if (aus.length) box.appendChild(el("p", { class: "nota", text: "Ausencias: " + aus.map(function (a) { return a.tipo + " " + fmt(parseISO(a.desde)) + " – " + fmt(parseISO(a.hasta)); }).join(" · ") }));
  }

  function rellenarSelector() {
    var s = $("selector-persona");
    s.innerHTML = ""; s.appendChild(el("option", { value: "", text: "Todas" }));
    M.escalafon.forEach(function (n) { s.appendChild(el("option", { value: n, text: n })); });
    if (M.escalafon.indexOf(filtro) < 0) filtro = "";
    s.value = filtro;
  }

  function exportarICS() {
    var lun = lunesDe(hoyUTC()), L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + D.unidad + "//Cuadrante//ES", "CALSCALE:GREGORIAN"];
    var stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    function d(t) { return toISO(t).replace(/-/g, ""); }
    for (var i = 0; i < 52; i++) {
      var w = M.semana(lun + i * SEMANA);
      if (filtro && w.servicio !== filtro && w.reserva !== filtro) continue;
      var titulo = filtro ? (w.servicio === filtro ? "Servicio " + D.unidad : "Reserva " + D.unidad) : "Servicio " + D.unidad + ": " + w.servicio;
      L.push("BEGIN:VEVENT", "UID:" + d(w.lunes) + "-" + (filtro || "todos").replace(/\W/g, "") + "@sc2n", "DTSTAMP:" + stamp,
        "DTSTART;VALUE=DATE:" + d(w.lunes), "DTEND;VALUE=DATE:" + d(w.lunes + SEMANA),
        "SUMMARY:" + titulo, "DESCRIPTION:Servicio: " + w.servicio + "\\nReserva: " + w.reserva, "END:VEVENT");
    }
    L.push("END:VCALENDAR");
    var a = el("a", { href: URL.createObjectURL(new Blob([L.join("\r\n")], { type: "text/calendar" })), download: "cuadrante-sc2n" + (filtro ? "-" + filtro.replace(/\s+/g, "_") : "") + ".ics" });
    document.body.appendChild(a); a.click(); a.remove();
  }

  function renderTodo() {
    M = Modelo(D);
    document.title = "Servicio " + D.unidad;
    $("titulo").textContent = "Servicio " + D.unidad;
    $("ciclo").textContent = "Rotación por escalafón, ciclo de " + M.rotacion.length + " semanas (referencia: " + M.rotacion[0] + " entra el " + fmtLargo(M.inicio) + "). Servicio de lunes a domingo; la reserva es quien entra de servicio la semana siguiente.";
    rellenarSelector(); renderHoy(); renderEscalafon(); renderCuadrante(); renderPersona();
  }

  function iniciar(datos) {
    D = datos; D.cambios = D.cambios || []; D.ausencias = D.ausencias || [];
    if (!listo) {
      listo = true;
      try { filtro = localStorage.getItem("sc2n-persona") || ""; } catch (e) {}
      $("selector-persona").addEventListener("change", function () {
        filtro = this.value; try { localStorage.setItem("sc2n-persona", filtro); } catch (e) {}
        renderCuadrante(); renderPersona();
      });
      $("num-semanas").addEventListener("change", renderCuadrante);
      $("btn-ics").addEventListener("click", exportarICS);
      $("btn-imprimir").addEventListener("click", function () { window.print(); });
    }
    renderTodo();
  }

  window.SC2N = {
    iniciar: iniciar, refrescar: renderTodo, datos: function () { return D; }, modelo: function () { return M; },
    util: { parseISO: parseISO, toISO: toISO, lunesDe: lunesDe, hoyUTC: hoyUTC, fmt: fmt, rango: rango, numSemanaISO: numSemanaISO, el: el, SEMANA: SEMANA, DIA: DIA }
  };
  window.SC2N_iniciar = iniciar;
})();
