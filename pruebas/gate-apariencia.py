#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gate-apariencia.py — temas, fondos y modo sencillo.

Mide:
  1. Ajustes lista los 18 temas y aplicar uno nuevo cambia `data-tema`;
  2. el fondo tiene cuatro opciones y cambia el lienzo, no las tarjetas;
  3. el estilo sencillo apaga sombras y fondos;
  4. las tres preferencias sobreviven a recargar;
  5. a 1440 y a 411 no hay desborde horizontal en Ajustes;
  6. consola limpia.

Uso:
  python3 pruebas/gate-apariencia.py
  python3 pruebas/gate-apariencia.py --demo
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
APP = RAIZ / "app" / "index.html"

sys.path.insert(0, str(AQUI))
from gatelib import Navegador, desborde, exigir, salir  # noqa: E402


def sembrar(page, apariencia, tema="clasico"):
    page.evaluate("""([a, t]) => {
        const e = JSON.parse(localStorage.getItem('mimo.shell.v1') || '{}');
        e.tema = t;
        e.prefs = Object.assign({}, e.prefs, { apariencia: a });
        localStorage.setItem('mimo.shell.v1', JSON.stringify(e));
    }""", [apariencia, tema])


def leer(page, expr):
    return page.evaluate(expr)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true")
    parser.parse_args()
    fallas: list[str] = []

    with Navegador() as nav:
        ctx, page, errores = nav.abrir(APP, 1440, 950)
        page.locator("#btn-ajustes").click()
        page.wait_for_timeout(400)

        exigir(page.locator("#temas .tema").count() == 18,
               "temas: hay 18 para elegir", fallas)
        for clave in ("arena", "menta", "lavanda", "cereza", "grafito", "indigo", "cobre", "bosque-noche"):
            exigir(page.locator(f'#temas .tema[data-tema="{clave}"]').count() == 1,
                   f"temas: existe {clave}", fallas)

        page.locator('#temas .tema[data-tema="arena"]').click()
        page.wait_for_timeout(200)
        exigir(leer(page, "() => document.body.dataset.tema") == "arena",
               "temas: el nuevo tema se aplica", fallas)

        # El acento del tema nuevo tiene que llegar a la interfaz, no sólo al body.
        acento = leer(page, """() => getComputedStyle(document.querySelector('#temas .tema[data-tema=arena] i')).backgroundColor""")
        exigir(acento not in ("", "rgba(0, 0, 0, 0)"), "temas: el tema pinta su acento", fallas)

        exigir(page.locator("#pref-fondo .fondo-op").count() == 4,
               "fondo: cuatro opciones", fallas)

        lienzo = "() => getComputedStyle(document.querySelector('#p-ajustes')).backgroundImage"
        page.locator('#pref-fondo .fondo-op[data-fondo="aurora"]').click()
        page.wait_for_timeout(200)
        exigir(leer(page, "() => document.body.dataset.fondo") == "aurora",
               "fondo: aurora se aplica", fallas)
        exigir("gradient" in leer(page, lienzo), "fondo: el lienzo pinta el degradado", fallas)
        borde_carta = leer(page, """() => getComputedStyle(document.querySelector('.card--apariencia')).backgroundImage""")
        exigir(borde_carta == "none", "fondo: las tarjetas quedan planas", fallas)

        page.locator('#pref-fondo .fondo-op[data-fondo="malla"]').click()
        page.wait_for_timeout(200)
        exigir("radial-gradient" in leer(page, lienzo), "fondo: la trama se pinta en el lienzo", fallas)

        # Estilo sencillo: sin fondo y sin sombra.
        page.locator("#pref-simple").check()
        page.wait_for_timeout(200)
        exigir(leer(page, "() => document.body.dataset.simple") == "1",
               "simple: se activa", fallas)
        exigir(leer(page, lienzo) == "none", "simple: apaga el fondo", fallas)
        sombra = leer(page, """() => getComputedStyle(document.querySelector('.card--apariencia')).boxShadow""")
        exigir(sombra in ("none", ""), f"simple: apaga la sombra — {sombra}", fallas)

        exigir(desborde(page) == 0, f"apariencia: sin desborde a 1440 — {desborde(page)}", fallas)

        # Persistencia: recargar conserva tema, fondo y estilo.
        page.goto(APP.as_uri(), wait_until="load")
        page.wait_for_timeout(600)
        estado = leer(page, "() => JSON.parse(localStorage.getItem('mimo.shell.v1')).prefs.apariencia")
        exigir(estado == {"fondo": "malla", "simple": True},
               f"persistencia: se guarda la apariencia — {estado}", fallas)
        exigir(leer(page, "() => document.body.dataset.tema") == "arena",
               "persistencia: el tema sobrevive a recargar", fallas)
        exigir(leer(page, "() => document.body.dataset.fondo") == "malla",
               "persistencia: el fondo sobrevive a recargar", fallas)

        ctx.close()

        # 411: el selector de fondo no desborda.
        ctx2, page2, errores2 = nav.abrir(APP, 411, 900)
        sembrar(page2, {"fondo": "aurora", "simple": False}, "menta")
        page2.goto(APP.as_uri(), wait_until="load")
        page2.wait_for_timeout(600)
        page2.locator("#btn-ajustes").click()
        page2.wait_for_timeout(400)
        d = desborde(page2)
        exigir(d == 0, f"apariencia: sin desborde a 411 — {d}", fallas)
        exigir(page2.locator("#pref-fondo .fondo-op").count() == 4,
               "apariencia: el selector sigue a 411", fallas)
        ctx2.close()

        exigir(not errores, f"apariencia: consola limpia — {errores[:2]}", fallas)
        exigir(not errores2, f"apariencia: consola limpia a 411 — {errores2[:2]}", fallas)

    return salir("gate-apariencia", fallas)


if __name__ == "__main__":
    sys.exit(main())
