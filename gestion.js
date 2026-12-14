// Gestión del cuadrante: permutas, sustituciones, ausencias y publicación en GitHub.
(function () {
  "use strict";
  var LS_TOKEN = "sc2n-gh-token";
  var U, pendientes = [], nuevaContrasena = null;
  function $(id) { return document.getElementById(id); }
  function D() { return window.SC2N.datos(); }
  function M() { return window.SC2N.modelo(); }

  function repo() {
    var h = location.hostname, p = location.pathname.split("/").filter(Boolean);
    if (/\.github\.io$/.test(h) && p.length) return { owner: h.split(".")[0], repo: p[0] };
    return { owner: "anavhoy88", repo: "cuadrante-sc2n-web" };
  }
  function token() { try { return localStorage.getItem(LS_TOKEN) || ""; } catch (e) { return ""; } }

  // --- Utilidades de formulario ---
  function opciones(sel, items, vacio) {
    sel.innerHTML = "";
    if (vacio) sel.appendChild(U.el("option", { value: "", text: vacio }));
    items.forEach(function (it) { sel.appendChild(U.el("option", { value: it.v, text: it.t })); });
  }
  function personas(sel, vacio) { opciones(sel, M().escalafon.map(function (n) { return { v: n, t: n }; }), vacio); }
  function semanasFuturas(n) {
    var l = U.lunesDe(U.hoyUTC()), out = [];
    for (var i = 0; i < n; i++) { var w = M().semana(l + i * U.SEMANA); out.push({ v: w.iso, t: "S" + U.numSemanaISO(w.lunes) + " · " + U.rango(w.lunes) + " · " + w.servicio }); }
    return out;
  }
  function semanasDe(persona) {
    return M().serviciosDe(persona, U.lunesDe(U.hoyUTC()), 8).map(function (w) { return { v: w.iso, t: "S" + U.numSemanaISO(w.lunes) + " · " + U.rango(w.lunes) }; });
  }
  function msg(id, texto, ok) { var e = $(id); e.textContent = texto; e.className = "nota " + (ok ? "ok" : "aviso"); }
  function hoyISO() { return U.toISO(U.hoyUTC()); }

  function ponCambio(semana, servicio, tipo, motivo) {
    var d = D();
    d.cambios = d.cambios.filter(function (c) { return U.toISO(U.lunesDe(U.parseISO(c.semana))) !== semana; });
    d.cambios.push({ semana: semana, servicio: servicio, tipo: tipo, motivo: motivo || "", registrado: hoyISO() });
    d.cambios.sort(function (a, b) { return a.semana < b.semana ? -1 : 1; });
  }
  function anotar(texto) { pendientes.push(texto); window.SC2N.refrescar(); pintarBanner(); pintarRegistro(); rellenarFormularios(); }

  // --- Permuta ---
  function prepararPermuta() {
    personas($("pm-a"), "Elige compañero"); personas($("pm-b"), "Elige compañero");
    opciones($("pm-sa"), [], "—"); opciones($("pm-sb"), [], "—");
  }
  function hacerPermuta() {
    var a = $("pm-a").value, b = $("pm-b").value, sa = $("pm-sa").value, sb = $("pm-sb").value, mot = $("pm-motivo").value.trim();
    if (!a || !b || !sa || !sb) return msg("pm-msg", "Rellena los dos compañeros y sus semanas.");
    if (a === b) return msg("pm-msg", "Tienen que ser dos personas distintas.");
    var txt = mot || ("Permuta " + a + " ↔ " + b);
    ponCambio(sa, b, "permuta", txt); ponCambio(sb, a, "permuta", txt);
    $("pm-motivo").value = "";
    anotar("Permuta: " + a + " (" + U.fmt(U.parseISO(sa)) + ") ↔ " + b + " (" + U.fmt(U.parseISO(sb)) + ")");
    msg("pm-msg", "Permuta aplicada. Recuerda publicar.", true);
  }

  // --- Sustitución ---
  function hacerSustitucion() {
    var s = $("su-semana").value, p = $("su-persona").value, mot = $("su-motivo").value.trim();
    if (!s || !p) return msg("su-msg", "Elige semana y quién hace el servicio.");
    ponCambio(s, p, "sustitucion", mot);
    $("su-motivo").value = "";
    anotar("Sustitución: semana del " + U.fmt(U.parseISO(s)) + " la hace " + p);
    msg("su-msg", "Cambio aplicado. Recuerda publicar.", true);
  }

  // --- Ausencia ---
  function hacerAusencia() {
    var p = $("au-persona").value, t = $("au-tipo").value, d = $("au-desde").value, h = $("au-hasta").value, n = $("au-nota").value.trim();
    if (!p || !d || !h) return msg("au-msg", "Rellena persona y fechas.");
    if (h < d) return msg("au-msg", "La fecha final es anterior a la inicial.");
    D().ausencias.push({ persona: p, tipo: t, desde: d, hasta: h, nota: n, registrado: hoyISO() });
    D().ausencias.sort(function (a, b) { return a.desde < b.desde ? -1 : 1; });
    $("au-nota").value = "";
    anotar("Ausencia: " + p + ", " + t.toLowerCase() + " del " + U.fmt(U.parseISO(d)) + " al " + U.fmt(U.parseISO(h)));
    var conf = M().conflictos(U.lunesDe(U.parseISO(d)), Math.ceil((U.parseISO(h) - U.lunesDe(U.parseISO(d)) + U.DIA) / U.SEMANA))
      .filter(function (w) { return w.servicio === p || w.reserva === p; });
    msg("au-msg", conf.length ? "Ausencia registrada. Ojo: coincide con su servicio o reserva (" + conf.map(function (w) { return U.rango(w.lunes); }).join(", ") + "). Resuélvelo con una permuta o sustitución." : "Ausencia registrada. No coincide con ningún servicio suyo.", !conf.length);
  }

  // --- Registro ---
  function pintarRegistro() {
    var d = D(), hoy = U.lunesDe(U.hoyUTC()) - 4 * U.SEMANA;
    var lc = $("rg-cambios"); lc.innerHTML = "";
    d.cambios.forEach(function (c, i) {
      if (U.parseISO(c.semana) < hoy) return;
      lc.appendChild(U.el("li", {}, [
        U.el("span", {}, [U.el("strong", { text: U.rango(U.lunesDe(U.parseISO(c.semana))) }), " · " + c.servicio + (c.motivo ? " · " + c.motivo : "")]),
        boton("Quitar", function () { d.cambios.splice(i, 1); anotar("Quitado cambio de la semana del " + U.fmt(U.parseISO(c.semana))); })
      ]));
    });
    if (!lc.children.length) lc.appendChild(U.el("li", { class: "vacio", text: "No hay cambios." }));
    var la = $("rg-ausencias"); la.innerHTML = "";
    d.ausencias.forEach(function (a, i) {
      if (U.parseISO(a.hasta) < hoy) return;
      la.appendChild(U.el("li", {}, [
        U.el("span", {}, [U.el("strong", { text: a.persona }), " · " + a.tipo + " · " + U.fmt(U.parseISO(a.desde)) + " – " + U.fmt(U.parseISO(a.hasta)) + (a.nota ? " · " + a.nota : "")]),
        boton("Quitar", function () { d.ausencias.splice(i, 1); anotar("Quitada ausencia de " + a.persona); })
      ]));
    });
    if (!la.children.length) la.appendChild(U.el("li", { class: "vacio", text: "No hay ausencias." }));
  }
  function boton(t, fn) { var b = U.el("button", { type: "button", class: "sec mini", text: t }); b.addEventListener("click", fn); return b; }

  // --- Publicación ---
  function pintarBanner() {
    var b = $("pendientes");
    b.hidden = !pendientes.length;
    $("pendientes-texto").textContent = pendientes.length === 1 ? "1 cambio sin publicar" : pendientes.length + " cambios sin publicar";
    $("pendientes-lista").innerHTML = "";
    pendientes.forEach(function (p) { $("pendientes-lista").appendChild(U.el("li", { text: p })); });
  }
  async function publicar() {
    var t = token(), r = repo(), btn = $("btn-publicar");
    if (!t) { abrir("ajustes"); msg("aj-msg", "Para publicar hace falta la llave de GitHub. Pégala aquí y guárdala."); return; }
    btn.disabled = true; btn.textContent = "Publicando…";
    try {
      var url = "https://api.github.com/repos/" + r.owner + "/" + r.repo + "/contents/datos.enc.json";
      var h = { Authorization: "Bearer " + t, Accept: "application/vnd.github+json" };
      var g = await fetch(url + "?ref=main", { headers: h, cache: "no-store" });
      if (g.status === 401 || g.status === 403) throw new Error("La llave de GitHub no es válida o no tiene permiso de escritura.");
      if (!g.ok) throw new Error("GitHub respondió " + g.status + ".");
      var actual = await g.json();
      var remoto = JSON.parse(atob(actual.content.replace(/\n/g, "")));
      if (remoto.iv !== window.SC2N_BASE_IV) throw new Error("Otro gestor ha publicado cambios mientras tanto. Recarga la página y vuelve a hacer los tuyos.");
      var res = await window.SC2N_AUTH.cifrar(D(), nuevaContrasena);
      var cuerpo = JSON.stringify(res.paquete, null, 2) + "\n";
      var resumen = pendientes.length === 1 ? pendientes[0] : pendientes.length + " cambios: " + pendientes.join("; ");
      var p = await fetch(url, { method: "PUT", headers: h, body: JSON.stringify({ message: "Cuadrante: " + resumen.slice(0, 300), content: btoa(cuerpo), sha: actual.sha, branch: "main" }) });
      if (!p.ok) throw new Error("No se pudo guardar (" + p.status + ").");
      await window.SC2N_AUTH.confirmar(res.paquete, res.clave);
      window.SC2N_BASE_IV = res.paquete.iv;
      var cambioClave = !!nuevaContrasena;
      pendientes = []; nuevaContrasena = null; pintarBanner();
      alertaOk("Publicado. Todos lo verán en uno o dos minutos." + (cambioClave ? " La contraseña nueva ya está activa: compártela con el equipo." : ""));
    } catch (e) {
      alertaError(e.message);
    } finally { btn.disabled = false; btn.textContent = "Publicar"; }
  }
  function alertaOk(t) { var e = $("pendientes-msg"); e.textContent = t; e.className = "ok"; $("pendientes").hidden = false; setTimeout(function () { if (!pendientes.length) $("pendientes").hidden = true; e.textContent = ""; }, 6000); }
  function alertaError(t) { var e = $("pendientes-msg"); e.textContent = t; e.className = "aviso"; }

  async function descargar() {
    var res = await window.SC2N_AUTH.cifrar(D(), nuevaContrasena);
    var a = U.el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(res.paquete, null, 2) + "\n"], { type: "application/json" })), download: "datos.enc.json" });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // --- Ajustes ---
  function guardarToken() {
    var v = $("aj-token").value.trim();
    try { if (v) localStorage.setItem(LS_TOKEN, v); else localStorage.removeItem(LS_TOKEN); } catch (e) {}
    $("aj-token").value = ""; pintarAjustes();
    msg("aj-msg", v ? "Llave guardada en este dispositivo." : "Llave borrada de este dispositivo.", true);
  }
  function cambiarContrasena() {
    var a = $("aj-clave").value, b = $("aj-clave2").value;
    if (a.length < 8) return msg("aj-msg", "La contraseña debe tener al menos 8 caracteres.");
    if (a !== b) return msg("aj-msg", "Las contraseñas no coinciden.");
    nuevaContrasena = a; $("aj-clave").value = ""; $("aj-clave2").value = "";
    pendientes.push("Cambio de contraseña"); pintarBanner();
    msg("aj-msg", "La contraseña nueva se aplicará al publicar.", true);
  }
  function aplicarJSON() {
    var d;
    try { d = JSON.parse($("aj-json").value); } catch (e) { return msg("aj-msg", "El texto no es JSON válido: " + e.message); }
    if (!Array.isArray(d.escalafon) || !d.escalafon.length || !d.fechaInicio) return msg("aj-msg", "Faltan 'escalafon' o 'fechaInicio'.");
    var actual = D(); Object.keys(actual).forEach(function (k) { delete actual[k]; }); Object.assign(actual, d);
    actual.cambios = actual.cambios || []; actual.ausencias = actual.ausencias || [];
    anotar("Edición avanzada de datos");
    msg("aj-msg", "Datos aplicados. Recuerda publicar.", true);
  }
  function pintarAjustes() {
    var r = repo();
    $("aj-repo").textContent = r.owner + "/" + r.repo;
    $("aj-token-estado").textContent = token() ? "Hay una llave guardada en este dispositivo." : "No hay llave guardada en este dispositivo.";
    $("aj-json").value = JSON.stringify(D(), null, 2);
  }

  // --- Ventana y pestañas ---
  function rellenarFormularios() {
    prepararPermutaSiVacio();
    opciones($("su-semana"), semanasFuturas(26)); personas($("su-persona"));
    personas($("au-persona"));
  }
  var permutaLista = false;
  function prepararPermutaSiVacio() { if (!permutaLista) { prepararPermuta(); permutaLista = true; } else { refrescarSemanasPermuta(); } }
  function refrescarSemanasPermuta() {
    ["a", "b"].forEach(function (x) { var p = $("pm-" + x).value; opciones($("pm-s" + x), p ? semanasDe(p) : [], p ? null : "—"); });
  }
  function abrir(pestana) {
    $("gestion").hidden = false;
    rellenarFormularios(); pintarRegistro(); pintarAjustes();
    pestanaActiva(pestana || "permuta");
  }
  function pestanaActiva(n) {
    document.querySelectorAll(".pestanas button").forEach(function (b) { b.classList.toggle("activa", b.dataset.p === n); });
    document.querySelectorAll(".pestana").forEach(function (s) { s.hidden = s.id !== "p-" + n; });
  }

  document.addEventListener("DOMContentLoaded", function () {
    U = window.SC2N.util;
    $("btn-gestion").addEventListener("click", function () { abrir(); });
    $("btn-gestion-cerrar").addEventListener("click", function () { $("gestion").hidden = true; });
    $("gestion").addEventListener("click", function (e) { if (e.target === this) this.hidden = true; });
    document.querySelectorAll(".pestanas button").forEach(function (b) { b.addEventListener("click", function () { pestanaActiva(b.dataset.p); }); });
    $("pm-a").addEventListener("change", refrescarSemanasPermuta);
    $("pm-b").addEventListener("change", refrescarSemanasPermuta);
    $("btn-pm").addEventListener("click", hacerPermuta);
    $("btn-su").addEventListener("click", hacerSustitucion);
    $("btn-au").addEventListener("click", hacerAusencia);
    $("btn-aj-token").addEventListener("click", guardarToken);
    $("btn-aj-clave").addEventListener("click", cambiarContrasena);
    $("btn-aj-json").addEventListener("click", aplicarJSON);
    $("btn-aj-descargar").addEventListener("click", descargar);
    $("btn-publicar").addEventListener("click", publicar);
    $("btn-descartar").addEventListener("click", function () { pendientes = []; location.reload(); });
    $("au-desde").addEventListener("change", function () { if (!$("au-hasta").value || $("au-hasta").value < this.value) $("au-hasta").value = this.value; });
    window.addEventListener("beforeunload", function (e) { if (pendientes.length) { e.preventDefault(); e.returnValue = ""; } });
  });
})();
