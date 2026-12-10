// HUD de la carrera, dibujado sobre el canvas en un espacio de 1280x720 (el mismo que la interfaz del juego de escritorio).
import { Paleta } from './vista.js';
import { piloto as pilotoDe, colorDePiloto } from './catalogo.js';

export const ANCHO_UI = 1280;
export const ALTO_UI = 720;
const MARGEN = 16;
const FUENTE_TITULO = "'Space Grotesk', sans-serif";
const FUENTE_TEXTO = "'Inter', sans-serif";

export function formatoTiempo(segundos) {
  if (Number.isNaN(segundos) || !Number.isFinite(segundos) || segundos < 0) return '--:--.---';
  const milis = Math.round(segundos * 1000);
  const minutos = Math.floor(milis / 60000);
  const resto = milis % 60000;
  return `${minutos}:${String(Math.floor(resto / 1000)).padStart(2, '0')}.${String(resto % 1000).padStart(3, '0')}`;
}

function texto(ctx, t, x, y, { tam = 16, color = Paleta.TEXTO, fuente = FUENTE_TITULO, peso = 700, alinear = 'left', base = 'middle' } = {}) {
  ctx.font = `${peso} ${tam}px ${fuente}`;
  ctx.fillStyle = color;
  ctx.textAlign = alinear;
  ctx.textBaseline = base;
  ctx.fillText(t, x, y);
}

function recortar(ctx, t, ancho) {
  if (ctx.measureText(t).width <= ancho) return t;
  while (t.length > 1 && ctx.measureText(t + '…').width > ancho) t = t.slice(0, -1);
  return t + '…';
}

/** Panel de un jugador local: nombre, vuelta y tiempo. */
export function dibujarPanelJugador(ctx, x, y, participante, nombre, indicePiloto, vueltasTotales) {
  const ancho = 320;
  const alto = 62;
  ctx.fillStyle = Paleta.FONDO_HUD;
  ctx.fillRect(x, y, ancho, alto);
  ctx.fillStyle = colorDePiloto(indicePiloto);
  ctx.fillRect(x + 10, y + 8, 5, alto - 16);
  const codigo = pilotoDe(indicePiloto).codigo;
  texto(ctx, `${nombre} [${codigo}]`, x + 25, y + 20, { tam: 20, color: Paleta.TEXTO });
  let linea;
  if (!participante) linea = `VUELTA 1/${vueltasTotales}   TIEMPO ${formatoTiempo(0)}`;
  else if (participante.terminado) linea = `FIN   TOTAL ${formatoTiempo(participante.tiempoTotal)}`;
  else linea = `VUELTA ${Math.min(participante.vueltas + 1, vueltasTotales)}/${vueltasTotales}   TIEMPO ${formatoTiempo(participante.tiempoVuelta)}`;
  texto(ctx, linea, x + 25, y + 44, { tam: 16, color: Paleta.TEXTO_SUAVE });
}

/** Torre de tiempos estilo F1. `orden` = participantes ordenados por posición. */
export function dibujarTorre(ctx, orden, idsLocales, indicePilotoDe, vueltasTotales, esClasificacion) {
  const x = MARGEN;
  const arriba = 94;
  const ANCHO_POS = 36, ANCHO_FRANJA = 5, ANCHO_CODIGO = 62, ANCHO_TIEMPO = 104;
  const ancho = ANCHO_POS + ANCHO_FRANJA + ANCHO_CODIGO + ANCHO_TIEMPO + 16;
  const compacta = orden.length > 12;
  const altoFila = compacta ? 22 : 30;
  const tam = compacta ? 12 : 16;
  ctx.fillStyle = Paleta.FONDO_HUD;
  ctx.fillRect(x, arriba, ancho, 32);
  texto(ctx, esClasificacion ? 'CLASIFICACIÓN' : '35 RACING', x + 10, arriba + 16, { tam: 14, color: Paleta.PRIMARIO });
  const lista = esClasificacion ? orden.filter((p) => idsLocales.includes(p.id)) : orden;
  if (!esClasificacion && lista.length) {
    const lider = lista[0];
    const t = lider.terminado ? 'FIN' : `V ${Math.min(lider.vueltas + 1, vueltasTotales)}/${vueltasTotales}`;
    texto(ctx, t, x + ancho - 10, arriba + 16, { tam: 12, color: Paleta.TEXTO_SUAVE, alinear: 'right' });
  }
  let y = arriba + 34;
  lista.forEach((p, i) => {
    const propio = idsLocales.includes(p.id);
    ctx.fillStyle = propio ? Paleta.FONDO_HUD_PROPIO : Paleta.FONDO_HUD;
    ctx.fillRect(x, y, ancho, altoFila);
    const indice = indicePilotoDe(p.id);
    texto(ctx, esClasificacion ? '–' : String(i + 1), x + ANCHO_POS / 2, y + altoFila / 2, { tam, color: !esClasificacion && i === 0 ? Paleta.DORADO : Paleta.TEXTO, alinear: 'center' });
    ctx.fillStyle = colorDePiloto(indice);
    ctx.fillRect(x + ANCHO_POS, y + 5, ANCHO_FRANJA, altoFila - 10);
    texto(ctx, pilotoDe(indice).codigo, x + ANCHO_POS + ANCHO_FRANJA + 8, y + altoFila / 2, { tam, color: p.desconectado ? Paleta.TEXTO_APAGADO : Paleta.TEXTO });
    let t = formatoTiempo(p.mejorVuelta);
    let c = Paleta.TEXTO;
    if (p.desconectado) { t = 'SALIÓ'; c = Paleta.TEXTO_APAGADO; }
    else if (p.terminado) { t = 'FIN'; c = Paleta.SECUNDARIO; }
    texto(ctx, t, x + ancho - 8, y + altoFila / 2, { tam, color: c, alinear: 'right' });
    y += altoFila + 2;
  });
}

/** Mapa del circuito: se arma una vez y después solo se pintan los autos. */
export class MiniMapa {
  constructor(circuito, soloPropios) {
    this.soloPropios = soloPropios;
    const g = circuito.geometria;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < g.muestras; i++) {
      minX = Math.min(minX, g.linea[2 * i]); maxX = Math.max(maxX, g.linea[2 * i]);
      minY = Math.min(minY, g.linea[2 * i + 1]); maxY = Math.max(maxY, g.linea[2 * i + 1]);
    }
    this.LADO = 200;
    this.MARGEN = 12;
    this.mundoX = minX;
    this.mundoY = minY;
    this.escala = this.LADO / Math.max(maxX - minX, maxY - minY);
    this.ancho = (maxX - minX) * this.escala + 2 * this.MARGEN;
    this.alto = (maxY - minY) * this.escala + 2 * this.MARGEN;
    // El mapa se ve como el mundo: Y hacia arriba. Se arma el trazo ya invertido en el panel.
    const path = new Path2D();
    for (let i = 0; i < g.muestras; i += Math.max(1, Math.round(3 / (Math.hypot(g.linea[2] - g.linea[0], g.linea[3] - g.linea[1]) * this.escala)))) {
      const px = this.px(g.linea[2 * i]);
      const py = this.py(g.linea[2 * i + 1]);
      if (i === 0) path.moveTo(px, py); else path.lineTo(px, py);
    }
    path.closePath();
    this.trazo = path;
    this.meta = { x: this.px(g.linea[0]), y: this.py(g.linea[1]), angulo: Math.atan2(-(g.linea[3] - g.linea[1]), g.linea[2] - g.linea[0]) + Math.PI / 2 };
  }

  px(mundoX) { return this.MARGEN + (mundoX - this.mundoX) * this.escala; }
  py(mundoY) { return this.alto - (this.MARGEN + (mundoY - this.mundoY) * this.escala); }

  dibujar(ctx, orden, idsLocales, indicePilotoDe) {
    const x = ANCHO_UI - MARGEN - this.ancho;
    const y = MARGEN;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = Paleta.FONDO_HUD;
    ctx.fillRect(0, 0, this.ancho, this.alto);
    ctx.strokeStyle = Paleta.TEXTO_SUAVE;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke(this.trazo);
    ctx.save();
    ctx.translate(this.meta.x, this.meta.y);
    ctx.rotate(this.meta.angulo);
    ctx.fillStyle = Paleta.BLANCO;
    ctx.fillRect(-5.5, -1.5, 11, 3);
    ctx.restore();
    const punto = (p, diametro, borde, colorBorde) => {
      const cx = this.px(p.auto.x);
      const cy = this.py(p.auto.y);
      ctx.fillStyle = colorBorde;
      ctx.beginPath(); ctx.arc(cx, cy, (diametro + 2 * borde) / 2, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = colorDePiloto(indicePilotoDe(p.id));
      ctx.beginPath(); ctx.arc(cx, cy, diametro / 2, 0, 2 * Math.PI); ctx.fill();
    };
    if (!this.soloPropios) {
      for (let i = orden.length - 1; i >= 0; i--) if (!idsLocales.includes(orden[i].id) && !orden[i].desconectado) punto(orden[i], 9, 1.5, Paleta.FONDO);
    }
    for (const p of orden) if (idsLocales.includes(p.id) && !p.desconectado) punto(p, 11, 2, Paleta.BLANCO);
    ctx.restore();
  }
}

export function dibujarCartel(ctx, principal, secundario) {
  if (principal) texto(ctx, principal, ANCHO_UI / 2, ALTO_UI / 2 - 20, { tam: principal.length > 3 ? 56 : 120, color: Paleta.TEXTO, alinear: 'center', peso: 800 });
  if (secundario) texto(ctx, secundario, ANCHO_UI / 2, ALTO_UI / 2 + (principal && principal.length <= 3 ? 70 : 30), { tam: 22, color: Paleta.PRIMARIO, alinear: 'center' });
}

export function dibujarAyuda(ctx, textoAyuda) {
  ctx.font = `500 13px ${FUENTE_TEXTO}`;
  const ancho = ctx.measureText(textoAyuda).width + 20;
  ctx.fillStyle = Paleta.FONDO_HUD;
  ctx.fillRect(MARGEN, ALTO_UI - MARGEN - 26, ancho, 26);
  texto(ctx, textoAyuda, MARGEN + 10, ALTO_UI - MARGEN - 13, { tam: 13, fuente: FUENTE_TEXTO, peso: 500, color: Paleta.TEXTO_SUAVE });
}

export { texto, recortar };
