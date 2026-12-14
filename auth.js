// Acceso con contraseña: descarga datos.enc.json, lo descifra en el navegador y arranca la app.
(function () {
  "use strict";
  var K = window.SC2N_CRIPTO, LS = "sc2n-clave";
  var paquete = null, datos = null;
  function $(id) { return document.getElementById(id); }

  function arrancar(d) {
    datos = d;
    $("acceso").hidden = true;
    $("app").hidden = false;
    window.SC2N_iniciar(d);
  }

  async function probarGuardada() {
    var g = null;
    try { g = localStorage.getItem(LS); } catch (e) {}
    if (!g) return false;
    try { arrancar(await K.descifrar(paquete, await K.importarClave(g))); return true; }
    catch (e) { try { localStorage.removeItem(LS); } catch (x) {} return false; }
  }

  async function entrar(ev) {
    ev.preventDefault();
    var btn = $("btn-entrar"); btn.disabled = true; $("acceso-error").textContent = ""; btn.textContent = "Comprobando…";
    try {
      var k = await K.claveDesdeContrasena(paquete, $("contrasena").value);
      var d = await K.descifrar(paquete, k);
      if ($("recordar").checked) { try { localStorage.setItem(LS, await K.exportarClave(k)); } catch (e) {} }
      arrancar(d);
    } catch (e) {
      $("acceso-error").textContent = "Contraseña incorrecta.";
      $("contrasena").select();
    } finally { btn.disabled = false; btn.textContent = "Entrar"; }
  }

  function salir() { try { localStorage.removeItem(LS); } catch (e) {} location.reload(); }

  // --- Gestión de datos: genera un nuevo datos.enc.json para subir a GitHub ---
  function abrirGestion() {
    $("gestion-json").value = JSON.stringify(datos, null, 2);
    $("gestion-msg").textContent = "";
    $("gestion").hidden = false;
  }
  async function generar() {
    var msg = $("gestion-msg"), d, c1 = $("gestion-clave").value, c2 = $("gestion-clave2").value;
    try { d = JSON.parse($("gestion-json").value); } catch (e) { msg.textContent = "El texto no es JSON válido: " + e.message; return; }
    if (!Array.isArray(d.escalafon) || !d.escalafon.length || !d.fechaInicio) { msg.textContent = "Faltan 'escalafon' o 'fechaInicio'."; return; }
    if (c1.length < 8) { msg.textContent = "La contraseña debe tener al menos 8 caracteres (puede ser la misma de ahora)."; return; }
    if (c1 !== c2) { msg.textContent = "Las contraseñas no coinciden."; return; }
    msg.textContent = "Cifrando…";
    var p = await K.cifrar(d, c1);
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2) + "\n"], { type: "application/json" }));
    a.download = "datos.enc.json"; document.body.appendChild(a); a.click(); a.remove();
    msg.textContent = "Descargado datos.enc.json. Súbelo al repositorio en GitHub (Add file → Upload files) sustituyendo al actual; en un minuto estará publicado.";
  }

  document.addEventListener("DOMContentLoaded", async function () {
    $("form-acceso").addEventListener("submit", entrar);
    $("btn-salir").addEventListener("click", salir);
    $("btn-gestion").addEventListener("click", abrirGestion);
    $("btn-gestion-cerrar").addEventListener("click", function () { $("gestion").hidden = true; });
    $("btn-gestion-generar").addEventListener("click", generar);
    try {
      var r = await fetch("datos.enc.json", { cache: "no-store" });
      paquete = await r.json();
    } catch (e) { $("acceso-error").textContent = "No se pudieron cargar los datos."; return; }
    if (!(await probarGuardada())) { $("acceso").hidden = false; $("contrasena").focus(); }
  });
})();
