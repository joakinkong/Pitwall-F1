// Prueba rápida en Node: un bot DIFÍCIL da 1 vuelta en Monza y se imprime el tiempo.
import { readFileSync } from 'node:fs';
import { circuitoDesdeJson } from '../js/circuito.js';
import { Carrera, EstadoCarrera } from '../js/carrera.js';
import { RecorridoBot, PilotoBot } from '../js/bots.js';
import { EntradaAuto } from '../js/auto.js';
import { DIFICIL } from '../js/catalogo.js';

const archivo = process.argv[2] || 'monza';
const json = JSON.parse(readFileSync(new URL(`../circuitos/${archivo}.json`, import.meta.url)));
const t0 = Date.now();
const circuito = circuitoDesdeJson(json);
const carrera = new Carrera(circuito, 1);
const recorrido = new RecorridoBot(circuito, DIFICIL);
const ids = [0, 1, 2];
const pilotos = new Map();
for (const id of ids) {
  carrera.agregarAuto(id, 'BOT' + id);
  pilotos.set(id, new PilotoBot(recorrido, DIFICIL, id + 1));
}
console.log('carga ms', Date.now() - t0);
const entradas = new Map(ids.map((id) => [id, new EntradaAuto()]));
let ticks = 0;
while (carrera.estado !== EstadoCarrera.TERMINADA && ticks < 60 * 400) {
  for (const id of ids) pilotos.get(id).decidir(carrera.participantes.get(id), carrera.participantes.values(), entradas.get(id), 1 / 60);
  carrera.actualizar(entradas, 1 / 60);
  ticks++;
}
console.log(archivo, 'ticks', ticks, carrera.resultados().map((r) => `${r.nombre} ${r.tiempoTotal.toFixed(2)}`).join(' | '));
