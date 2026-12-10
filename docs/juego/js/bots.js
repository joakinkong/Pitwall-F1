// Bots: trazada ideal, perfil de velocidades y piloto. Port de RecorridoBot y PilotoBot.
import { ParametrosAuto as P } from './config.js';
import { DIFICIL } from './catalogo.js';
import { seCruzan } from './circuito.js';

const RAD = Math.PI / 180;
const mod = (a, n) => ((a % n) + n) % n;

const MARGEN_BORDE = 12;
const ESCALAS = [64, 32, 16, 8, 4];
const ITERACIONES_POR_ESCALA = 400;
const VENTANA_CURVATURA = 5;
const RADIO_RECTA = 1e6;
const VELOCIDAD_MINIMA = 40;
const VUELTAS_DE_PERFIL = 2;

export class RecorridoBot {
  constructor(circuito, nivel) {
    const g = circuito.geometria;
    const n = (this.muestras = g.muestras);
    this.centroX = new Float64Array(n);
    this.centroY = new Float64Array(n);
    this.normalX = new Float64Array(n);
    this.normalY = new Float64Array(n);
    this.limite = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      this.centroX[i] = g.linea[2 * i];
      this.centroY[i] = g.linea[2 * i + 1];
      this.limite[i] = Math.max(0, g.anchos[i] / 2 - P.RADIO_COLISION - MARGEN_BORDE);
    }
    this.paso = Math.hypot(this.centroX[1] - this.centroX[0], this.centroY[1] - this.centroY[0]);
    this.calcularNormales();
    const corrimiento = this.trazadaIdeal();
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const lado = corrimiento[i] * nivel.usoDeTrazada;
      this.x[i] = this.centroX[i] + this.normalX[i] * lado;
      this.y[i] = this.centroY[i] + this.normalY[i] * lado;
    }
    this.velocidad = this.calcularVelocidades(nivel);
  }

  indice(i) { return mod(i, this.muestras); }

  calcularNormales() {
    for (let i = 0; i < this.muestras; i++) {
      const antes = this.indice(i - 2);
      const despues = this.indice(i + 2);
      const tx = this.centroX[despues] - this.centroX[antes];
      const ty = this.centroY[despues] - this.centroY[antes];
      const largo = Math.hypot(tx, ty);
      this.normalX[i] = largo > 0 ? -ty / largo : 0;
      this.normalY[i] = largo > 0 ? tx / largo : 0;
    }
  }

  trazadaIdeal() {
    const corrimiento = new Float64Array(this.muestras);
    for (const escala of ESCALAS) {
      for (let vuelta = 0; vuelta < ITERACIONES_POR_ESCALA; vuelta++) {
        for (let i = 0; i < this.muestras; i++) corrimiento[i] = this.lugarMenosDoblado(corrimiento, i, escala);
      }
    }
    return corrimiento;
  }

  lugarMenosDoblado(c, i, escala) {
    const a = this.indice(i - 2 * escala);
    const b = this.indice(i - escala);
    const cc = this.indice(i + escala);
    const d = this.indice(i + 2 * escala);
    const px = (k) => this.centroX[k] + this.normalX[k] * c[k];
    const py = (k) => this.centroY[k] + this.normalY[k] * c[k];
    const objetivoX = (-px(a) + 4 * px(b) + 4 * px(cc) - px(d)) / 6;
    const objetivoY = (-py(a) + 4 * py(b) + 4 * py(cc) - py(d)) / 6;
    const lado = (objetivoX - this.centroX[i]) * this.normalX[i] + (objetivoY - this.centroY[i]) * this.normalY[i];
    return Math.max(-this.limite[i], Math.min(this.limite[i], lado));
  }

  calcularVelocidades(nivel) {
    const n = this.muestras;
    const v = new Float64Array(n);
    const tope = P.VELOCIDAD_MAX * nivel.tope;
    for (let i = 0; i < n; i++) {
      const radio = this.radioEn(i);
      const porAgarre = Math.sqrt(nivel.margenAgarre * P.ACELERACION_LATERAL * radio);
      const porGiro = P.GIRO_MAX * RAD * radio;
      v[i] = Math.max(VELOCIDAD_MINIMA, Math.min(tope, Math.min(porAgarre, Math.max(porGiro, P.VELOCIDAD_GIRO_COMPLETO))));
    }
    const frenado = P.FRENADO * nivel.margenFreno;
    for (let vuelta = 0; vuelta < VUELTAS_DE_PERFIL; vuelta++) {
      for (let k = 0; k < n; k++) {
        const i = this.indice(k);
        const s = this.indice(k + 1);
        const aceleracion = P.ACELERACION * (1 - P.PERDIDA_ACELERACION * Math.min(1, v[i] / P.VELOCIDAD_MAX));
        v[s] = Math.min(v[s], Math.sqrt(v[i] * v[i] + 2 * aceleracion * this.paso));
      }
      for (let k = n - 1; k >= 0; k--) {
        const i = this.indice(k);
        const s = this.indice(k + 1);
        v[i] = Math.min(v[i], Math.sqrt(v[s] * v[s] + 2 * frenado * this.paso));
      }
    }
    return v;
  }

  radioEn(i) {
    const a = this.indice(i - VENTANA_CURVATURA);
    const c = this.indice(i + VENTANA_CURVATURA);
    const abX = this.x[i] - this.x[a];
    const abY = this.y[i] - this.y[a];
    const acX = this.x[c] - this.x[a];
    const acY = this.y[c] - this.y[a];
    const doble = Math.abs(abX * acY - abY * acX);
    if (doble < 1e-3) return RADIO_RECTA;
    const ab = Math.hypot(abX, abY);
    const bc = Math.hypot(this.x[c] - this.x[i], this.y[c] - this.y[i]);
    const ac = Math.hypot(acX, acY);
    return Math.min(RADIO_RECTA, ab * bc * ac / (2 * doble));
  }

  xCorrido(i, lado) { return this.centroX[i] + this.normalX[i] * Math.max(-this.limite[i], Math.min(this.limite[i], lado)); }
  yCorrido(i, lado) { return this.centroY[i] + this.normalY[i] * Math.max(-this.limite[i], Math.min(this.limite[i], lado)); }
  ladoDe(i, px, py) { return (px - this.centroX[i]) * this.normalX[i] + (py - this.centroY[i]) * this.normalY[i]; }
}

/** Generador pseudoaleatorio con semilla (mulberry32). No reproduce java.util.Random: el azar de los errores del bot es propio de la web. */
export function azarConSemilla(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIRA_MINIMA = 34;
const MIRA_POR_VELOCIDAD = 0.16;
const ANTICIPACION_VELOCIDAD = 0.05;
const GRADOS_SIN_CORREGIR = 2;
const TOLERANCIA_FRENO = 1.02;
const BUSQUEDA_ATRAS = 10;
const BUSQUEDA_ADELANTE = 40;
const DISTANCIA_PERDIDO = 260;
const VELOCIDAD_TRABADO = 15;
const SEGUNDOS_PARA_TRABADO = 1;
const SEGUNDOS_DE_REVERSA = 0.9;
const VENTANA_AUTOS_MINIMA = 50;
const VENTANA_AUTOS_POR_VELOCIDAD = 0.4;
const ANCHO_AUTO = 2 * P.RADIO_COLISION + 6;
const CORRIMIENTO_ESQUIVE = 40;
const DISTANCIA_PEGADO = 42;
const VARIACION_RITMO = 0.015;
const VARIACION_RITMO_DIFICIL = 0.002;

export class PilotoBot {
  constructor(recorrido, nivel, semilla) {
    this.recorrido = recorrido;
    this.nivel = nivel;
    this.azar = azarConSemilla(semilla);
    const variacion = nivel === DIFICIL ? VARIACION_RITMO_DIFICIL : VARIACION_RITMO;
    this.ritmo = 1 - variacion + this.azar() * 2 * variacion;
    this.indice = -1;
    this.tiempoTrabado = 0;
    this.tiempoReversa = 0;
    this.tiempoError = 0;
    this.desvioError = 0;
    this.programarError();
  }

  programarError() {
    this.proximoError = this.nivel.segundosEntreErrores <= 0 ? Infinity
      : -this.nivel.segundosEntreErrores * Math.log(1 - this.azar());
  }

  decidir(yo, todos, salida, dt) {
    const r = this.recorrido;
    const auto = yo.auto;
    this.ubicarse(auto);
    const rapidez = auto.rapidez();
    this.actualizarError(dt);

    const mira = r.indice(this.indice + Math.round((MIRA_MINIMA + MIRA_POR_VELOCIDAD * rapidez) / r.paso));
    let objetivoX = r.x[mira];
    let objetivoY = r.y[mira];
    let velocidadDeseada = r.velocidad[r.indice(this.indice + Math.round(rapidez * ANTICIPACION_VELOCIDAD / r.paso))] * this.ritmo;

    if (this.tiempoError > 0) {
      const lado = r.ladoDe(mira, objetivoX, objetivoY) + this.desvioError * r.limite[mira];
      objetivoX = r.xCorrido(mira, lado);
      objetivoY = r.yCorrido(mira, lado);
    }

    const radianes = auto.angulo * RAD;
    const adelanteX = Math.cos(radianes);
    const adelanteY = Math.sin(radianes);
    const ventana = Math.max(VENTANA_AUTOS_MINIMA, VENTANA_AUTOS_POR_VELOCIDAD * rapidez);
    for (const otro of todos) {
      if (otro === yo || otro.desconectado || seCruzan(yo.nivelCruce, otro.nivelCruce)) continue;
      const dx = otro.auto.x - auto.x;
      const dy = otro.auto.y - auto.y;
      const frente = dx * adelanteX + dy * adelanteY;
      const costado = -dx * adelanteY + dy * adelanteX;
      if (frente <= 0 || frente > ventana || Math.abs(costado) > ANCHO_AUTO) continue;
      if (otro.auto.rapidez() >= rapidez) continue;
      const ladoObjetivo = r.ladoDe(mira, objetivoX, objetivoY);
      const ladoOtro = r.ladoDe(mira, otro.auto.x, otro.auto.y);
      let sentido = ladoOtro > ladoObjetivo ? -1 : 1;
      if (Math.abs(ladoOtro + sentido * CORRIMIENTO_ESQUIVE) > r.limite[mira]) sentido = -sentido;
      const nuevoLado = ladoOtro + sentido * CORRIMIENTO_ESQUIVE;
      objetivoX = r.xCorrido(mira, nuevoLado);
      objetivoY = r.yCorrido(mira, nuevoLado);
      if (frente < DISTANCIA_PEGADO && Math.abs(costado) < 2 * P.RADIO_COLISION) {
        velocidadDeseada = Math.min(velocidadDeseada, Math.max(otro.auto.rapidez(), VELOCIDAD_TRABADO * 2));
      }
    }

    const dx = objetivoX - auto.x;
    const dy = objetivoY - auto.y;
    const angulo = Math.atan2(dy, dx) / RAD;
    const diferencia = (((angulo - auto.angulo) % 360) + 540) % 360 - 180;

    if (rapidez < VELOCIDAD_TRABADO) this.tiempoTrabado += dt;
    else this.tiempoTrabado = 0;
    if (this.tiempoTrabado > SEGUNDOS_PARA_TRABADO) {
      this.tiempoTrabado = 0;
      this.tiempoReversa = SEGUNDOS_DE_REVERSA;
    }
    if (this.tiempoReversa > 0) {
      this.tiempoReversa -= dt;
      salida.acelerar = false;
      salida.frenar = true;
      salida.giro = diferencia > GRADOS_SIN_CORREGIR ? -1 : diferencia < -GRADOS_SIN_CORREGIR ? 1 : 0;
      return;
    }
    salida.giro = diferencia > GRADOS_SIN_CORREGIR ? 1 : diferencia < -GRADOS_SIN_CORREGIR ? -1 : 0;
    salida.acelerar = rapidez < velocidadDeseada && this.tiempoError <= 0;
    salida.frenar = rapidez > velocidadDeseada * TOLERANCIA_FRENO;
  }

  ubicarse(auto) {
    const r = this.recorrido;
    if (this.indice < 0) {
      this.indice = this.masCercana(auto, 0, r.muestras);
      return;
    }
    const encontrada = this.masCercana(auto, this.indice - BUSQUEDA_ATRAS, BUSQUEDA_ATRAS + BUSQUEDA_ADELANTE);
    const distancia = Math.hypot(r.x[encontrada] - auto.x, r.y[encontrada] - auto.y);
    this.indice = distancia > DISTANCIA_PERDIDO ? this.masCercana(auto, 0, r.muestras) : encontrada;
  }

  masCercana(auto, desde, cantidad) {
    const r = this.recorrido;
    let mejor = r.indice(desde);
    let mejorDistancia = Infinity;
    for (let k = 0; k < cantidad; k++) {
      const i = r.indice(desde + k);
      const dx = r.x[i] - auto.x;
      const dy = r.y[i] - auto.y;
      const d = dx * dx + dy * dy;
      if (d < mejorDistancia) {
        mejorDistancia = d;
        mejor = i;
      }
    }
    return mejor;
  }

  actualizarError(dt) {
    if (this.tiempoError > 0) {
      this.tiempoError -= dt;
      return;
    }
    this.proximoError -= dt;
    if (this.proximoError <= 0) {
      this.tiempoError = this.nivel.duracionError;
      this.desvioError = (this.azar() < 0.5 ? 1 : -1) * this.nivel.desvioError;
      this.programarError();
    }
  }
}
