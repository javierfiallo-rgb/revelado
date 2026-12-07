"""Muestra un rango del desensamblado completo (work/code_full.s) sin volver a correr Docker.
uso: python -I tools/ver.py INICIO FIN      (direcciones RAM en hex)
"""
import re
import sys
from pathlib import Path

a, b = int(sys.argv[1], 16), int(sys.argv[2], 16)
pat = re.compile(r"^\s*([0-9a-f]+):")
limpio = re.compile(r"<_binary__w_rec0_0x48000_bin_start\+0x[0-9a-f]+>")
for linea in (Path(__file__).parent.parent / "work" / "code_full.s").open(encoding="latin1"):
    m = pat.match(linea)
    if m and a <= int(m.group(1), 16) < b:
        print(limpio.sub("", linea.strip())[:110])
