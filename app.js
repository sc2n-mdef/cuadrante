window.SC2N_iniciar = function (C) {
  "use strict";
  var DIA = 86400000, SEMANA = 7 * DIA;
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  // --- Fechas (todo en UTC para evitar líos de horario de verano) ---
  function parseISO(s) { var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function toISO(t) { return new Date(t).toISOString().slice(0, 10); }
  function lunesDe(t) { var d = new Date(t).getUTCDay(); return t - ((d + 6) % 7) * DIA; }
  function hoyUTC() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
  function fmt(t) { var d = new Date(t); return d.getUTCDate() + " " + MESES[d.getUTCMonth()]; }
  function fmtLargo(t) { var d = new Date(t); return d.getUTCDate() + " " + MESES[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  function rango(lunes) { return fmt(lunes) + " – " + fmtLargo(lunes + 6 * DIA); }
  function numSemanaISO(t) {
    var d = new Date(t + 3 * DIA); // jueves de esa semana
    var y = Date.UTC(d.getUTCFullYear(), 0, 4);
    return 1 + Math.round((lunesDe(t) - lunesDe(y)) / SEMANA);
  }

  // --- Modelo ---
  var escalafon = C.escalafon.slice();
  var rotacion = (C.rotacion && C.rotacion.length ? C.rotacion : escalafon).slice();
  // Si se indica quién entra de servicio en la fecha de inicio, la rotación empieza por esa persona.
  if (C.primeroDeServicio && rotacion.indexOf(C.primeroDeServicio) > 0) {
    var k = rotacion.indexOf(C.primeroDeServicio);
    rotacion = rotacion.slice(k).concat(rotacion.slice(0, k));
  }
  var inicio = lunesDe(parseISO(C.fechaInicio));
  var cambios = {};
  (C.cambios || []).forEach(function (c) { cambios[toISO(lunesDe(parseISO(c.semana)))] = c; });
  var responsables = escalafon.slice(-2);

  function servicioDe(lunes) {
    var c = cambios[toISO(lunes)];
    if (c) return { nombre: c.servicio, cambio: c };
    var n = Math.round((lunes - inicio) / SEMANA);
    var i = ((n % rotacion.length) + rotacion.length) % rotacion.length;
    return { nombre: rotacion[i], cambio: null };
  }
  function semana(lunes) {
    var s = servicioDe(lunes), r = servicioDe(lunes + SEMANA);
    return { lunes: lunes, servicio: s.nombre, reserva: r.nombre, cambio: s.cambio, cambioReserva: r.cambio };
  }

  // --- Utilidades DOM ---
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (x) { if (x) e.appendChild(typeof x === "string" ? document.createTextNode(x) : x); });
    return e;
  }
  function $(id) { return document.getElementById(id); }
  function iniciales(n) { return n.split(/\s+/).filter(function (w) { return /^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]/.test(w) && !/\.$/.test(w); }).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase(); }

  var filtro = "";

  // --- Render ---
  function renderHoy() {
    var hoy = hoyUTC(), w = semana(lunesDe(hoy));
    $("semana-actual").textContent = "Semana " + numSemanaISO(w.lunes) + " · " + rango(w.lunes);
    $("hoy-servicio").textContent = w.servicio;
    $("hoy-reserva").textContent = w.reserva;
    $("hoy-servicio-av").textContent = iniciales(w.servicio);
    $("hoy-reserva-av").textContent = iniciales(w.reserva);
    var quedan = Math.round((w.lunes + 7 * DIA - hoy) / DIA);
    $("hoy-relevo").textContent = quedan === 1 ? "El relevo es mañana (lunes)." : "Relevo el lunes " + fmt(w.lunes + SEMANA) + " (faltan " + quedan + " días).";
    $("hoy-cambio").textContent = w.cambio ? "Cambio aplicado esta semana" + (w.cambio.motivo ? ": " + w.cambio.motivo : "") : "";
    $("responsables").textContent = responsables.join(" y ");
  }

  function renderCuadrante() {
    var tb = $("tabla-cuadrante"); tb.innerHTML = "";
    var actual = lunesDe(hoyUTC());
    var desde = actual - 2 * SEMANA, n = +$("num-semanas").value;
    for (var i = 0; i < n + 2; i++) {
      var w = semana(desde + i * SEMANA);
      var tr = el("tr", { class: (w.lunes === actual ? "actual " : "") + (w.lunes < actual ? "pasada" : "") });
      var marca = function (nombre) { return filtro && nombre === filtro ? el("mark", { text: nombre }) : document.createTextNode(nombre); };
      tr.appendChild(el("td", {}, [el("span", { class: "sem", text: "S" + numSemanaISO(w.lunes) }), " " + rango(w.lunes)]));
      var tdS = el("td", {}, [marca(w.servicio)]);
      if (w.cambio) tdS.appendChild(el("span", { class: "tag", title: w.cambio.motivo || "Cambio", text: "cambio" }));
      tr.appendChild(tdS);
      tr.appendChild(el("td", { class: "res" }, [marca(w.reserva)]));
      if (filtro && w.servicio !== filtro && w.reserva !== filtro) tr.classList.add("tenue");
      tb.appendChild(tr);
    }
  }

  function renderEscalafon() {
    var ol = $("lista-escalafon"); ol.innerHTML = "";
    escalafon.forEach(function (n, i) {
      var esResp = i >= escalafon.length - 2;
      var li = el("li", { class: esResp ? "resp" : "" }, [
        el("span", { class: "pos", text: String(i + 1) }),
        el("span", { class: "nom", text: n }),
        esResp ? el("span", { class: "tag tag-resp", text: "nombramiento" }) : null
      ]);
      ol.appendChild(li);
    });
  }

  function renderPersona() {
    var box = $("persona-info"); box.innerHTML = "";
    if (!filtro) { box.hidden = true; return; }
    box.hidden = false;
    var lun = lunesDe(hoyUTC()), prox = [], reservas = [];
    for (var i = 0; i < 104 && prox.length < 3; i++) {
      var w = semana(lun + i * SEMANA);
      if (w.servicio === filtro) prox.push(w);
    }
    var txt = prox.length ? prox.map(function (w) { return rango(w.lunes); }) : ["sin servicios en los próximos 2 años"];
    box.appendChild(el("p", {}, [el("strong", { text: filtro }), " · próximos servicios: " + txt.join(" · ")]));
    if (prox.length) box.appendChild(el("p", { class: "nota", text: "De reserva la semana anterior a cada servicio (" + rango(prox[0].lunes - SEMANA) + ")." }));
    if (responsables.indexOf(filtro) >= 0) box.appendChild(el("p", { class: "nota", text: "Es uno de los dos responsables del nombramiento." }));
  }

  function rellenarSelector() {
    var s = $("selector-persona");
    escalafon.forEach(function (n) { s.appendChild(el("option", { value: n, text: n })); });
    s.addEventListener("change", function () {
      filtro = s.value;
      try { localStorage.setItem("sc2n-persona", filtro); } catch (e) {}
      renderCuadrante(); renderPersona();
    });
    try { var g = localStorage.getItem("sc2n-persona"); if (g && escalafon.indexOf(g) >= 0) { s.value = g; filtro = g; } } catch (e) {}
  }

  // --- Exportar calendario (.ics) ---
  function exportarICS() {
    var lun = lunesDe(hoyUTC()), L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + C.unidad + "//Cuadrante//ES", "CALSCALE:GREGORIAN"];
    var stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    for (var i = 0; i < 52; i++) {
      var w = semana(lun + i * SEMANA);
      if (filtro && w.servicio !== filtro && w.reserva !== filtro) continue;
      var d = function (t) { return toISO(t).replace(/-/g, ""); };
      var titulo = filtro ? (w.servicio === filtro ? "Servicio " + C.unidad : "Reserva " + C.unidad) : "Servicio " + C.unidad + ": " + w.servicio;
      L.push("BEGIN:VEVENT", "UID:" + d(w.lunes) + "-" + (filtro || "todos").replace(/\W/g, "") + "@sc2n", "DTSTAMP:" + stamp,
        "DTSTART;VALUE=DATE:" + d(w.lunes), "DTEND;VALUE=DATE:" + d(w.lunes + SEMANA),
        "SUMMARY:" + titulo, "DESCRIPTION:Servicio: " + w.servicio + "\\nReserva: " + w.reserva, "END:VEVENT");
    }
    L.push("END:VCALENDAR");
    var a = el("a", { href: URL.createObjectURL(new Blob([L.join("\r\n")], { type: "text/calendar" })), download: "cuadrante-sc2n" + (filtro ? "-" + filtro.replace(/\s+/g, "_") : "") + ".ics" });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // --- Arranque ---
  document.title = "Servicio " + C.unidad;
  $("titulo").textContent = "Servicio " + C.unidad;
  $("ciclo").textContent = "Rotación por escalafón, ciclo de " + rotacion.length + " semanas (referencia: " + rotacion[0] + " entra el " + fmtLargo(inicio) + "). Servicio de lunes a domingo; la reserva es quien entra de servicio la semana siguiente.";
  rellenarSelector();
  $("num-semanas").addEventListener("change", renderCuadrante);
  $("btn-ics").addEventListener("click", exportarICS);
  $("btn-imprimir").addEventListener("click", function () { window.print(); });
  renderHoy(); renderEscalafon(); renderCuadrante(); renderPersona();
  window.SC2N = { semana: semana, lunesDe: lunesDe, parseISO: parseISO, toISO: toISO };
};
