#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gate-notas-enlaces.py — enlaces y correos sueltos dentro de una nota.

El texto de una nota se escribe a mano (un correo, un `www.`, un teléfono con
código de país). Este gate mide que al ver la vista previa:

  1. el correo queda como `mailto:`, el `www.` como `https://` y el teléfono como
     `tel:` con los dígitos limpios;
  2. un enlace que ya venía en Markdown no se duplica ni se anida;
  3. el texto que no es enlace no se toca;
  4. el clic abre fuera de la app (en el navegador, `window.open`) y no navega
     la página;
  5. no hay errores de consola.

Uso:
  python3 pruebas/gate-notas-enlaces.py
  python3 pruebas/gate-notas-enlaces.py --demo
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
APP = RAIZ / "app" / "index.html"

sys.path.insert(0, str(AQUI))
from gatelib import Navegador, exigir, salir  # noqa: E402

TEXTO = (
    "- Contacto SEMDA: claudia.diaz.j@uchile.cl\n"
    "- Laboratorio Clínico: +56 2 2994 4003 // www.clinic.cl // Externo\n"
    "- Ficha: [web del laboratorio](https://example.com/ficha) y texto suelto\n"
)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true")
    parser.parse_args()
    fallas: list[str] = []

    with Navegador() as nav:
        ctx, page, errores = nav.abrir(APP, 1440, 950)
        page.evaluate("""() => {
            const e = JSON.parse(localStorage.getItem('mimo.shell.v1') || '{}');
            e.instalados = ['notas', 'tiempo', 'tareas', 'malla'];
            localStorage.setItem('mimo.shell.v1', JSON.stringify(e));
        }""")
        page.goto(APP.as_uri(), wait_until="load")
        page.wait_for_timeout(500)

        page.locator('#tabs .tab[data-ir="notas"]').click()
        page.wait_for_timeout(200)
        page.locator("#btn-nueva-nota").click()
        page.wait_for_timeout(200)
        page.locator("#nota-cuerpo").fill(TEXTO)
        page.wait_for_timeout(150)
        page.locator("#nota-modo").click()
        page.wait_for_timeout(250)

        exigir(page.locator("#nota-preview").is_visible(), "nota: la vista previa se muestra", fallas)

        correo = page.locator('#nota-preview a[href^="mailto:"]')
        exigir(correo.count() == 1, "enlaces: el correo queda como un solo enlace", fallas)
        exigir(correo.first.get_attribute("href") == "mailto:claudia.diaz.j@uchile.cl",
               "enlaces: el correo apunta a mailto: con la dirección completa", fallas)

        web = page.locator('#nota-preview a[href="https://www.clinic.cl"]')
        exigir(web.count() == 1, "enlaces: el www. se completa con https://", fallas)

        tel = page.locator('#nota-preview a[href^="tel:"]')
        exigir(tel.count() == 1, "enlaces: el teléfono internacional queda como enlace", fallas)
        exigir(tel.first.get_attribute("href") == "tel:+56229944003",
               "enlaces: el teléfono va sin espacios en el destino", fallas)

        ficha = page.locator('#nota-preview a[href="https://example.com/ficha"]')
        exigir(ficha.count() == 1, "enlaces: el enlace de Markdown no se duplica", fallas)
        exigir(ficha.first.inner_text().strip() == "web del laboratorio",
               "enlaces: el enlace de Markdown conserva su texto", fallas)

        # "Externo" y "SEMDA" son texto: no deben quedar dentro de un enlace.
        dentro = page.evaluate("""() => {
            const a = [...document.querySelectorAll('#nota-preview a')];
            return a.map(x => x.textContent.trim());
        }""")
        exigir("Externo" not in dentro and "SEMDA" not in dentro,
               "enlaces: el texto normal no se convierte en enlace", fallas)
        exigir(all(x in ("claudia.diaz.j@uchile.cl", "www.clinic.cl", "+56 2 2994 4003",
                         "web del laboratorio") for x in dentro),
               "enlaces: sólo se enlaza lo que corresponde", fallas)

        # El clic sale de la app: en el navegador, window.open.
        page.evaluate("() => { window.__abiertos = []; window.open = (u) => { window.__abiertos.push(u); return {}; }; }")
        antes = page.url
        correo.first.click()
        page.wait_for_timeout(200)
        abiertos = page.evaluate("() => window.__abiertos")
        exigir(abiertos == ["mailto:claudia.diaz.j@uchile.cl"],
               "enlaces: el clic abre el correo fuera de la app", fallas)
        exigir(page.url == antes, "enlaces: el clic no navega la página", fallas)

        web.first.click()
        page.wait_for_timeout(150)
        abiertos = page.evaluate("() => window.__abiertos")
        exigir(abiertos[-1:] == ["https://www.clinic.cl"],
               "enlaces: el clic abre el sitio fuera de la app", fallas)

        exigir(not errores, f"nota: consola limpia ({errores})", fallas)
        ctx.close()

    return salir("gate-notas-enlaces", fallas)


if __name__ == "__main__":
    sys.exit(main())
