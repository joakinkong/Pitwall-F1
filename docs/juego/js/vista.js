// Dibujo del circuito, los pianos y los autos sobre un canvas 2D. Port de VistaCircuito, Pianos y VistaAuto.
// El mundo se dibuja con el eje Y hacia arriba (como en el juego de escritorio): la transformación de cada panel invierte Y.
import { Config } from './config.js';
import { piloto as pilotoDe, esSegundoPiloto, colorAutoDePiloto, colorDetalleDePiloto } from './catalogo.js';

export const Paleta = {
  FONDO: '#121314', SUPERFICIE_MINIMA: '#0d0e0f', SUPERFICIE_BAJA: '#1b1c1d', SUPERFICIE_ALTA: '#292a2b', SUPERFICIE_MAXIMA: '#343536',
  FONDO_HUD: 'rgba(18,19,20,0.88)', FONDO_HUD_PROPIO: 'rgba(51,54,54,0.94)',
  TEXTO: '#e3e2e3', TEXTO_SUAVE: '#a1a1aa', TEXTO_APAGADO: '#71717a',
  PRIMARIO: '#ffb4a7', SECUNDARIO: '#47efda', ROJO: '#df1300', DORADO: '#ffd700', BLANCO: '#ffffff',
  PISTA_MURO: '#df1300', PISTA_PASTO: '#24592f', PISTA_ASFALTO: '#343536', PISTA_META: '#e3e2e3',
  PISTA_PIANO_ROJO: '#df1300', PISTA_PIANO_BLANCO: '#e3e2e3',
};

const RAD = Math.PI / 180;
const mod = (a, n) => ((a % n) + n) % n;

// ---------------- Pianos ----------------
const P_RADIO_MAXIMO = 500;
const P_VENTANA_CURVATURA = 6;
const P_HUECO_MAXIMO = 5;
const P_MUESTRAS_MINIMAS = 8;
const P_FRACCION_SALIDA = 0.4;
const P_MUESTRAS_DESPUES_DE_SALIDA = 6;
const P_ANCHO = 10;
const P_MUESTRAS_POR_FRANJA = 2;
const P_VECINAS_BORDE = 40;
const P_TOLERANCIA_BORDE = 2;
const P_PEDAZO_MINIMO = 4;

function muestrasEnCruces(circuito) {
  const g = circuito.geometria;
  const prohibida = new Array(g.muestras).fill(false);
  for (const zona of circuito.zonasCruce) {
    for (let i = 0; i < prohibida.length; i++) prohibida[i] = prohibida[i] || zona.alcanza(g.linea[2 * i], g.linea[2 * i + 1]);
  }
  return prohibida;
}

function marcarCurvas(g, prohibida) {
  const n = g.muestras;
  const l = g.linea;
  const curva = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (prohibida[i]) continue;
    const a = mod(i - P_VENTANA_CURVATURA, n);
    const c = (i + P_VENTANA_CURVATURA) % n;
    const antes = Math.atan2(l[2 * i + 1] - l[2 * a + 1], l[2 * i] - l[2 * a]);
    const despues = Math.atan2(l[2 * c + 1] - l[2 * i + 1], l[2 * c] - l[2 * i]);
    let giro = despues - antes;
    giro -= 2 * Math.PI * Math.round(giro / (2 * Math.PI)); // IEEEremainder
    const largo = Math.hypot(l[2 * c] - l[2 * i], l[2 * c + 1] - l[2 * i + 1]);
    if (Math.abs(giro) / largo > 1 / P_RADIO_MAXIMO) curva[i] = giro > 0 ? 1 : -1;
  }
  for (let i = 0; i < n; i++) {
    if (curva[i] === 0 || curva[(i + 1) % n] !== 0) continue;
    for (let salto = 2; salto <= P_HUECO_MAXIMO + 1; salto++) {
      const j = (i + salto) % n;
      if (prohibida[j]) break;
      if (curva[j] !== 0) {
        if (curva[j] === curva[i]) for (let h = 1; h < salto; h++) curva[(i + h) % n] = curva[i];
        break;
      }
    }
  }
  return curva;
}

function bordePiano(g, muestra, lado, v, desde) {
  const n = g.muestras;
  const l = g.linea;
  const i = mod(muestra, n);
  const a = mod(i - 2, n);
  const b = (i + 2) % n;
  const tx = l[2 * b] - l[2 * a];
  const ty = l[2 * b + 1] - l[2 * a + 1];
  const largo = Math.hypot(tx, ty);
  const nx = -ty / largo * lado;
  const ny = tx / largo * lado;
  const afuera = g.anchos[i] / 2;
  const adentro = afuera - P_ANCHO;
  v[desde] = l[2 * i] + nx * afuera;
  v[desde + 1] = l[2 * i + 1] + ny * afuera;
  v[desde + 2] = l[2 * i] + nx * adentro;
  v[desde + 3] = l[2 * i + 1] + ny * adentro;
}

function esBordePiano(g, muestra, lado) {
  const v = [0, 0, 0, 0];
  bordePiano(g, muestra, lado, v, 0);
  const n = g.muestras;
  for (let d = -P_VECINAS_BORDE; d <= P_VECINAS_BORDE; d++) {
    const j = mod(muestra + d, n);
    const radio = g.anchos[j] / 2 - P_TOLERANCIA_BORDE;
    const dx = v[0] - g.linea[2 * j];
    const dy = v[1] - g.linea[2 * j + 1];
    if (d !== 0 && dx * dx + dy * dy < radio * radio) return false;
  }
  return true;
}

function pedazosVisibles(g, desde, largo, lado) {
  const visible = new Array(largo).fill(false);
  for (let k = 0; k < largo; k++) visible[k] = esBordePiano(g, desde + k, lado) && esBordePiano(g, desde + k + 1, lado);
  for (let k = 0; k < largo;) {
    let fin = k;
    while (fin < largo && visible[fin] === visible[k]) fin++;
    if (visible[k] && fin - k < P_PEDAZO_MINIMO) for (let q = k; q < fin; q++) visible[q] = false;
    k = fin;
  }
  return visible;
}

function cuadradoPiano(g, muestra, lado) {
  const v = new Array(8);
  bordePiano(g, muestra, lado, v, 0);
  bordePiano(g, muestra + 1, lado, v, 4);
  const x = v[4];
  const y = v[5];
  v[4] = v[6];
  v[5] = v[7];
  v[6] = x;
  v[7] = y;
  return v;
}

function agregarCinta(g, desde, largo, lado, rojas, blancas) {
  const visible = pedazosVisibles(g, desde, largo, lado);
  for (let k = 0; k < largo; k++) {
    if (!visible[k]) continue;
    (Math.floor(k / P_MUESTRAS_POR_FRANJA) % 2 === 0 ? rojas : blancas).push(cuadradoPiano(g, desde + k, lado));
  }
}

/** Devuelve { rojas, blancas }: listas de cuadrados [x0,y0,x1,y1,x2,y2,x3,y3] */
export function calcularPianos(circuito) {
  const g = circuito.geometria;
  const prohibida = muestrasEnCruces(circuito);
  const curva = marcarCurvas(g, prohibida);
  const rojas = [];
  const blancas = [];
  const n = g.muestras;
  let inicio = 0;
  while (inicio < n && curva[inicio] !== 0) inicio++;
  if (inicio === n) return { rojas, blancas };
  for (let k = 0; k < n;) {
    const i = (inicio + k) % n;
    if (curva[i] === 0) { k++; continue; }
    let largo = 0;
    while (k + largo < n && curva[(inicio + k + largo) % n] === curva[i]) largo++;
    if (largo >= P_MUESTRAS_MINIMAS) {
      agregarCinta(g, i, largo, curva[i], rojas, blancas);
      const salida = Math.round(largo * P_FRACCION_SALIDA);
      const desde = i + largo - salida;
      let largoAfuera = salida;
      while (largoAfuera < salida + P_MUESTRAS_DESPUES_DE_SALIDA && !prohibida[(desde + largoAfuera) % n]) largoAfuera++;
      agregarCinta(g, desde, largoAfuera, -curva[i], rojas, blancas);
    }
    k += largo;
  }
  return { rojas, blancas };
}

// ---------------- Circuito ----------------
const LADOS = 24; // (el juego de escritorio usa polígonos de 24 lados; acá círculos exactos)
const PUNTOS_POR_BLOQUE = 256;
const GROSOR_META = 8;
const CAPAS = 3;

function radioCapa(g, i, capa) {
  const medio = g.anchos[i] / 2;
  return capa === 2 ? medio : capa === 1 ? medio + g.escapes[i] : medio + g.escapes[i] + g.muro;
}

function bloque(path, izquierda, abajo, derecha, arriba) {
  return { path, izquierda, abajo, derecha, arriba };
}

function boundsDe(puntos) {
  let izq = Infinity, aba = Infinity, der = -Infinity, arr = -Infinity;
  for (let v = 0; v < puntos.length; v += 2) {
    izq = Math.min(izq, puntos[v]); der = Math.max(der, puntos[v]);
    aba = Math.min(aba, puntos[v + 1]); arr = Math.max(arr, puntos[v + 1]);
  }
  return [izq, aba, der, arr];
}

export class VistaCircuito {
  constructor(circuito, entorno = null) {
    this.circuito = circuito;
    this.entorno = entorno;
    const g = circuito.geometria;
    this.capas = [];
    for (let capa = 0; capa < CAPAS; capa++) this.capas.push(this.armarCapa(capa));
    this.murosPuentes = circuito.zonasCruce.map((z) => this.armarCinta(z.muestrasPuente, g.muro));
    this.asfaltoPuentes = circuito.zonasCruce.map((z) => this.armarCinta(z.muestrasPuente, 0));
    const pianos = calcularPianos(circuito);
    this.pianosRojos = this.armarPianos(pianos.rojas);
    this.pianosBlancos = this.armarPianos(pianos.blancas);
  }

  armarCapa(capa) {
    const g = this.circuito.geometria;
    const bloques = [];
    for (let desde = 0; desde < g.muestras; desde += PUNTOS_POR_BLOQUE) {
      const hasta = Math.min(g.muestras, desde + PUNTOS_POR_BLOQUE);
      const path = new Path2D();
      let izq = Infinity, aba = Infinity, der = -Infinity, arr = -Infinity;
      for (let i = desde; i < hasta; i++) {
        const cx = g.linea[2 * i];
        const cy = g.linea[2 * i + 1];
        const r = radioCapa(g, i, capa);
        path.moveTo(cx + r, cy);
        path.arc(cx, cy, r, 0, 2 * Math.PI);
        izq = Math.min(izq, cx - r); der = Math.max(der, cx + r);
        aba = Math.min(aba, cy - r); arr = Math.max(arr, cy + r);
      }
      bloques.push(bloque(path, izq, aba, der, arr));
    }
    return bloques;
  }

  armarCinta(muestras, extra) {
    const g = this.circuito.geometria;
    const n = g.muestras;
    const l = g.linea;
    const izquierda = [];
    const derecha = [];
    for (const i of muestras) {
      const a = mod(i - 2, n);
      const b = (i + 2) % n;
      const tx = l[2 * b] - l[2 * a];
      const ty = l[2 * b + 1] - l[2 * a + 1];
      const largo = Math.hypot(tx, ty);
      const mitad = g.anchos[i] / 2 + extra;
      izquierda.push(l[2 * i] - ty / largo * mitad, l[2 * i + 1] + tx / largo * mitad);
      derecha.push(l[2 * i] + ty / largo * mitad, l[2 * i + 1] - tx / largo * mitad);
    }
    const path = new Path2D();
    path.moveTo(izquierda[0], izquierda[1]);
    for (let k = 2; k < izquierda.length; k += 2) path.lineTo(izquierda[k], izquierda[k + 1]);
    for (let k = derecha.length - 2; k >= 0; k -= 2) path.lineTo(derecha[k], derecha[k + 1]);
    path.closePath();
    const [izq, aba, der, arr] = boundsDe([...izquierda, ...derecha]);
    return bloque(path, izq, aba, der, arr);
  }

  armarPianos(cuadrados) {
    // Un bloque por cada tanda de 64 cuadrados para poder descartar los que quedan fuera de cámara.
    const bloques = [];
    for (let d = 0; d < cuadrados.length; d += 64) {
      const path = new Path2D();
      const todos = [];
      for (const c of cuadrados.slice(d, d + 64)) {
        path.moveTo(c[0], c[1]);
        path.lineTo(c[2], c[3]);
        path.lineTo(c[4], c[5]);
        path.lineTo(c[6], c[7]);
        path.closePath();
        todos.push(...c);
      }
      const [izq, aba, der, arr] = boundsDe(todos);
      bloques.push(bloque(path, izq, aba, der, arr));
    }
    return bloques;
  }

  dibujarBloques(ctx, bloques, color, vista) {
    ctx.fillStyle = color;
    for (const b of bloques) {
      if (b.derecha >= vista.izquierda && b.izquierda <= vista.derecha && b.arriba >= vista.abajo && b.abajo <= vista.arriba) ctx.fill(b.path);
    }
  }

  /** `vista` = { izquierda, derecha, abajo, arriba } en coordenadas del mundo. */
  dibujar(ctx, vista) {
    if (this.entorno) this.entorno.dibujar(ctx, vista);
    this.dibujarBloques(ctx, this.capas[0], Paleta.PISTA_MURO, vista);
    this.dibujarBloques(ctx, this.capas[1], Paleta.PISTA_PASTO, vista);
    this.dibujarBloques(ctx, this.capas[2], Paleta.PISTA_ASFALTO, vista);
    this.dibujarBloques(ctx, this.pianosRojos, Paleta.PISTA_PIANO_ROJO, vista);
    this.dibujarBloques(ctx, this.pianosBlancos, Paleta.PISTA_PIANO_BLANCO, vista);
    this.meta(ctx);
  }

  dibujarPuentes(ctx, vista) {
    if (!this.circuito.zonasCruce.length) return;
    this.dibujarBloques(ctx, this.murosPuentes, Paleta.PISTA_MURO, vista);
    this.dibujarBloques(ctx, this.asfaltoPuentes, Paleta.PISTA_ASFALTO, vista);
  }

  meta(ctx) {
    const g = this.circuito.geometria;
    const largo = g.anchos[0];
    const grados = Math.atan2(g.linea[3] - g.linea[1], g.linea[2] - g.linea[0]);
    ctx.save();
    ctx.translate(g.linea[0], g.linea[1]);
    ctx.rotate(grados);
    ctx.fillStyle = Paleta.PISTA_META;
    ctx.fillRect(-GROSOR_META / 2, -largo / 2, GROSOR_META, largo);
    ctx.restore();
  }
}

// ---------------- Autos ----------------
const NEGRO = '#0f0f14';
const CARBONO = '#262629';
const CASCO = '#ffffff';
const VERDE_FLUO = '#38ff14';
const CUERPO = [[-14, 2], [-10, 3.6], [-5, 4.8], [0, 4.8], [3, 3], [8, 2], [14, 1.4], [16, 0.9]];
const FRANJA = [[3, 0.9], [8, 0.8], [15.5, 0.5]];
const CUBIERTA = [[-14, 0.7], [-5.5, 1]];

function rect(ctx, x1, y1, x2, y2, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
}

function tira(ctx, estaciones, color) {
  ctx.fillStyle = color;
  for (let i = 0; i + 1 < estaciones.length; i++) {
    const [x1, m1] = estaciones[i];
    const [x2, m2] = estaciones[i + 1];
    ctx.beginPath();
    ctx.moveTo(x1, -m1); ctx.lineTo(x2, -m2); ctx.lineTo(x2, m2); ctx.lineTo(x1, m1);
    ctx.closePath();
    ctx.fill();
  }
}

export function dibujarAuto(ctx, x, y, grados, indicePiloto) {
  const color = colorAutoDePiloto(indicePiloto);
  const detalle = colorDetalleDePiloto(indicePiloto);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(grados * RAD);
  ctx.scale(Config.ESCALA_AUTO || 1, Config.ESCALA_AUTO || 1);
  rect(ctx, -13, 4.8, -6, 8.6, NEGRO);
  rect(ctx, -13, -8.6, -6, -4.8, NEGRO);
  rect(ctx, 6, 3.8, 11.5, 7, NEGRO);
  rect(ctx, 6, -7, 11.5, -3.8, NEGRO);
  rect(ctx, 7.8, -4, 9.2, 4, CARBONO);
  rect(ctx, -10.2, -5, -8.8, 5, CARBONO);
  rect(ctx, -16.5, -7, -14, 7, color);
  rect(ctx, -16.5, 7, -14, 7.8, NEGRO);
  rect(ctx, -16.5, -7.8, -14, -7, NEGRO);
  rect(ctx, 14.5, -7.8, 16.5, 7.8, detalle);
  tira(ctx, CUERPO, color);
  tira(ctx, FRANJA, detalle);
  tira(ctx, CUBIERTA, detalle);
  rect(ctx, -8, 3.5, -1.5, 4.8, detalle);
  rect(ctx, -8, -4.8, -1.5, -3.5, detalle);
  rect(ctx, -5.5, -1.9, 2.5, 1.9, NEGRO);
  ctx.fillStyle = CASCO;
  ctx.beginPath();
  ctx.arc(-1.5, 0, 1.5, 0, 2 * Math.PI);
  ctx.fill();
  if (esSegundoPiloto(indicePiloto)) rect(ctx, -8.5, -1.6, -5.3, 1.6, VERDE_FLUO);
  ctx.restore();
}

const AUREOLA = { RADIO: 11, GROSOR: 2.5, LATIDO: 1, FRECUENCIA: 1.2, OPACIDAD: 0.55, OPACIDAD_HALO: 0.25 };

export function dibujarAureola(ctx, x, y, ahoraMs) {
  const latido = Math.sin(ahoraMs / 1000 * AUREOLA.FRECUENCIA * 2 * Math.PI);
  const radio = AUREOLA.RADIO + latido * AUREOLA.LATIDO;
  const g = AUREOLA.GROSOR;
  const corona = (interior, exterior, opacidad) => {
    ctx.fillStyle = `rgba(255,255,255,${opacidad})`;
    ctx.beginPath();
    ctx.arc(x, y, exterior, 0, 2 * Math.PI);
    ctx.arc(x, y, interior, 0, 2 * Math.PI, true);
    ctx.fill('evenodd');
  };
  corona(radio + g / 2, radio + g * 2, AUREOLA.OPACIDAD * AUREOLA.OPACIDAD_HALO);
  corona(radio - g / 2, radio + g / 2, AUREOLA.OPACIDAD);
}

export { pilotoDe };

/** Marca de curva de cada muestra (-1, 0, 1); lo usa la disposición del entorno para ubicar protecciones. */
export function curvasDeCircuito(circuito) {
  return marcarCurvas(circuito.geometria, muestrasEnCruces(circuito));
}
