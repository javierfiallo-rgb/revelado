// Servidor local para probar la PWA y guardar muestras. Solo escucha en 127.0.0.1 (no se ve desde la red).
// GET  /ruta          -> archivo de VINTAGE_CAM (sin salir de la carpeta)
// POST /guardar/NOMBRE.jpg -> guarda el cuerpo en muestras/NOMBRE.jpg (lo usa muestras/marcos.html)
// Uso: node tools/servidor.mjs [puerto]
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = +process.argv[2] || 8765;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.JPG': 'image/jpeg', '.css': 'text/css' };

createServer(async (req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    if (req.method === 'POST' && ruta.startsWith('/guardar/')) {
      const nombre = ruta.slice('/guardar/'.length);
      if (!/^[\w.-]+\.jpg$/.test(nombre)) { res.writeHead(400).end('nombre invalido'); return; }
      const partes = []; for await (const p of req) partes.push(p);
      await writeFile(join(RAIZ, 'muestras', nombre), Buffer.concat(partes));
      res.writeHead(200).end('ok'); return;
    }
    let archivo = resolve(RAIZ, '.' + ruta);
    if (archivo !== RAIZ && !archivo.startsWith(RAIZ + sep)) { res.writeHead(403).end(); return; }
    if (ruta.endsWith('/')) archivo = join(archivo, 'index.html');
    const datos = await readFile(archivo);
    res.writeHead(200, { 'content-type': TIPOS[extname(archivo)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(datos);
  } catch {
    res.writeHead(404).end('no encontrado');
  }
}).listen(PUERTO, '127.0.0.1', () => console.log(`http://localhost:${PUERTO}/pwa/`));
