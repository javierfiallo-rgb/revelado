"""Vista previa aproximada de un look sobre fotos ya tomadas (antes | despues).

Se corre dentro de Docker (necesita Pillow y numpy):
  docker run --rm -v "$PWD:/w" kodak-arctools:24.04 python3 -I tools/vista_previa.py LOOK FOTO1 FOTO2 ...
Aproximacion: aplica la matriz del look en RGB lineal sobre el JPG terminado. En la camara se aplica
antes de la curva de tono, asi que el resultado real puede variar un poco.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_pelicula import LOOKS  # noqa: E402

ANCHO = 640


def a_lineal(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def a_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def main():
    look, fotos = sys.argv[1], sys.argv[2:]
    f = np.array(LOOKS[look])
    filas = []
    for ruta in fotos:
        im = Image.open(ruta).convert("RGB")
        im = im.resize((ANCHO, round(im.height * ANCHO / im.width)))
        x = a_lineal(np.asarray(im, dtype=np.float64) / 255)
        y = a_srgb(x @ f.T)
        nueva = Image.fromarray((y * 255 + 0.5).astype(np.uint8))
        fila = Image.new("RGB", (ANCHO * 2 + 8, im.height), "white")
        fila.paste(im, (0, 0))
        fila.paste(nueva, (ANCHO + 8, 0))
        filas.append(fila)
    alto = sum(r.height for r in filas) + 8 * (len(filas) - 1) + 28
    hoja = Image.new("RGB", (ANCHO * 2 + 8, alto), "white")
    ImageDraw.Draw(hoja).text((8, 8), f"Fabrica  |  {look}", fill="black")
    yy = 28
    for r in filas:
        hoja.paste(r, (0, yy))
        yy += r.height + 8
    os.makedirs("previews", exist_ok=True)
    salida = os.path.join("previews", f"{look}.jpg")
    hoja.save(salida, quality=88)
    print(salida)


if __name__ == "__main__":
    main()
