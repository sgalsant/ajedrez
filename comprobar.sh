#!/usr/bin/env bash
# Comprobaciones antes de publicar. Si algo falla, no se publica.
set -euo pipefail
cd "$(dirname "$0")"

# sw.js lleva la huella de cada archivo: si no está al día, las pantallas no instalarían la versión nueva
antes=$(sha256sum app/sw.js)
python3 app/generar-sw.py
if [ "$antes" != "$(sha256sum app/sw.js)" ]; then
  echo "ERROR: app/sw.js no está al día. Ejecuta «python3 app/generar-sw.py» y guarda el cambio." >&2
  exit 1
fi

for f in app/js/*.js app/sw.js; do node --check "$f"; done
for f in servidor/*.js servidor/*/*.js; do node --input-type=module --check < "$f"; done
python3 -m json.tool app/manifest.webmanifest > /dev/null

# Todo lo que cargan las páginas existe
python3 - <<'PY'
import os, re, sys
faltan = []
for pagina in ("index.html", "dos.html", "presentacion.html"):
    texto = open(os.path.join("app", pagina), encoding="utf-8").read()
    for ruta in re.findall(r'(?:src|href)="([^"#?:]+)(?:[#?][^"]*)?"', texto):
        if not os.path.exists(os.path.join("app", ruta)) and ruta != "img/logo.png":   # el logo es opcional
            faltan.append(f"{pagina}: {ruta}")
if faltan: sys.exit("ERROR: faltan archivos:\n" + "\n".join(faltan))
PY
echo "Todo correcto"
