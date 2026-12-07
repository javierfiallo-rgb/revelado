// Hoja de muestra: cada foto con los 6 looks de pwa/filtros.js (el mismo codigo que usara la PWA).
// Uso: node tools/muestra_filtros.mjs            (lee muestras/originales/*.JPG, escribe muestras/hoja_<foto>.jpg)
// Necesita sharp: correr una vez `npm install` dentro de tools/.
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOOKS, aplicar, textoFecha } from '../pwa/filtros.js';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');

const W = 540, H = 405, COLS = 2;
const ORIG = join(RAIZ, 'muestras', 'originales');

function fechaExif(exif) {
  const m = exif && exif.toString('latin1').match(/(\d{4}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function etiqueta(texto) {
  return Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="${H - 34}" width="${W}" height="34" fill="rgba(0,0,0,0.55)"/>
    <text x="12" y="${H - 11}" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#fff">${esc(texto)}</text></svg>`);
}

function sello(fecha) {
  // Fecha naranja con brillo, abajo a la derecha, como las camaras de rollo.
  return Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs><filter id="b"><feGaussianBlur stdDeviation="1.6"/></filter></defs>
    <g font-family="Consolas, 'Courier New', monospace" font-size="24" font-weight="bold" text-anchor="end">
      <text x="${W - 18}" y="${H - 50}" fill="#ff7a00" filter="url(#b)">${esc(fecha)}</text>
      <text x="${W - 18}" y="${H - 50}" fill="#ffb347">${esc(fecha)}</text></g></svg>`);
}

const fotos = readdirSync(ORIG).filter((f) => /\.jpe?g$/i.test(f)).sort();
const claves = Object.keys(LOOKS);
for (const [n, archivo] of fotos.entries()) {
  const ruta = join(ORIG, archivo);
  const meta = await sharp(ruta).metadata();
  const fecha = fechaExif(meta.exif) || new Date();
  const { data } = await sharp(ruta).rotate().resize(W, H, { fit: 'cover' }).ensureAlpha().raw()
    .toBuffer({ resolveWithObject: true });
  const tiles = [{ nombre: 'Original (fabrica)', px: Buffer.from(data), fecha: false }];
  for (const k of claves) {
    const px = Buffer.from(data);
    aplicar(new Uint8ClampedArray(px.buffer, px.byteOffset, px.length), W, H, LOOKS[k], 1000 + n);
    tiles.push({ nombre: LOOKS[k].nombre, px, fecha: LOOKS[k].fecha });
  }
  const filas = Math.ceil(tiles.length / COLS);
  const capas = [];
  for (const [i, t] of tiles.entries()) {
    const sobre = [];
    if (t.fecha) sobre.push({ input: sello(textoFecha(fecha)) });
    sobre.push({ input: etiqueta(`${i}. ${t.nombre}`) });
    const img = await sharp(t.px, { raw: { width: W, height: H, channels: 4 } }).composite(sobre).png().toBuffer();
    capas.push({ input: img, left: (i % COLS) * W, top: Math.floor(i / COLS) * H });
  }
  const salida = join(RAIZ, 'muestras', `hoja_${basename(archivo, '.JPG')}.jpg`);
  await sharp({ create: { width: W * COLS, height: H * filas, channels: 3, background: '#111' } })
    .composite(capas).jpeg({ quality: 86 }).toFile(salida);
  console.log(salida, '|', textoFecha(fecha));
}
