// Calendario y puntos del torneo. Port de Torneo.
import { Config } from './config.js';

export function puntosPorPosicion(posicion, autos) {
  if (autos <= Config.MAX_AUTOS_TABLA_INVERSA) return Config.PUNTOS_DESDE_EL_ULTIMO[autos - posicion];
  return posicion <= Config.PUNTOS_F1.length ? Config.PUNTOS_F1[posicion - 1] : 0;
}

export class Torneo {
  constructor(calendario) {
    if (!calendario.length) throw new Error('Un torneo necesita al menos una carrera');
    this.calendario = [...calendario];
    this.filas = new Map();
    this.indice = 0;
  }

  inscribir(id, nombre) {
    if (!this.filas.has(id)) {
      this.filas.set(id, { id, nombre, puntos: 0, puntosCarrera: 0, llegadas: new Array(Config.MAX_JUGADORES).fill(0) });
    }
  }

  sumarCarrera(resultados, abandonaron) {
    for (const f of this.filas.values()) f.puntosCarrera = 0;
    for (const r of resultados) {
      const f = this.filas.get(r.id);
      if (!f || abandonaron.has(r.id)) continue;
      f.puntosCarrera = puntosPorPosicion(r.posicion, resultados.length);
      f.puntos += f.puntosCarrera;
      f.llegadas[r.posicion - 1]++;
    }
  }

  /** Orden por puntos y, a igualdad, por cantidad de primeros, segundos, etc. */
  tabla() {
    const orden = [...this.filas.values()].sort((a, b) => {
      if (a.puntos !== b.puntos) return b.puntos - a.puntos;
      for (let i = 0; i < a.llegadas.length; i++) if (a.llegadas[i] !== b.llegadas[i]) return b.llegadas[i] - a.llegadas[i];
      return 0;
    });
    return orden.map((f) => ({ id: f.id, nombre: f.nombre, puntos: f.puntos, puntosCarrera: f.puntosCarrera, victorias: f.llegadas[0] }));
  }

  circuitoActual() { return this.calendario[this.indice]; }
  numeroCarrera() { return this.indice + 1; }
  totalCarreras() { return this.calendario.length; }
  hayMasCarreras() { return this.indice + 1 < this.calendario.length; }
  circuitoSiguiente() { return this.hayMasCarreras() ? this.calendario[this.indice + 1] : -1; }
  pasarALaSiguiente() { if (this.hayMasCarreras()) this.indice++; }
}
