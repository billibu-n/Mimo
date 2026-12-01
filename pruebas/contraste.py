#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""contraste.py — mide la legibilidad de cada tema de Mimo.

Un tema es un puñado de variables; la legibilidad es la relación de contraste
WCAG entre el color del texto y la superficie donde se apoya. Aquí se mide sin
navegador: se leen los hex de `app/css/temas/*.css` y se calculan las razones
sobre todas las superficies que la app usa de verdad, incluidos los tres fondos
del lienzo y el estilo sencillo.

Reglas (lo que el gate exige):

  · --fg, --muted, --muted2 y --ac (enlaces) ≥ 4.5 sobre toda superficie;
  · --ac-txt sobre --ac y --ac-txt-fuerte sobre --ac-fuerte ≥ 4.5;
  · --pill-*-fg sobre --pill-*-bg ≥ 4.5;
  · --ok/--warn/--bad/--q ≥ 4.0 sobre el chip teñido que los usa de texto;
  · --line ≥ 1.35 y --line2 ≥ 1.25 sobre el lienzo, para que el borde se vea.

Uso:
  python3 pruebas/contraste.py          # tabla de los 18 temas
  python3 pruebas/contraste.py --json   # para el gate
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
TEMAS = RAIZ / "app" / "css" / "temas"
APARIENCIA = RAIZ / "app" / "css" / "apariencia.css"

# Mínimos WCAG 2.1: 4.5 texto normal, 3.0 componentes de interfaz.
MIN_TEXTO = 4.5
MIN_CHIP = 4.0
MIN_LINEA = 1.35
MIN_LINEA2 = 1.25


# --- color -------------------------------------------------------------------
def hex_rgb(valor: str) -> tuple[int, int, int]:
    h = valor.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        raise ValueError(f"no es un hex de 6: {valor!r}")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb_hex(rgb) -> str:
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(c))) for c in rgb)


def _lineal(c: float) -> float:
    c = c / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminancia(rgb) -> float:
    r, g, b = (_lineal(x) for x in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def razon(a, b) -> float:
    la, lb = luminancia(a), luminancia(b)
    alto, bajo = max(la, lb), min(la, lb)
    return (alto + 0.05) / (bajo + 0.05)


def mezclar(base, encima, alfa: float):
    """`color-mix(in srgb, encima alfa%, base)`: alfa entre 0 y 1."""
    return tuple(encima[i] * alfa + base[i] * (1 - alfa) for i in range(3))


_RE_RGB = re.compile(r"rgba?\(([^)]+)\)")


def razon_css(a: str, b: str) -> float:
    """La razón entre dos colores tal como los devuelve `getComputedStyle`."""
    def uno(texto: str):
        m = _RE_RGB.search(texto)
        if not m:
            raise ValueError(f"color CSS no reconocido: {texto!r}")
        partes = [p.strip() for p in m.group(1).replace("/", " ").split(",")]
        return tuple(int(round(float(x))) for x in partes[:3])
    return razon(uno(a), uno(b))


# --- lectura de los CSS ------------------------------------------------------
def alfas_aurora() -> dict[str, float]:
    """Los dos tintes del fondo aurora, leídos del CSS para que no deriven."""
    texto = APARIENCIA.read_text(encoding="utf-8")
    bloque = texto.split('body[data-fondo="aurora"]')[1].split("}")[0]
    ac = re.search(r"var\(--ac\)\s*(\d+)%", bloque)
    q = re.search(r"var\(--q\)\s*(\d+)%", bloque)
    if not ac or not q:
        raise SystemExit("apariencia.css: no encuentro los tintes del fondo aurora")
    return {"ac": int(ac.group(1)) / 100, "q": int(q.group(1)) / 100}


def leer_temas() -> dict[str, dict[str, tuple[int, int, int]]]:
    temas = {}
    for archivo in sorted(TEMAS.glob("tema-*.css")):
        texto = archivo.read_text(encoding="utf-8")
        bloque = re.search(r'\[data-tema="([^"]+)"\]\{(.*?)\n\}', texto, re.S)
        if not bloque:
            continue
        clave = bloque.group(1)
        crudo = dict(re.findall(r"(--[\w-]+)\s*:\s*([^;]+);", bloque.group(2)))
        temas[clave] = {k: hex_rgb(v.strip()) for k, v in crudo.items()
                        if re.fullmatch(r"#[0-9a-fA-F]{3,6}", v.strip())}
    return temas


def superficies(t: dict, alfas: dict) -> dict[str, tuple[int, int, int]]:
    """Todo lo que puede quedar debajo de un texto, con los cuatro fondos."""
    sup2 = t["--sup2"]
    return {
        "fondo": t["--bg"],                                  # página y estilo sencillo
        "tarjeta": t["--sup"],
        "lienzo": sup2,
        "sup3": t["--sup3"],
        "degradado": mezclar(sup2, t["--sup3"], 0.5),
        "aurora-acento": mezclar(sup2, t["--ac"], alfas["ac"]),
        "aurora-q": mezclar(sup2, t["--q"], alfas["q"]),
    }


# --- el examen ---------------------------------------------------------------
def revisar() -> tuple[list[dict], dict]:
    alfas = alfas_aurora()
    temas = leer_temas()
    fallas: list[dict] = []
    resumen = {}

    for clave, t in temas.items():
        caps = superficies(t, alfas)
        malas = []

        def exigir(etiqueta, valor, minimo, tok_a, tok_b=None):
            if valor < minimo:
                malas.append({"tema": clave, "regla": etiqueta,
                              "razon": round(valor, 2), "minimo": minimo,
                              "tokens": [tok_a] + ([tok_b] if tok_b else [])})

        for nombre, capa in caps.items():
            for tok in ("--fg", "--muted", "--muted2", "--ac"):
                if tok in t:
                    exigir(f"{tok} sobre {nombre}", razon(t[tok], capa), MIN_TEXTO, tok, nombre)

        pares = [("--ac-txt", "--ac"), ("--ac-txt-fuerte", "--ac-fuerte"),
                 ("--pill-ok-fg", "--pill-ok-bg"), ("--pill-warn-fg", "--pill-warn-bg"),
                 ("--pill-bad-fg", "--pill-bad-bg"), ("--fg", "--info-bg"),
                 ("--fg", "--hoy-bg")]
        for frente, fondo in pares:
            if frente in t and fondo in t:
                exigir(f"{frente} sobre {fondo}", razon(t[frente], t[fondo]), MIN_TEXTO, frente, fondo)

        # Los semánticos se usan como texto sobre un chip teñido con su propio color.
        for tok in ("--ok", "--warn", "--bad", "--q"):
            if tok in t:
                chip = mezclar(t["--sup"], t[tok], 0.14)
                exigir(f"{tok} sobre chip", razon(t[tok], chip), MIN_CHIP, tok)

        for tok, minimo in (("--line", MIN_LINEA), ("--line2", MIN_LINEA2)):
            if tok in t:
                peor = min(razon(t[tok], caps[n]) for n in ("lienzo", "tarjeta", "fondo"))
                exigir(f"{tok} sobre lienzo", peor, minimo, tok, None)

        resumen[clave] = len(malas)
        fallas.extend(malas)

    return fallas, resumen


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    fallas, resumen = revisar()
    if args.json:
        print(json.dumps({"fallas": fallas, "porTema": resumen}, ensure_ascii=False))
        return 0

    for clave, cuantas in resumen.items():
        print(f"{'OK   ' if not cuantas else 'FALLA'} {clave:<22} {cuantas:>3}")
        for f in fallas:
            if f["tema"] == clave:
                print(f"      · {f['regla']}: {f['razon']} < {f['minimo']}")
    print(f"\n{len(fallas)} fallas en {len(resumen)} temas")
    return 0 if not fallas else 1


if __name__ == "__main__":
    sys.exit(main())
