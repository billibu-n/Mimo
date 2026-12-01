#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gate-apariencia.py — temas, fondos y modo sencillo.

Mide:
  1. Ajustes agrupa los temas en claros y oscuros: se ve un grupo por vez y el
     selector cambia de grupo sin recargar;
  2. la lista de temas tiene alto acotado y scroll propio: la rueda mueve la
     lista y no arrastra la página;
  3. los 18 temas pasan el contraste de `pruebas/contraste.py` (texto, enlaces,
     bordes y estados sobre las cuatro superficies y en estilo sencillo);
  4. el tema Negro es negro absoluto (#000000) y sus derivados conservan la
     jerarquía;
  5. los desplegables de Ajustes se pintan con el tema (texto legible sobre su
     propia caja, no el control nativo en blanco);
  6. el fondo tiene cuatro opciones y cambia el lienzo, no las tarjetas;
  7. el estilo sencillo apaga sombras y fondos;
  8. las tres preferencias sobreviven a recargar;
  9. a 1440 y a 411 no hay desborde horizontal en Ajustes;
 10. consola limpia.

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
import contraste  # noqa: E402
from gatelib import Navegador, desborde, exigir, salir  # noqa: E402

# Los dos grupos que la pantalla muestra por separado.
GRUPOS = {"claro": 9, "oscuro": 9}


def sembrar(page, apariencia, tema="clasico"):
    page.evaluate("""([a, t]) => {
        const e = JSON.parse(localStorage.getItem('mimo.shell.v1') || '{}');
        e.tema = t;
        e.prefs = Object.assign({}, e.prefs, { apariencia: a });
        localStorage.setItem('mimo.shell.v1', JSON.stringify(e));
    }""", [apariencia, tema])


def leer(page, expr):
    return page.evaluate(expr)


def tema_del_html() -> list[str]:
    """Los temas que existen, leídos de sus archivos: el gate no los cuenta a mano."""
    import re
    claves = []
    for archivo in sorted((RAIZ / "app" / "css" / "temas").glob("tema-*.css")):
        m = re.search(r'\[data-tema="([^"]+)"\]', archivo.read_text(encoding="utf-8"))
        if m:
            claves.append(m.group(1))
    return claves


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true")
    parser.parse_args()
    fallas: list[str] = []

    with Navegador() as nav:
        ctx, page, errores = nav.abrir(APP, 1440, 950)
        page.locator("#btn-ajustes").click()
        page.wait_for_timeout(400)

        # 1. Grupos: sólo uno a la vez.
        exigir(page.locator("#pref-grupo-temas .tema-grupo").count() == 2,
               "grupos: hay dos botones (claros y oscuros)", fallas)
        visibles = page.locator("#temas .tema").count()
        exigir(visibles == GRUPOS["claro"],
               f"grupos: el grupo claro muestra 9 temas — {visibles}", fallas)
        etiquetas = page.locator("#pref-grupo-temas .tema-grupo").all_inner_texts()
        exigir(any("9" in e for e in etiquetas),
               f"grupos: los botones llevan la cuenta — {etiquetas}", fallas)
        page.locator('#pref-grupo-temas .tema-grupo[data-grupo="oscuro"]').click()
        page.wait_for_timeout(250)
        exigir(leer(page, "() => document.querySelector('#pref-grupo-temas .tema-grupo[data-grupo=\"oscuro\"]').getAttribute('aria-pressed')") == "true",
               "grupos: el botón oscuro queda marcado", fallas)
        oscuros = page.locator("#temas .tema").evaluate_all("els => els.map(e => e.dataset.tema)")
        exigir(len(oscuros) == GRUPOS["oscuro"],
               f"grupos: el grupo oscuro muestra 9 temas — {len(oscuros)}", fallas)
        exigir("deepsea" in oscuros and "bosque-noche" in oscuros and "clasico" not in oscuros,
               f"grupos: los oscuros son los oscuros — {oscuros[:4]}", fallas)
        page.locator('#temas .tema[data-tema="deepsea"]').click()
        page.wait_for_timeout(250)
        exigir(leer(page, "() => document.body.dataset.tema") == "deepsea",
               "grupos: aplicar un tema oscuro cambia data-tema", fallas)

        # 2. Alto acotado y scroll propio.
        medidas = leer(page, """() => {
            const c = document.querySelector('#temas');
            const cs = getComputedStyle(c);
            return {alto: c.clientHeight, contenido: c.scrollHeight,
                    overflowY: cs.overflowY, maxAlto: cs.maxHeight,
                    overscroll: cs.overscrollBehaviorY || cs.overscrollBehavior};
        }""")
        exigir(medidas["overflowY"] in ("auto", "scroll"),
               f"lista: el contenedor desplaza — {medidas['overflowY']}", fallas)
        exigir(medidas["maxAlto"] not in ("none", ""),
               f"lista: la altura está acotada — {medidas['maxAlto']}", fallas)
        exigir(medidas["contenido"] > medidas["alto"],
               f"lista: hay más temas que hueco ({medidas['contenido']} > {medidas['alto']})", fallas)
        exigir(medidas["overscroll"] == "contain",
               f"lista: la rueda no encadena con la página — {medidas['overscroll']}", fallas)

        # La rueda mueve la lista y deja quieta la página.
        antes = leer(page, """() => {
            const c = document.querySelector('#temas');
            return {lista: c.scrollTop, pagina: document.querySelector('.contenido').scrollTop};
        }""")
        page.locator("#temas .tema").first.hover()
        page.mouse.wheel(0, 220)
        page.wait_for_timeout(300)
        despues = leer(page, """() => {
            const c = document.querySelector('#temas');
            return {lista: c.scrollTop, pagina: document.querySelector('.contenido').scrollTop};
        }""")
        exigir(despues["lista"] > antes["lista"],
               f"lista: la rueda la desplaza — {antes['lista']} -> {despues['lista']}", fallas)
        exigir(despues["pagina"] == antes["pagina"],
               f"lista: la rueda no mueve la página — {antes['pagina']} -> {despues['pagina']}", fallas)
        # La señal de que queda lista abajo.
        exigir(leer(page, "() => document.querySelector('#temas').dataset.mas") in ("0", "1"),
               "lista: marca si queda contenido abajo", fallas)
        page.locator("#temas").evaluate("e => e.scrollTop = e.scrollHeight")
        page.wait_for_timeout(200)
        exigir(leer(page, "() => document.querySelector('#temas').dataset.mas") == "0",
               "lista: al llegar al final se apaga la señal", fallas)

        # 3. Contraste de los 18 temas, medido sobre el CSS.
        fallas_tema, resumen = contraste.revisar()
        exigir(len(fallas_tema) == 0,
               f"contraste: los {len(resumen)} temas pasan — {[f['regla'] + ' (' + f['tema'] + ')' for f in fallas_tema[:4]]}",
               fallas)
        exigir(set(resumen) == set(tema_del_html()),
               f"contraste: se miden los mismos temas que hay — {len(resumen)} vs {len(tema_del_html())}", fallas)

        # Los colores medidos son los que la app pinta de verdad. El cuerpo tiene
        # transición de fondo y color: sin apagarla se mide un color a medio camino.
        page.add_style_tag(content="*{transition:none!important}")
        for tema in tema_del_html():
            page.evaluate("t => document.body.setAttribute('data-tema', t)", tema)
            page.wait_for_timeout(20)
            visto = leer(page, """() => {
                const b = getComputedStyle(document.body);
                return {bg: b.backgroundColor, fg: b.color, muted: getComputedStyle(document.querySelector('.muted')).color};
            }""")
            r = contraste.razon_css(visto["fg"], visto["bg"])
            exigir(r >= 4.5, f"contraste {tema}: texto sobre fondo en la app — {r:.2f}", fallas)
            rm = contraste.razon_css(visto["muted"], visto["bg"])
            exigir(rm >= 4.5, f"contraste {tema}: secundario sobre fondo en la app — {rm:.2f}", fallas)

        # 4. Negro AMOLED.
        page.evaluate("() => document.body.setAttribute('data-tema', 'negro')")
        page.wait_for_timeout(40)
        negro = leer(page, """() => {
            const b = getComputedStyle(document.body);
            const sonda = document.createElement('i');
            sonda.style.cssText = 'position:absolute;visibility:hidden;background:var(--sup)';
            document.body.appendChild(sonda);
            const sup = getComputedStyle(sonda).backgroundColor;
            sonda.remove();
            return {bg: b.backgroundColor, sup: sup};
        }""")
        exigir(negro["bg"] == "rgb(0, 0, 0)",
               f"amoled: el fondo es negro puro — {negro['bg']}", fallas)
        exigir(negro["sup"] != negro["bg"],
               f"amoled: las superficies se despegan del negro — {negro['sup']}", fallas)

        # 5. Los desplegables se pintan con el tema (regresión de WebKitGTK).
        page.locator('#pref-grupo-temas .tema-grupo[data-grupo="oscuro"]').click()
        page.wait_for_timeout(150)
        page.locator('#temas .tema[data-tema="bosque-noche"]').click()
        page.wait_for_timeout(250)
        caja = leer(page, """() => {
            const s = document.querySelector('#pref-tema-claro');
            const c = getComputedStyle(s);
            return {color: c.color, bg: c.backgroundColor, apariencia: c.appearance,
                    fuente: c.webkitTextFillColor};
        }""")
        exigir(caja["apariencia"] == "none",
               f"desplegable: la caja la pinta el CSS — {caja['apariencia']}", fallas)
        exigir(caja["bg"] != "rgb(255, 255, 255)",
               f"desplegable: no sale la caja blanca nativa — {caja['bg']}", fallas)
        r = contraste.razon_css(caja["color"], caja["bg"])
        exigir(r >= 4.5, f"desplegable: su texto se lee — {r:.2f}", fallas)
        if caja["fuente"] not in ("", None):
            r2 = contraste.razon_css(caja["fuente"], caja["bg"])
            exigir(r2 >= 4.5, f"desplegable: el relleno no tapa el texto — {r2:.2f}", fallas)

        # 6. Fondo: cuatro opciones sobre el lienzo, no sobre las tarjetas.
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

        # La miniatura de cada fondo se distingue: la de Aurora salía en blanco
        # porque el color iba dentro de `background-image` y la capa se caía.
        for clave in ("plano", "degradado", "malla", "aurora"):
            img = page.locator(f'.fondo-op[data-fondo="{clave}"] i').evaluate(
                "e => { const c = getComputedStyle(e); return [c.backgroundImage, c.backgroundColor]; }")
            exigir(img not in (["none", "rgba(0, 0, 0, 0)"], ["none", "transparent"]),
                   f"fondo: la miniatura de {clave} se pinta — {img}", fallas)

        # 7. Estilo sencillo.
        page.locator("#pref-simple").check()
        page.wait_for_timeout(200)
        exigir(leer(page, "() => document.body.dataset.simple") == "1",
               "simple: se activa", fallas)
        exigir(leer(page, lienzo) == "none", "simple: apaga el fondo", fallas)
        sombra = leer(page, """() => getComputedStyle(document.querySelector('.card--apariencia')).boxShadow""")
        exigir(sombra in ("none", ""), f"simple: apaga la sombra — {sombra}", fallas)
        # En sencillo el lienzo pasa a ser el fondo de la página: el texto sigue leyéndose.
        r = leer(page, """() => {
            const s = document.querySelector('#p-ajustes');
            const cs = getComputedStyle(s);
            return cs.backgroundColor;
        }""")
        exigir(r != "", f"simple: el lienzo tiene color — {r}", fallas)

        exigir(desborde(page) == 0, f"apariencia: sin desborde a 1440 — {desborde(page)}", fallas)

        # 8. Persistencia.
        page.goto(APP.as_uri(), wait_until="load")
        page.wait_for_timeout(600)
        estado = leer(page, "() => JSON.parse(localStorage.getItem('mimo.shell.v1')).prefs.apariencia")
        exigir(estado.get("fondo") == "malla" and estado.get("simple") is True,
               f"persistencia: se guarda la apariencia — {estado}", fallas)
        exigir(leer(page, "() => document.body.dataset.tema") == "bosque-noche",
               "persistencia: el tema sobrevive a recargar", fallas)
        exigir(leer(page, "() => document.body.dataset.fondo") == "malla",
               "persistencia: el fondo sobrevive a recargar", fallas)
        # El grupo sigue al tema activo: al volver, el elegido está a la vista.
        page.locator("#btn-ajustes").click()
        page.wait_for_timeout(300)
        exigir(page.locator('#pref-grupo-temas .tema-grupo[data-grupo="oscuro"]').get_attribute("aria-pressed") == "true",
               "grupos: al recargar se abre el grupo del tema activo", fallas)
        exigir(page.locator('#temas .tema[data-tema="bosque-noche"]').count() == 1,
               "grupos: el tema activo está en la lista visible", fallas)

        ctx.close()

        # 9. 411: la lista y el selector de fondo no desbordan.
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
        exigir(page2.locator("#temas .tema").count() == GRUPOS["claro"],
               "apariencia: el grupo claro sigue a 411", fallas)
        ctx2.close()

        exigir(not errores, f"apariencia: consola limpia — {errores[:2]}", fallas)
        exigir(not errores2, f"apariencia: consola limpia a 411 — {errores2[:2]}", fallas)

    return salir("gate-apariencia", fallas)


if __name__ == "__main__":
    sys.exit(main())
