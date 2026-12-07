"""Arma un kit para la SD de la Kodak C183 que cambia las 5 matrices de color del sensor (solo RAM).

uso: python -I tools/kit_pelicula.py NOMBRE_DEL_LOOK
     (los looks estan en LOOKS, abajo). Escribe kits/<look>/Batch/ con 4 archivos.

Como funciona (todo leido en el firmware 1.1000 con tools/dis.sh; manejador 0x2d8724, copia 0x123090):
  - Al prender, la camara corre B:\\Batch\\BatchScripts.txt (lista de .srt).
  - ToneCCM_SetCCM(5, i, "NOMBRE") lee 12 enteros de B:\\Batch\\variable.txt y los copia a la matriz
    de color del sensor numero i (i = 0..4; tabla en RAM 0x4290c0, cada 0x30 bytes, Q16).
  - Nada se escribe en la memoria NAND: al apagar, la camara vuelve a sus colores de fabrica.
  - El script lee la primera matriz antes y despues (lector 0x543da = "ld r0,[r0]") y lo anota en
    PELI.LOG. Si la matriz no es la de fabrica, no cambia nada.

Cada look es una matriz F de 3x3 en RGB lineal. La matriz nueva es F x CCM_fabrica (la 4a columna,
que vale 2, no se toca).
"""
import os
import struct
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import kc183fw  # noqa: E402

TABLA = 0x4290C0          # 5 matrices 3x4 int32 Q16, una cada 0x30 bytes
PEEK32 = 0x543DA          # j_s.d [blink] ; ld_s r0,[r0,0]
UNIDAD = 0xE0540          # devuelve el indice de la unidad actual (byte en 0x3da789)
CARPETAS = 0x4CCE68       # carpeta actual de cada unidad: 52 bytes por unidad (0 = A:, 1 = B:)
PUNTERO_CCM0 = 0x4D2540   # puntero a la matriz 0 que usa la camara (deberia valer 0x4290c0)
LUMA = (0.2126, 0.7152, 0.0722)


def saturacion(s):
    """s < 1 baja el color, s > 1 lo sube. Las filas suman 1: el gris sigue gris."""
    return [[s * (i == j) + (1 - s) * LUMA[j] for j in range(3)] for i in range(3)]


def por(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def diag(r, g, b):
    return [[r, 0, 0], [0, g, 0], [0, 0, b]]


# Looks. CALIDO es la prueba: tono calido y un poco menos de color, para que se note el cambio.
LOOKS = {
    "CALIDO": por(diag(1.06, 1.00, 0.88), saturacion(0.85)),
}


def ccm_fabrica():
    d = open(os.path.join(RAIZ, "firmware", "stock", "KC183.FW"), "rb").read()
    if kc183fw.problemas(d):
        sys.exit("firmware/stock/KC183.FW no verifica")
    r = [x for x in kc183fw.registros(d) if x["i"] == 1][0]
    out = []
    for i in range(5):
        o = r["off"] + TABLA + 0x30 * i - r["dest"]
        out.append(list(struct.unpack_from("<12i", d, o)))
    return out


def aplicar(f, m):
    filas = [m[0:4], m[4:8], m[8:12]]
    nueva = []
    for i in range(3):
        for j in range(3):
            nueva.append(round(sum(f[i][k] * filas[k][j] for k in range(3))))
        nueva.append(filas[i][3])
    return nueva


def escribir(look):
    f = LOOKS[look]
    base = ccm_fabrica()
    carpeta = os.path.join(RAIZ, "kits", look, "Batch")
    if os.path.exists(carpeta):
        sys.exit(f"{carpeta} ya existe; no se sobrescribe")
    os.makedirs(os.path.join(carpeta, "Batch"))  # copia por si la carpeta actual ya es B:\Batch
    lineas = [f"PELI{i} = " + ", ".join(str(v) for v in aplicar(f, m)) for i, m in enumerate(base)]
    lineas += [f"FABRICA{i} = " + ", ".join(str(v) for v in m) for i, m in enumerate(base)]
    archivos = {
        "BatchScripts.txt": "DIAG\r\nPELI\r\n",
        "variable.txt": "\r\n".join(lineas) + "\r\n",
        os.path.join("Batch", "variable.txt"): "\r\n".join(lineas) + "\r\n",
        "DIAG.srt": (
            "10 REM DIAG: solo lee. Unidad actual, carpeta actual de A y B, puntero de la matriz 0.\r\n"
            f"20 FOREIGN a = Run_SpecifyFunc({UNIDAD}, 0, 0, 0, 0, 0, 0, 0, 0)\r\n"
            "30 LOG_PRINT VERIFY a\r\n"
            + "".join(f"{40 + 20 * k} FOREIGN {v} = Run_SpecifyFunc({PEEK32}, 1, 0, {d}, 0, 0, 0, 0, 0)\r\n"
                      f"{50 + 20 * k} LOG_PRINT VERIFY {v}\r\n"
                      for k, (v, d) in enumerate([("b", CARPETAS), ("c", CARPETAS + 4), ("d", CARPETAS + 52),
                                                  ("e", CARPETAS + 56), ("f", PUNTERO_CCM0)]))
            + "140 END\r\nRUN\r\n"
        ),
        "PELI.srt": (
            f"10 REM PELI ({look}): cambia las 5 matrices de color del sensor. Solo RAM.\r\n"
            f"20 FOREIGN a = Run_SpecifyFunc({PEEK32}, 1, 0, {TABLA}, 0, 0, 0, 0, 0)\r\n"
            "30 LOG_PRINT VERIFY a\r\n"
            f"40 IF a == {base[0][0]} THEN 60\r\n"
            "50 END\r\n"
            + "".join(f"{60 + 10 * i} FOREIGN ToneCCM_SetCCM(5, {i}, \"PELI{i}\")\r\n" for i in range(5))
            + f"110 FOREIGN b = Run_SpecifyFunc({PEEK32}, 1, 0, {TABLA}, 0, 0, 0, 0, 0)\r\n"
            "120 LOG_PRINT VERIFY b\r\n130 END\r\nRUN\r\n"
        ),
    }
    for nombre, texto in archivos.items():
        with open(os.path.join(carpeta, nombre), "w", newline="") as fh:
            fh.write(texto)
    nueva0 = aplicar(f, base[0])[0]
    print(f"kit en {carpeta}")
    print(f"PELI.LOG esperado: VERIFY: {base[0][0]} (antes) y VERIFY: {nueva0} (despues)")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in LOOKS:
        sys.exit(__doc__ + "\nlooks: " + ", ".join(LOOKS))
    escribir(sys.argv[1])
