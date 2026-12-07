#!/bin/bash
# Desensambla el codigo de la C183 (rec0, carga en RAM 0x48000) entre dos direcciones RAM.
# uso (desde la carpeta VINTAGE_CAM): bash tools/dis.sh INICIO FIN      p. ej. bash tools/dis.sh 0x139c00 0x139e00
# Necesita la imagen Docker kodak-arctools:24.04 (tools/docker/Dockerfile) y work/rec0_0x48000.bin.
# Metodo copiado de s110/kodak-m531 (tools/dis.sh).
set -e
cd "$(dirname "$0")/.."
B=work/rec0_0x48000.bin
ELF=work/rec0.elf
if [ ! -f "$ELF" ]; then
  MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD/work:/w" kodak-arctools:24.04 \
    arc-linux-gnu-objcopy -I binary -O elf32-littlearc -B arc \
    --set-section-flags .data=contents,alloc,load,readonly,code \
    --change-section-address .data=0x48000 /w/rec0_0x48000.bin /w/rec0.elf
fi
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD/work:/w" kodak-arctools:24.04 \
  arc-linux-gnu-objdump -D -M cpu=arc700 /w/rec0.elf --start-address=$1 --stop-address=$2 \
  | tail -n +8 | sed -E 's/<_binary_[A-Za-z0-9_]+_start\+0x([0-9a-f]+)>/<\1>/'
