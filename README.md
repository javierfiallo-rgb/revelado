<p align="center"><img src="pwa/icon-512.png" width="120" alt="Ícono de Revelado"></p>

# Revelado · filtros de película para tus fotos

**Revelado** es una app web instalable (PWA) para el iPhone. Le da look de película a tus fotos: filtros de rollo, fecha naranja, marcos vintage y collages listos para Instagram.

Sirve para:

- **Cámaras digitales viejas** (las compactas de los 2000) con entrada **Micro-USB** o **Mini-USB**. La mayoría de los modelos funciona. Abajo te explicamos cómo pasar las fotos de la cámara al iPhone.
- **Cualquier foto de tu teléfono.** Si la foto ya está en la galería, abrí la app y listo.

El proyecto se probó con una **Kodak EasyShare C183**, pero no depende de esa cámara.

- **App:** son solo archivos estáticos. Publicá tu propia copia gratis (ver [Publicar](#6-publicar)).
- Todo pasa **dentro del teléfono**: las fotos no se suben a ningún servidor.
- Funciona **sin internet** una vez instalada.

<p align="center">
  <img src="docs/capturas/1-album.jpg" width="200" alt="Un álbum: compartir álbum, fotos y película">
  <img src="docs/capturas/2-compartir.jpg" width="200" alt="Hoja para compartir en redes">
  <img src="docs/capturas/4-proyecto.jpg" width="200" alt="Proyecto de collage con varios collages">
  <img src="docs/capturas/3-collage.jpg" width="200" alt="Collage estilo Mesa">
</p>
<p align="center"><sub>Capturas con fotos de prueba dibujadas por código.</sub></p>

---

## 1. Pasar las fotos de tu cámara vintage al iPhone

> ¿Tus fotos ya están en el teléfono? Saltá al [paso 2](#2-instalar-revelado-en-el-iphone).

Safari no deja que una página web lea el puerto USB (no tiene WebUSB). Por eso el cable lo maneja la app **Fotos** del iPhone, y Revelado toma las fotos desde ahí.

### Qué necesitás

Mirá qué puerto tiene tu cámara. Las cámaras de los 2000 casi siempre traen **Mini-USB** (más grueso) o **Micro-USB** (más fino).

| Tu iPhone | Qué usar |
|---|---|
| **USB-C** (iPhone 15 o más nuevo) | Un cable **USB-C a Micro-USB** (o **a Mini-USB**) **que pase datos**, o el adaptador de Apple **USB-C a USB** + el cable original de la cámara. |
| **Lightning** (iPhone 14 o más viejo) | El adaptador de Apple **Lightning a USB para cámaras** + el cable original de la cámara. |

> Ojo: muchos cables solo cargan y no pasan datos. Si el iPhone no ve la cámara, probá con otro cable o con el adaptador de Apple.

### Configurar la cámara (una sola vez)

El iPhone entiende a la cámara cuando ella se presenta como **cámara PTP** (el idioma estándar que usan las cámaras para pasar fotos) o como **disco con una carpeta `DCIM`**.

Muchas cámaras ya vienen así y no hay que tocar nada. Si el iPhone no la ve, buscá en el menú de la cámara una opción de **USB** o **Conexión a la computadora**:

- Elegí **PTP**, **PC**, **Computer** u **Other Application**.
- No elijas **PictBridge** ni **Print** (Imprimir): ese modo es para conectar la cámara a una impresora.
- No elijas el modo del **software del fabricante** (el que instala un programa en la compu).

**Ejemplo probado: Kodak EasyShare C183.**
En la cámara: **Menu → Setup → Computer Connection → Other Application (APPLE IPHOTO, etc.)**.
Con la otra opción (*KODAK Software*), la cámara se presenta como un CD con el instalador de Kodak, y el iPhone no la reconoce.

### Importar

1. Poné pilas cargadas en la cámara. Muchas cámaras se apagan solas después de un rato: tiene que quedar prendida mientras importás.
2. Desbloqueá el iPhone y conectá la cámara.
3. **Prendé la cámara.**
4. Abrí la app **Fotos**. Abajo aparece la pestaña **Import** (Importar). En versiones anteriores de iOS aparece como **Dispositivos** → la cámara.
5. Esperá a que carguen las miniaturas. Las cámaras viejas son lentas: los cuadros grises que dicen *JPG* todavía se están cargando.
6. Tocá **Import All** (Importar todo) o elegí algunas con **Select**.
7. Cuando el iPhone pregunte si querés borrar las fotos de la cámara, tocá **Keep** (Conservar). Así la tarjeta queda como respaldo.

Las fotos quedan en **Fotos → Library** (Biblioteca).

### Alternativa: lector de tarjetas

Sacá la tarjeta de la cámara y ponela en un lector de tarjetas para iPhone (SD u otro tipo, según tu cámara). Las fotos aparecen en la app **Archivos** (y Fotos también puede importarlas). Funciona aunque el cable falle o la cámara no tenga el modo correcto.

---

## 2. Instalar Revelado en el iPhone

La primera vez que abrís el link, la app muestra estos pasos con dibujos de dónde tocar. Tocá **Continuar** y no vuelve a salir.

1. Abrí el link de la app en **Safari**.
2. Tocá **Compartir** → **Agregar a inicio**.
3. Se abre como una app más, a pantalla completa y fija (sin zoom ni corrimiento de costado).

---

## 3. Cómo se usa

### Pestaña Revelar: álbumes

1. **Crear álbum**: escribí un nombre (por ejemplo *Cumple de Ana*) y tocá **Crear álbum**. Un álbum por día, salida o tema.
2. **Elegir fotos**: elegí las fotos de la galería que van en ese álbum (hasta 30 por álbum). Con **+** sumás más.
3. **Película**: tocá uno de los 6 filtros. Cada miniatura muestra cómo queda tu foto.
4. **Marco**: elegí uno de los 7 marcos vintage (o *Sin marco*).
5. **Intensidad**: de 0 a 100 %.
6. **Fecha naranja**: la fecha de la cámara de rollo, sacada del dato real de la foto (EXIF).
7. **Usar en todas**: pone la misma película y el mismo marco a todo el álbum.
8. **Guardar esta**, **Compartir** o **Compartir álbum**: revela en alta calidad (3000 px) y abre una hoja con:
   - **Compartir en redes** → abre la hoja de Compartir del iPhone, con Instagram, WhatsApp, Facebook, TikTok y tus otras apps.
   - **Guardar en Fotos** → en la hoja de Compartir elegí *Guardar imagen*.
   - **Descargar** → el archivo queda en la app Archivos → Descargas.
   - **✕ / Cerrar** (o tocar afuera) para cerrar.
9. **Renombrar**, **Borrar álbum** y **Quitar foto** ordenan los álbumes. La app pregunta antes de borrar.

Cada foto recuerda su película y su marco: cerrás la app y al volver sigue todo igual.

> Los álbumes se guardan **dentro de la app, en el teléfono** (no en la nube). Si borrás la app de la pantalla de inicio, se borran sus álbumes. Las fotos originales de la app Fotos no se tocan nunca.

### Pestaña Collage: proyectos

- **Crear proyecto** (por ejemplo *Verano 2008*) y sumá fotos de **cualquier álbum** con **+**.
- Adentro armá **todos los collages que quieras**. En cada uno, tocá las fotos del proyecto para sumarlas o sacarlas (hasta 12).
- 4 estilos: **Polaroid**, **Mosaico**, **Mesa** y **Grilla**. Cada foto usa la película que le pusiste en su álbum.
- **Mezclar** acomoda las fotos de otra forma.
- **Con los dedos**, como en las fotos del iPhone: un dedo **mueve** la foto; dos dedos **pellizcan** para el tamaño y **giran** para el giro. En **Encuadrar**, un dedo corre la foto dentro de su borde y dos dedos hacen **zoom**.
- También hay barras de **tamaño**, **giro** y **zoom**, y botones **al frente / atrás**.
- **Deshacer** vuelve un paso atrás.
- Cada collage se guarda solo y vuelve como lo dejaste.
- **Guardar collage** o **Compartir** lo exporta en 1080×1350, la medida vertical de Instagram.

### Por qué no hay un botón por cada red social

Una app web no puede mandar una foto directo a Instagram o WhatsApp. Lo que sí puede es abrir la **hoja de Compartir del iPhone**, que muestra todas las apps que tenés instaladas. Por eso hay un solo botón: **Compartir en redes**.

### Películas

| Filtro | Look |
|---|---|
| Kodak Gold 200 | Cálido y amarillo, tipo años 2000. |
| Portra 400 | Suave, menos contraste, buenos tonos de piel. |
| Fuji Superia 400 | Sombras verdosas, más contraste. |
| Flash 2008 | Mucho contraste y fecha naranja, como foto de fiesta con flash. |
| Desechable | Grano, bordes oscuros, colores lavados y fecha. |
| Blanco y negro | Contraste alto y grano. |

### Marcos

| Marco | Cómo es |
|---|---|
| Polaroid | Foto cuadrada, borde crema y la fecha escrita "a mano" abajo. |
| Instax | Mini (vertical) o Wide (horizontal), esquinas redondeadas. |
| Borde dentado | Copia de laboratorio de los años 60, con canto ondulado. |
| Negativo 35 mm | Tira de película con perforaciones y texto naranja en el borde. |
| Diapositiva | Marco de cartón con el mes y el número de foto. |
| Álbum | Foto torcida sobre papel negro, con esquineros y la fecha. |
| Cuarto oscuro | Borde negro irregular de ampliadora sobre papel blanco. |

---

## 4. Estructura del repositorio

```
pwa/                 La app (archivos estáticos, sin compilar)
  index.html         Pantalla y estilos
  app.js             Álbumes, revelar, proyectos de collage y compartir
  filtros.js         Las 6 películas (curvas, color, grano, viñeta)
  marcos.js          Los 7 marcos vintage
  collage.js         Collage y editor (gestos con dos dedos)
  almacen.js         Guarda álbumes, fotos y proyectos en el teléfono (IndexedDB)
  sw.js              Modo sin internet
  manifest.webmanifest, icon-*.png
tools/
  servidor.mjs       Servidor local para probar (solo 127.0.0.1)
  muestra_filtros.mjs Hojas de muestra de los filtros (usa pwa/filtros.js)
  iconos.mjs         Genera los íconos de la app
  copiar_fotos.ps1   Copia las fotos de la Kodak C183 a Windows por PTP
  kc183fw.py, kit_pelicula.py, vista_previa.py, ver.py, dis.sh, docker/   Herramientas de la prueba con la Kodak C183
muestras/marcos.html Genera hojas de ejemplo de los marcos en el navegador
```

**No se incluyen** fotos, firmware, volcados de memoria ni desensamblados, por privacidad y por los derechos del firmware de Kodak.

## 5. Probar en la compu

```bash
node tools/servidor.mjs          # abre http://localhost:8765/pwa/
```

Para las herramientas con imágenes (`muestra_filtros.mjs`, `iconos.mjs`): correr `npm install` una vez dentro de `tools/`.

## 6. Publicar

La app es solo archivos estáticos: sirve cualquier hosting con HTTPS (el modo sin internet necesita HTTPS). Con Cloudflare Pages (gratis), elegí un nombre para el link:

```bash
npx wrangler login
npx wrangler pages project create <nombre> --production-branch main --force   # solo la primera vez
npx wrangler pages deploy pwa --project-name <nombre> --branch main
```

Te da un link `https://<nombre>.pages.dev` (sin el nombre de tu cuenta). Abrilo en Safari y seguí el paso 2.

Al cambiar archivos de la app, subí la versión de `CACHE` en `pwa/sw.js` para que el iPhone baje la versión nueva.
