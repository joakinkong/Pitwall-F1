// Pantallas con formularios y tablas (menú, configuración, grilla y resultados), armadas como HTML.
import { Config } from './config.js';
import * as Cat from './catalogo.js';
import { NIVELES_BOT, MODOS_GRILLA, MANUAL } from './catalogo.js';
import { formatoTiempo } from './hud.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Texto oscuro sobre fondos claros y blanco sobre oscuros (igual que Paleta.textoSobre). */
export function textoSobre(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.6 ? '#121314' : '#ffffff';
}

const gpCorto = (c) => c.gp.replace(/^GP de los /, '').replace(/^GP de /, '');
const km = (c) => String(c.km).replace('.', ',');
const boton = (texto, accion, valor = '', extra = '') =>
  `<button class="btn ${extra}" data-a="${accion}" data-v="${esc(valor)}">${texto}</button>`;

export function htmlMenu(tactil) {
  return `
  <div class="menu">
    <a class="marca-pitwall" href="../index.html" title="Volver a PIT WALL">
      <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" fill="#121314"/><g transform="translate(6,6)" fill="#ffb4a7">
        <rect x="0" y="0" width="5" height="5"/><rect x="10" y="0" width="5" height="5"/><rect x="5" y="5" width="5" height="5"/><rect x="15" y="5" width="5" height="5"/>
        <rect x="0" y="10" width="5" height="5"/><rect x="10" y="10" width="5" height="5"/><rect x="5" y="15" width="5" height="5"/><rect x="15" y="15" width="5" height="5"/></g></svg>
      <span>PIT WALL</span>
    </a>
    <div class="portada">
      <img class="logo-grande" src="img/logo-35racing.png" alt="35 Racing"/>
      <p class="sobretitulo">MINIJUEGO DE PIT WALL · MISMA PC · 1 A 2 JUGADORES</p>
      <h1>35 RACING</h1>
      <p class="bajada">Carreras 2D estilo F1 arcade en los 24 circuitos de 2026, con bots, clasificación y torneo.</p>
      ${tactil ? '<p class="aviso">En el celular se juega con botones en pantalla (un solo jugador). Ponelo en horizontal. Para dos jugadores hace falta una computadora con teclado.</p>' : ''}
      <div class="botonera-menu">
        ${boton('JUGAR', 'ir-config', '', 'primario grande')}
        <a class="btn grande" href="../index.html">VOLVER A PIT WALL</a>
      </div>
      <p class="teclas">${tactil ? 'BOTONES EN PANTALLA: GIRAR, ACELERAR Y FRENAR' : 'J1: W A S D &nbsp;·&nbsp; J2: FLECHAS &nbsp;·&nbsp; ESC: SALIR DE LA CARRERA'}</p>
    </div>
    <p class="creditos">Trazados de circuitos: f1-circuits-svg de Jules Roy (CC BY 4.0) · Sprites del entorno: Modern Exteriors de LimeZu · Proyecto escolar sin fines de lucro, no afiliado a la F1.</p>
  </div>`;
}

const botonMini = (texto, accion, valor, desactivado) =>
  `<button class="btn mini" data-a="${accion}" data-v="${esc(valor)}" ${desactivado ? 'disabled' : ''}>${texto}</button>`;

function selector(nombre, valor, menos, mas) {
  return `<div class="sel"><span class="et">${nombre}</span>${boton('‹', menos, '', 'flecha')}<b class="num">${valor}</b>${boton('›', mas, '', 'flecha')}</div>`;
}

export function htmlConfig(org, ui) {
  const personas = org.listaCompetidores().filter((c) => !c.esBot());
  const autos = org.cantidadDeAutos();
  const armaLaGrilla = org.modoGrilla === MANUAL;
  const orden = org.enOrdenDeGrilla();

  const filas = orden.map((a, lugar) => `
    <div class="fila-auto">
      <i class="franja" style="background:${Cat.colorDePiloto(a.piloto)}"></i>
      <span class="lugar">${lugar + 1}</span>
      <span class="nombre">${esc(a.nombre)}</span>
      <span class="cod">${Cat.piloto(a.piloto).codigo}</span>
      ${armaLaGrilla ? `<span class="par">${botonMini('▲', 'grilla-sube', a.id, lugar === 0)}${botonMini('▼', 'grilla-baja', a.id, lugar === orden.length - 1)}</span>` : ''}
      <span class="control">${a.esBot()
        ? `${boton(a.nivelBot.nombre, 'nivel-bot', a.id, 'mini nivel')}${boton('✕', 'quitar-bot', a.id, 'mini')}`
        : '<span class="et">PERSONA</span>'}</span>
    </div>`).join('');

  const textoGrilla = org.modoGrilla.ordinal === 1 ? 'Largada: el orden de la clasificación'
    : org.modoGrilla.ordinal === 2 ? 'Largada: se sortea antes de cada carrera'
      : 'Largada: la de esta lista. Subí y bajá con ▲ y ▼, o sorteá';

  const total = Cat.CIRCUITOS.length;
  const actual = org.circuitoElegido;
  const info = Cat.circuito(actual);
  const carrera = org.modoTorneo
    ? `<div class="sub">Torneo de ${org.calendario.length} ${org.calendario.length === 1 ? 'carrera' : 'carreras'}</div>
       <div class="suave">${org.calendario.map((c) => esc(gpCorto(Cat.circuito(c)))).join(' · ')}</div>
       <div class="sel"><span class="et">CALENDARIO</span>${boton(ui.verCalendario ? 'ELEGIR PILOTO' : 'ARMAR CALENDARIO', 'ver-calendario', '', 'ancho')}</div>`
    : `<div class="sub">${esc(info.gp)} - ${esc(info.ciudad)}</div>
       <div class="suave">${km(info)} km · ${info.curvas} curvas</div>
       ${selector('CIRCUITO', `${actual + 1} / ${total}`, 'circuito-menos', 'circuito-mas')}`;

  return `
  <div class="config">
    <header class="titular"><span class="sobretitulo">SIN RED · MISMA PC</span><h2>PRUEBA LOCAL</h2></header>
    <div class="cuerpo">
      <div class="col izq">
        <section class="tarjeta acento">
          <div class="cabecera"><span class="et">AUTOS ${autos} / ${org.capacidad} · PERSONAS ${personas.length} / ${Config.MAX_PERSONAS_LOCALES}</span>
            ${armaLaGrilla ? boton('SORTEAR GRILLA', 'sortear', '', 'mini ancho-sorteo') : ''}</div>
          ${selector('PERSONAS', personas.length, 'personas-menos', 'personas-mas')}
          ${selector('AUTOS', autos, 'autos-menos', 'autos-mas')}
          <div class="apagado">${textoGrilla}</div>
          <div class="lista-autos" id="listaAutos">${filas}</div>
        </section>
        <section class="tarjeta">
          ${carrera}
          ${selector('VUELTAS', org.vueltasElegidas, 'vueltas-menos', 'vueltas-mas')}
          ${selector('GRILLA', org.modoGrilla.nombre, 'grilla-menos', 'grilla-mas')}
          ${selector('MODO', org.modoTorneo ? 'TORNEO' : 'CARRERA', 'modo', 'modo')}
        </section>
      </div>
      <div class="col der">
        <section class="tarjeta">${org.modoTorneo && ui.verCalendario ? htmlCalendario(org) : htmlPilotos(org, ui, personas)}</section>
        <div class="botones-fin">
          ${boton(org.modoTorneo ? 'INICIAR TORNEO' : 'INICIAR CARRERA', 'iniciar', '', 'primario grande')}
          ${boton('VOLVER', 'ir-menu', '', 'grande')}
        </div>
      </div>
    </div>
    <footer class="pie"><span class="alerta" id="mensajeError">${ui.error ? esc(ui.error) : ''}</span><span class="et">J1: WASD · J2: FLECHAS · ESC: MENÚ · ENTER: INICIAR</span></footer>
  </div>`;
}

function htmlCalendario(org) {
  const cal = org.calendario.map((c, i) =>
    `<button class="btn celda" data-a="quitar-circuito" data-v="${i}" ${org.calendario.length === 1 ? 'disabled' : ''}>${i + 1}. ${esc(gpCorto(Cat.circuito(c)))}</button>`).join('');
  const hayLugar = org.calendario.length < Config.MAX_CARRERAS_TORNEO;
  const todos = Cat.CIRCUITOS.map((c, i) =>
    `<button class="btn celda" data-a="agregar-circuito" data-v="${i}" ${hayLugar ? '' : 'disabled'}>${esc(gpCorto(c))}</button>`).join('');
  return `<div class="et">CALENDARIO · TOCÁ UNA CARRERA PARA SACARLA</div><div class="grilla-cal">${cal}</div>
    <div class="et sep">CIRCUITOS · TOCÁ UNO PARA SUMARLO; SE PUEDEN REPETIR</div><div class="grilla-cal">${todos}</div>`;
}

function htmlPilotos(org, ui, personas) {
  const pestanias = personas.map((p, i) =>
    `<button class="btn pestania ${!ui.agregandoBots && ui.personaElegida === i ? 'primario' : ''}" data-a="persona" data-v="${i}">${personas.length === 1 ? 'MI PILOTO' : 'PILOTO J' + (i + 1)}</button>`).join('');
  const yo = personas[Math.min(ui.personaElegida, personas.length - 1)];
  const nivel = ui.nivelNuevoBot;
  let aviso = '';
  if (ui.agregandoBots) {
    aviso = `<div class="apagado">${org.hayLugar() ? 'TOCÁ UN PILOTO LIBRE PARA SUMARLO COMO BOT; TOCÁ UN BOT PARA SACARLO' : 'LA PARTIDA ESTÁ LLENA: SACÁ UN BOT PARA SUMAR OTRO'}</div>`;
  }
  const filas = Cat.ESCUDERIAS.map((esd, e) => {
    const botones = [0, 1].map((k) => {
      const idx = e * 2 + k;
      const duenio = org.duenioDelPiloto(idx);
      const esMio = duenio === yo;
      const deOtraPersona = duenio && !duenio.esBot() && !esMio;
      const desactivado = ui.agregandoBots ? (duenio && !duenio.esBot()) || (!duenio && !org.hayLugar()) : deOtraPersona;
      const marco = duenio && !duenio.esBot() && (esMio || ui.agregandoBots);
      let t = Cat.piloto(idx).apellido;
      if (duenio) t += ' · ' + (duenio.esBot() ? 'BOT' : 'J' + (personas.indexOf(duenio) + 1));
      return `<span class="marco ${marco ? 'mio' : ''}"><button class="btn piloto" style="background:${esd.color};color:${textoSobre(esd.color)}"
        data-a="piloto" data-v="${idx}" ${desactivado ? 'disabled' : ''}>${esc(t)}</button></span>`;
    }).join('');
    return `<div class="fila-esc"><i class="franja" style="background:${esd.color}"></i><span class="esc">${esc(esd.nombre)}</span>${botones}</div>`;
  }).join('');
  return `<div class="modos">${pestanias}<button class="btn pestania ${ui.agregandoBots ? 'primario' : ''}" data-a="agregar-bots">AGREGAR BOTS</button>
      ${ui.agregandoBots ? `<span class="et">NIVEL</span>${boton(nivel.nombre, 'nivel-nuevo', '', 'mini nivel')}` : ''}</div>${aviso}<div class="pilotos">${filas}</div>`;
}

function filaResultado(r, org, extra = '') {
  const comp = org.competidor(r.id);
  const color = comp ? Cat.colorDePiloto(comp.piloto) : '#343536';
  return `<div class="fila-res" style="border-left-color:${color}">
    <span class="pos ${r.posicion === 1 ? 'oro' : ''}">${String(r.posicion).padStart(2, '0')}</span>
    <span class="nombre">${esc(r.nombre)}</span>${extra}</div>`;
}

export function htmlGrilla(org, resultados, segundos) {
  const ref = resultados.length ? resultados[0].tiempoTotal : NaN;
  const filas = resultados.map((r) => {
    const dif = r.posicion === 1 || Number.isNaN(r.tiempoTotal) || Number.isNaN(ref) ? '' : '+' + (r.tiempoTotal - ref).toFixed(3);
    return filaResultado(r, org, `<span class="num">${formatoTiempo(r.tiempoTotal)}</span><span class="num">${dif}</span>`);
  }).join('');
  return `<div class="resultados"><header class="titular"><span class="sobretitulo">CLASIFICACIÓN FINALIZADA</span><h2>GRILLA DE LARGADA</h2></header>
    <div class="tabla ancha"><div class="encabezado"><span class="pos">POS</span><span class="nombre">PILOTO</span><span class="num">VUELTA</span><span class="num">DIFERENCIA</span></div>${filas}</div>
    <p class="sub" id="avisoGrilla">LA CARRERA EMPIEZA EN ${segundos}</p></div>`;
}

export function htmlResultados(org, resultados, mensaje = '') {
  const torneo = org.torneo;
  if (!torneo) {
    const filas = resultados.map((r) => filaResultado(r, org,
      `<span class="num">${formatoTiempo(r.tiempoTotal)}</span><span class="num">${formatoTiempo(r.mejorVuelta)}</span>`)).join('');
    return `<div class="resultados"><header class="titular"><span class="sobretitulo">CARRERA FINALIZADA</span><h2>RESULTADOS</h2></header>
      <div class="tabla ancha"><div class="encabezado"><span class="pos">POS</span><span class="nombre">PILOTO</span><span class="num">TIEMPO</span><span class="num">MEJOR VUELTA</span></div>${filas}</div>
      <div class="botones-fin">${boton('REVANCHA', 'revancha', '', 'primario grande')}${boton('VOLVER A LA CONFIGURACIÓN', 'volver-config', '', 'grande')}</div>
      <p class="suave" id="mensajeRes">${esc(mensaje) || 'La revancha corre de nuevo con la misma configuración'}</p></div>`;
  }
  const termino = !org.hayMasCarreras();
  const tabla = torneo.tabla();
  const puntosDe = new Map(tabla.map((f) => [f.id, f]));
  const carrera = `CARRERA ${torneo.numeroCarrera()} DE ${torneo.totalCarreras()}`;
  const campeon = tabla.length ? tabla[0].nombre : '';
  const filasCarrera = resultados.map((r) => filaResultado(r, org,
    `<span class="num">${formatoTiempo(r.tiempoTotal)}</span><span class="num">${formatoTiempo(r.mejorVuelta)}</span><span class="num">+${puntosDe.get(r.id) ? puntosDe.get(r.id).puntosCarrera : 0}</span>`)).join('');
  const filasTabla = tabla.map((f, i) => filaResultado({ posicion: i + 1, id: f.id, nombre: f.nombre }, org,
    `<span class="num">${f.puntos}</span><span class="num">${f.victorias}</span>`)).join('');
  const siguiente = termino ? boton('REVANCHA', 'revancha', '', 'primario grande')
    : boton('SIGUIENTE: ' + esc(Cat.circuito(torneo.circuitoSiguiente()).gp.toUpperCase()), 'siguiente', '', 'primario grande');
  return `<div class="resultados"><header class="titular"><span class="sobretitulo">${termino ? 'TORNEO FINALIZADO · ' : 'TORNEO · '}${carrera}</span>
    <h2>${termino ? 'CAMPEÓN: ' + esc(campeon) : 'RESULTADOS'}</h2></header>
    <div class="dos-tablas">
      <div class="tabla"><div class="encabezado"><span class="pos">POS</span><span class="nombre">PILOTO</span><span class="num">TIEMPO</span><span class="num">MEJOR VUELTA</span><span class="num">PTS</span></div>${filasCarrera}</div>
      <div class="tabla"><div class="encabezado"><span class="pos">POS</span><span class="nombre">PILOTO</span><span class="num">PTS</span><span class="num">GAN</span></div>${filasTabla}</div>
    </div>
    <div class="botones-fin">${siguiente}${boton('VOLVER A LA CONFIGURACIÓN', 'volver-config', '', 'grande')}</div>
    <p class="suave" id="mensajeRes">${esc(mensaje) || (termino ? 'La revancha corre de nuevo con la misma configuración' : '')}</p></div>`;
}

export { esc, gpCorto, NIVELES_BOT, MODOS_GRILLA };
