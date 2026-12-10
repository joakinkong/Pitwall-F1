// Física arcade del auto. Port de Auto.
import { ParametrosAuto as P } from './config.js';
import { Superficie } from './circuito.js';

const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export class EntradaAuto {
  constructor() {
    this.acelerar = false;
    this.frenar = false;
    this.giro = 0; // -1 derecha, 0, 1 izquierda
  }
}

export class Auto {
  constructor(x, y, anguloGrados) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angulo = anguloGrados;
    this.guardarPrevio();
  }

  guardarPrevio() {
    this.xPrevia = this.x;
    this.yPrevia = this.y;
    this.anguloPrevio = this.angulo;
  }

  actualizar(entrada, circuito, dt) {
    this.guardarPrevio();
    const radianes = this.angulo * RAD;
    const adelanteX = Math.cos(radianes);
    const adelanteY = Math.sin(radianes);
    const lateralX = -adelanteY;
    const lateralY = adelanteX;

    let vAdelante = this.vx * adelanteX + this.vy * adelanteY;
    let vLateral = this.vx * lateralX + this.vy * lateralY;

    const enPasto = circuito.superficieEn(this.x, this.y) === Superficie.PASTO;
    const velocidadMaxima = enPasto ? P.VELOCIDAD_MAX * P.FACTOR_VELOCIDAD_PASTO : P.VELOCIDAD_MAX;

    vAdelante = this.aplicarPedales(entrada, vAdelante, velocidadMaxima, dt);
    vAdelante = this.aplicarRozamiento(entrada, vAdelante, enPasto, dt);
    vLateral *= Math.max(0, 1 - P.AGARRE * dt);

    const giro = this.velocidadDeGiro(entrada, vAdelante);
    vAdelante -= vAdelante * P.PERDIDA_POR_GIRO * Math.abs(giro) * RAD * dt;

    this.vx = adelanteX * vAdelante + lateralX * vLateral;
    this.vy = adelanteY * vAdelante + lateralY * vLateral;
    this.angulo += giro * dt;
    this.mover(circuito, dt);
  }

  aplicarPedales(entrada, vAdelante, velocidadMaxima, dt) {
    if (entrada.acelerar && vAdelante < velocidadMaxima) {
      const fraccion = clamp(vAdelante / P.VELOCIDAD_MAX, 0, 1);
      const aceleracion = P.ACELERACION * (1 - P.PERDIDA_ACELERACION * fraccion);
      vAdelante = Math.min(velocidadMaxima, vAdelante + aceleracion * dt);
    }
    if (entrada.frenar) {
      if (vAdelante > P.UMBRAL_PARADO) vAdelante = Math.max(0, vAdelante - P.FRENADO * dt);
      else vAdelante = Math.max(-P.VELOCIDAD_REVERSA, vAdelante - P.ACELERACION_REVERSA * dt);
    }
    if (vAdelante > velocidadMaxima) vAdelante = Math.max(velocidadMaxima, vAdelante - P.DESACELERACION_EXCESO * dt);
    return vAdelante;
  }

  aplicarRozamiento(entrada, vAdelante, enPasto, dt) {
    if (entrada.acelerar || entrada.frenar) return vAdelante;
    const perdida = (P.ROZAMIENTO + (enPasto ? P.ROZAMIENTO_PASTO : 0)) * dt;
    if (Math.abs(vAdelante) <= perdida) return 0;
    return vAdelante - Math.sign(vAdelante) * perdida;
  }

  velocidadDeGiro(entrada, vAdelante) {
    const velocidad = Math.abs(vAdelante);
    const factor = clamp(velocidad / P.VELOCIDAD_GIRO_COMPLETO, 0, 1);
    let giro = P.GIRO_MAX * factor;
    if (velocidad > 0) giro = Math.min(giro, (P.ACELERACION_LATERAL / velocidad) / RAD);
    const sentido = vAdelante >= 0 ? 1 : -1;
    return entrada.giro * giro * sentido;
  }

  mover(circuito, dt) {
    const nuevaX = this.x + this.vx * dt;
    if (circuito.chocaConMuro(nuevaX, this.y, P.RADIO_COLISION)) {
      this.vx = -this.vx * P.REBOTE;
      this.vy *= 1 - P.PERDIDA_POR_ROCE;
    } else {
      this.x = nuevaX;
    }
    const nuevaY = this.y + this.vy * dt;
    if (circuito.chocaConMuro(this.x, nuevaY, P.RADIO_COLISION)) {
      this.vy = -this.vy * P.REBOTE;
      this.vx *= 1 - P.PERDIDA_POR_ROCE;
    } else {
      this.y = nuevaY;
    }
  }

  desplazar(dx, dy, circuito) {
    if (!circuito.chocaConMuro(this.x + dx, this.y, P.RADIO_COLISION)) this.x += dx;
    if (!circuito.chocaConMuro(this.x, this.y + dy, P.RADIO_COLISION)) this.y += dy;
  }

  velocidadAdelante() {
    const r = this.angulo * RAD;
    return this.vx * Math.cos(r) + this.vy * Math.sin(r);
  }

  rapidez() {
    return Math.hypot(this.vx, this.vy);
  }

  xInterpolada(alfa) { return lerp(this.xPrevia, this.x, alfa); }
  yInterpolada(alfa) { return lerp(this.yPrevia, this.y, alfa); }
  anguloInterpolado(alfa) { return lerp(this.anguloPrevio, this.angulo, alfa); }
}
