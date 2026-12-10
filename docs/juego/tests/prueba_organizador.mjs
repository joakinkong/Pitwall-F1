// Recorre sin ventana lo que hace el modo local: carrera, clasificación + grilla + carrera, torneo de 2 carreras y revancha.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { circuitoDesdeJson } from '../js/circuito.js';
import { OrganizadorPartida, Competidor, Fase, Suceso } from '../js/organizador.js';
import { FACIL, MEDIO, DIFICIL, CLASIFICACION, AL_AZAR } from '../js/catalogo.js';
import { azarConSemilla } from '../js/bots.js';

const proveedor = async (archivo) => circuitoDesdeJson(JSON.parse(readFileSync(new URL(`../circuitos/${archivo}.json`, import.meta.url))));
const nuevo = (azar = azarConSemilla(7)) => {
  const o = new OrganizadorPartida(proveedor, 22, azar);
  o.agregar(new Competidor(0, 'Joaquín', 0));
  o.sumarBot(DIFICIL, 6); o.sumarBot(MEDIO, 2); o.sumarBot(FACIL, 4);
  return o;
};
const correr = (o, hasta, max = 60 * 400) => {
  for (let i = 0; i < max; i++) { const s = o.avanzar(); if (s === hasta) return i; }
  throw new Error('no llegó a ' + hasta);
};

// 1. Carrera simple
let o = nuevo(); o.elegirVueltas(1);
await o.iniciar();
assert.equal(o.fase, Fase.CUENTA_REGRESIVA);
assert.equal(o.carrera.participantes.size, 4);
correr(o, Suceso.FIN_CARRERA);
assert.equal(o.fase, Fase.RESULTADOS);
console.log('carrera ok', o.carrera.resultados().map((r) => `${r.nombre} ${Number.isNaN(r.tiempoTotal) ? '-' : r.tiempoTotal.toFixed(1)}`).join(', '));

// 2. Clasificación -> grilla -> carrera; la persona (id 0) no corre: nadie la mueve
o = nuevo(); o.elegirVueltas(1); o.elegirModoGrilla(CLASIFICACION);
await o.iniciar();
assert.ok(o.enClasificacion);
correr(o, Suceso.FIN_CLASIFICACION);
assert.equal(o.fase, Fase.GRILLA);
correr(o, Suceso.CUENTA);
assert.ok(!o.enClasificacion);
assert.equal(o.fase, Fase.CUENTA_REGRESIVA);
correr(o, Suceso.FIN_CARRERA);
console.log('clasificación ok, largó', o.grillaDeLargada.join(','));

// 3. Torneo de 2 carreras, grilla al azar, revancha
o = nuevo(); o.elegirVueltas(1); o.elegirModoGrilla(AL_AZAR);
o.elegirCircuito(14); o.elegirModoTorneo(true); o.agregarCircuito(2);
assert.deepEqual(o.calendario, [14, 2]);
await o.iniciar();
correr(o, Suceso.FIN_CARRERA);
assert.ok(o.hayMasCarreras());
await o.siguienteCarrera();
assert.equal(o.archivoCircuitoEnCurso(), 'suzuka');
correr(o, Suceso.FIN_CARRERA);
assert.ok(!o.hayMasCarreras());
const tabla = o.torneo.tabla();
assert.equal(tabla.length, 4);
assert.equal(tabla.reduce((s, f) => s + f.puntos, 0), 2 * (1 + 2 + 4 + 6));
console.log('torneo ok', tabla.map((f) => `${f.nombre} ${f.puntos}`).join(', '));
o.volverAlLobby();
assert.equal(o.fase, Fase.LOBBY);
await o.iniciar();
assert.equal(o.fase, Fase.CUENTA_REGRESIVA);

// 4. Una persona que reemplaza a un bot larga antes que los bots; quitar libera el lugar en la grilla
o = nuevo();
const bot = o.ultimoBot(); o.quitar(bot.id);
o.agregar(new Competidor(bot.id, 'Otro', 20));
assert.deepEqual(o.enOrdenDeGrilla().map((c) => c.id).slice(0, 2), [0, bot.id]);
console.log('reglas ok');
