import { readFileSync } from 'node:fs';
import { circuitoDesdeJson } from '../js/circuito.js';
import { leerAtlas, VistaEntorno } from '../js/entorno.js';
const regiones = leerAtlas(readFileSync(new URL('../sprites/entorno.atlas', import.meta.url), 'utf8'));
console.log('regiones', Object.keys(regiones).length);
for (const a of process.argv.slice(2)) {
  const c = circuitoDesdeJson(JSON.parse(readFileSync(new URL(`../circuitos/${a}.json`, import.meta.url))));
  const t = Date.now();
  const v = new VistaEntorno(c, { regiones });
  console.log(a, 'callejero', c.geometria.callejero, 'piezas', v.zonas.reduce((s, z) => s + z.length, 0), 'calles', v.calles.length, Date.now() - t, 'ms');
}
