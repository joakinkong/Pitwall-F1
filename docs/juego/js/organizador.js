// Reglas de una partida local: quiénes corren, grilla, clasificación, torneo y fases. Port de OrganizadorPartida.
// Es la misma lógica que usa el juego de escritorio; acá no hay red, solo personas en esta PC y bots.
import { Config } from './config.js';
import * as Catalogo from './catalogo.js';
import { MANUAL, CLASIFICACION, AL_AZAR } from './catalogo.js';
import { Carrera, EstadoCarrera } from './carrera.js';
import { EntradaAuto } from './auto.js';
import { RecorridoBot, PilotoBot } from './bots.js';
import { Torneo } from './torneo.js';

export const Fase = { LOBBY: 'LOBBY', CUENTA_REGRESIVA: 'CUENTA_REGRESIVA', CARRERA: 'CARRERA', GRILLA: 'GRILLA', RESULTADOS: 'RESULTADOS' };
export const Suceso = { NINGUNO: 'NINGUNO', LARGADA: 'LARGADA', FIN_CLASIFICACION: 'FIN_CLASIFICACION', FIN_CARRERA: 'FIN_CARRERA', CUENTA: 'CUENTA' };

const PASO = 1 / Config.TICKS_POR_SEGUNDO;

export class Competidor {
  constructor(id, nombre, piloto) {
    this.id = id;
    this.nombre = nombre;
    this.piloto = piloto;
    this.listo = false;
    this.nivelBot = null;
  }

  static crearBot(id, piloto, nivel) {
    const bot = new Competidor(id, Catalogo.piloto(piloto).apellido, piloto);
    bot.nivelBot = nivel;
    bot.listo = true;
    return bot;
  }

  esBot() { return this.nivelBot !== null; }

  cambiarPiloto(nuevo) {
    this.piloto = nuevo;
    if (this.esBot()) this.nombre = Catalogo.piloto(nuevo).apellido;
  }
}

export class OrganizadorPartida {
  /** @param proveedor función async (archivo) => Circuito; @param azar función () => [0,1) */
  constructor(proveedor, capacidad, azar = Math.random) {
    this.proveedor = proveedor;
    this.azar = azar;
    this.capacidad = Math.max(1, Math.min(Config.MAX_JUGADORES, capacidad));
    this.competidores = new Map();
    this.ordenGrilla = [];
    this.calendario = [];
    this.pilotosBot = new Map();
    this.entradas = new Map();
    this.grillaDeLargada = [];
    this.archivoCargado = null;
    this.circuitoCargado = null;
    this.fase = Fase.LOBBY;
    const inicial = Catalogo.indiceDeCircuito(Config.CIRCUITO);
    this.circuitoElegido = inicial >= 0 ? inicial : 0;
    this.vueltasElegidas = Config.VUELTAS;
    this.modoGrilla = MANUAL;
    this.modoTorneo = false;
    this.torneo = null;
    this.circuitoEnCurso = 0;
    this.vueltasEnCurso = 0;
    this.enClasificacion = false;
    this.ordenClasificacion = [];
    this.ticksDeGrilla = 0;
    this.carrera = null;
    this.simuloCarrera = false;
    this.cambioDeEstado = false;
  }

  // ---- Configuración ----
  elegirCircuito(c) { this.circuitoElegido = c; }
  elegirVueltas(v) { this.vueltasElegidas = Math.max(Config.MIN_VUELTAS, Math.min(Config.MAX_VUELTAS, v)); }
  elegirModoGrilla(m) { this.modoGrilla = m; }
  elegirModoTorneo(torneo) {
    this.modoTorneo = torneo;
    if (torneo && this.calendario.length === 0) this.calendario.push(this.circuitoElegido);
  }
  agregarCircuito(c) {
    if (this.calendario.length >= Config.MAX_CARRERAS_TORNEO) return false;
    this.calendario.push(c);
    return true;
  }
  quitarCircuito(lugar) {
    if (lugar < 0 || lugar >= this.calendario.length || this.calendario.length === 1) return false;
    this.calendario.splice(lugar, 1);
    return true;
  }

  // ---- Quiénes corren ----
  agregar(c) { this.competidores.set(c.id, c); }
  quitar(id) {
    const i = this.ordenGrilla.indexOf(id);
    if (i >= 0) this.ordenGrilla.splice(i, 1);
    const c = this.competidores.get(id);
    this.competidores.delete(id);
    return c;
  }
  competidor(id) { return this.competidores.get(id); }
  listaCompetidores() { return [...this.competidores.values()]; }
  cantidadDeAutos() { return this.competidores.size; }
  hayLugar() { return this.competidores.size < this.capacidad; }
  cantidadDePersonas() { return this.listaCompetidores().filter((c) => !c.esBot()).length; }
  primerIdLibre() {
    let id = 0;
    while (this.competidores.has(id)) id++;
    return id;
  }
  duenioDelPiloto(p) { return this.listaCompetidores().find((c) => c.piloto === p) || null; }

  primerPilotoLibre() {
    for (let p = 0; p < Catalogo.PILOTOS.length; p += 2) {
      if (!this.duenioDelPiloto(p) && !this.duenioDelPiloto(p + 1)) return p;
    }
    for (let p = 0; p < Catalogo.PILOTOS.length; p++) if (!this.duenioDelPiloto(p)) return p;
    return 0;
  }

  ultimoBot() {
    let ultimo = null;
    for (const c of this.competidores.values()) if (c.esBot()) ultimo = c;
    return ultimo;
  }

  sumarBot(nivel, piloto = -1) {
    if (!this.hayLugar()) return null;
    const elegido = piloto === -1 ? this.primerPilotoLibre() : piloto;
    if (!Catalogo.pilotoValido(elegido) || this.duenioDelPiloto(elegido)) return null;
    const bot = Competidor.crearBot(this.primerIdLibre(), elegido, nivel);
    this.agregar(bot);
    return bot;
  }

  // ---- Grilla ----
  sincronizarGrilla() {
    this.ordenGrilla = this.ordenGrilla.filter((id) => this.competidores.has(id));
    for (const c of this.competidores.values()) {
      if (this.ordenGrilla.includes(c.id)) continue;
      let lugar = this.ordenGrilla.length;
      if (!c.esBot()) {
        lugar = 0;
        for (let i = 0; i < this.ordenGrilla.length; i++) {
          lugar = this.competidores.get(this.ordenGrilla[i]).esBot() ? lugar : i + 1;
        }
      }
      this.ordenGrilla.splice(lugar, 0, c.id);
    }
  }

  enOrdenDeGrilla() {
    this.sincronizarGrilla();
    return this.ordenGrilla.map((id) => this.competidores.get(id));
  }

  moverEnGrilla(id, lugares) {
    this.sincronizarGrilla();
    const desde = this.ordenGrilla.indexOf(id);
    const hasta = desde + lugares;
    if (desde < 0 || Math.abs(lugares) !== 1 || hasta < 0 || hasta >= this.ordenGrilla.length) return false;
    [this.ordenGrilla[desde], this.ordenGrilla[hasta]] = [this.ordenGrilla[hasta], this.ordenGrilla[desde]];
    return true;
  }

  sortearGrilla() {
    this.sincronizarGrilla();
    for (let i = this.ordenGrilla.length - 1; i > 0; i--) {
      const j = Math.floor(this.azar() * (i + 1));
      [this.ordenGrilla[i], this.ordenGrilla[j]] = [this.ordenGrilla[j], this.ordenGrilla[i]];
    }
  }

  // ---- Desarrollo ----
  async iniciar() {
    const primero = this.modoTorneo ? this.calendario[0] : this.circuitoElegido;
    await this.cargarCircuito(primero);
    this.torneo = null;
    if (this.modoTorneo) {
      this.torneo = new Torneo(this.calendario);
      for (const c of this.enOrdenDeGrilla()) this.torneo.inscribir(c.id, c.nombre);
    }
    this.empezarCarreraEn(primero);
  }

  async siguienteCarrera() {
    const siguiente = this.torneo.circuitoSiguiente();
    await this.cargarCircuito(siguiente);
    this.torneo.pasarALaSiguiente();
    this.empezarCarreraEn(siguiente);
  }

  arrancarDesdeGrilla() { this.empezar(false); }
  hayMasCarreras() { return this.torneo !== null && this.torneo.hayMasCarreras(); }

  volverAlLobby() {
    this.carrera = null;
    this.torneo = null;
    this.enClasificacion = false;
    this.ordenClasificacion = [];
    this.fase = Fase.LOBBY;
    for (const c of this.competidores.values()) c.listo = c.esBot();
  }

  marcarDesconectado(id) { if (this.carrera) this.carrera.marcarDesconectado(id); }
  ponerEntrada(id, entrada) { this.entradas.set(id, entrada); }
  entradaDe(id) {
    if (!this.entradas.has(id)) this.entradas.set(id, new EntradaAuto());
    return this.entradas.get(id);
  }

  /** Un paso de 1/60 s. */
  avanzar() {
    this.simuloCarrera = false;
    this.cambioDeEstado = false;
    if (this.fase === Fase.GRILLA) {
      if (--this.ticksDeGrilla <= 0) {
        this.empezar(false);
        return Suceso.CUENTA;
      }
      return Suceso.NINGUNO;
    }
    if (!this.carrera || (this.fase !== Fase.CUENTA_REGRESIVA && this.fase !== Fase.CARRERA)) return Suceso.NINGUNO;
    this.decidirBots();
    const antes = this.carrera.estado;
    this.carrera.actualizar(this.entradas, PASO);
    const despues = this.carrera.estado;
    this.simuloCarrera = true;
    this.cambioDeEstado = antes !== despues;

    if (antes === EstadoCarrera.CUENTA_REGRESIVA && despues === EstadoCarrera.EN_CURSO) {
      this.fase = Fase.CARRERA;
      return Suceso.LARGADA;
    }
    if (despues === EstadoCarrera.TERMINADA && this.enClasificacion) {
      this.terminarClasificacion();
      return Suceso.FIN_CLASIFICACION;
    }
    if (despues === EstadoCarrera.TERMINADA) {
      this.fase = Fase.RESULTADOS;
      if (this.torneo) this.torneo.sumarCarrera(this.carrera.resultados(), this.abandonaron());
      return Suceso.FIN_CARRERA;
    }
    return Suceso.NINGUNO;
  }

  decidirBots() {
    for (const c of this.competidores.values()) {
      const entrada = this.entradaDe(c.id);
      if (!c.esBot()) continue;
      const p = this.carrera.participantes.get(c.id);
      if (this.carrera.estado === EstadoCarrera.EN_CURSO && !p.terminado) {
        this.pilotosBot.get(c.id).decidir(p, this.enClasificacion ? [p] : this.carrera.participantes.values(), entrada, PASO);
      }
    }
  }

  abandonaron() {
    const ids = new Set();
    for (const r of this.carrera.resultados()) {
      if (!this.competidores.has(r.id) && Number.isNaN(r.tiempoTotal)) ids.add(r.id);
    }
    return ids;
  }

  terminarClasificacion() {
    this.ordenClasificacion = this.carrera.resultados().map((r) => r.id);
    this.fase = Fase.GRILLA;
    this.ticksDeGrilla = Config.SEGUNDOS_GRILLA * Config.TICKS_POR_SEGUNDO;
  }

  empezarCarreraEn(circuito) {
    this.circuitoEnCurso = circuito;
    this.ordenClasificacion = [];
    if (this.modoGrilla === AL_AZAR) this.sortearGrilla();
    this.empezar(this.modoGrilla === CLASIFICACION);
  }

  empezar(clasificacion) {
    const circuito = this.circuitoCargado;
    this.enClasificacion = clasificacion;
    this.vueltasEnCurso = clasificacion ? Config.VUELTAS_CLASIFICACION : this.vueltasElegidas;
    this.carrera = new Carrera(circuito, this.vueltasEnCurso, clasificacion);
    const recorridos = new Map();
    this.pilotosBot.clear();
    this.grillaDeLargada = [];
    for (const c of this.ordenDeLargada()) {
      this.carrera.agregarAuto(c.id, c.nombre);
      this.grillaDeLargada.push(c.id);
      if (c.esBot()) {
        if (!recorridos.has(c.nivelBot)) recorridos.set(c.nivelBot, new RecorridoBot(circuito, c.nivelBot));
        this.pilotosBot.set(c.id, new PilotoBot(recorridos.get(c.nivelBot), c.nivelBot, Math.floor(this.azar() * 4294967296)));
      }
    }
    this.entradas.clear();
    this.fase = Fase.CUENTA_REGRESIVA;
  }

  ordenDeLargada() {
    if (this.ordenClasificacion.length === 0) return this.enOrdenDeGrilla();
    return this.ordenClasificacion.map((id) => this.competidores.get(id)).filter(Boolean);
  }

  async cargarCircuito(indice) {
    const archivo = Catalogo.circuito(indice).archivo;
    if (archivo !== this.archivoCargado) {
      this.circuitoCargado = await this.proveedor(archivo);
      this.archivoCargado = archivo;
    }
  }

  archivoCircuitoEnCurso() { return Catalogo.circuito(this.circuitoEnCurso).archivo; }
}
