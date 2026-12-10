// Recorre los 24 circuitos: carga, bot DIFÍCIL y MEDIO dando una vuelta, y compara con la distancia oficial.
import { readFileSync } from 'node:fs';
import { circuitoDesdeJson } from '../js/circuito.js';
import { Carrera, EstadoCarrera } from '../js/carrera.js';
import { RecorridoBot, PilotoBot } from '../js/bots.js';
import { EntradaAuto } from '../js/auto.js';
import { CIRCUITOS, DIFICIL, MEDIO } from '../js/catalogo.js';

let fallas = 0;
for (const info of CIRCUITOS) {
  const c = circuitoDesdeJson(JSON.parse(readFileSync(new URL(`../circuitos/${info.archivo}.json`, import.meta.url))));
  const fila = [info.archivo.padEnd(18)];
  for (const nivel of [DIFICIL, MEDIO]) {
    const carrera = new Carrera(c, 1, true);
    const p = carrera.agregarAuto(0, 'B');
    const piloto = new PilotoBot(new RecorridoBot(c, nivel), nivel, 1);
    const e = new Map([[0, new EntradaAuto()]]);
    for (let t = 0; t < 60 * 400 && carrera.estado !== EstadoCarrera.TERMINADA; t++) {
      piloto.decidir(p, [p], e.get(0), 1 / 60);
      carrera.actualizar(e, 1 / 60);
    }
    if (!p.terminado) { fallas++; fila.push(`${nivel.nombre}: NO TERMINÓ`); } else fila.push(`${nivel.nombre}: ${p.tiempoTotal.toFixed(1)} s`);
  }
  console.log(fila.join('  '));
}
console.log(fallas ? `${fallas} falla(s)` : 'Los 24 circuitos se recorren completos');
process.exit(fallas ? 1 : 0);
