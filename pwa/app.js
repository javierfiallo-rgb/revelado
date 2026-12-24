// Revelado: filtros de pelicula y collage para las fotos de la Kodak C183.
// Las fotos entran desde Fotos/Archivos del telefono (el iPhone no deja a una web leer el USB).
// Nada sale del telefono: todo se procesa aca, con canvas.
import { LOOKS, aplicar, textoFecha } from './filtros.js';
import { crearEditor, ESTILOS } from './collage.js';
import { MARCOS } from './marcos.js';
import * as db from './almacen.js';

const $ = id => document.getElementById(id);
const PREVIA = 1080;      // lado largo de la vista previa
const ALTA = 3000;        // lado largo de la foto exportada (iOS limita el tamano del canvas)
const MINI = 160;         // miniaturas de los filtros
const MAX_FOTOS = 30;     // por album: el iPhone tiene memoria limitada para tantas fotos abiertas
const MAX_COLLAGE = 12;

let album = null;         // album abierto { id, nombre, creado }
const fotos = [];         // fotos del album abierto: lo guardado (ver almacen.js) + img
let actual = -1;
let base = null;          // ImageData original de la vista previa
const cacheLook = {};     // look -> ImageData filtrada (de la foto actual)

// ---------- utilidades ----------
function cargarImagen(file) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); ok(im); };
    im.onerror = () => { URL.revokeObjectURL(url); mal(new Error('no abre')); };
    im.src = url;
  });
}

// Fecha de la foto: se lee del EXIF (DateTimeOriginal). Si no esta, la fecha del archivo.
async function fechaDe(file) {
  try {
    const txt = new TextDecoder('latin1').decode(await file.slice(0, 131072).arrayBuffer());
    const m = txt.match(/(\d{4}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}/);
    if (m && +m[1] > 1990) return new Date(+m[1], +m[2] - 1, +m[3]);
  } catch { /* sin EXIF */ }
  return new Date(file.lastModified || Date.now());
}

function lienzoDe(img, lado) {
  const s = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const semillaDe = f => [...f.nombre].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7);

// Mezcla el original con el filtrado segun la intensidad (0..100).
function mezclar(orig, filt, intensidad, destino) {
  const k = intensidad / 100, o = orig.data, f = filt.data, d = destino.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = o[i] + (f[i] - o[i]) * k; d[i + 1] = o[i + 1] + (f[i + 1] - o[i + 1]) * k;
    d[i + 2] = o[i + 2] + (f[i + 2] - o[i + 2]) * k; d[i + 3] = 255;
  }
  return destino;
}

function dibujarFecha(ctx, w, h, texto) {
  const t = Math.round(Math.max(w, h) * 0.034);
  ctx.save();
  ctx.font = `bold ${t}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  const x = w - t * 1.3, y = h - t * 1.2;
  ctx.shadowColor = '#ff6a00'; ctx.shadowBlur = t * 0.45; ctx.fillStyle = '#ff8a1f';
  ctx.fillText(texto, x, y);
  ctx.shadowBlur = 0; ctx.fillStyle = '#ffb347';
  ctx.fillText(texto, x, y);
  ctx.restore();
}

const usaFecha = f => f.conFecha ?? LOOKS[f.look].fecha;

const conMarco = (f, c) => MARCOS[f.marco].dibujar(c, { fecha: textoFecha(f.fecha), numero: fotos.indexOf(f) + 1 });

// Algunos marcos recortan la foto (Polaroid la deja cuadrada). Con un marco puesto, el usuario ubica
// la foto con los dedos: f.encuadre = { x, y } (0..1, donde cae el recorte; 0.5 = centro) y zoom (1..3).
// Si la fecha se pone antes, el recorte se la lleva. Por eso: primero se recorta, despues la fecha.
const CENTRADO = { x: 0.5, y: 0.5, zoom: 1 };
const mueve = f => f.marco !== 'NINGUNO';
const encuadreDe = f => (mueve(f) && f.encuadre) || CENTRADO;

// La ventana del marco dentro de la foto (ancho x alto, en px de la foto), antes del zoom.
function ventana(f, cw, ch) {
  const a = MARCOS[f.marco].aspecto?.({ width: cw, height: ch }) ?? cw / ch;
  return { w: Math.min(cw, Math.round(ch * a)), h: Math.min(ch, Math.round(cw / a)) };
}

function recorte(f, c) {
  const { w, h } = ventana(f, c.width, c.height), e = encuadreDe(f);
  if (w === c.width && h === c.height && e.zoom === 1) return c;
  const sw = w / e.zoom, sh = h / e.zoom;
  const r = document.createElement('canvas'); r.width = w; r.height = h;
  r.getContext('2d').drawImage(c, (c.width - sw) * e.x, (c.height - sh) * e.y, sw, sh, 0, 0, w, h);
  return r;
}

// Revela una foto completa (alta o la medida pedida) y devuelve el canvas.
// El collage pide la foto sin marco (el collage pone su propio borde).
function revelar(f, lado, marco = true) {
  const c = lienzoDe(f.img, lado), ctx = c.getContext('2d');
  const orig = ctx.getImageData(0, 0, c.width, c.height);
  const filt = new ImageData(new Uint8ClampedArray(orig.data), c.width, c.height);
  aplicar(filt.data, c.width, c.height, LOOKS[f.look], semillaDe(f), Math.max(1, Math.max(c.width, c.height) / PREVIA));
  ctx.putImageData(f.intensidad >= 100 ? filt : mezclar(orig, filt, f.intensidad, filt), 0, 0);
  if (!marco) { if (usaFecha(f)) dibujarFecha(ctx, c.width, c.height, textoFecha(f.fecha)); return c; }
  const r = recorte(f, c);
  if (usaFecha(f)) dibujarFecha(r.getContext('2d'), r.width, r.height, textoFecha(f.fecha));
  return conMarco(f, r);
}

const aBlob = c => new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92));
const nombreSalida = (f, extra = '') => f.nombre.replace(/\.[^.]+$/, '') + '_' + f.look.toLowerCase() + extra + '.jpg';

// Descarga los archivos (en el iPhone quedan en la app Archivos → Descargas).
async function descargar(archivos) {
  for (const a of archivos) {
    const link = document.createElement('a'); link.href = URL.createObjectURL(a); link.download = a.name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    await new Promise(r => setTimeout(r, 400));   // varios archivos seguidos: el navegador necesita una pausa
  }
  return 'descargado';
}

// iPhone: la hoja de Compartir tiene "Guardar imagen" (va a Fotos) e Instagram. Sin hoja, se descarga.
async function compartir(archivos) {
  if (navigator.canShare && navigator.canShare({ files: archivos })) {
    try { await navigator.share({ files: archivos }); return 'ok'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelado'; }
  }
  return descargar(archivos);
}

const aviso = (t, ms = 3500) => {
  $('avisoTxt').textContent = t; $('aviso').hidden = !t;
  clearTimeout(aviso.t); if (t && ms) aviso.t = setTimeout(() => { $('aviso').hidden = true; }, ms);
};
$('avisoX').onclick = () => { clearTimeout(aviso.t); $('aviso').hidden = true; };

// Pantalla fija en iPhone: Safari ignora user-scalable=no, asi que se frena el gesto de pellizcar.
// El collage usa sus propios controles, no el zoom del navegador.
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });

// ---------- guardar en el telefono ----------
const sinEspacio = () => aviso('No se pudo guardar. Puede que el iPhone esté sin espacio.', 6000);
const registro = f => ({ id: f.id, album: f.album, blob: f.blob, mini: f.mini, nombre: f.nombre, fecha: +f.fecha,
  look: f.look, intensidad: f.intensidad, conFecha: f.conFecha, marco: f.marco, encuadre: f.encuadre, orden: f.orden });
let albumCambio = false;   // el collage vuelve a leer las fotos si cambiaron en Revelar
const guardarFoto = f => { albumCambio = true; return db.guardar('fotos', registro(f)).catch(sinEspacio); };
const nuevoId = () => crypto.randomUUID();
const porOrden = (a, b) => a.orden - b.orden;
const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

// Miniatura guardada (blob) en una <img>; la URL se libera cuando la imagen carga.
function imgDe(blob) {
  const im = document.createElement('img'); im.alt = '';
  if (blob) { im.src = URL.createObjectURL(blob); im.onload = () => URL.revokeObjectURL(im.src); }
  return im;
}
function tarjeta(blob, titulo, detalle, alTocar) {
  const b = document.createElement('button'); b.className = 'tarjeta';
  const t = document.createElement('span'), bt = document.createElement('b'), sm = document.createElement('small');
  bt.textContent = titulo; sm.textContent = detalle; t.append(bt, sm);
  b.append(blob ? imgDe(blob) : Object.assign(document.createElement('div'), { className: 'sinFoto' }), t);
  b.onclick = alTocar;
  return b;
}
const textoAyuda = t => Object.assign(document.createElement('p'), { className: 'ayuda', textContent: t });

// ---------- pestanas ----------
async function pestana(nombre) {
  for (const p of ['revelar', 'collage']) {
    $('vista-' + p).hidden = p !== nombre;
    $('tab-' + p).classList.toggle('activo', p === nombre);
  }
  scrollTo(0, 0);
  if (nombre !== 'collage') return;
  if (!proyecto) return listarProyectos();
  if (albumCambio) {           // cambiaron peliculas o fotos en Revelar: el collage se vuelve a revelar
    albumCambio = false;
    const c = collage; await abrirProyecto(proyecto);
    if (c && proyecto.collages.includes(c)) abrirCollage(c);
  }
}
$('tab-revelar').onclick = () => pestana('revelar');
$('tab-collage').onclick = () => pestana('collage');

// ---------- albumes ----------
function vistaRevelar(v) { $('albumes').hidden = v !== 'lista'; $('album').hidden = v !== 'album'; scrollTo(0, 0); }

async function listarAlbumes() {
  const albumes = (await db.todos('albumes')).sort((a, b) => b.creado - a.creado);
  const lista = $('listaAlbumes'); lista.textContent = '';
  for (const a of albumes) {
    const fs = (await db.fotosDe(a.id)).sort(porOrden);
    lista.appendChild(tarjeta(fs[0]?.mini, a.nombre, plural(fs.length, 'foto', 'fotos'), () => abrirAlbum(a)));
  }
  $('ayudaFotos').hidden = albumes.length > 0;
}

$('nuevoAlbum').onsubmit = async e => {
  e.preventDefault();
  const nombre = $('nombreAlbum').value.trim();
  if (!nombre) { $('nombreAlbum').focus(); aviso('Escribí un nombre para el álbum.'); return; }
  const a = { id: nuevoId(), nombre, creado: Date.now() };
  try { await db.guardar('albumes', a); } catch { return sinEspacio(); }
  db.pedirPersistente();
  $('nombreAlbum').value = ''; $('nombreAlbum').blur();
  abrirAlbum(a);
};

async function abrirAlbum(a) {
  album = a; fotos.length = 0; actual = -1;
  $('tituloAlbum').textContent = a.nombre; vistaRevelar('album');
  $('vacio').hidden = $('editor').hidden = true;
  aviso('Abriendo álbum…', 0);
  for (const r of (await db.fotosDe(a.id)).sort(porOrden)) {
    try { fotos.push({ ...r, fecha: new Date(r.fecha), img: await cargarImagen(r.blob) }); } catch { /* foto danada: se saltea */ }
  }
  aviso('');
  mostrarAlbum(0);
}

function mostrarAlbum(i) {
  $('vacio').hidden = fotos.length > 0; $('editor').hidden = !fotos.length;
  $('compartirAlbumTxt').textContent = `${plural(fotos.length, 'foto', 'fotos')} con su película y marco`;
  if (!fotos.length) actual = -1;
  tiraFotos();
  if (fotos.length) seleccionar(Math.max(0, Math.min(i, fotos.length - 1)));
}

$('volverAlbumes').onclick = () => { album = null; fotos.length = 0; actual = -1; vistaRevelar('lista'); listarAlbumes(); };
$('renombrarAlbum').onclick = () => {
  const n = prompt('Nombre del álbum', album.nombre)?.trim();
  if (!n) return;
  album.nombre = n; $('tituloAlbum').textContent = n;
  db.guardar('albumes', album).catch(sinEspacio);
};
$('borrarAlbum').onclick = async () => {
  if (!confirm(`¿Borrar el álbum "${album.nombre}" y sus ${plural(fotos.length, 'foto', 'fotos')}?\n\nSe borran solo de esta app. Tus fotos en la app Fotos no se tocan.`)) return;
  try { await db.borrarAlbum(album.id); } catch { return aviso('No se pudo borrar. Probá de nuevo.'); }
  albumCambio = true;
  $('volverAlbumes').onclick();
  aviso('Álbum borrado.');
};

// ---------- elegir fotos ----------
$('elegir').onclick = () => $('archivo').click();
$('elegir2').onclick = () => $('archivo').click();
$('archivo').addEventListener('change', async () => {
  const lista = [...$('archivo').files].slice(0, MAX_FOTOS - fotos.length); $('archivo').value = '';
  if (!lista.length) { if (fotos.length >= MAX_FOTOS) aviso(`Máximo ${MAX_FOTOS} fotos por álbum. Creá otro álbum para el resto.`); return; }
  let malas = 0, sinLugar = false;
  for (const [n, file] of lista.entries()) {
    aviso(`Guardando ${n + 1} de ${lista.length}…`, 0);
    try {
      const orig = await cargarImagen(file);
      // se guarda una copia de hasta 3000 px (la medida que se exporta) y una miniatura para las listas
      const tal = Math.max(orig.naturalWidth, orig.naturalHeight) <= ALTA && file.type === 'image/jpeg';
      const blob = tal ? file : await aBlob(lienzoDe(orig, ALTA));
      const f = { id: nuevoId(), album: album.id, blob, mini: await aBlob(lienzoDe(orig, 240)), nombre: file.name || 'foto.jpg',
        fecha: await fechaDe(file), look: 'GOLD', intensidad: 100, conFecha: null, marco: 'NINGUNO', encuadre: null, orden: Date.now() + n };
      try { await db.guardar('fotos', registro(f)); } catch { sinLugar = true; break; }
      f.img = tal ? orig : await cargarImagen(blob);
      fotos.push(f); albumCambio = true;
    } catch { malas++; }
  }
  if (sinLugar) sinEspacio();
  else aviso(malas ? `${malas} foto(s) no se pudieron abrir. Usá JPG o PNG.` : '');
  mostrarAlbum(actual < 0 ? 0 : actual);
});

function tiraFotos() {
  const tira = $('tira'); tira.textContent = '';
  fotos.forEach((f, i) => {
    const b = document.createElement('button');
    b.className = 'mini' + (i === actual ? ' activo' : ''); b.setAttribute('aria-label', 'Foto ' + (i + 1));
    const c = lienzoDe(f.img, 120); b.appendChild(c);
    b.onclick = () => seleccionar(i);
    tira.appendChild(b);
  });
  $('cuenta').textContent = `${fotos.length} foto${fotos.length === 1 ? '' : 's'}`;
}

// ---------- revelar (vista previa) ----------
function seleccionar(i) {
  actual = i;
  [...$('tira').children].forEach((b, k) => b.classList.toggle('activo', k === i));
  const f = fotos[i], lz = lienzoDe(f.img, PREVIA);
  base = lz.getContext('2d').getImageData(0, 0, lz.width, lz.height);
  for (const k in cacheLook) delete cacheLook[k];
  chipsFiltros();
  $('intensidad').value = f.intensidad;
  pintarPrevia();
}

function filtrada(look) {
  if (!cacheLook[look]) {
    const im = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
    aplicar(im.data, im.width, im.height, LOOKS[look], semillaDe(fotos[actual]), 1);
    cacheLook[look] = im;
  }
  return cacheLook[look];
}

let pedido = 0;
function pintarPrevia() {
  cancelAnimationFrame(pedido);
  pedido = requestAnimationFrame(() => {
    const f = fotos[actual], filt = filtrada(f.look);
    const tmp = document.createElement('canvas'); tmp.width = base.width; tmp.height = base.height;
    const t = tmp.getContext('2d');
    t.putImageData(f.intensidad >= 100 ? filt : mezclar(base, filt, f.intensidad, new ImageData(base.width, base.height)), 0, 0);
    const r = recorte(f, tmp);
    if (usaFecha(f)) dibujarFecha(r.getContext('2d'), r.width, r.height, textoFecha(f.fecha));
    const final = conMarco(f, r), c = $('previa');
    c.width = final.width; c.height = final.height; c.getContext('2d').drawImage(final, 0, 0);
    c.classList.toggle('mueve', mueve(f)); $('encuadre').hidden = !mueve(f);
    $('fecha').checked = usaFecha(f);
    $('vIntensidad').textContent = f.intensidad + '%';
    [...$('chips').children].forEach(b => b.classList.toggle('activo', b.dataset.look === f.look));
    [...$('marcos').children].forEach(b => b.classList.toggle('activo', b.dataset.marco === f.marco));
  });
}

function chipsFiltros() {
  const f = fotos[actual], chips = $('chips'); chips.textContent = '';
  const chica = lienzoDe(f.img, MINI), d0 = chica.getContext('2d').getImageData(0, 0, chica.width, chica.height);
  for (const [k, look] of Object.entries(LOOKS)) {
    const b = document.createElement('button'); b.className = 'chip'; b.dataset.look = k;
    const c = document.createElement('canvas'); c.width = chica.width; c.height = chica.height;
    const im = new ImageData(new Uint8ClampedArray(d0.data), c.width, c.height);
    aplicar(im.data, c.width, c.height, look, 1, 1);
    c.getContext('2d').putImageData(im, 0, 0);
    const span = document.createElement('span'); span.textContent = look.nombre;
    b.append(c, span);
    b.onclick = () => { f.look = k; f.conFecha = null; pintarPrevia(); guardarFoto(f); };
    chips.appendChild(b);
  }
}

$('intensidad').addEventListener('input', () => { fotos[actual].intensidad = +$('intensidad').value; pintarPrevia(); });
$('intensidad').addEventListener('change', () => guardarFoto(fotos[actual]));
$('fecha').addEventListener('change', () => { fotos[actual].conFecha = $('fecha').checked; pintarPrevia(); guardarFoto(fotos[actual]); });
$('todas').onclick = () => {
  const f = fotos[actual];
  for (const g of fotos) { g.look = f.look; g.intensidad = f.intensidad; g.conFecha = f.conFecha; g.marco = f.marco; guardarFoto(g); }
  aviso(`${LOOKS[f.look].nombre} + ${MARCOS[f.marco].nombre.toLowerCase()} en las ${fotos.length} fotos.`);
};
$('quitarFoto').onclick = async () => {
  if (!confirm('¿Quitar esta foto del álbum?\n\nSe quita solo de esta app. Tu foto en la app Fotos no se toca.')) return;
  try { await db.borrar('fotos', fotos[actual].id); } catch { return aviso('No se pudo quitar. Probá de nuevo.'); }
  fotos.splice(actual, 1); albumCambio = true;
  mostrarAlbum(actual);
};

for (const [k, m] of Object.entries(MARCOS)) {
  const b = document.createElement('button'); b.textContent = m.nombre; b.dataset.marco = k;
  b.onclick = () => { if (actual >= 0) { fotos[actual].marco = k; pintarPrevia(); guardarFoto(fotos[actual]); } };
  $('marcos').appendChild(b);
}

// ---------- ubicar la foto dentro del marco ----------
// Con un marco puesto: 1 dedo arrastra la foto dentro de la ventana del marco; 2 dedos (pellizcar) la acercan.
const dedos = new Map();
let toque = null;
const limite = (v, a, b) => Math.min(b, Math.max(a, v));
const centro = ps => ({ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length });
const separacion = ps => ps.length > 1 ? Math.hypot(ps[1].x - ps[0].x, ps[1].y - ps[0].y) : 0;
// Cada vez que entra o sale un dedo, el gesto arranca de nuevo desde donde esta la foto (asi no salta).
function empezarToque() {
  const ps = [...dedos.values()];
  toque = ps.length ? { e: { ...encuadreDe(fotos[actual]) }, p: centro(ps), d: separacion(ps) } : null;
}
$('previa').addEventListener('pointerdown', e => {
  if (actual < 0 || !mueve(fotos[actual])) return;
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); $('previa').setPointerCapture(e.pointerId);
  empezarToque();
});
$('previa').addEventListener('pointermove', e => {
  if (!toque || !dedos.has(e.pointerId)) return;
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const f = fotos[actual], ps = [...dedos.values()], t = toque;
  const zoom = ps.length > 1 && t.d ? limite(t.e.zoom * separacion(ps) / t.d, 1, 3) : t.e.zoom;
  // px de la pantalla -> px de la foto (la vista previa muestra la ventana del marco 1 a 1)
  const k = $('previa').width / $('previa').getBoundingClientRect().width / zoom;
  const m = centro(ps), v = ventana(f, base.width, base.height);
  const sobraX = base.width - v.w / zoom, sobraY = base.height - v.h / zoom;   // cuanto se puede correr
  f.encuadre = {
    x: sobraX > 1 ? limite(t.e.x - (m.x - t.p.x) * k / sobraX, 0, 1) : 0.5,
    y: sobraY > 1 ? limite(t.e.y - (m.y - t.p.y) * k / sobraY, 0, 1) : 0.5,
    zoom,
  };
  pintarPrevia();
});
const soltarDedo = e => {
  if (!dedos.delete(e.pointerId)) return;
  empezarToque();
  if (!dedos.size) guardarFoto(fotos[actual]);
};
$('previa').addEventListener('pointerup', soltarDedo);
$('previa').addEventListener('pointercancel', soltarDedo);
$('centrar').onclick = () => { if (actual >= 0) { fotos[actual].encuadre = null; pintarPrevia(); guardarFoto(fotos[actual]); } };

// ---------- compartir ----------
// En dos pasos: iOS solo abre la hoja de Compartir si se toca justo antes, y revelar en alta tarda.
// Primero se prepara; despues "Compartir en redes" abre la hoja del iPhone con Instagram, WhatsApp, etc.
let listos = null, ocupado = false;
function abrirListo(archivos, texto) { listos = archivos; $('listoTxt').textContent = texto; $('listo').hidden = false; }
async function preparar(cuales, texto) {
  if (ocupado) return;
  ocupado = true;
  try {
    const archivos = [];
    for (const [n, f] of cuales.entries()) {
      aviso(cuales.length > 1 ? `Revelando ${n + 1} de ${cuales.length}…` : 'Revelando…', 0);
      await new Promise(r => setTimeout(r, 30));
      archivos.push(new File([await aBlob(revelar(f, ALTA))], nombreSalida(f), { type: 'image/jpeg' }));
    }
    aviso('');
    abrirListo(archivos, texto);
  } catch {
    aviso('No se pudo revelar. Probá con menos fotos a la vez.');
  } finally { ocupado = false; }
}
$('guardar').onclick = () => preparar([fotos[actual]], 'Foto lista.');
$('compartirFoto').onclick = () => preparar([fotos[actual]], 'Foto lista para compartir.');
$('compartirAlbum').onclick = () => preparar(fotos, `"${album.nombre}": ${plural(fotos.length, 'foto lista', 'fotos listas')}.`);

const cerrarListo = () => { $('listo').hidden = true; listos = null; };
const compartirListos = async () => {
  if (!listos) return;
  const r = await compartir(listos);
  if (r !== 'cancelado') cerrarListo();
};
$('compartir').onclick = compartirListos;
$('guardarFotos').onclick = compartirListos;
$('descargar').onclick = () => { if (listos) descargar(listos); };
$('cerrarListo').onclick = cerrarListo;
$('listoX').onclick = cerrarListo;
$('listo').addEventListener('click', e => { if (e.target === $('listo')) cerrarListo(); });   // tocar afuera cierra
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('listo').hidden) cerrarListo();
  if (!$('selector').hidden) cerrarSelector();
});

// ---------- proyectos de collage ----------
const editor = crearEditor($('lienzo'), {
  controles: $('cControles'), sinSeleccion: $('cSinSel'), tam: $('cTam'), giro: $('cGiro'), zoom: $('cZoom'),
  modoMover: $('cMover'), modoEncuadrar: $('cEncuadrar'), alFrente: $('cFrente'), atras: $('cAtras'), deshacer: $('cDeshacer'),
  cambio: () => cambioCollage(),
});
let proyecto = null, collage = null;
const cargadas = new Map();    // id de foto -> foto del proyecto (con img cuando hace falta)
const reveladas = new Map();   // id de foto -> foto revelada para el collage (sin marco)
const guardarProyecto = () => db.guardar('proyectos', proyecto).catch(sinEspacio);

function vistaCollage(v) {
  $('proyectos').hidden = v !== 'lista'; $('proyecto').hidden = v !== 'proyecto'; $('cEditor').hidden = v !== 'editor';
  scrollTo(0, 0);
}

async function listarProyectos() {
  vistaCollage('lista');
  const ps = (await db.todos('proyectos')).sort((a, b) => b.creado - a.creado);
  const lista = $('listaProyectos'); lista.textContent = '';
  for (const p of ps) {
    let portada = p.collages.find(c => c.mini)?.mini;
    if (!portada && p.fotos[0]) portada = (await db.uno('fotos', p.fotos[0]))?.mini;
    lista.appendChild(tarjeta(portada, p.nombre, `${plural(p.fotos.length, 'foto', 'fotos')} · ${plural(p.collages.length, 'collage', 'collages')}`, () => abrirProyecto(p)));
  }
}

$('nuevoProyecto').onsubmit = async e => {
  e.preventDefault();
  const nombre = $('nombreProyecto').value.trim();
  if (!nombre) { $('nombreProyecto').focus(); aviso('Escribí un nombre para el proyecto.'); return; }
  const p = { id: nuevoId(), nombre, creado: Date.now(), fotos: [], collages: [] };
  try { await db.guardar('proyectos', p); } catch { return sinEspacio(); }
  db.pedirPersistente();
  $('nombreProyecto').value = ''; $('nombreProyecto').blur();
  await abrirProyecto(p);
  elegirFotosProyecto();
};

async function abrirProyecto(p) {
  proyecto = p; collage = null; cargadas.clear(); reveladas.clear(); albumCambio = false;
  const vivas = [];
  for (const id of p.fotos) { const r = await db.uno('fotos', id); if (r) vivas.push(r); }
  if (vivas.length !== p.fotos.length) quitarDelProyecto(new Set(vivas.map(r => r.id)));   // se borraron de su album
  for (const r of vivas) cargadas.set(r.id, { ...r, fecha: new Date(r.fecha) });
  $('tituloProyecto').textContent = p.nombre;
  mostrarProyecto();
}

// Deja en el proyecto (y en sus collages) solo las fotos de `quedan`. Un collage que pierde fotos se vuelve a armar.
function quitarDelProyecto(quedan) {
  proyecto.fotos = proyecto.fotos.filter(id => quedan.has(id));
  for (const c of proyecto.collages) {
    const antes = c.fotos.length; c.fotos = c.fotos.filter(id => quedan.has(id));
    if (c.fotos.length !== antes) c.L = null;
  }
  proyecto.collages = proyecto.collages.filter(c => c.fotos.length);
  guardarProyecto();
}

function mostrarProyecto() {
  vistaCollage('proyecto');
  $('cuentaProyecto').textContent = `· ${proyecto.fotos.length}`;
  const tira = $('tiraProyecto'); tira.textContent = '';
  for (const id of proyecto.fotos) {
    const b = document.createElement('button'); b.className = 'mini'; b.setAttribute('aria-label', 'Cambiar fotos del proyecto');
    b.appendChild(imgDe(cargadas.get(id).mini)); b.onclick = elegirFotosProyecto;
    tira.appendChild(b);
  }
  const lista = $('listaCollages'); lista.textContent = '';
  proyecto.collages.forEach((c, k) => lista.appendChild(
    tarjeta(c.mini, `Collage ${k + 1}`, `${ESTILOS[c.estilo].nombre} · ${plural(c.fotos.length, 'foto', 'fotos')}`, () => abrirCollage(c))));
  if (!proyecto.collages.length) {
    lista.appendChild(textoAyuda(proyecto.fotos.length ? 'Todavía no hay collages. Tocá Nuevo collage.' : 'Primero sumá fotos con el botón +.'));
  }
}

$('volverProyectos').onclick = () => { proyecto = null; collage = null; cargadas.clear(); reveladas.clear(); listarProyectos(); };
$('renombrarProyecto').onclick = () => {
  const n = prompt('Nombre del proyecto', proyecto.nombre)?.trim();
  if (!n) return;
  proyecto.nombre = n; $('tituloProyecto').textContent = n; guardarProyecto();
};
$('borrarProyecto').onclick = async () => {
  if (!confirm(`¿Borrar el proyecto "${proyecto.nombre}" y sus ${plural(proyecto.collages.length, 'collage', 'collages')}?\n\nLas fotos de tus álbumes no se tocan.`)) return;
  try { await db.borrar('proyectos', proyecto.id); } catch { return aviso('No se pudo borrar. Probá de nuevo.'); }
  $('volverProyectos').onclick();
  aviso('Proyecto borrado.');
};

// Hoja para sumar o sacar fotos del proyecto, agrupadas por album.
async function elegirFotosProyecto() {
  const elegidas = new Set(proyecto.fotos), registros = new Map();
  const contar = () => { $('selectorTxt').textContent = `Fotos del proyecto · ${elegidas.size}`; };
  const lista = $('selectorLista'); lista.textContent = '';
  for (const a of (await db.todos('albumes')).sort((x, y) => y.creado - x.creado)) {
    const fs = (await db.fotosDe(a.id)).sort(porOrden);
    if (!fs.length) continue;
    const h = document.createElement('h3'); h.textContent = `${a.nombre} · ${fs.length}`;
    const g = document.createElement('div'); g.className = 'grilla';
    for (const f of fs) {
      registros.set(f.id, f);
      const b = document.createElement('button'); b.className = 'mini' + (elegidas.has(f.id) ? ' elegida' : '');
      b.setAttribute('aria-label', f.nombre); b.appendChild(imgDe(f.mini));
      b.onclick = () => { elegidas.has(f.id) ? elegidas.delete(f.id) : elegidas.add(f.id); b.classList.toggle('elegida', elegidas.has(f.id)); contar(); };
      g.appendChild(b);
    }
    lista.append(h, g);
  }
  if (!registros.size) lista.appendChild(textoAyuda('Todavía no hay fotos. Creá un álbum en Revelar y elegí fotos.'));
  contar();
  $('selector').hidden = false;
  $('selectorListo').onclick = () => {
    // se mantiene el orden: primero las que ya estaban, despues las nuevas
    const nuevas = [...elegidas].filter(id => !proyecto.fotos.includes(id));
    quitarDelProyecto(elegidas);
    proyecto.fotos.push(...nuevas);
    for (const id of nuevas) cargadas.set(id, { ...registros.get(id), fecha: new Date(registros.get(id).fecha) });
    guardarProyecto(); cerrarSelector(); mostrarProyecto();
  };
}
const cerrarSelector = () => { $('selector').hidden = true; };
$('agregarFotos').onclick = elegirFotosProyecto;
$('selectorX').onclick = cerrarSelector;
$('selector').addEventListener('click', e => { if (e.target === $('selector')) cerrarSelector(); });

// ---------- un collage ----------
$('nuevoCollage').onclick = () => {
  if (!proyecto.fotos.length) { aviso('Primero sumá fotos al proyecto.'); return elegirFotosProyecto(); }
  const c = { id: nuevoId(), estilo: 'polaroid', semilla: 7 + proyecto.collages.length * 13,
    fotos: proyecto.fotos.slice(0, MAX_COLLAGE), L: null, mini: null, creado: Date.now() };
  proyecto.collages.push(c); guardarProyecto();
  abrirCollage(c);
};

async function abrirCollage(c) {
  collage = c; vistaCollage('editor');
  $('tituloCollage').textContent = `Collage ${proyecto.collages.indexOf(c) + 1}`;
  tiraCollage();
  await armarCollage();
}

// Las fotos del proyecto: tocar una la suma o la saca de este collage.
function tiraCollage() {
  const tira = $('tiraCollage'); tira.textContent = '';
  for (const id of proyecto.fotos) {
    const b = document.createElement('button'); b.className = 'mini' + (collage.fotos.includes(id) ? ' elegida' : '');
    b.setAttribute('aria-label', 'Sumar o sacar del collage'); b.appendChild(imgDe(cargadas.get(id).mini));
    b.onclick = () => {
      const k = collage.fotos.indexOf(id);
      if (k >= 0) {
        if (collage.fotos.length === 1) return aviso('El collage necesita al menos una foto.');
        collage.fotos.splice(k, 1);
      } else {
        if (collage.fotos.length >= MAX_COLLAGE) return aviso(`Máximo ${MAX_COLLAGE} fotos por collage.`);
        collage.fotos.push(id);
      }
      collage.L = null; tiraCollage(); armarCollage();
    };
    tira.appendChild(b);
  }
  $('cuentaCollage').textContent = `· ${collage.fotos.length} de ${proyecto.fotos.length}`;
}

for (const [k, e] of Object.entries(ESTILOS)) {
  const b = document.createElement('button'); b.textContent = e.nombre; b.dataset.estilo = k;
  b.onclick = () => { collage.estilo = k; collage.L = null; armarCollage(); };
  $('estilos').appendChild(b);
}

async function armarCollage() {
  [...$('estilos').children].forEach(b => b.classList.toggle('activo', b.dataset.estilo === collage.estilo));
  const lienzos = [];
  for (const id of collage.fotos) {
    if (!reveladas.has(id)) {
      const f = cargadas.get(id);
      f.img ??= await cargarImagen(f.blob);
      reveladas.set(id, revelar(f, 1200, false));
    }
    lienzos.push(reveladas.get(id));
  }
  editor.armar(lienzos, collage.estilo, collage.semilla, collage.L);
  if (!collage.L) cambioCollage();
}

// Cada cambio en el collage se guarda solo (medio segundo despues), con su miniatura.
let esperaGuardar = 0;
function cambioCollage() {
  if (!collage) return;
  collage.L = editor.estado();
  clearTimeout(esperaGuardar); esperaGuardar = setTimeout(guardarCollage, 500);
}
async function guardarCollage() {
  clearTimeout(esperaGuardar);
  if (!collage) return;
  collage.mini = await aBlob(editor.vista(240));
  await guardarProyecto();
}

$('cMezclar').onclick = () => { collage.semilla = (collage.semilla * 7 + 13) % 9973; collage.L = null; armarCollage(); };
$('volverProyecto').onclick = async () => { await guardarCollage(); collage = null; mostrarProyecto(); };
$('cBorrar').onclick = () => {
  if (!confirm('¿Borrar este collage?\n\nLas fotos siguen en el proyecto y en tus álbumes.')) return;
  clearTimeout(esperaGuardar);
  proyecto.collages.splice(proyecto.collages.indexOf(collage), 1); collage = null;
  guardarProyecto(); mostrarProyecto();
};
const collageListo = async texto => {
  const blob = await editor.exportar();
  abrirListo([new File([blob], `collage_${collage.estilo}.jpg`, { type: 'image/jpeg' })], texto);
};
$('cGuardar').onclick = () => collageListo('Collage listo.');
$('cCompartir').onclick = () => collageListo('Collage listo para compartir.');

// ---------- bienvenida: como instalar la app ----------
// Solo la primera vez y solo en el navegador. En el iPhone, Safari y la app instalada guardan datos
// por separado: por eso se mira tambien si ya corre instalada (si no, saldria otra vez al abrirla).
const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (!instalada && !localStorage.getItem('bienvenida')) $('bienvenida').hidden = false;
$('continuar').onclick = () => { localStorage.setItem('bienvenida', '1'); $('bienvenida').hidden = true; };

// ---------- arranque ----------
listarAlbumes().catch(() => aviso('Este navegador no deja guardar álbumes. Abrí la app en Safari.', 0));

// ---------- modo sin internet ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
