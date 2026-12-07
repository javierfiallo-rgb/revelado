"""Firmware Kodak C183 (Altek "RHIR"): leer, verificar y extraer el KC183.FW de fabrica.

Solo lectura sobre la camara: trabaja con archivos de la compu.
  python -I tools/kc183fw.py info    ARCHIVO           cabecera, registros y sumas
  python -I tools/kc183fw.py extraer MAINCODE.DMP SALIDA   corta el volcado en un KC183.FW de fabrica

Formato (igual que la M531 de s110/kodak-m531 y la C713 de Nacholmo/ModernShare):
  0x000 "RHIR"; 0x006 u8 cantidad de registros; 0x008 u32 palabra de modelo (C183 = 0x01152410)
  0x00C u16,u16 version MAIN; 0x010 registros de 16 B:
        u16 tipo (1 = con suma revisada, 0 = sin revisar, 2 = especial), u16 0,
        u16 sector inicial (512 B), u16 cantidad de sectores, u32 destino en RAM, u32 sum32
  0x1F0 "KHIR"; 0x1F4 u32 sum32 de 0x000..0x1EF; 0x1F8 u32 = NOT de lo anterior; 0x1FC u16,u16 CamOS
  sum32 = suma de palabras de 32 bits little-endian.
"""
import hashlib
import os
import struct
import sys

SECTOR = 512
MODELO = 0x01152410
NOMBRES = {0: "datos sin suma", 1: "codigo/datos con suma", 2: "especial (no tocar)"}


def sum32(b):
    b = b + b"\0" * (-len(b) % 4)
    return sum(struct.unpack(f"<{len(b) // 4}I", b)) & 0xFFFFFFFF


def registros(d):
    out = []
    for i in range(d[6]):
        tipo, _, ini, n, dest, s = struct.unpack_from("<HHHHII", d, 0x10 + 16 * i)
        out.append(dict(i=i, tipo=tipo, off=ini * SECTOR, size=n * SECTOR, dest=dest, sum=s))
    return out


def problemas(d):
    """Lista vacia = el archivo pasa todas las revisiones conocidas."""
    p = []
    if d[:4] != b"RHIR":
        return ["falta RHIR"]
    if struct.unpack_from("<I", d, 8)[0] != MODELO:
        p.append(f"palabra de modelo distinta de {MODELO:#x}")
    for r in registros(d):
        if r["tipo"] == 2:
            continue
        if r["off"] + r["size"] > len(d):
            p.append(f"registro {r['i']} se sale del archivo")
        elif sum32(d[r["off"]:r["off"] + r["size"]]) != r["sum"]:
            p.append(f"registro {r['i']} (tipo {r['tipo']}): sum32 no coincide")
    if d[0x1F0:0x1F4] != b"KHIR":
        p.append("falta KHIR")
    else:
        h = sum32(d[:0x1F0])
        if struct.unpack_from("<II", d, 0x1F4) != (h, ~h & 0xFFFFFFFF):
            p.append("suma KHIR de la cabecera no coincide")
    return p


def fin_de_imagen(d):
    return max(r["off"] + r["size"] for r in registros(d) if r["tipo"] in (0, 1))


def info(path):
    d = open(path, "rb").read()
    print(f"{path}: {len(d)} bytes, sha256 {hashlib.sha256(d).hexdigest()}")
    print(f"  modelo {struct.unpack_from('<I', d, 8)[0]:#010x}, MAIN {struct.unpack_from('<HH', d, 0xC)}, "
          f"CamOS {struct.unpack_from('<HH', d, 0x1FC)}, fin de imagen {fin_de_imagen(d):#x}")
    for r in registros(d):
        ok = "-" if r["tipo"] == 2 else ("si" if r["off"] + r["size"] <= len(d)
                                        and sum32(d[r["off"]:r["off"] + r["size"]]) == r["sum"] else "NO")
        print(f"  rec{r['i']} {NOMBRES.get(r['tipo'], r['tipo']):<22} archivo {r['off']:#09x}+{r['size']:#08x}"
              f" -> RAM {r['dest']:#08x} sum {r['sum']:#010x} ok={ok}")
    p = problemas(d)
    print("  resultado:", "TODO OK" if not p else "; ".join(p))
    return 1 if p else 0


def extraer(dump, salida):
    if os.path.exists(salida):
        sys.exit(f"{salida} ya existe; no se sobrescribe")
    d = open(dump, "rb").read()
    p = problemas(d)
    if p:
        sys.exit("el volcado no verifica: " + "; ".join(p))
    fin = fin_de_imagen(d)
    if any(x != 0xFF for x in d[fin:]):
        sys.exit("hay datos despues del fin de la imagen; no se corta")
    fw = d[:fin]
    if problemas(fw):
        sys.exit("el archivo cortado no verifica")
    open(salida, "wb").write(fw)
    print(f"{salida}: {len(fw)} bytes, sha256 {hashlib.sha256(fw).hexdigest()}, verifica OK")


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "info":
        sys.exit(info(sys.argv[2]))
    if len(sys.argv) == 4 and sys.argv[1] == "extraer":
        extraer(sys.argv[2], sys.argv[3])
        sys.exit(0)
    sys.exit(__doc__)
