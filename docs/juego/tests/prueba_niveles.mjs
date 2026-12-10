// Mide la mejor vuelta de cada nivel de bot solo en el circuito (equivalente a PruebaBots del juego de escritorio).
import { readFileSync } from 'node:fs';
import { circuitoDesdeJson } from '../js/circuito.js';
import { Carrera, EstadoCarrera } from '../js/carrera.js';
import { RecorridoBot, PilotoBot } from '../js/bots.js';
import { EntradaAuto } from '../js/auto.js';
import { NIVELES_BOT } from '../js/catalogo.js';

const archivo = process.argv[2] || 'monza';
const circuito = circuitoDesdeJson(JSON.parse(readFileSync(new URL(`../circuitos/${archivo}.json`, import.meta.url))));
for (const nivel of NIVELES_BOT) {
  const carrera = new Carrera(circuito, 3, true);
  const p = carrera.agregarAuto(0, 'B');
  const piloto = new PilotoBot(new RecorridoBot(circuito, nivel), nivel, 1);
  const e = new Map([[0, new EntradaAuto()]]);
  let t = 0;
  while (carrera.estado !== EstadoCarrera.TERMINADA && t < 60 * 600) {
    piloto.decidir(p, carrera.participantes.values(), e.get(0), 1 / 60);
    carrera.actualizar(e, 1 / 60);
    t++;
  }
  console.log(archivo, nivel.nombre, 'mejor vuelta', p.mejorVuelta.toFixed(2));
}
