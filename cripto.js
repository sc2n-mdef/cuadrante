// Cifrado de los datos del cuadrante: PBKDF2-SHA256 + AES-256-GCM (WebCrypto).
// Funciona igual en el navegador y en Node 18+.
(function (raiz) {
  var ITER = 310000;
  var enc = new TextEncoder(), dec = new TextDecoder();
  var cr = (typeof crypto !== "undefined" ? crypto : require("crypto").webcrypto);
  function b64(buf) { var s = "", b = new Uint8Array(buf); for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  async function derivar(clave, salt, iter) {
    var base = await cr.subtle.importKey("raw", enc.encode(clave), "PBKDF2", false, ["deriveKey"]);
    return cr.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, base,
      { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  }
  async function cifrar(objeto, clave) {
    var salt = cr.getRandomValues(new Uint8Array(16)), iv = cr.getRandomValues(new Uint8Array(12));
    var k = await derivar(clave, salt, ITER);
    var ct = await cr.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, enc.encode(JSON.stringify(objeto)));
    return { v: 1, alg: "PBKDF2-SHA256/AES-256-GCM", iter: ITER, salt: b64(salt), iv: b64(iv), datos: b64(ct) };
  }
  // Vuelve a cifrar con una clave ya derivada (misma sal), con IV nuevo.
  async function cifrarConClave(objeto, k, paqueteBase) {
    var iv = cr.getRandomValues(new Uint8Array(12));
    var ct = await cr.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, enc.encode(JSON.stringify(objeto)));
    return { v: 1, alg: "PBKDF2-SHA256/AES-256-GCM", iter: paqueteBase.iter, salt: paqueteBase.salt, iv: b64(iv), datos: b64(ct) };
  }
  async function claveDesdeContrasena(paquete, clave) { return derivar(clave, unb64(paquete.salt), paquete.iter); }
  async function exportarClave(k) { return b64(await cr.subtle.exportKey("raw", k)); }
  async function importarClave(s) { return cr.subtle.importKey("raw", unb64(s), "AES-GCM", true, ["encrypt", "decrypt"]); }
  async function descifrar(paquete, k) {
    var pt = await cr.subtle.decrypt({ name: "AES-GCM", iv: unb64(paquete.iv) }, k, unb64(paquete.datos));
    return JSON.parse(dec.decode(pt));
  }
  var api = { cifrar: cifrar, cifrarConClave: cifrarConClave, descifrar: descifrar, claveDesdeContrasena: claveDesdeContrasena, exportarClave: exportarClave, importarClave: importarClave };
  if (typeof module !== "undefined") module.exports = api; else raiz.SC2N_CRIPTO = api;
})(this);
