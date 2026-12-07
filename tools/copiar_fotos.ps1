# Copia todas las fotos de la Kodak C183 (modo PTP) a camara_dump\fotos.
# Espera hasta 15 minutos a que la camara aparezca. No borra nada en la camara.
# Uso: powershell -ExecutionPolicy Bypass -File tools\copiar_fotos.ps1
param([int]$EsperaMin = 15)

$dst = Join-Path $PSScriptRoot '..\camara_dump\fotos'
$dst = [IO.Path]::GetFullPath($dst)
New-Item -ItemType Directory -Force $dst | Out-Null
$sh = New-Object -ComObject Shell.Application

function Get-Camara {
  $sh.NameSpace(17).Items() | Where-Object { $_.Name -like '*C183*' } | Select-Object -First 1
}

$fin = (Get-Date).AddMinutes($EsperaMin)
$cam = Get-Camara
while (-not $cam -and (Get-Date) -lt $fin) { Start-Sleep -Seconds 2; $cam = Get-Camara }
if (-not $cam) { "ERROR: la camara no aparecio en $EsperaMin minutos"; exit 1 }
"camara encontrada: $($cam.Name)"
Start-Sleep -Seconds 3

$copiados = 0; $saltados = 0; $fallos = @()
foreach ($almacen in $cam.GetFolder.Items()) {
  $nombre = if ($almacen.Name -like 'Removable*') { 'SD' } else { 'memoria_interna' }
  $pila = New-Object System.Collections.Stack
  $pila.Push(@($almacen.GetFolder, (Join-Path $dst $nombre)))
  while ($pila.Count -gt 0) {
    $par = $pila.Pop(); $carpeta = $par[0]; $destino = $par[1]
    New-Item -ItemType Directory -Force $destino | Out-Null
    # Guardar la lista antes de copiar: CopyHere invalida la coleccion viva y el foreach termina antes.
    $lista = @($carpeta.Items() | ForEach-Object { $_ })
    foreach ($it in $lista) {
      if ($it.IsFolder) { $pila.Push(@($it.GetFolder, (Join-Path $destino $it.Name))); continue }
      $ya = Get-ChildItem $destino -File -Filter "$($it.Name).*" -ErrorAction SilentlyContinue
      if (-not $ya) { $ya = Get-ChildItem $destino -File -Filter $it.Name -ErrorAction SilentlyContinue }
      if ($ya) { $saltados++; continue }
      $antes = @(Get-ChildItem $destino -File).Count
      $sh.NameSpace($destino).CopyHere($it, 0x614)
      $t = 0
      while (@(Get-ChildItem $destino -File).Count -le $antes -and $t -lt 120) { Start-Sleep -Milliseconds 500; $t++ }
      if ($t -ge 120) { $fallos += "$destino\$($it.Name)" } else { $copiados++ }
    }
  }
}
Start-Sleep -Seconds 2
"copiados: $copiados | ya estaban: $saltados | fallaron: $($fallos.Count)"
$fallos | ForEach-Object { "  fallo: $_" }
Get-ChildItem $dst -Recurse -File | Group-Object { $_.Directory.FullName.Replace($dst, '') } |
  Select-Object Name, Count, @{n = 'MB'; e = { [math]::Round(($_.Group | Measure-Object Length -Sum).Sum / 1MB, 1) } } |
  Format-Table -AutoSize | Out-String
