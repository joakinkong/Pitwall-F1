// Motor del juego web: bucle a paso fijo, carrera con pantalla dividida, y conexión entre las pantallas y las reglas.
import { Config } from './config.js';
import * as Cat from './catalogo.js';
import { MEDIO, NIVELES_BOT, MODOS_GRILLA } from './catalogo.js';
import { circuitoDesdeJson } from './circuito.js';
import { OrganizadorPartida, Competidor, Fase, Suceso } from './organizador.js';
import { EstadoCarrera } from './carrera.js';
import { VistaCircuito, Paleta, dibujarAuto, dibujarAureola } from './vista.js';
import { VistaEntorno, cargarRecursosEntorno } from './entorno.js';
import { ANCHO_UI, ALTO_UI, MiniMapa, dibujarPanelJugador, dibujarTorre, dibujarCartel, dibujarAyuda, formatoTiempo } from './hud.js';
import { htmlMenu, htmlConfig, htmlGrilla, htmlResultados } from './ui.js';

const PASO = 1 / Config.TICKS_POR_SEGUNDO;
const ADELANTO_CAMARA = 0.3;
const SUAVIZADO_CAMARA = 6;
const PX_POR_UNIDAD_UI = ANCHO_UI / (Config.ANCHO_MUNDO * Config.ZOOM_CAMARA); // 1,6: unidades de interfaz por unidad de mundo

const lienzo = document.getElementById('lienzo');
const ctx = lienzo.getContext('2d');
const pantalla = document.getElementById('pantalla');
const panelTactil = document.getElementById('tactil');

const circuitosCargados = new Map();
let recursosEntorno = null;
let escena = 'menu'; // menu | config | carrera | grilla | resultados
let org = null;
let ui = { verCalendario: false, agregandoBots: false, personaElegida: 0, nivelNuevoBot: MEDIO, error: '' };
let carreraVista = null;
let acumulado = 0;
let tiempoTerminada = 0;
let ultimoCuadro = 0;
const teclas = new Set();
const tactil = { acelerar: false, frenar: false, izquierda: false, derecha: false };

// Celular o tablet sin mouse; con ?tactil en la dirección se fuerza (sirve para probar en una PC).
const esTactil = (window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(hover: hover)').matches) || location.search.includes('tactil');

// ---------------- Carga de circuitos ----------------
async function cargarCircuito(archivo) {
  if (!circuitosCargados.has(archivo)) {
    const json = await fetch(`circuitos/${archivo}.json`).then((r) => {
      if (!r.ok) throw new Error('No se pudo cargar ' + archivo);
      return r.json();
    });
    const circuito = circuitoDesdeJson(json);
    let entorno = null;
    try {
      recursosEntorno = recursosEntorno || await cargarRecursosEntorno();
      entorno = new VistaEntorno(circuito, recursosEntorno);
    } catch (e) {
      console.warn('Sin entorno decorativo:', e.message);
    }
    circuitosCargados.set(archivo, { circuito, vista: new VistaCircuito(circuito, entorno) });
  }
  return circuitosCargados.get(archivo).circuito;
}

function organizadorNuevo() {
  const o = new OrganizadorPartida(cargarCircuito, Config.MAX_JUGADORES);
  const persona = new Competidor(0, 'Jugador 1', 0);
  persona.listo = true;
  o.agregar(persona);
  for (let i = 0; i < 7; i++) o.sumarBot(MEDIO, -1);
  return o;
}

// ---------------- Pantallas ----------------
function mostrar(nueva) {
  escena = nueva;
  const esCarrera = nueva === 'carrera';
  pantalla.style.display = esCarrera ? 'none' : '';
  lienzo.style.display = esCarrera ? 'block' : 'none';
  panelTactil.hidden = !(esCarrera && esTactil);
  if (nueva === 'menu') pantalla.innerHTML = htmlMenu(esTactil);
  else if (nueva === 'config') renderConfig();
}

function renderConfig() {
  const lista = document.getElementById('listaAutos');
  const desplazamiento = lista ? lista.scrollTop : 0;
  pantalla.innerHTML = htmlConfig(org, ui);
  const nueva = document.getElementById('listaAutos');
  if (nueva) nueva.scrollTop = desplazamiento;
}

function cambiar(accion) {
  ui.error = '';
  accion();
  renderConfig();
}

const personas = () => org.listaCompetidores().filter((c) => !c.esBot());

function cambiarPersonas(cantidad) {
  const actuales = personas();
  const deseada = Math.max(1, Math.min(esTactil ? 1 : Config.MAX_PERSONAS_LOCALES, cantidad)); // en el celular hay un solo juego de botones
  if (deseada > actuales.length) {
    if (!org.hayLugar()) {
      const bot = org.ultimoBot();
      if (!bot) return;
      org.quitar(bot.id);
    }
    const nueva = new Competidor(org.primerIdLibre(), 'Jugador ' + (actuales.length + 1), org.primerPilotoLibre());
    nueva.listo = true;
    org.agregar(nueva);
  } else if (deseada < actuales.length) {
    org.quitar(actuales[actuales.length - 1].id);
    ui.personaElegida = 0;
  }
}

function cambiarAutos(total) {
  const deseado = Math.max(personas().length, Math.min(org.capacidad, total));
  while (org.cantidadDeAutos() < deseado && org.sumarBot(ui.nivelNuevoBot, -1)) { /* suma bots hasta llegar */ }
  while (org.cantidadDeAutos() > deseado) {
    const bot = org.ultimoBot();
    if (!bot) break;
    org.quitar(bot.id);
  }
}

const sigNivel = (n) => NIVELES_BOT[(n.ordinal + 1) % NIVELES_BOT.length];

const acciones = {
  'ir-config': () => { mostrar('config'); },
  'ir-menu': () => mostrar('menu'),
  'personas-menos': () => cambiar(() => cambiarPersonas(personas().length - 1)),
  'personas-mas': () => cambiar(() => cambiarPersonas(personas().length + 1)),
  'autos-menos': () => cambiar(() => cambiarAutos(org.cantidadDeAutos() - 1)),
  'autos-mas': () => cambiar(() => cambiarAutos(org.cantidadDeAutos() + 1)),
  'sortear': () => cambiar(() => org.sortearGrilla()),
  'grilla-sube': (v) => cambiar(() => org.moverEnGrilla(+v, -1)),
  'grilla-baja': (v) => cambiar(() => org.moverEnGrilla(+v, 1)),
  'nivel-bot': (v) => cambiar(() => { const b = org.competidor(+v); b.nivelBot = sigNivel(b.nivelBot); }),
  'quitar-bot': (v) => cambiar(() => org.quitar(+v)),
  'circuito-menos': () => cambiar(() => org.elegirCircuito(((org.circuitoElegido - 1) % Cat.CIRCUITOS.length + Cat.CIRCUITOS.length) % Cat.CIRCUITOS.length)),
  'circuito-mas': () => cambiar(() => org.elegirCircuito((org.circuitoElegido + 1) % Cat.CIRCUITOS.length)),
  'vueltas-menos': () => cambiar(() => org.elegirVueltas(org.vueltasElegidas - 1)),
  'vueltas-mas': () => cambiar(() => org.elegirVueltas(org.vueltasElegidas + 1)),
  'grilla-menos': () => cambiar(() => org.elegirModoGrilla(MODOS_GRILLA[(org.modoGrilla.ordinal + MODOS_GRILLA.length - 1) % MODOS_GRILLA.length])),
  'grilla-mas': () => cambiar(() => org.elegirModoGrilla(MODOS_GRILLA[(org.modoGrilla.ordinal + 1) % MODOS_GRILLA.length])),
  'modo': () => cambiar(() => org.elegirModoTorneo(!org.modoTorneo)),
  'ver-calendario': () => cambiar(() => { ui.verCalendario = !ui.verCalendario; }),
  'quitar-circuito': (v) => cambiar(() => org.quitarCircuito(+v)),
  'agregar-circuito': (v) => cambiar(() => org.agregarCircuito(+v)),
  'persona': (v) => cambiar(() => { ui.agregandoBots = false; ui.personaElegida = +v; }),
  'agregar-bots': () => cambiar(() => { ui.agregandoBots = true; }),
  'nivel-nuevo': () => cambiar(() => { ui.nivelNuevoBot = sigNivel(ui.nivelNuevoBot); }),
  'piloto': (v) => cambiar(() => elegirPiloto(+v)),
  'iniciar': () => arrancar(() => org.iniciar()),
  'revancha': () => { org.volverAlLobby(); arrancar(() => org.iniciar()); },
  'siguiente': () => arrancar(() => org.siguienteCarrera()),
  'volver-config': () => { org.volverAlLobby(); mostrar('config'); },
};

function elegirPiloto(piloto) {
  const lista = personas();
  const yo = lista[Math.min(ui.personaElegida, lista.length - 1)];
  const duenio = org.duenioDelPiloto(piloto);
  if (ui.agregandoBots) {
    if (!duenio) org.sumarBot(ui.nivelNuevoBot, piloto);
    else if (duenio.esBot()) org.quitar(duenio.id);
  } else if (duenio !== yo) {
    const anterior = yo.piloto;
    yo.piloto = piloto;
    if (duenio) duenio.cambiarPiloto(anterior);
  }
}

async function arrancar(paso) {
  try {
    await paso();
  } catch (e) {
    console.error(e);
    ui.error = 'No se pudo cargar el circuito';
    if (escena === 'config') renderConfig();
    else { const m = document.getElementById('mensajeRes'); if (m) m.textContent = ui.error; }
    return;
  }
  prepararCarrera();
  mostrar('carrera');
}

pantalla.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const accion = acciones[b.dataset.a];
  if (accion) accion(b.dataset.v);
});

// ---------------- Carrera ----------------
function prepararCarrera() {
  const archivo = org.archivoCircuitoEnCurso();
  const { circuito, vista } = circuitosCargados.get(archivo);
  const ids = personas().map((p) => p.id);
  const n = ids.length;
  const camaras = ids.map((id) => {
    const lugar = org.grillaDeLargada.indexOf(id);
    const pos = circuito.posicionesLargada[org.enClasificacion ? 0 : lugar];
    return { id, x: pos.x, y: pos.y };
  });
  const controles = ids.map((_, i) => (n === 1 ? [CONTROLES.wasd, CONTROLES.flechas] : [i === 0 ? CONTROLES.wasd : CONTROLES.flechas]));
  carreraVista = {
    circuito, vista, ids, camaras, controles,
    minimapa: new MiniMapa(circuito, org.enClasificacion),
  };
  acumulado = 0;
  tiempoTerminada = 0;
}

const CONTROLES = {
  wasd: { acelerar: 'KeyW', frenar: 'KeyS', izquierda: 'KeyA', derecha: 'KeyD' },
  flechas: { acelerar: 'ArrowUp', frenar: 'ArrowDown', izquierda: 'ArrowLeft', derecha: 'ArrowRight' },
};

function leerEntradas() {
  carreraVista.ids.forEach((id, i) => {
    const e = org.entradaDe(id);
    e.acelerar = false;
    e.frenar = false;
    let izq = 0;
    let der = 0;
    for (const c of carreraVista.controles[i]) {
      e.acelerar = e.acelerar || teclas.has(c.acelerar);
      e.frenar = e.frenar || teclas.has(c.frenar);
      izq = izq || (teclas.has(c.izquierda) ? 1 : 0);
      der = der || (teclas.has(c.derecha) ? 1 : 0);
    }
    if (i === 0) { // los botones táctiles manejan al primer jugador
      e.acelerar = e.acelerar || tactil.acelerar;
      e.frenar = e.frenar || tactil.frenar;
      izq = izq || (tactil.izquierda ? 1 : 0);
      der = der || (tactil.derecha ? 1 : 0);
    }
    e.giro = izq - der;
  });
}

function pasoDeSimulacion() {
  if (escena === 'carrera') leerEntradas();
  const suceso = org.avanzar();
  if (suceso === Suceso.CUENTA) {
    prepararCarrera();
    mostrar('carrera');
  }
  if (escena === 'carrera' && org.carrera.estado === EstadoCarrera.TERMINADA) {
    tiempoTerminada += PASO;
    if (tiempoTerminada >= Config.SEGUNDOS_FIN_A_RESULTADOS) irAResultados();
  }
  if (escena === 'grilla') {
    const aviso = document.getElementById('avisoGrilla');
    if (aviso) aviso.textContent = 'LA CARRERA EMPIEZA EN ' + Math.max(0, Math.ceil(org.ticksDeGrilla / Config.TICKS_POR_SEGUNDO));
  }
}

function irAResultados() {
  const resultados = org.carrera.resultados();
  if (org.enClasificacion) {
    pantalla.innerHTML = htmlGrilla(org, resultados, Math.ceil(org.ticksDeGrilla / Config.TICKS_POR_SEGUNDO));
    escena = 'grilla';
  } else {
    pantalla.innerHTML = htmlResultados(org, resultados);
    escena = 'resultados';
  }
  pantalla.style.display = '';
  lienzo.style.display = 'none';
  panelTactil.hidden = true;
}

function salirDeLaCarrera() {
  org.volverAlLobby();
  mostrar('config');
}

// ---------------- Dibujo ----------------
function ajustarLienzo() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(window.innerWidth * dpr);
  const h = Math.round(window.innerHeight * dpr);
  if (lienzo.width !== w || lienzo.height !== h) {
    lienzo.width = w;
    lienzo.height = h;
  }
  return dpr;
}

function dibujarCarrera(alfa, dt) {
  const dpr = ajustarLienzo();
  const W = lienzo.width;
  const H = lienzo.height;
  const esc = Math.min(W / ANCHO_UI, H / ALTO_UI);
  const ox = (W - ANCHO_UI * esc) / 2;
  const oy = (H - ALTO_UI * esc) / 2;
  const { circuito, vista, ids, camaras } = carreraVista;
  const carrera = org.carrera;
  const orden = carrera.clasificacion();
  const n = ids.length;
  const pilotoDe = (id) => org.competidor(id).piloto;
  const clasificacion = org.enClasificacion;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = Paleta.FONDO;
  ctx.fillRect(0, 0, W, H);

  const ppu = esc * PX_POR_UNIDAD_UI;
  const k = 1 - Math.exp(-SUAVIZADO_CAMARA * dt);
  const ahora = performance.now();
  for (let i = 0; i < n; i++) {
    const cam = camaras[i];
    const p = carrera.participantes.get(cam.id);
    const ancho = ANCHO_UI / n * esc;
    const alto = ALTO_UI * esc;
    const x0 = ox + i * ancho;
    const mitadAncho = ancho / 2 / ppu;
    const mitadAlto = alto / 2 / ppu;
    if (p) {
      const a = p.auto;
      const objetivoX = a.xInterpolada(alfa) + a.vx * ADELANTO_CAMARA;
      const objetivoY = a.yInterpolada(alfa) + a.vy * ADELANTO_CAMARA;
      cam.x += (objetivoX - cam.x) * k;
      cam.y += (objetivoY - cam.y) * k;
    }
    const cx = Math.round(Math.max(mitadAncho, Math.min(circuito.ancho - mitadAncho, cam.x)));
    const cy = Math.round(Math.max(mitadAlto, Math.min(circuito.alto - mitadAlto, cam.y)));
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, oy, ancho, alto);
    ctx.clip();
    ctx.setTransform(ppu, 0, 0, -ppu, x0 + ancho / 2 - cx * ppu, oy + alto / 2 + cy * ppu);
    const area = { izquierda: cx - mitadAncho, derecha: cx + mitadAncho, abajo: cy - mitadAlto, arriba: cy + mitadAlto };
    vista.dibujar(ctx, area);
    dibujarAutos(orden, true, cam.id, alfa, ahora, clasificacion);
    vista.dibujarPuentes(ctx, area);
    dibujarAutos(orden, false, cam.id, alfa, ahora, clasificacion);
    ctx.restore();
  }

  // HUD en el espacio de 1280x720
  ctx.setTransform(esc, 0, 0, esc, ox, oy);
  if (n > 1) {
    ctx.fillStyle = Paleta.FONDO;
    ctx.fillRect(ANCHO_UI / 2 - 1, 0, 2, ALTO_UI);
  }
  ids.forEach((id, i) => {
    dibujarPanelJugador(ctx, 16 + i * ((ANCHO_UI - 32) / n), 16, carrera.participantes.get(id), org.competidor(id).nombre, pilotoDe(id), carrera.vueltasTotales);
  });
  dibujarTorre(ctx, orden, ids, pilotoDe, carrera.vueltasTotales, clasificacion);
  carreraVista.minimapa.dibujar(ctx, orden, ids, pilotoDe);
  if (!esTactil) dibujarAyuda(ctx, (n === 1 ? 'Flechas o WASD' : 'J1: WASD   J2: flechas') + '  ·  ESC: menú');

  let principal = '';
  let secundario = '';
  const textoTorneo = org.torneo ? `CARRERA ${org.torneo.numeroCarrera()} DE ${org.torneo.totalCarreras()}` : '';
  if (carrera.estado === EstadoCarrera.TERMINADA) {
    principal = clasificacion ? 'FIN DE LA CLASIFICACIÓN' : 'CARRERA FINALIZADA';
  } else if (carrera.estado === EstadoCarrera.CUENTA_REGRESIVA) {
    principal = String(Math.max(1, carrera.segundosCuentaRegresiva()));
    const detalle = clasificacion ? 'CLASIFICACIÓN: UNA VUELTA' : '';
    secundario = [textoTorneo, detalle].filter(Boolean).join('  ·  ');
  } else {
    principal = carrera.mostrarYa() ? '¡YA!' : '';
    const propio = carrera.participantes.get(ids[0]);
    if (clasificacion && propio && propio.terminado) secundario = `TU VUELTA: ${formatoTiempo(propio.tiempoTotal)}   ESPERANDO A LOS DEMÁS`;
    else if (carrera.cierreActivo) secundario = `CIERRE EN ${Math.ceil(carrera.segundosCierre())} s`;
  }
  dibujarCartel(ctx, principal, secundario);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  void dpr;
}

function dibujarAutos(orden, losDeAbajo, idPropio, alfa, ahora, clasificacion) {
  const ids = carreraVista.ids;
  for (let i = orden.length - 1; i >= 0; i--) {
    const p = orden[i];
    const abajo = p.nivelCruce === 1; // NivelCruce.ABAJO
    if (abajo !== losDeAbajo || p.desconectado) continue;
    if (clasificacion && !ids.includes(p.id)) continue;
    const a = p.auto;
    const x = a.xInterpolada(alfa);
    const y = a.yInterpolada(alfa);
    if (p.id === idPropio) dibujarAureola(ctx, x, y, ahora);
    dibujarAuto(ctx, x, y, a.anguloInterpolado(alfa), org.competidor(p.id).piloto);
  }
}

// ---------------- Bucle ----------------
function cuadro(t) {
  const dt = Math.min(0.25, (t - ultimoCuadro) / 1000);
  ultimoCuadro = t;
  if (escena === 'carrera' || escena === 'grilla') {
    acumulado += dt;
    while (acumulado >= PASO) {
      pasoDeSimulacion();
      acumulado -= PASO;
      if (escena !== 'carrera' && escena !== 'grilla') break;
    }
  }
  if (escena === 'carrera') dibujarCarrera(acumulado / PASO, dt);
  requestAnimationFrame(cuadro);
}

const TECLAS_DE_JUEGO = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
window.addEventListener('keydown', (e) => {
  if (escena === 'carrera' && TECLAS_DE_JUEGO.has(e.code)) e.preventDefault();
  teclas.add(e.code);
  if (e.code === 'Escape') {
    if (escena === 'carrera' || escena === 'grilla' || escena === 'resultados') salirDeLaCarrera();
    else if (escena === 'config') mostrar('menu');
  } else if (e.code === 'Enter' && escena === 'config') {
    acciones.iniciar();
  }
});
window.addEventListener('keyup', (e) => teclas.delete(e.code));
window.addEventListener('blur', () => teclas.clear());

// Botones táctiles: pointer events, así se pueden apretar varios a la vez (girar y acelerar).
for (const boton of panelTactil.querySelectorAll('[data-t]')) {
  const campo = boton.dataset.t;
  const poner = (valor) => { tactil[campo] = valor; boton.classList.toggle('activo', valor); };
  boton.addEventListener('pointerdown', (e) => { e.preventDefault(); boton.setPointerCapture(e.pointerId); poner(true); });
  for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture']) boton.addEventListener(fin, () => poner(false));
  boton.addEventListener('contextmenu', (e) => e.preventDefault());
}
panelTactil.querySelector('[data-salir]').addEventListener('click', () => { if (escena === 'carrera') salirDeLaCarrera(); });
window.addEventListener('blur', () => { for (const k of Object.keys(tactil)) tactil[k] = false; });

org = organizadorNuevo();
mostrar('menu');
requestAnimationFrame((t) => { ultimoCuadro = t; cuadro(t); });

// Para pruebas desde la consola del navegador.
window.__juego = { get org() { return org; }, get escena() { return escena; }, acciones };
