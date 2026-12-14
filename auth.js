// Acceso con contraseña: descarga datos.enc.json, lo descifra en el navegador y arranca la app.
(function () {
  "use strict";
  var K = window.SC2N_CRIPTO, LS = "sc2n-clave";
  var paquete = null, clave = null;
  function $(id) { return document.getElementById(id); }

  function arrancar(d, k) {
    clave = k;
    $("acceso").hidden = true; $("app").hidden = false;
    window.SC2N.iniciar(d);
  }
  async function probarGuardada() {
    var g = null;
    try { g = localStorage.getItem(LS); } catch (e) {}
    if (!g) return false;
    try { var k = await K.importarClave(g); arrancar(await K.descifrar(paquete, k), k); return true; }
    catch (e) { try { localStorage.removeItem(LS); } catch (x) {} return false; }
  }
  async function entrar(ev) {
    ev.preventDefault();
    var btn = $("btn-entrar"); btn.disabled = true; $("acceso-error").textContent = ""; btn.textContent = "Comprobando…";
    try {
      var k = await K.claveDesdeContrasena(paquete, $("contrasena").value);
      var d = await K.descifrar(paquete, k);
      if ($("recordar").checked) { try { localStorage.setItem(LS, await K.exportarClave(k)); } catch (e) {} }
      arrancar(d, k);
    } catch (e) {
      $("acceso-error").textContent = "Contraseña incorrecta."; $("contrasena").select();
    } finally { btn.disabled = false; btn.textContent = "Entrar"; }
  }

  // API para el módulo de gestión
  window.SC2N_AUTH = {
    // Cifra los datos con la clave actual (o con una contraseña nueva si se indica).
    cifrar: async function (datos, nuevaContrasena) {
      if (nuevaContrasena) {
        var p = await K.cifrar(datos, nuevaContrasena);
        return { paquete: p, clave: await K.claveDesdeContrasena(p, nuevaContrasena) };
      }
      return { paquete: await K.cifrarConClave(datos, clave, paquete), clave: clave };
    },
    // Tras publicar, el paquete y la clave publicados pasan a ser los actuales.
    confirmar: async function (p, k) {
      paquete = p; clave = k;
      try { if (localStorage.getItem(LS)) localStorage.setItem(LS, await K.exportarClave(k)); } catch (e) {}
    },
    salir: function () { try { localStorage.removeItem(LS); } catch (e) {} location.reload(); }
  };

  document.addEventListener("DOMContentLoaded", async function () {
    $("form-acceso").addEventListener("submit", entrar);
    $("btn-salir").addEventListener("click", window.SC2N_AUTH.salir);
    try { paquete = await (await fetch("datos.enc.json", { cache: "no-store" })).json(); window.SC2N_BASE_IV = paquete.iv; }
    catch (e) { $("acceso").hidden = false; $("acceso-error").textContent = "No se pudieron cargar los datos."; return; }
    if (!(await probarGuardada())) { $("acceso").hidden = false; $("contrasena").focus(); }
  });
})();
