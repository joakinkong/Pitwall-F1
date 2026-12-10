// Circuito: geometría vectorial + grilla de colisión. Port de Circuito, CargadorCircuito y ZonaCruce.
import { Config } from './config.js';

export const Superficie = { PISTA: 0, PASTO: 1, MURO: 2 };
export const NivelCruce = { FUERA: 0, ABAJO: 1, ARRIBA: 2 };
export const seCruzan = (a, b) => a !== NivelCruce.FUERA && b !== NivelCruce.FUERA && a !== b;

const VERSION = 1;
const MUESTRAS_BUSQUEDA = 60;
const MUESTRAS_EXTREMO = 3;

const radioExterior = (g, i) => g.anchos[i] / 2 + g.escapes[i] + g.muro;

class ZonaCruce {
  constructor(cruce, g) {
    this.linea = g.linea;
    const n = g.muestras;
    const l = g.linea;
    this.x = (l[2 * cruce.tunel] + l[2 * cruce.puente]) / 2;
    this.y = (l[2 * cruce.tunel + 1] + l[2 * cruce.puente + 1]) / 2;
    this.tramoAbajo = ZonaCruce.tramo(cruce.tunel, n);
    this.tramoArriba = ZonaCruce.tramo(cruce.puente, n);
    this.g = g;

    const atras = this.muestrasQueTocan(cruce.puente, -1) + MUESTRAS_EXTREMO;
    const adelante = this.muestrasQueTocan(cruce.puente, 1) + MUESTRAS_EXTREMO;
    this.muestrasPuente = new Array(atras + adelante + 1);
    let lejos = 0;
    let alcanceTotal = 0;
    for (let k = 0; k < this.muestrasPuente.length; k++) {
      const i = mod(cruce.puente + k - atras, n);
      this.muestrasPuente[k] = i;
      const distancia = Math.hypot(l[2 * i] - this.x, l[2 * i + 1] - this.y);
      lejos = Math.max(lejos, distancia);
      alcanceTotal = Math.max(alcanceTotal, distancia + radioExterior(g, i));
    }
    this.radio = lejos;
    this.alcance = alcanceTotal;
  }

  static tramo(centro, n) {
    const tramo = new Array(2 * MUESTRAS_BUSQUEDA + 1);
    for (let k = 0; k < tramo.length; k++) tramo[k] = mod(centro + k - MUESTRAS_BUSQUEDA, n);
    return tramo;
  }

  muestrasQueTocan(puente, sentido) {
    const n = this.g.muestras;
    let cuenta = 0;
    while (cuenta < MUESTRAS_BUSQUEDA && this.tocaTramoAbajo(mod(puente + sentido * (cuenta + 1), n))) cuenta++;
    return cuenta;
  }

  tocaTramoAbajo(i) {
    const g = this.g;
    const l = g.linea;
    const radioPuente = g.anchos[i] / 2 + g.muro;
    for (const j of this.tramoAbajo) {
      const dx = l[2 * i] - l[2 * j];
      const dy = l[2 * i + 1] - l[2 * j + 1];
      const suma = radioPuente + radioExterior(g, j);
      if (dx * dx + dy * dy < suma * suma) return true;
    }
    return false;
  }

  contiene(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy <= this.radio * this.radio;
  }

  distancia2AlTramo(tramo, x, y) {
    let minima = Infinity;
    for (const i of tramo) {
      const dx = this.linea[2 * i] - x;
      const dy = this.linea[2 * i + 1] - y;
      minima = Math.min(minima, dx * dx + dy * dy);
    }
    return minima;
  }

  nivelAlEntrar(x, y) {
    return this.distancia2AlTramo(this.tramoAbajo, x, y) < this.distancia2AlTramo(this.tramoArriba, x, y)
      ? NivelCruce.ABAJO : NivelCruce.ARRIBA;
  }

  alcanza(x, y) {
    return Math.hypot(x - this.x, y - this.y) <= this.alcance;
  }

  static nivel(zonas, actual, x, y) {
    for (const zona of zonas) {
      if (zona.contiene(x, y)) return actual !== NivelCruce.FUERA ? actual : zona.nivelAlEntrar(x, y);
    }
    return NivelCruce.FUERA;
  }
}

const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Circuito {
  constructor({ ancho, alto, tamCelda, celdas, geometria, checkpoints, posicionesLargada, anguloLargada }) {
    this.ancho = ancho;
    this.alto = alto;
    this.tamCelda = tamCelda;
    this.columnas = Math.ceil(ancho / tamCelda);
    this.filas = Math.ceil(alto / tamCelda);
    if (celdas.length !== this.columnas * this.filas) throw new Error('La grilla de colisión no coincide con el tamaño del mapa');
    this.celdas = celdas;
    this.geometria = geometria;
    this.checkpoints = checkpoints;
    this.posicionesLargada = posicionesLargada;
    this.anguloLargada = anguloLargada;
    this.sentidos = checkpoints.map((c, i) => {
      const s = checkpoints[(i + 1) % checkpoints.length];
      const dx = s.x + s.ancho / 2 - (c.x + c.ancho / 2);
      const dy = s.y + s.alto / 2 - (c.y + c.alto / 2);
      const largo = Math.hypot(dx, dy) || 1;
      return { x: dx / largo, y: dy / largo };
    });
    this.zonasCruce = geometria.cruces.map((c) => new ZonaCruce(c, geometria));
  }

  superficieDeCelda(columna, fila) {
    if (columna < 0 || fila < 0 || columna >= this.columnas || fila >= this.filas) return Superficie.MURO;
    return this.celdas[fila * this.columnas + columna];
  }

  superficieEn(x, y) {
    return this.superficieDeCelda(Math.floor(x / this.tamCelda), Math.floor(y / this.tamCelda));
  }

  chocaConMuro(x, y, radio) {
    const t = this.tamCelda;
    const desdeColumna = Math.floor((x - radio) / t);
    const hastaColumna = Math.floor((x + radio) / t);
    const desdeFila = Math.floor((y - radio) / t);
    const hastaFila = Math.floor((y + radio) / t);
    for (let columna = desdeColumna; columna <= hastaColumna; columna++) {
      for (let fila = desdeFila; fila <= hastaFila; fila++) {
        if (this.superficieDeCelda(columna, fila) !== Superficie.MURO) continue;
        const cercanoX = clamp(x, columna * t, (columna + 1) * t);
        const cercanoY = clamp(y, fila * t, (fila + 1) * t);
        const dx = x - cercanoX;
        const dy = y - cercanoY;
        if (dx * dx + dy * dy < radio * radio) return true;
      }
    }
    return false;
  }
}

function rasterizar(ancho, alto, tam, g) {
  const columnas = Math.ceil(ancho / tam);
  const filas = Math.ceil(alto / tam);
  const celdas = new Uint8Array(columnas * filas).fill(Superficie.MURO);
  for (let i = 0; i < g.muestras; i++) {
    const x = g.linea[2 * i];
    const y = g.linea[2 * i + 1];
    const medio = g.anchos[i] / 2;
    const alcance = medio + g.escapes[i];
    const desdeColumna = Math.max(0, Math.floor((x - alcance) / tam));
    const hastaColumna = Math.min(columnas - 1, Math.floor((x + alcance) / tam));
    const desdeFila = Math.max(0, Math.floor((y - alcance) / tam));
    const hastaFila = Math.min(filas - 1, Math.floor((y + alcance) / tam));
    for (let fila = desdeFila; fila <= hastaFila; fila++) {
      const dy = (fila + 0.5) * tam - y;
      for (let columna = desdeColumna; columna <= hastaColumna; columna++) {
        const dx = (columna + 0.5) * tam - x;
        const d2 = dx * dx + dy * dy;
        const indice = fila * columnas + columna;
        if (d2 <= medio * medio) celdas[indice] = Superficie.PISTA;
        else if (d2 <= alcance * alcance && celdas[indice] !== Superficie.PISTA) celdas[indice] = Superficie.PASTO;
      }
    }
  }
  return celdas;
}

/** Arma un Circuito a partir del JSON vectorial (formato en docs/FORMATO_CIRCUITO.md del juego de escritorio). */
export function circuitoDesdeJson(json, cantidadLargadas = Config.MAX_JUGADORES) {
  if (json.version !== VERSION) throw new Error(`Versión de circuito no soportada: ${json.version}`);
  const muestras = json.linea.length;
  if (muestras < 3) throw new Error('La línea central del circuito necesita al menos 3 muestras');
  if (json.anchos.length !== muestras || json.escapes.length !== muestras) throw new Error('Anchos y escapes no coinciden con la línea');
  const linea = new Float64Array(muestras * 2);
  json.linea.forEach((p, i) => { linea[2 * i] = p[0]; linea[2 * i + 1] = p[1]; });
  const cruces = (json.cruces || []).map((c) => ({ tunel: c.tunel, puente: c.puente }));
  const geometria = {
    linea, anchos: Float64Array.from(json.anchos), escapes: Float64Array.from(json.escapes),
    muro: json.muro, cruces, callejero: !!json.callejero, muestras,
  };
  const celdas = rasterizar(json.ancho, json.alto, Config.CELDA_COLISION, geometria);

  const porOrden = new Map();
  for (const p of json.checkpoints) {
    if (porOrden.has(p.orden)) throw new Error(`Checkpoint repetido: orden ${p.orden}`);
    porOrden.set(p.orden, { x: p.x, y: p.y, ancho: p.ancho, alto: p.alto });
  }
  const checkpoints = [];
  for (let i = 0; i < porOrden.size; i++) {
    if (!porOrden.has(i)) throw new Error(`Los checkpoints deben ir de 0 a N-1 sin saltos; falta el ${i}`);
    checkpoints.push(porOrden.get(i));
  }
  if (!checkpoints.length) throw new Error('El circuito no tiene checkpoints');

  const posicionesLargada = new Array(cantidadLargadas).fill(null);
  for (const lugar of json.largada) {
    if (lugar.posicion < 1 || lugar.posicion > cantidadLargadas) throw new Error(`Lugar de largada fuera de rango: ${lugar.posicion}`);
    posicionesLargada[lugar.posicion - 1] = { x: lugar.x, y: lugar.y };
  }
  posicionesLargada.forEach((p, i) => { if (!p) throw new Error(`Falta el lugar de largada ${i + 1}`); });

  return new Circuito({
    ancho: json.ancho, alto: json.alto, tamCelda: Config.CELDA_COLISION, celdas, geometria,
    checkpoints, posicionesLargada, anguloLargada: json.anguloLargada,
  });
}

export const contiene = (rect, x, y) => rect.x <= x && rect.x + rect.ancho >= x && rect.y <= y && rect.y + rect.alto >= y;
export { ZonaCruce };
