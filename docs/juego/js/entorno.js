// Entorno decorativo: calles y edificios en los callejeros; pasto, tribunas, ambulancias y muros en los permanentes.
// Solo se dibuja (no afecta la física). Port de DisposicionEntorno y VistaEntorno.
// Los sprites vienen del pack Modern Exteriors de LimeZu, armados en sprites/entorno.png.
import { curvasDeCircuito } from './vista.js';
import { azarConSemilla } from './bots.js';

const ESCALA = 0.7;
const MARGEN_PISTA = 8;
const CELDA = 8;
const PASO_CURVAS = 6;
const PASO_TRIBUNAS = 1;
const SEPARACION_PROTECCION = 10;
const SEPARACION_TRIBUNA = 36;
const SEPARACION_AMBULANCIA = 40;
const CURVAS_POR_AMBULANCIA = 4;
const NEUMATICOS_POR_CURVA = 4;
const RECTA_MINIMA = 24;
const CASI_RECTO = 0.97;
const PASO_VEGETACION = 110;
const ANCHO_CALLE = 64;
const SEPARACION_CALLES_X = 420;
const SEPARACION_CALLES_Y = 360;
const PASO_AUTOS = 60;
const PROBABILIDAD_AUTO = 0.4;
const MARGEN_MANZANA = 6;
const INTENTOS_EDIFICIO = 4;
const PASO_SIN_EDIFICIO = 16;

const ZONA = 512;
const BALDOSA = 48 * ESCALA / 2;
const LARGO_LINEA_CALLE = 20;
const ESPACIO_LINEA_CALLE = 20;
const GROSOR_LINEA_CALLE = 2;
const COLOR_LINEA_CALLE = 'rgb(217,212,194)';
const ROPA = ['#E8002D', '#FFEB00', '#3671C6', '#FF8700', '#27F4D2', '#F2F2F2', '#23262B', '#C94BCB'];
const ESPACIO_PUBLICO = 5;
const TAMANO_PERSONA = 3;
const OCUPACION_TRIBUNA = 0.8;
const FILAS_TRIBUNA = 4;

const mod = (a, n) => ((a % n) + n) % n;

/** Lee el atlas de LibGDX: nombre -> { x, y, w, h } en píxeles de la imagen. */
export function leerAtlas(texto) {
  const regiones = {};
  let actual = null;
  for (const linea of texto.split(/\r?\n/)) {
    if (!linea.trim()) continue;
    if (!linea.startsWith(' ') && !linea.includes(':') && !linea.endsWith('.png')) actual = linea.trim();
    else if (actual && linea.trim().startsWith('bounds:')) {
      const [x, y, w, h] = linea.split(':')[1].split(',').map((n) => parseInt(n, 10));
      regiones[actual] = { x, y, w, h };
      actual = null;
    }
  }
  return regiones;
}

class DisposicionEntorno {
  constructor(circuito, regiones) {
    this.circuito = circuito;
    this.g = circuito.geometria;
    this.tamanos = new Map(Object.entries(regiones).map(([n, r]) => [n, [r.w, r.h]]));
    this.grupos = new Map();
    for (const nombre of [...this.tamanos.keys()].sort()) {
      const grupo = nombre.substring(0, nombre.lastIndexOf('_') + 1);
      if (!this.grupos.has(grupo)) this.grupos.set(grupo, []);
      this.grupos.get(grupo).push(nombre);
    }
    // Semilla a partir de la línea central: cada circuito tiene siempre el mismo entorno.
    let semilla = 17;
    for (let i = 0; i < this.g.linea.length; i += 7) semilla = (Math.imul(semilla, 31) + Math.round(this.g.linea[i] * 10)) | 0;
    this.azar = azarConSemilla(semilla);
    this.columnas = Math.ceil(circuito.ancho / CELDA);
    this.filas = Math.ceil(circuito.alto / CELDA);
    this.ocupado = new Uint8Array(this.columnas * this.filas);
    this.enCalle = new Uint8Array(this.columnas * this.filas);
    this.curvas = curvasDeCircuito(circuito);
    this.piezas = [];
    this.calles = [];
    this.marcarPista();
    if (this.g.callejero) {
      this.armarCalles();
      this.autosEstacionados();
      this.detallesDeCurvas('barrera_', 'cartel_');
      this.tribunasEnLosBordes();
      this.manzanas();
      this.vegetacion(0.12, 0.2);
    } else {
      this.detallesDeCurvas('neumatico_', null);
      this.tribunasEnLosBordes();
      this.vallasYMuros();
      this.vegetacion(0.5, 0.3);
    }
  }

  nextInt(n) { return Math.floor(this.azar() * n); }
  radioExterior(i) { return this.g.anchos[i] / 2 + this.g.escapes[i] + this.g.muro; }

  marcarPista() {
    const g = this.g;
    for (let i = 0; i < g.muestras; i += 2) {
      const r = this.radioExterior(i) + MARGEN_PISTA;
      const x = g.linea[2 * i];
      const y = g.linea[2 * i + 1];
      for (let fila = Math.max(0, Math.floor((y - r) / CELDA) - 1); fila <= Math.min(this.filas - 1, Math.floor((y + r) / CELDA) + 1); fila++) {
        for (let col = Math.max(0, Math.floor((x - r) / CELDA) - 1); col <= Math.min(this.columnas - 1, Math.floor((x + r) / CELDA) + 1); col++) {
          const dx = Math.abs((col + 0.5) * CELDA - x) + CELDA / 2;
          const dy = Math.abs((fila + 0.5) * CELDA - y) + CELDA / 2;
          const cercaX = Math.max(0, dx - CELDA);
          const cercaY = Math.max(0, dy - CELDA);
          if (cercaX * cercaX + cercaY * cercaY < r * r) this.ocupado[fila * this.columnas + col] = 1;
        }
      }
    }
  }

  libre(grilla, x, y, ancho, alto) {
    if (x < 0 || y < 0 || x + ancho > this.circuito.ancho || y + alto > this.circuito.alto) return false;
    for (let fila = Math.floor(y / CELDA); fila <= Math.min(this.filas - 1, Math.floor((y + alto) / CELDA)); fila++) {
      for (let col = Math.floor(x / CELDA); col <= Math.min(this.columnas - 1, Math.floor((x + ancho) / CELDA)); col++) {
        if (grilla[fila * this.columnas + col]) return false;
      }
    }
    return true;
  }

  marcar(x, y, ancho, alto) {
    for (let fila = Math.floor(y / CELDA); fila <= Math.min(this.filas - 1, Math.floor((y + alto) / CELDA)); fila++) {
      for (let col = Math.floor(x / CELDA); col <= Math.min(this.columnas - 1, Math.floor((x + ancho) / CELDA)); col++) {
        this.ocupado[fila * this.columnas + col] = 1;
      }
    }
  }

  poner(nombre, x, y, sobreCalle) {
    const tam = this.tamanos.get(nombre);
    if (!tam) return false;
    const ancho = tam[0] * ESCALA;
    const alto = tam[1] * ESCALA;
    if (!this.libre(this.ocupado, x, y, ancho, alto) || (!sobreCalle && !this.libre(this.enCalle, x, y, ancho, alto))) return false;
    this.marcar(x, y, ancho, alto);
    this.piezas.push({ nombre, x, y, ancho, alto });
    return true;
  }

  alAzar(grupo) {
    const nombres = this.grupos.get(grupo);
    return nombres ? nombres[this.nextInt(nombres.length)] : null;
  }

  tangente(muestra) {
    const g = this.g;
    const n = g.muestras;
    const a = mod(muestra - 2, n);
    const b = mod(muestra + 2, n);
    const tx = g.linea[2 * b] - g.linea[2 * a];
    const ty = g.linea[2 * b + 1] - g.linea[2 * a + 1];
    const largo = Math.hypot(tx, ty);
    return [tx / largo, ty / largo];
  }

  ponerAlLado(nombre, muestra, lado, separacion) {
    const tam = this.tamanos.get(nombre);
    if (!tam) return false;
    const g = this.g;
    const i = mod(muestra, g.muestras);
    const t = this.tangente(i);
    const nx = -t[1] * lado;
    const ny = t[0] * lado;
    const ancho = tam[0] * ESCALA;
    const alto = tam[1] * ESCALA;
    const distancia = this.radioExterior(i) + MARGEN_PISTA + separacion + (Math.abs(nx) * ancho + Math.abs(ny) * alto) / 2;
    return this.poner(nombre, g.linea[2 * i] + nx * distancia - ancho / 2, g.linea[2 * i + 1] + ny * distancia - alto / 2, false);
  }

  tribunaPara(muestra, lado) {
    const t = this.tangente(muestra);
    if (Math.abs(t[0]) > Math.abs(t[1])) return t[0] * lado > 0 ? 'tribuna_abajo' : 'tribuna_arriba';
    return -t[1] * lado > 0 ? 'tribuna_izq' : 'tribuna_der';
  }

  tribunasEnLosBordes() {
    for (const lado of [1, -1]) {
      for (let i = 0; i < this.g.muestras; i += PASO_TRIBUNAS) this.ponerAlLado(this.tribunaPara(i, lado), i, lado, SEPARACION_TRIBUNA);
    }
  }

  listaDeCurvas() {
    const lista = [];
    const n = this.g.muestras;
    for (let i = 0; i < n; i++) {
      if (this.curvas[i] !== 0 && this.curvas[mod(i - 1, n)] !== this.curvas[i]) {
        let largo = 0;
        while (largo < n && this.curvas[(i + largo) % n] === this.curvas[i]) largo++;
        if (largo >= PASO_CURVAS) lista.push([(i + Math.floor(largo / 2)) % n, this.curvas[i]]);
      }
    }
    return lista;
  }

  detallesDeCurvas(proteccion, cartel) {
    const lista = this.listaDeCurvas();
    for (let c = 0; c < lista.length; c++) {
      const medio = lista[c][0];
      const afuera = -lista[c][1];
      for (let k = 0; k < NEUMATICOS_POR_CURVA; k++) {
        const nombre = this.alAzar(proteccion);
        if (nombre) this.ponerAlLado(nombre, medio + (k - Math.floor(NEUMATICOS_POR_CURVA / 2)) * 2, afuera, SEPARACION_PROTECCION);
      }
      if (c % CURVAS_POR_AMBULANCIA === 0) {
        const t = this.tangente(medio);
        const sentido = Math.abs(t[0]) > Math.abs(t[1]) ? (t[0] > 0 ? 'der' : 'izq') : (t[1] > 0 ? 'arr' : 'aba');
        this.ponerAlLado('ambulancia_' + sentido, medio, afuera, SEPARACION_AMBULANCIA);
      } else if (cartel) {
        const nombre = this.alAzar(cartel);
        if (nombre) this.ponerAlLado(nombre, medio, afuera, SEPARACION_AMBULANCIA);
      }
    }
  }

  vallasYMuros() {
    const n = this.g.muestras;
    let recta = 0;
    for (const lado of [1, -1]) {
      let desde = -1;
      for (let i = 0; i <= n; i++) {
        const t = this.tangente(i);
        const casiRecto = i < n && (Math.abs(t[0]) > CASI_RECTO || Math.abs(t[1]) > CASI_RECTO);
        if (casiRecto && desde < 0) desde = i;
        else if (!casiRecto && desde >= 0) {
          if (i - desde >= RECTA_MINIMA) {
            this.tiraDePiezas(recta % 2 === 0 ? 'valla_' : 'muro_', desde, i, lado);
            recta++;
          }
          desde = -1;
        }
      }
    }
  }

  tiraDePiezas(tipo, desde, hasta, lado) {
    const g = this.g;
    const tira = [];
    const paso = Math.hypot(g.linea[2] - g.linea[0], g.linea[3] - g.linea[1]);
    let k = desde;
    while (k < hasta) {
      const i = mod(Math.trunc(k), g.muestras);
      const t = this.tangente(i);
      const horizontal = Math.abs(t[0]) > Math.abs(t[1]);
      const nombre = tipo + (horizontal ? 'h' : 'v');
      const tam = this.tamanos.get(nombre);
      if (!tam) return;
      const ancho = tam[0] * ESCALA;
      const alto = tam[1] * ESCALA;
      const nx = -t[1] * lado;
      const ny = t[0] * lado;
      const distancia = this.radioExterior(i) + MARGEN_PISTA + SEPARACION_PROTECCION + (Math.abs(nx) * ancho + Math.abs(ny) * alto) / 2;
      const x = g.linea[2 * i] + nx * distancia - ancho / 2;
      const y = g.linea[2 * i + 1] + ny * distancia - alto / 2;
      if (this.libre(this.ocupado, x, y, ancho, alto)) tira.push({ nombre, x, y, ancho, alto });
      k += (horizontal ? ancho / Math.abs(t[0]) : alto / Math.abs(t[1])) / paso;
    }
    for (const p of tira) {
      this.marcar(p.x, p.y, p.ancho, p.alto);
      this.piezas.push(p);
    }
  }

  vegetacion(probabilidadArbol, probabilidadArbusto) {
    for (let y = 0; y < this.circuito.alto; y += PASO_VEGETACION) {
      for (let x = 0; x < this.circuito.ancho; x += PASO_VEGETACION) {
        const sorteo = this.azar();
        const px = x + this.azar() * PASO_VEGETACION * 0.6;
        const py = y + this.azar() * PASO_VEGETACION * 0.6;
        const nombre = sorteo < probabilidadArbol ? this.alAzar('arbol_')
          : sorteo < probabilidadArbol + probabilidadArbusto ? this.alAzar('arbusto_') : null;
        if (nombre) this.poner(nombre, px, py, false);
      }
    }
  }

  armarCalles() {
    const c = this.circuito;
    for (let x = SEPARACION_CALLES_X / 2; x < c.ancho; x += SEPARACION_CALLES_X) this.calles.push({ x, y: 0, ancho: ANCHO_CALLE, alto: c.alto, horizontal: false });
    for (let y = SEPARACION_CALLES_Y / 2; y < c.alto; y += SEPARACION_CALLES_Y) this.calles.push({ x: 0, y, ancho: c.ancho, alto: ANCHO_CALLE, horizontal: true });
    for (const calle of this.calles) {
      for (let fila = Math.floor(calle.y / CELDA); fila <= Math.min(this.filas - 1, Math.floor((calle.y + calle.alto) / CELDA)); fila++) {
        for (let col = Math.floor(calle.x / CELDA); col <= Math.min(this.columnas - 1, Math.floor((calle.x + calle.ancho) / CELDA)); col++) {
          this.enCalle[fila * this.columnas + col] = 1;
        }
      }
    }
  }

  autosEstacionados() {
    for (const c of this.calles) {
      const largo = c.horizontal ? c.ancho : c.alto;
      for (let p = 0; p < largo; p += PASO_AUTOS) {
        if (this.azar() >= PROBABILIDAD_AUTO) continue;
        const primerCarril = this.azar() < 0.5;
        const grupo = c.horizontal ? (primerCarril ? 'auto_der_' : 'auto_izq_') : (primerCarril ? 'auto_arr_' : 'auto_aba_');
        const nombre = this.alAzar(grupo);
        if (!nombre) continue;
        const tam = this.tamanos.get(nombre);
        const x = c.horizontal ? p : (primerCarril ? c.x + c.ancho - tam[0] * ESCALA - 2 : c.x + 2);
        const y = c.horizontal ? (primerCarril ? c.y + 2 : c.y + c.alto - tam[1] * ESCALA - 2) : p;
        this.poner(nombre, x, y, true);
      }
    }
  }

  manzanas() {
    const c = this.circuito;
    for (let y = SEPARACION_CALLES_Y / 2 + ANCHO_CALLE - SEPARACION_CALLES_Y; y < c.alto; y += SEPARACION_CALLES_Y) {
      for (let x = SEPARACION_CALLES_X / 2 + ANCHO_CALLE - SEPARACION_CALLES_X; x < c.ancho; x += SEPARACION_CALLES_X) {
        const derecha = x + SEPARACION_CALLES_X - ANCHO_CALLE;
        const techo = y + SEPARACION_CALLES_Y - ANCHO_CALLE;
        this.poner('farol_1', x + 2, y + 2, false);
        this.filaDeEdificios(Math.max(0, x) + 20, derecha, Math.max(0, y) + MARGEN_MANZANA, techo, false);
        this.filaDeEdificios(Math.max(0, x) + 20, derecha, Math.max(0, y) + MARGEN_MANZANA, techo, true);
      }
    }
  }

  filaDeEdificios(desde, derecha, piso, techo, arriba) {
    let px = desde;
    while (px < derecha) {
      let puesto = false;
      for (let intento = 0; intento < INTENTOS_EDIFICIO && !puesto; intento++) {
        const nombre = this.alAzar('edificio_');
        if (!nombre) return;
        const ancho = this.tamanos.get(nombre)[0] * ESCALA;
        const alto = this.tamanos.get(nombre)[1] * ESCALA;
        if (px + ancho <= derecha && piso + alto <= techo) {
          puesto = this.poner(nombre, px, arriba ? techo - alto - MARGEN_MANZANA : piso, false);
          if (puesto) px += ancho + MARGEN_MANZANA;
        }
      }
      if (!puesto) px += PASO_SIN_EDIFICIO;
    }
  }
}

function cargarImagen(url, intentos = 3) {
  return new Promise((resolver, rechazar) => {
    const img = new Image();
    img.onload = () => resolver(img);
    img.onerror = () => (intentos > 1
      ? setTimeout(() => cargarImagen(url, intentos - 1).then(resolver, rechazar), 300)
      : rechazar(new Error('No se pudo cargar ' + url)));
    img.src = url;
  });
}

/** Recursos compartidos por todos los circuitos: se cargan una sola vez. */
export async function cargarRecursosEntorno(base = 'sprites/') {
  const [textoAtlas, hoja, pasto, vereda, calle] = await Promise.all([
    fetch(base + 'entorno.atlas').then((r) => r.text()),
    cargarImagen(base + 'entorno.png'),
    cargarImagen(base + 'fondo_pasto.png'),
    cargarImagen(base + 'fondo_vereda.png'),
    cargarImagen(base + 'fondo_calle.png'),
  ]);
  return { regiones: leerAtlas(textoAtlas), hoja, pasto, vereda, calle };
}

export class VistaEntorno {
  constructor(circuito, recursos) {
    this.recursos = recursos;
    const disposicion = new DisposicionEntorno(circuito, recursos.regiones);
    this.calles = disposicion.calles;
    this.columnas = Math.floor(circuito.ancho / ZONA) + 1;
    this.filas = Math.floor(circuito.alto / ZONA) + 1;
    this.zonas = Array.from({ length: this.columnas * this.filas }, () => []);
    const azarPublico = (p) => azarConSemilla(Math.imul(Math.round(p.x * 100), 31) + Math.round(p.y * 100));
    for (const p of disposicion.piezas) {
      const zona = this.zonas[Math.floor(p.y / ZONA) * this.columnas + Math.floor(p.x / ZONA)];
      zona.push({ region: recursos.regiones[p.nombre], x: p.x, y: p.y, ancho: p.ancho, alto: p.alto });
      if (p.nombre.startsWith('tribuna_')) this.agregarPublico(zona, p, azarPublico(p));
    }
    this.sueloImagen = circuito.geometria.callejero ? recursos.vereda : recursos.pasto;
    this.patronSuelo = null;
    this.patronCalle = null;
  }

  agregarPublico(zona, p, azar) {
    const acostada = p.ancho > p.alto;
    const largo = acostada ? p.ancho : p.alto;
    const ancho = acostada ? p.alto : p.ancho;
    for (let fila = 0; fila < FILAS_TRIBUNA; fila++) {
      const enAncho = ancho * (fila + 0.5) / FILAS_TRIBUNA;
      for (let enLargo = ESPACIO_PUBLICO / 2; enLargo < largo - TAMANO_PERSONA; enLargo += ESPACIO_PUBLICO) {
        if (azar() < OCUPACION_TRIBUNA) {
          const x = p.x + (acostada ? enLargo : enAncho) - TAMANO_PERSONA / 2;
          const y = p.y + (acostada ? enAncho : enLargo) - TAMANO_PERSONA / 2;
          zona.push({ color: ROPA[Math.floor(azar() * ROPA.length)], x, y, ancho: TAMANO_PERSONA, alto: TAMANO_PERSONA });
        }
      }
    }
  }

  patron(ctx, imagen) {
    const p = ctx.createPattern(imagen, 'repeat');
    p.setTransform(new DOMMatrix().scale(BALDOSA / imagen.width, BALDOSA / imagen.height));
    return p;
  }

  dibujar(ctx, vista) {
    const { izquierda, derecha, abajo, arriba } = vista;
    if (!this.patronSuelo) {
      this.patronSuelo = this.patron(ctx, this.sueloImagen);
      this.patronCalle = this.patron(ctx, this.recursos.calle);
    }
    ctx.fillStyle = this.patronSuelo;
    ctx.fillRect(izquierda, abajo, derecha - izquierda, arriba - abajo);
    for (const c of this.calles) {
      const x1 = Math.max(c.x, izquierda);
      const y1 = Math.max(c.y, abajo);
      const x2 = Math.min(c.x + c.ancho, derecha);
      const y2 = Math.min(c.y + c.alto, arriba);
      if (x1 < x2 && y1 < y2) {
        ctx.fillStyle = this.patronCalle;
        ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
        this.lineaDeCalle(ctx, c, c.horizontal ? x1 : y1, c.horizontal ? x2 : y2);
      }
    }
    const desdeColumna = Math.max(0, Math.floor(izquierda / ZONA) - 1);
    const hastaColumna = Math.min(this.columnas - 1, Math.floor(derecha / ZONA));
    const desdeFila = Math.max(0, Math.floor(abajo / ZONA) - 1);
    const hastaFila = Math.min(this.filas - 1, Math.floor(arriba / ZONA));
    const hoja = this.recursos.hoja;
    for (let fila = desdeFila; fila <= hastaFila; fila++) {
      for (let columna = desdeColumna; columna <= hastaColumna; columna++) {
        for (const d of this.zonas[fila * this.columnas + columna]) {
          if (d.x < derecha && d.x + d.ancho > izquierda && d.y < arriba && d.y + d.alto > abajo) {
            if (d.region) {
              // Alto negativo: el mundo tiene el eje Y hacia arriba y la imagen hacia abajo.
              ctx.drawImage(hoja, d.region.x, d.region.y, d.region.w, d.region.h, d.x, d.y + d.alto, d.ancho, -d.alto);
            } else {
              ctx.fillStyle = d.color;
              ctx.fillRect(d.x, d.y, d.ancho, d.alto);
            }
          }
        }
      }
    }
  }

  lineaDeCalle(ctx, c, desde, hasta) {
    const paso = LARGO_LINEA_CALLE + ESPACIO_LINEA_CALLE;
    ctx.fillStyle = COLOR_LINEA_CALLE;
    for (let p = Math.floor(desde / paso) * paso; p < hasta; p += paso) {
      if (c.horizontal) ctx.fillRect(p, c.y + c.alto / 2 - GROSOR_LINEA_CALLE / 2, LARGO_LINEA_CALLE, GROSOR_LINEA_CALLE);
      else ctx.fillRect(c.x + c.ancho / 2 - GROSOR_LINEA_CALLE / 2, p, GROSOR_LINEA_CALLE, LARGO_LINEA_CALLE);
    }
  }
}
