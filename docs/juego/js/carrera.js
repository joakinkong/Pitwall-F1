// Carrera: puntos de control, vueltas, choques y clasificación. Port de Carrera y Participante.
import { Config, ParametrosAuto as P } from './config.js';
import { Auto, EntradaAuto } from './auto.js';
import { NivelCruce, ZonaCruce, seCruzan, contiene } from './circuito.js';

export const EstadoCarrera = { CUENTA_REGRESIVA: 'CUENTA_REGRESIVA', EN_CURSO: 'EN_CURSO', TERMINADA: 'TERMINADA' };
const SIN_ENTRADA = new EntradaAuto();

export class Participante {
  constructor(id, nombre, auto, cantidadCheckpoints) {
    this.id = id;
    this.nombre = nombre;
    this.auto = auto;
    this.cantidadCheckpoints = cantidadCheckpoints;
    this.vueltas = 0;
    this.siguienteCheckpoint = 1 % cantidadCheckpoints;
    this.tiempoVuelta = 0;
    this.mejorVuelta = NaN;
    this.tiempoTotal = NaN;
    this.terminado = false;
    this.desconectado = false;
    this.nivelCruce = NivelCruce.FUERA;
  }

  sumarTiempo(dt) {
    if (!this.terminado) this.tiempoVuelta += dt;
  }

  pasarPorCheckpoint(tiempoCarrera, vueltasTotales) {
    if (this.siguienteCheckpoint !== 0) {
      this.siguienteCheckpoint = (this.siguienteCheckpoint + 1) % this.cantidadCheckpoints;
      return;
    }
    this.vueltas++;
    this.mejorVuelta = Number.isNaN(this.mejorVuelta) ? this.tiempoVuelta : Math.min(this.mejorVuelta, this.tiempoVuelta);
    this.tiempoVuelta = 0;
    this.siguienteCheckpoint = 1 % this.cantidadCheckpoints;
    if (this.vueltas >= vueltasTotales) {
      this.terminado = true;
      this.tiempoTotal = tiempoCarrera;
    }
  }

  progreso() {
    return this.vueltas * this.cantidadCheckpoints + (this.siguienteCheckpoint === 0 ? this.cantidadCheckpoints : this.siguienteCheckpoint);
  }
}

export class Carrera {
  constructor(circuito, vueltasTotales, clasificacion = false) {
    this.circuito = circuito;
    this.vueltasTotales = vueltasTotales;
    this.esClasificacion = clasificacion;
    this.participantes = new Map();
    this.estado = EstadoCarrera.CUENTA_REGRESIVA;
    this.cuentaRestante = Config.SEGUNDOS_CUENTA_REGRESIVA;
    this.tiempoCarrera = 0;
    this.cierreActivo = false;
    this.cierreRestante = 0;
  }

  agregarAuto(id, nombre) {
    if (this.estado !== EstadoCarrera.CUENTA_REGRESIVA) throw new Error('No se pueden sumar autos con la carrera empezada');
    if (this.participantes.size >= Config.MAX_JUGADORES) throw new Error(`Máximo de ${Config.MAX_JUGADORES} autos`);
    if (this.participantes.has(id)) throw new Error(`Ya hay un auto con el id ${id}`);
    const lugar = this.circuito.posicionesLargada[this.esClasificacion ? 0 : this.participantes.size];
    const auto = new Auto(lugar.x, lugar.y, this.circuito.anguloLargada);
    const p = new Participante(id, nombre, auto, this.circuito.checkpoints.length);
    this.participantes.set(id, p);
    return p;
  }

  actualizar(entradas, dt) {
    if (this.participantes.size === 0) return;
    if (this.estado === EstadoCarrera.CUENTA_REGRESIVA) {
      this.cuentaRestante -= dt;
      if (this.cuentaRestante <= 0) this.estado = EstadoCarrera.EN_CURSO;
    } else if (this.estado === EstadoCarrera.EN_CURSO) {
      this.avanzar(entradas, dt);
    }
  }

  avanzar(entradas, dt) {
    this.tiempoCarrera += dt;
    for (const p of this.participantes.values()) {
      if (p.desconectado) continue;
      const entrada = p.terminado ? SIN_ENTRADA : (entradas.get(p.id) || SIN_ENTRADA);
      p.auto.actualizar(entrada, this.circuito, dt);
      p.nivelCruce = ZonaCruce.nivel(this.circuito.zonasCruce, p.nivelCruce, p.auto.x, p.auto.y);
      p.sumarTiempo(dt);
      this.comprobarCheckpoint(p);
    }
    if (!this.esClasificacion) this.resolverChoques();
    this.actualizarFin(dt);
  }

  comprobarCheckpoint(p) {
    if (p.terminado) return;
    const indice = p.siguienteCheckpoint;
    const zona = this.circuito.checkpoints[indice];
    const auto = p.auto;
    if (!contiene(zona, auto.x, auto.y) || auto.velocidadAdelante() <= 0) return;
    const sentido = this.circuito.sentidos[indice];
    if (auto.vx * sentido.x + auto.vy * sentido.y > 0) p.pasarPorCheckpoint(this.tiempoCarrera, this.vueltasTotales);
  }

  resolverChoques() {
    const lista = [...this.participantes.values()].filter((p) => !p.desconectado);
    const distanciaMinima = 2 * P.RADIO_COLISION;
    for (let i = 0; i < lista.length; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        if (seCruzan(lista[i].nivelCruce, lista[j].nivelCruce)) continue;
        const a = lista[i].auto;
        const b = lista[j].auto;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distancia = Math.sqrt(dx * dx + dy * dy);
        if (distancia >= distanciaMinima) continue;
        const nx = distancia > 1e-4 ? dx / distancia : 1;
        const ny = distancia > 1e-4 ? dy / distancia : 0;
        this.separar(a, b, nx, ny, distanciaMinima - distancia);
        this.repartirVelocidad(a, b, nx, ny);
      }
    }
  }

  separar(a, b, nx, ny, solapamiento) {
    const mitad = solapamiento / 2;
    const ax = a.x;
    const ay = a.y;
    a.desplazar(-nx * mitad, -ny * mitad, this.circuito);
    const movioA = (ax - a.x) * nx + (ay - a.y) * ny;
    b.desplazar(nx * (solapamiento - movioA), ny * (solapamiento - movioA), this.circuito);
  }

  repartirVelocidad(a, b, nx, ny) {
    const relativa = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (relativa >= 0) return;
    const impulso = -(1 + P.RESTITUCION_CHOQUE) * relativa / 2;
    a.vx -= impulso * nx;
    a.vy -= impulso * ny;
    b.vx += impulso * nx;
    b.vy += impulso * ny;
  }

  actualizarFin(dt) {
    let alguno = false;
    let todos = true;
    for (const p of this.participantes.values()) {
      alguno = alguno || p.terminado;
      if (!p.desconectado) todos = todos && p.terminado;
    }
    if (alguno && !this.cierreActivo) {
      this.cierreActivo = true;
      this.cierreRestante = this.esClasificacion ? Config.TIEMPO_CIERRE_CLASIFICACION : Config.TIEMPO_CIERRE;
    } else if (this.cierreActivo) {
      this.cierreRestante -= dt;
    }
    if (todos || (this.cierreActivo && this.cierreRestante <= 0)) this.estado = EstadoCarrera.TERMINADA;
  }

  clasificacion() {
    // Array.sort es estable, igual que List.sort en Java.
    return [...this.participantes.values()].sort((a, b) => this.comparar(a, b));
  }

  comparar(a, b) {
    const abandonoA = a.desconectado && !a.terminado;
    const abandonoB = b.desconectado && !b.terminado;
    if (abandonoA !== abandonoB) return abandonoA ? 1 : -1;
    if (a.terminado !== b.terminado) return a.terminado ? -1 : 1;
    if (a.terminado) return a.tiempoTotal - b.tiempoTotal;
    const porAvance = b.progreso() - a.progreso();
    if (porAvance !== 0) return porAvance;
    return this.distanciaAlProximoCheckpoint(a) - this.distanciaAlProximoCheckpoint(b);
  }

  distanciaAlProximoCheckpoint(p) {
    const c = this.circuito.checkpoints[p.siguienteCheckpoint];
    return Math.hypot(c.x + c.ancho / 2 - p.auto.x, c.y + c.alto / 2 - p.auto.y);
  }

  posicionDe(id) {
    return this.clasificacion().findIndex((p) => p.id === id) + 1;
  }

  resultados() {
    return this.clasificacion().map((p, i) => ({
      posicion: i + 1, id: p.id, nombre: p.nombre, tiempoTotal: p.tiempoTotal, mejorVuelta: p.mejorVuelta,
    }));
  }

  marcarDesconectado(id) {
    const p = this.participantes.get(id);
    if (p) p.desconectado = true;
  }

  relojCarrera() {
    return this.estado === EstadoCarrera.CUENTA_REGRESIVA ? -Math.max(0, this.cuentaRestante) : this.tiempoCarrera;
  }

  segundosCuentaRegresiva() {
    return Math.max(0, Math.ceil(this.cuentaRestante));
  }

  mostrarYa() {
    return this.estado === EstadoCarrera.EN_CURSO && this.tiempoCarrera < Config.SEGUNDOS_CARTEL_YA;
  }

  segundosCierre() {
    return Math.max(0, this.cierreRestante);
  }
}
