// Iconos de la PWA (pwa/icon-192.png, icon-512.png, apple-touch-icon.png) desde un SVG.
// Uso: node tools/iconos.mjs
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// Fondo oscuro calido, un cuadro de foto crema y la fecha naranja de las camaras de rollo.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#14110F"/>
  <rect x="86" y="96" width="340" height="300" rx="10" fill="#F4EEE2"/>
  <rect x="106" y="116" width="300" height="220" fill="#2b2420"/>
  <circle cx="256" cy="226" r="62" fill="none" stroke="#FF8A1F" stroke-width="14"/>
  <circle cx="256" cy="226" r="20" fill="#FF8A1F"/>
  <text x="400" y="440" text-anchor="end" font-family="Consolas, monospace" font-weight="700" font-size="58"
        fill="#ffb347" style="filter: drop-shadow(0 0 6px #ff6a00)">'26</text>
</svg>`;
for (const [archivo, lado] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
  await sharp(Buffer.from(svg)).resize(lado, lado).png().toFile(join(RAIZ, 'pwa', archivo));
  console.log(archivo, lado);
}
