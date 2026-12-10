// Escuderías, pilotos y circuitos de 2026 (igual que Catalogo en la versión de escritorio).
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export const ESCUDERIAS = [
  ['Mercedes', 0x27F4D2, 0x23272C, 0x27F4D2],
  ['Red Bull', 0x3671C6, 0x1E2A72, 0xFFB000],
  ['Ferrari', 0xE8002D, 0xE10600, 0xF4F4F4],
  ['McLaren', 0xFF8700, 0xFF8700, 0x17171A],
  ['Alpine', 0x0093CC, 0x0F4FA8, 0xFF78B8],
  ['Aston Martin', 0x006F62, 0x0B6B57, 0xCEDC00],
  ['Williams', 0x64C4FF, 0x1E9FE6, 0x0A1538],
  ['Racing Bulls', 0x6692FF, 0xF2F3F7, 0x1F35A8],
  ['Audi', 0x900000, 0x8F9296, 0xE8321E],
  ['Haas', 0xB6BABD, 0xF4F4F4, 0xE6002B],
  ['Cadillac', 0xE8E8E8, 0xE4E4E6, 0x111114],
].map(([nombre, color, colorAuto, colorDetalle]) => ({ nombre, color: hex(color), colorAuto: hex(colorAuto), colorDetalle: hex(colorDetalle) }));

export const PILOTOS = [
  ['George Russell', 'RUS', 63, 'gb', 0], ['Kimi Antonelli', 'ANT', 12, 'it', 0],
  ['Max Verstappen', 'VER', 1, 'nl', 1], ['Isack Hadjar', 'HAD', 6, 'fr', 1],
  ['Charles Leclerc', 'LEC', 16, 'mc', 2], ['Lewis Hamilton', 'HAM', 44, 'gb', 2],
  ['Lando Norris', 'NOR', 4, 'gb', 3], ['Oscar Piastri', 'PIA', 81, 'au', 3],
  ['Pierre Gasly', 'GAS', 10, 'fr', 4], ['Franco Colapinto', 'COL', 43, 'ar', 4],
  ['Fernando Alonso', 'ALO', 14, 'es', 5], ['Lance Stroll', 'STR', 18, 'ca', 5],
  ['Alex Albon', 'ALB', 23, 'th', 6], ['Carlos Sainz Jr.', 'SAI', 55, 'es', 6],
  ['Liam Lawson', 'LAW', 30, 'nz', 7], ['Arvid Lindblad', 'LIN', 41, 'gb', 7],
  ['Nico Hülkenberg', 'HUL', 27, 'de', 8], ['Gabriel Bortoleto', 'BOR', 5, 'br', 8],
  ['Oliver Bearman', 'BEA', 87, 'gb', 9], ['Esteban Ocon', 'OCO', 31, 'fr', 9],
  ['Sergio Pérez', 'PER', 11, 'mx', 10], ['Valtteri Bottas', 'BOT', 77, 'fi', 10],
].map(([nombre, codigo, numero, pais, escuderia]) => ({
  nombre, codigo, numero, pais, escuderia,
  apellido: nombre.replace(/^\S+\s/, '').replace(/ Jr\.$/, ''),
}));

export const CIRCUITOS = [
  ['melbourne', 'GP de Australia', 'Albert Park Circuit', 'Melbourne', 'au', 5.278, 14],
  ['shanghai', 'GP de China', 'Shanghai International Circuit', 'Shanghái', 'cn', 5.451, 16],
  ['suzuka', 'GP de Japón', 'Suzuka Circuit', 'Suzuka', 'jp', 5.807, 18],
  ['bahrain', 'GP de Baréin', 'Bahrain International Circuit', 'Sakhir', 'bh', 5.412, 15],
  ['jeddah', 'GP de Arabia Saudita', 'Jeddah Corniche Circuit', 'Yeda', 'sa', 6.174, 27],
  ['miami', 'GP de Miami', 'Miami International Autodrome', 'Miami', 'us', 5.412, 19],
  ['montreal', 'GP de Canadá', 'Circuit Gilles Villeneuve', 'Montreal', 'ca', 4.361, 14],
  ['monaco', 'GP de Mónaco', 'Circuit de Monaco', 'Montecarlo', 'mc', 3.337, 19],
  ['catalunya', 'GP de España', 'Circuit de Barcelona-Catalunya', 'Montmeló', 'es', 4.657, 14],
  ['spielberg', 'GP de Austria', 'Red Bull Ring', 'Spielberg', 'at', 4.318, 10],
  ['silverstone', 'GP de Gran Bretaña', 'Silverstone Circuit', 'Silverstone', 'gb', 5.891, 18],
  ['spa_francorchamps', 'GP de Bélgica', 'Circuit de Spa-Francorchamps', 'Stavelot', 'be', 7.004, 19],
  ['hungaroring', 'GP de Hungría', 'Hungaroring', 'Budapest', 'hu', 4.381, 14],
  ['zandvoort', 'GP de los Países Bajos', 'Circuit Zandvoort', 'Zandvoort', 'nl', 4.259, 14],
  ['monza', 'GP de Italia', 'Autodromo Nazionale Monza', 'Monza', 'it', 5.793, 11],
  ['madring', 'GP de Madrid', 'Madrid Street Circuit', 'Madrid', 'es', 5.473, 20],
  ['baku', 'GP de Azerbaiyán', 'Baku City Circuit', 'Bakú', 'az', 6.003, 20],
  ['marina_bay', 'GP de Singapur', 'Marina Bay Street Circuit', 'Singapur', 'sg', 4.940, 19],
  ['austin', 'GP de Estados Unidos', 'Circuit of the Americas', 'Austin', 'us', 5.513, 20],
  ['mexico_city', 'GP de México', 'Autódromo Hermanos Rodríguez', 'Ciudad de México', 'mx', 4.304, 17],
  ['interlagos', 'GP de Brasil', 'Interlagos Circuit', 'São Paulo', 'br', 4.309, 15],
  ['las_vegas', 'GP de Las Vegas', 'Las Vegas Strip Circuit', 'Las Vegas', 'us', 6.201, 17],
  ['lusail', 'GP de Catar', 'Lusail International Circuit', 'Lusail', 'qa', 5.419, 16],
  ['yas_marina', 'GP de Abu Dabi', 'Yas Marina Circuit', 'Abu Dabi', 'ae', 5.281, 16],
].map(([archivo, gp, nombre, ciudad, pais, km, curvas]) => ({ archivo, gp, nombre, ciudad, pais, km, curvas }));

export const pilotoValido = (p) => Number.isInteger(p) && p >= 0 && p < PILOTOS.length;
export const circuitoValido = (c) => Number.isInteger(c) && c >= 0 && c < CIRCUITOS.length;
export const piloto = (p) => PILOTOS[pilotoValido(p) ? p : 0];
export const circuito = (c) => CIRCUITOS[circuitoValido(c) ? c : 0];
export const esSegundoPiloto = (p) => pilotoValido(p) && p % 2 === 1;
export const indiceDeCircuito = (archivo) => CIRCUITOS.findIndex((c) => c.archivo === archivo);
export const colorDePiloto = (p) => ESCUDERIAS[piloto(p).escuderia].color;
export const colorAutoDePiloto = (p) => ESCUDERIAS[piloto(p).escuderia].colorAuto;
export const colorDetalleDePiloto = (p) => ESCUDERIAS[piloto(p).escuderia].colorDetalle;

// Nivel de los bots: [nombre, usoDeTrazada, margenAgarre, margenFreno, tope, segundosEntreErrores, duracionError, desvioError]
export const NIVELES_BOT = [
  ['FÁCIL', 0, 0.55, 0.5, 0.9, 9, 1, 0.75],
  ['MEDIO', 0.5, 0.72, 0.68, 0.94, 18, 0.6, 0.5],
  ['DIFÍCIL', 1, 0.9, 0.9, 1, 0, 0, 0],
].map(([nombre, usoDeTrazada, margenAgarre, margenFreno, tope, segundosEntreErrores, duracionError, desvioError], ordinal) => ({
  ordinal, nombre, usoDeTrazada, margenAgarre, margenFreno, tope, segundosEntreErrores, duracionError, desvioError,
}));
export const FACIL = NIVELES_BOT[0];
export const MEDIO = NIVELES_BOT[1];
export const DIFICIL = NIVELES_BOT[2];

export const MODOS_GRILLA = [
  { ordinal: 0, nombre: 'A MANO' },
  { ordinal: 1, nombre: 'CLASIFICACIÓN' },
  { ordinal: 2, nombre: 'AL AZAR' },
];
export const MANUAL = MODOS_GRILLA[0];
export const CLASIFICACION = MODOS_GRILLA[1];
export const AL_AZAR = MODOS_GRILLA[2];
