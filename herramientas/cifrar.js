// Uso: node herramientas/cifrar.js datos.json "contraseña" > datos.enc.json
// datos.json contiene los datos en claro. NO lo subas nunca al repositorio.
const fs = require("fs");
const C = require("../cripto.js");
const [, , fichero, clave] = process.argv;
if (!fichero || !clave) { console.error('Uso: node herramientas/cifrar.js datos.json "contraseña"'); process.exit(1); }
C.cifrar(JSON.parse(fs.readFileSync(fichero, "utf8")), clave).then(p => process.stdout.write(JSON.stringify(p, null, 2) + "\n"));
