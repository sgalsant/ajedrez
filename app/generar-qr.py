"""Genera img/qr-tablero.svg: el código QR de la aplicación con forma de tablero de ajedrez.
Uso: python3 generar-qr.py   (necesita «pip install segno»). Solo hace falta si cambia la dirección."""
import os
import segno

DIRECCION = "https://ajedrez.sgalsant.workers.dev/"
CLARA, OSCURA = "#fbf1de", "#ecd3ad"      # casillas: tan claras que el lector ve las dos como fondo
TINTA, MARCO, LETRAS = "#2b170a", "#5b3417", "#f3e2c3"
LADO = 40                                 # 8 casillas de 5 módulos; el código (33) va centrado, con su margen
BORDE = 3

qr = segno.make(DIRECCION, version=4, error="q", micro=False, boost_error=False)
m = [[bool(x) for x in fila] for fila in qr.matrix]
n = len(m)
o = (LADO - n) / 2
c = n // 2
hueco = lambda x, y: abs(x - c) <= 3 and abs(y - c) <= 3          # sitio para el peón: 7 × 7, menos del 5 % del código

casillas = "".join(f"M{x * 5} {y * 5}h5v5h-5z" for y in range(8) for x in range(8) if (x + y) % 2)
tramos = []
for y, fila in enumerate(m):
    x = 0
    while x < n:
        if fila[x] and not hueco(x, y):
            i = x
            while x < n and fila[x] and not hueco(x, y): x += 1
            tramos.append(f"M{i + o:g} {y + o:g}h{x - i}v1h-{x - i}z")
        else: x += 1
letras = "".join(f'<text x="{i * 5 + 2.5}" y="{y}">{l}</text>' for i, l in enumerate("abcdefgh") for y in (-1.5, LADO + 1.5))
letras += "".join(f'<text x="{x}" y="{i * 5 + 2.5}">{8 - i}</text>' for i in range(8) for x in (-1.5, LADO + 1.5))
peon = ('<g transform="translate(20 20)"><rect x="-3.5" y="-3.5" width="7" height="7" rx="1" fill="#fff"/>'
        '<path fill="#1d4f8c" d="M0-2.9a1.25 1.25 0 0 1 .75 2.25h.55v.6h-.65q.1 1.35 1.25 2.05v.35h.45v.75h-4.7v-.75h.45v-.35q1.15-.7 1.25-2.05h-.65v-.6h.55a1.25 1.25 0 0 1 .75-2.25z"/></g>')
t = LADO + 2 * BORDE
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-BORDE} {-BORDE} {t} {t}">'
       f'<rect x="{-BORDE}" y="{-BORDE}" width="{t}" height="{t}" rx="1.6" fill="{MARCO}"/>'
       f'<path fill="{CLARA}" d="M0 0h{LADO}v{LADO}h-{LADO}z"/><path fill="{OSCURA}" d="{casillas}"/>'
       f'<path fill="{TINTA}" shape-rendering="crispEdges" d="{"".join(tramos)}"/>{peon}'
       f'<g fill="{LETRAS}" font-family="system-ui,sans-serif" font-size="2" font-weight="700" text-anchor="middle" dominant-baseline="central">{letras}</g></svg>\n')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "img", "qr-tablero.svg"), "w").write(svg)
print("img/qr-tablero.svg:", DIRECCION, f"({n} módulos)")
