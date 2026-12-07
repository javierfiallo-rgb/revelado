// Marcos vintage para la PWA. Cada marco recibe la foto ya revelada (un canvas) y devuelve
// un canvas nuevo con el marco. Todo se mide en proporcion a la foto: se ve igual en la
// vista previa (1080 px) y en la foto exportada (3000 px).
// opciones: { fecha: "01 12 '26", numero: 12 }

const MANO = '"Marker Felt", "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
const MAQUINA = '"Courier New", Courier, ui-monospace, monospace';
const SANS = '-apple-system, "Helvetica Neue", Arial, sans-serif';
const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

function lienzo(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  return c;
}

// Dibuja la foto recortada al centro para llenar un rectangulo (como object-fit: cover).
function cubrir(ctx, foto, x, y, w, h) {
  const s = Math.max(w / foto.width, h / foto.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(foto, (foto.width - sw) / 2, (foto.height - sh) / 2, sw, sh, x, y, w, h);
}

function redondeado(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Azar repetible (para que el marco no cambie cada vez que se dibuja).
const azar = s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

// Textura de papel muy suave: puntitos claros y oscuros.
function papel(ctx, x, y, w, h, fuerza, semilla) {
  const rnd = azar(semilla), n = Math.round(w * h / 900);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${fuerza * rnd()})` : `rgba(255,255,255,${fuerza * rnd()})`;
    ctx.fillRect(x + rnd() * w, y + rnd() * h, 1.5, 1.5);
  }
}

// Sombra interior fina sobre el borde de la foto, como una copia pegada en el carton.
function bordeFoto(ctx, x, y, w, h, u) {
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = Math.max(1, u * 0.15);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export const MARCOS = {
  NINGUNO: { nombre: 'Sin marco', dibujar: foto => foto },

  // Polaroid 600: foto cuadrada, borde parejo arriba y a los costados, abajo ancho para escribir.
  POLAROID: {
    nombre: 'Polaroid',
    aspecto: () => 1, // proporcion de la ventana de la foto (ancho / alto); la app recorta antes de poner la fecha
    dibujar(foto, op) {
      const s = Math.min(foto.width, foto.height), u = s / 100;
      const b = 6 * u, pie = 25 * u, c = lienzo(s + 2 * b, s + b + pie), ctx = c.getContext('2d');
      ctx.fillStyle = '#F6F2E9'; ctx.fillRect(0, 0, c.width, c.height);
      papel(ctx, 0, 0, c.width, c.height, 0.05, 3);
      cubrir(ctx, foto, b, b, s, s); bordeFoto(ctx, b, b, s, s, u);
      if (op.fecha) {
        ctx.fillStyle = '#2C3A6B'; ctx.font = `${6 * u}px ${MANO}`; ctx.textBaseline = 'middle';
        ctx.fillText(op.fecha, b + 3 * u, s + b + pie * 0.5);
      }
      return c;
    },
  },

  // Instax: Mini si la foto es vertical, Wide si es horizontal. Esquinas redondeadas y borde blanco brillante.
  INSTAX: {
    nombre: 'Instax',
    aspecto: foto => foto.height > foto.width ? 46 / 62 : 99 / 62,
    dibujar(foto) {
      const vertical = foto.height > foto.width;
      // medidas reales en mm: Mini 54x86 (foto 46x62), Wide 108x86 (foto 99x62)
      const [cw, ch, iw, ih, top] = vertical ? [54, 86, 46, 62, 7] : [108, 86, 99, 62, 7];
      const k = (vertical ? foto.width : foto.height) / (vertical ? iw : ih);
      const c = lienzo(cw * k, ch * k), ctx = c.getContext('2d');
      ctx.fillStyle = '#1C1A18'; ctx.fillRect(0, 0, c.width, c.height);
      redondeado(ctx, 0, 0, c.width, c.height, 3.5 * k); ctx.fillStyle = '#FDFDFB'; ctx.fill();
      const x = (cw - iw) / 2 * k, y = top * k;
      cubrir(ctx, foto, x, y, iw * k, ih * k); bordeFoto(ctx, x, y, iw * k, ih * k, k);
      return c;
    },
  },

  // Copia de laboratorio de los 60: borde blanco con el canto dentado.
  DENTADO: {
    nombre: 'Borde dentado',
    dibujar(foto) {
      const u = Math.max(foto.width, foto.height) / 100, b = 5 * u, m = 3 * u, r = 0.9 * u;
      const w = foto.width + 2 * b, h = foto.height + 2 * b;
      const c = lienzo(w + 2 * m, h + 2 * m), ctx = c.getContext('2d');
      ctx.fillStyle = '#1C1A18'; ctx.fillRect(0, 0, c.width, c.height);
      // el canto: semicirculos chicos hacia afuera en los 4 lados
      ctx.beginPath(); ctx.moveTo(m, m);
      const lado = (x0, y0, x1, y1, nx, ny) => {
        const largo = Math.hypot(x1 - x0, y1 - y0), n = Math.round(largo / (2 * r)), dx = (x1 - x0) / n, dy = (y1 - y0) / n;
        for (let i = 0; i < n; i++) {
          const cx = x0 + dx * (i + 0.5), cy = y0 + dy * (i + 0.5);
          ctx.quadraticCurveTo(cx + nx * r * 1.6, cy + ny * r * 1.6, x0 + dx * (i + 1), y0 + dy * (i + 1));
        }
      };
      lado(m, m, m + w, m, 0, -1); lado(m + w, m, m + w, m + h, 1, 0);
      lado(m + w, m + h, m, m + h, 0, 1); lado(m, m + h, m, m, -1, 0);
      ctx.closePath(); ctx.fillStyle = '#FBF8F1'; ctx.fill();
      ctx.drawImage(foto, m + b, m + b); bordeFoto(ctx, m + b, m + b, foto.width, foto.height, u);
      return c;
    },
  },

  // Tira de negativo 35 mm sobre la mesa de luz: foto 3:2, perforaciones y texto del borde.
  NEGATIVO: {
    nombre: 'Negativo 35 mm',
    aspecto: foto => foto.height > foto.width ? 1 / 1.5 : 1.5,
    dibujar(foto, op) {
      if (foto.height > foto.width) return girar(MARCOS.NEGATIVO.dibujar(girar(foto, 1), op), -1);
      const iw = foto.width, ih = iw / 1.5, u = ih / 24;           // 1 u = 1 mm (cuadro de 36x24)
      // franja negra arriba y abajo: perforaciones cerca de la foto y el texto en el canto de afuera
      const franja = 6.5 * u, gap = 2 * u, c = lienzo(iw + 2 * gap, ih + 2 * franja), ctx = c.getContext('2d');
      ctx.fillStyle = '#121010'; ctx.fillRect(0, 0, c.width, c.height);
      cubrir(ctx, foto, gap, franja, iw, ih);
      const pw = 1.98 * u, ph = 2.8 * u, paso = 4.75 * u;
      const yArriba = franja - 0.9 * u - ph, yAbajo = c.height - franja + 0.9 * u;
      ctx.fillStyle = '#E9E4D8';
      for (let x = paso / 2 - pw / 2; x < c.width; x += paso) {
        for (const y of [yArriba, yAbajo]) { redondeado(ctx, x, y, pw, ph, 0.5 * u); ctx.fill(); }
      }
      const n = op.numero || 12, tArriba = yArriba / 2, tAbajo = c.height - yArriba / 2;
      ctx.fillStyle = '#E8A33D'; ctx.font = `bold ${1.5 * u}px ${SANS}`; ctx.textBaseline = 'middle';
      ctx.fillText('C183  400', 6 * u, tArriba);
      ctx.fillText(`${n}`, c.width * 0.45, tAbajo);
      ctx.fillText(`▸${n}A`, c.width * 0.45 + 8 * u, tAbajo);
      return c;
    },
  },

  // Diapositiva en marco de carton (50x50 mm, ventana 36x24 con esquinas redondeadas).
  DIAPOSITIVA: {
    nombre: 'Diapositiva',
    aspecto: foto => foto.height > foto.width ? 24 / 36 : 36 / 24,
    dibujar(foto, op) {
      const vertical = foto.height > foto.width;
      const u = (vertical ? foto.height : foto.width) / 36, lado = 50 * u;
      const [vw, vh] = vertical ? [24 * u, 36 * u] : [36 * u, 24 * u];
      const c = lienzo(lado, lado), ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, lado, lado);
      g.addColorStop(0, '#F1ECE1'); g.addColorStop(1, '#DED6C6');
      ctx.fillStyle = g; ctx.fillRect(0, 0, lado, lado);
      papel(ctx, 0, 0, lado, lado, 0.06, 5);
      const x = (lado - vw) / 2, y = (lado - vh) / 2;
      ctx.save(); redondeado(ctx, x, y, vw, vh, 1.2 * u); ctx.clip(); cubrir(ctx, foto, x, y, vw, vh); ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.25 * u; redondeado(ctx, x, y, vw, vh, 1.2 * u); ctx.stroke();
      ctx.fillStyle = '#6B5E4E'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${2.6 * u}px ${SANS}`;
      const fecha = op.fecha ? op.fecha.split(' ') : null;
      const mes = fecha ? `${MESES[+fecha[1] - 1] || ''} ${fecha[2]}` : '';
      ctx.fillText(mes, lado / 2, y / 2);
      ctx.font = `${2.2 * u}px ${SANS}`;
      ctx.fillText(`${op.numero || 12}`, lado / 2, lado - y / 2);
      return c;
    },
  },

  // Album de fotos: copia con borde blanco sobre papel negro, con esquineros y un poco torcida.
  ALBUM: {
    nombre: 'Álbum',
    dibujar(foto, op) {
      const u = Math.max(foto.width, foto.height) / 100, b = 2.5 * u, m = 11 * u;
      const pw = foto.width + 2 * b, ph = foto.height + 2 * b;
      const c = lienzo(pw + 2 * m, ph + 2 * m + (op.fecha ? 6 * u : 0)), ctx = c.getContext('2d');
      ctx.fillStyle = '#1E1B19'; ctx.fillRect(0, 0, c.width, c.height);
      papel(ctx, 0, 0, c.width, c.height, 0.08, 9);
      ctx.save();
      ctx.translate(c.width / 2, m + ph / 2); ctx.rotate(-1.2 * Math.PI / 180);
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 2 * u; ctx.shadowOffsetY = 0.6 * u;
      ctx.fillStyle = '#F4EFE4'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.shadowColor = 'transparent';
      ctx.drawImage(foto, -pw / 2 + b, -ph / 2 + b);
      // esquineros: triangulos negros brillantes en cada esquina
      const e = 7 * u;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = sx * pw / 2, y = sy * ph / 2;
        ctx.beginPath(); ctx.moveTo(x + sx * 0.6 * u, y + sy * 0.6 * u);
        ctx.lineTo(x - sx * e, y + sy * 0.6 * u); ctx.lineTo(x + sx * 0.6 * u, y - sy * e); ctx.closePath();
        ctx.fillStyle = '#0D0C0B'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.25 * u; ctx.stroke();
      }
      ctx.restore();
      if (op.fecha) {
        ctx.fillStyle = '#E9E2D2'; ctx.font = `${4.2 * u}px ${MANO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(op.fecha, c.width / 2, c.height - m * 0.75);
      }
      return c;
    },
  },

  // Copia de cuarto oscuro con el borde negro del portanegativos limado (irregular) y margen blanco.
  CUARTO_OSCURO: {
    nombre: 'Cuarto oscuro',
    dibujar(foto) {
      const u = Math.max(foto.width, foto.height) / 100, negro = 2.2 * u, m = 6 * u, rnd = azar(11);
      const w = foto.width + 2 * negro, h = foto.height + 2 * negro;
      const c = lienzo(w + 2 * m, h + 2 * m), ctx = c.getContext('2d');
      ctx.fillStyle = '#F7F5F0'; ctx.fillRect(0, 0, c.width, c.height);
      papel(ctx, 0, 0, c.width, c.height, 0.04, 13);
      // borde negro: rectangulo con el canto de afuera irregular
      const paso = 0.6 * u, tembl = () => (rnd() - 0.5) * 1.1 * u;
      ctx.beginPath(); ctx.moveTo(m, m);
      for (let x = m; x <= m + w; x += paso) ctx.lineTo(x, m + tembl());
      for (let y = m; y <= m + h; y += paso) ctx.lineTo(m + w + tembl(), y);
      for (let x = m + w; x >= m; x -= paso) ctx.lineTo(x, m + h + tembl());
      for (let y = m + h; y >= m; y -= paso) ctx.lineTo(m + tembl(), y);
      ctx.closePath(); ctx.fillStyle = '#0B0B0B'; ctx.fill();
      // la foto pisa el negro con un canto apenas irregular tambien
      ctx.drawImage(foto, m + negro, m + negro);
      ctx.strokeStyle = '#0B0B0B'; ctx.lineWidth = 0.5 * u; ctx.strokeRect(m + negro, m + negro, foto.width, foto.height);
      return c;
    },
  },
};

// Gira un canvas 90 grados (sentido 1 = horario, -1 = antihorario).
function girar(src, sentido) {
  const c = lienzo(src.height, src.width), ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate(sentido * Math.PI / 2);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}
