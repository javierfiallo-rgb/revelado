# Caja aislada con el desensamblador ARC (binutils de Ubuntu). Igual que en s110/kodak-m531.
FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends binutils-arc-linux-gnu python3 python3-pil python3-numpy && rm -rf /var/lib/apt/lists/*
WORKDIR /w
