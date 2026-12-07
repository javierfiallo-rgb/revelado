// Filtros de pelicula para fotos de la Kodak C183.
// Un solo codigo para la PWA (canvas ImageData) y para las muestras en Node (sharp, RGBA crudo).
// aplicar(datos, ancho, alto, look, semilla) cambia `datos` (RGBA, 0..255) en el lugar.

export const LOOKS = {
  GOLD: {
    nombre: 'Kodak Gold 200', contraste: 1.08, fade: 6, sat: 1.08,
    curvas: { r: [[0, 10], [128, 142], [255, 253]], g: [[0, 6], [128, 131], [255, 246]], b: [[0, 4], [128, 110], [255, 218]] },
    sombras: [0, 0, 0], luces: [8, 4, -6], grano: 0.035, vineta: 0.18, fecha: false,
  },
  PORTRA: {
    nombre: 'Portra 400', contraste: 0.88, fade: 16, sat: 0.82,
    curvas: { r: [[0, 8], [128, 136], [255, 250]], g: [[0, 8], [128, 129], [255, 246]], b: [[0, 12], [128, 121], [255, 236]] },
    sombras: [-2, 2, 4], luces: [6, 2, -2], grano: 0.03, vineta: 0.1, fecha: false,
  },
  SUPERIA: {
    nombre: 'Fuji Superia 400', contraste: 1.12, fade: 8, sat: 1.1,
    curvas: { r: [[0, 2], [128, 122], [255, 250]], g: [[0, 10], [128, 133], [255, 252]], b: [[0, 10], [128, 126], [255, 240]] },
    sombras: [-6, 8, 4], luces: [0, 2, -4], grano: 0.05, vineta: 0.15, fecha: false,
  },
  FLASH: {
    nombre: 'Flash 2008', contraste: 1.28, fade: 0, sat: 1.15,
    curvas: { r: [[0, 0], [128, 124], [255, 255]], g: [[0, 0], [128, 128], [255, 255]], b: [[0, 6], [128, 136], [255, 255]] },
    sombras: [0, 0, 6], luces: [0, 0, 0], grano: 0.02, vineta: 0.32, fecha: true,
  },
  DESECHABLE: {
    nombre: 'Desechable', contraste: 1.1, fade: 26, sat: 0.92,
    curvas: { r: [[0, 6], [128, 138], [255, 248]], g: [[0, 10], [128, 134], [255, 240]], b: [[0, 8], [128, 114], [255, 214]] },
    sombras: [-4, 6, 0], luces: [6, 4, -8], grano: 0.08, vineta: 0.45, fecha: true,
  },
  BYN: {
    nombre: 'Blanco y negro', contraste: 1.3, fade: 8, sat: 0,
    curvas: null, sombras: [0, 0, 0], luces: [0, 0, 0], grano: 0.09, vineta: 0.22, fecha: false,
  },
};

// Tabla de 256 valores para un canal: contraste suave (curva S), curva del canal y fade (negros lavados).
function tabla(look, puntos) {
  const t = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    let x = i / 255;
    const s = x * x * (3 - 2 * x);
    x = x + (look.contraste - 1) * 2 * (s - x);
    let y = Math.min(1, Math.max(0, x)) * 255;
    if (puntos) y = interpolar(puntos, y);
    y = look.fade + y * (1 - look.fade / 255);
    t[i] = y;
  }
  return t;
}

function interpolar(p, x) {
  for (let k = 1; k < p.length; k++) {
    if (x <= p[k][0]) {
      const [x0, y0] = p[k - 1], [x1, y1] = p[k];
      return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
  }
  return p[p.length - 1][1];
}

// Numero al azar repetible (0..1) para una celda del grano: misma foto y semilla = mismo grano.
function azar(x, y, semilla) {
  let t = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(semilla, 0x9e3779b9);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// celda: tamano del grano en pixeles. Con celda = lado largo / 1080 el grano se ve igual
// en la vista previa (1080 px) y en la foto exportada (hasta 3000 px).
export function aplicar(d, w, h, look, semilla = 1, celda = 1) {
  const c = look.curvas || {};
  const tr = tabla(look, c.r), tg = tabla(look, c.g), tb = tabla(look, c.b);
  const cx = w / 2, cy = h / 2;
  const [sr, sg, sb] = look.sombras, [lr, lg, lb] = look.luces;
  for (let y = 0; y < h; y++) {
    const dy = (y - cy) / cy;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let r = tr[d[i]], g = tg[d[i + 1]], b = tb[d[i + 2]];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = l + (r - l) * look.sat; g = l + (g - l) * look.sat; b = l + (b - l) * look.sat;
      const n = l / 255, ws = (1 - n) * (1 - n), wl = n * n;
      r += sr * ws + lr * wl; g += sg * ws + lg * wl; b += sb * ws + lb * wl;
      if (look.vineta) {
        const dx = (x - cx) / cx;
        const dist = Math.sqrt(dx * dx + dy * dy) / Math.SQRT2;
        const k = Math.min(1, Math.max(0, (dist - 0.35) / 0.65));
        const f = 1 - look.vineta * k * k * (3 - 2 * k);
        r *= f; g *= f; b *= f;
      }
      if (look.grano) {
        const peso = 1 - Math.abs(2 * n - 1) * 0.5;
        const gx = (x / celda) | 0, gy = (y / celda) | 0;
        const ruido = (azar(gx, gy, semilla) + azar(gy, gx, semilla + 7) - 1) * look.grano * 255 * peso;
        r += ruido; g += ruido; b += ruido;
      }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
  }
  return d;
}

// Texto de la fecha naranja, estilo camara de rollo: "25 11 '26".
export function textoFecha(fecha) {
  const dd = String(fecha.getDate()).padStart(2, '0');
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${dd} ${mm} '${String(fecha.getFullYear()).slice(2)}`;
}
