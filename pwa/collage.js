// Collage 1080x1350 para la PWA. Adaptado de un generador de collages en Node (estilos, filas
// alternadas, azar con semilla) y de su editor en canvas (mover, encuadrar, tamano, giro, zoom,
// al frente/atras, deshacer). Aca todo corre en el telefono, con canvas.
export const W = 1080, H = 1350;
export const ESTILOS = {
  polaroid: { nombre: 'Polaroid', fondo: '#F4EEE2', escala: 1.12, borde: 12, pie: 40, giro: 7, desorden: 14 },
  mosaico: { nombre: 'Mosaico', fondo: '#15191A', escala: 1.22, borde: 6, pie: 6, giro: 3, desorden: 8 },
  mesa: { nombre: 'Mesa', fondo: '#E9E2D6', escala: 1.3, borde: 12, pie: 12, giro: 13, desorden: 45 },
  grilla: { nombre: 'Grilla', fondo: '#F4EEE2', escala: 1.1, borde: 8, pie: 8, giro: 0, desorden: 0 },
};

const azar = s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const lados = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];

// Cuantas fotos por fila. Con mas de 4 fotos las filas se alternan (3-2-3...) para que cada foto pise a sus vecinas.
export function filas(n) {
  if (n <= 2) return Array(n).fill(1);
  if (n <= 4) return n === 3 ? [2, 1] : [2, 2];
  const c = n <= 9 ? 3 : 4, out = [];
  for (let rest = n, k = 0; rest > 0; k++) { const f = Math.min(rest, k % 2 ? c - 1 : c); out.push(f); rest -= f; }
  return out;
}

export function armar(n, estilo, semilla = 7) {
  const e = ESTILOS[estilo], rnd = azar(semilla), fs = filas(n);
  const maxCols = Math.max(...fs), PAD = 45, altoFila = (H - 2 * PAD) / fs.length;
  const tw = Math.round(Math.min((W / maxCols) * e.escala, W * 0.8));
  const th = Math.round(Math.min(tw * 1.25, altoFila * 1.3 * e.escala));
  const fotos = []; let k = 0;
  for (const [f, cant] of fs.entries()) {
    const paso = W / maxCols, x0 = (W - paso * cant) / 2;
    for (let i = 0; i < cant; i++, k++) {
      const ang = +((rnd() * 2 - 1) * e.giro).toFixed(2);
      // con pocas fotos las tarjetas son grandes: se corren hacia adentro para no salirse del cuadro
      const dentro = (v, lado, total) => Math.min(total - lado / 2 - 16, Math.max(lado / 2 + 16, v));
      const cx = dentro(x0 + paso * (i + 0.5) + (rnd() * 2 - 1) * e.desorden, tw, W);
      const cy = dentro(PAD + altoFila * (f + 0.5) + (rnd() * 2 - 1) * e.desorden, th, H);
      fotos.push({ i: k, cx, cy, ang, tam: 1, zoom: 1, panX: 0.5, panY: 0.5, z: estilo === 'mesa' ? rnd() : k });
    }
  }
  fotos.sort((a, b) => a.z - b.z);
  return { fondo: e.fondo, borde: e.borde, pie: e.pie, w: tw, h: th, fotos };
}

// Editor sobre un <canvas>. `ui` trae los elementos del panel (ver index.html).
export function crearEditor(lienzo, ui) {
  const ctx = lienzo.getContext('2d');
  let imgs = [], L = null, sel = null, modo = 'mover', arrastre = null, pendiente = null;
  const historial = [];

  const medidas = t => {
    const w = L.w * t.tam, h = L.h * t.tam, b = L.borde * t.tam, p = L.pie * t.tam;
    return { w, h, b, iw: w - 2 * b, ih: h - b - p };
  };
  function tarjeta(c, t) {
    const im = imgs[t.i], m = medidas(t), [nw, nh] = lados(im);
    c.save(); c.translate(t.cx, t.cy); c.rotate(t.ang * Math.PI / 180);
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 24; c.shadowOffsetY = 14;
    c.fillStyle = '#FBFAF7'; c.fillRect(-m.w / 2, -m.h / 2, m.w, m.h);
    c.shadowColor = 'transparent';
    const x0 = -m.w / 2 + m.b, y0 = -m.h / 2 + m.b;
    const s = Math.max(m.iw / nw, m.ih / nh) * t.zoom, dw = nw * s, dh = nh * s;
    c.save(); c.beginPath(); c.rect(x0, y0, m.iw, m.ih); c.clip();
    c.drawImage(im, x0 - (dw - m.iw) * t.panX, y0 - (dh - m.ih) * t.panY, dw, dh);
    c.restore(); c.restore();
  }
  function contorno(c, t) {
    const m = medidas(t);
    c.save(); c.translate(t.cx, t.cy); c.rotate(t.ang * Math.PI / 180);
    c.lineWidth = 5; c.strokeStyle = '#FF8A1F'; c.setLineDash([16, 10]);
    c.strokeRect(-m.w / 2 - 7, -m.h / 2 - 7, m.w + 14, m.h + 14); c.restore();
  }
  function pintar(c, conSel) {
    c.fillStyle = L ? L.fondo : '#000'; c.fillRect(0, 0, W, H);
    if (!L) return;
    for (const t of L.fotos) tarjeta(c, t);
    if (conSel && sel) contorno(c, sel);
  }
  const dibujar = () => pintar(ctx, true);

  const marcar = () => { pendiente = JSON.stringify(L); };
  const cerrar = () => {
    const cambio = pendiente !== null && pendiente !== JSON.stringify(L);
    if (cambio) { historial.push(pendiente); if (historial.length > 60) historial.shift(); }
    pendiente = null; ui.deshacer.disabled = !historial.length;
    if (cambio) ui.cambio?.();
  };

  function panel() {
    ui.controles.hidden = !sel; ui.sinSeleccion.hidden = !!sel;
    if (!sel) return;
    ui.tam.value = Math.round(sel.tam * 100); ui.giro.value = sel.ang; ui.zoom.value = Math.round(sel.zoom * 100);
  }

  function punto(e) {
    const r = lienzo.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  function local(t, x, y) {
    const a = -t.ang * Math.PI / 180, dx = x - t.cx, dy = y - t.cy;
    return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
  }
  function tocada(x, y) {
    if (!L) return null;
    for (let k = L.fotos.length - 1; k >= 0; k--) {
      const t = L.fotos[k], m = medidas(t), l = local(t, x, y);
      if (Math.abs(l.x) <= m.w / 2 && Math.abs(l.y) <= m.h / 2) return t;
    }
    return null;
  }

  // Dedos sobre el lienzo, como en las fotos del iPhone:
  // 1 dedo mueve la foto (o la encuadra). 2 dedos: pellizcar cambia el tamano y girar la gira;
  // en modo Encuadrar, pellizcar hace zoom de la foto dentro de su borde.
  const dedos = new Map();
  let gesto = null;
  const limite = (v, a, b) => Math.min(b, Math.max(a, v));
  function dosDedos() {
    const [a, b] = [...dedos.values()];
    return { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  const empezarArrastre = p => { arrastre = { p, cx: sel.cx, cy: sel.cy, panX: sel.panX, panY: sel.panY, encuadre: modo === 'encuadrar' }; };
  const empezarGesto = () => { gesto = { ...dosDedos(), tam: sel.tam, giro: sel.ang, zoom: sel.zoom, cx: sel.cx, cy: sel.cy }; arrastre = null; };

  lienzo.addEventListener('pointerdown', e => {
    const p = punto(e);
    dedos.set(e.pointerId, p); lienzo.setPointerCapture(e.pointerId);
    if (dedos.size === 1) {
      sel = tocada(p.x, p.y); panel(); dibujar();
      if (!sel) return;
      marcar(); empezarArrastre(p);
    } else if (dedos.size === 2) {
      // si el primer dedo cayo afuera, vale la foto que esta entre los dos dedos o bajo el segundo
      if (!sel) { const m = dosDedos(); sel = tocada(m.x, m.y) || tocada(p.x, p.y); if (!sel) return; marcar(); panel(); }
      empezarGesto();
    }
  });
  lienzo.addEventListener('pointermove', e => {
    if (!dedos.has(e.pointerId)) return;
    dedos.set(e.pointerId, punto(e));
    if (gesto && sel && dedos.size >= 2) {
      const g = dosDedos(), k = g.d / gesto.d, giro = ((g.ang - gesto.ang + 540) % 360) - 180;
      if (modo === 'encuadrar') sel.zoom = limite(gesto.zoom * k, 1, 3);
      else {
        sel.tam = limite(gesto.tam * k, 0.5, 2);
        sel.ang = +limite(gesto.giro + giro, -30, 30).toFixed(1);
        sel.cx = gesto.cx + g.x - gesto.x; sel.cy = gesto.cy + g.y - gesto.y;
      }
      panel(); dibujar(); return;
    }
    if (!arrastre || !sel) return;
    const p = punto(e), dx = p.x - arrastre.p.x, dy = p.y - arrastre.p.y;
    if (arrastre.encuadre) {
      const a = -sel.ang * Math.PI / 180, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      const [nw, nh] = lados(imgs[sel.i]), m = medidas(sel), s = Math.max(m.iw / nw, m.ih / nh) * sel.zoom;
      const sobraX = nw * s - m.iw, sobraY = nh * s - m.ih;
      if (sobraX > 1) sel.panX = Math.min(1, Math.max(0, arrastre.panX - lx / sobraX));
      if (sobraY > 1) sel.panY = Math.min(1, Math.max(0, arrastre.panY - ly / sobraY));
    } else { sel.cx = arrastre.cx + dx; sel.cy = arrastre.cy + dy; }
    dibujar();
  });
  const soltar = e => {
    if (!dedos.delete(e.pointerId)) return;
    if (!sel) { gesto = null; arrastre = null; return; }
    if (dedos.size >= 2) return empezarGesto();                                       // de 3 dedos a 2
    if (dedos.size === 1) { gesto = null; return empezarArrastre([...dedos.values()][0]); } // sigue con un dedo
    gesto = null; arrastre = null; cerrar();                                          // todo el gesto = un paso de Deshacer
  };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);

  const slider = (el, aplicar) => {
    el.addEventListener('input', () => { if (!sel) return; if (pendiente === null) marcar(); aplicar(+el.value); dibujar(); });
    el.addEventListener('change', cerrar);
  };
  slider(ui.tam, v => sel.tam = v / 100);
  slider(ui.giro, v => sel.ang = v);
  slider(ui.zoom, v => sel.zoom = v / 100);

  const setModo = m => { modo = m; ui.modoMover.classList.toggle('activo', m === 'mover'); ui.modoEncuadrar.classList.toggle('activo', m === 'encuadrar'); };
  ui.modoMover.onclick = () => setModo('mover');
  ui.modoEncuadrar.onclick = () => setModo('encuadrar');
  const mover = alFrente => {
    if (!sel) return; marcar(); L.fotos.splice(L.fotos.indexOf(sel), 1);
    alFrente ? L.fotos.push(sel) : L.fotos.unshift(sel); cerrar(); dibujar();
  };
  ui.alFrente.onclick = () => mover(true);
  ui.atras.onclick = () => mover(false);
  ui.deshacer.onclick = () => {
    const prev = historial.pop(); if (!prev) return;
    const i = sel ? sel.i : null; L = JSON.parse(prev); sel = L.fotos.find(t => t.i === i) || null;
    ui.deshacer.disabled = !historial.length; panel(); dibujar(); ui.cambio?.();
  };

  return {
    // fotos: imagenes o canvas ya reveladas. Arma un collage nuevo y vacia el historial
    // (los pasos viejos apuntan a otras fotos). `guardado`: como lo dejo el usuario la ultima vez.
    armar(fotos, estilo, semilla, guardado = null) {
      imgs = fotos;
      L = guardado && guardado.fotos.length === fotos.length ? JSON.parse(JSON.stringify(guardado)) : armar(fotos.length, estilo, semilla);
      sel = null; historial.length = 0; pendiente = null; ui.deshacer.disabled = true;
      panel(); dibujar();
    },
    hayCollage: () => !!L,
    estado: () => L && JSON.parse(JSON.stringify(L)),
    // El collage en chico (para la miniatura de la lista).
    vista(ancho) {
      const c = document.createElement('canvas'); c.width = ancho; c.height = Math.round(ancho * H / W);
      const x = c.getContext('2d'); x.scale(ancho / W, ancho / W); pintar(x, false);
      return c;
    },
    exportar: () => new Promise(ok => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      pintar(c.getContext('2d'), false);
      c.toBlob(ok, 'image/jpeg', 0.95);
    }),
  };
}
