#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gate-malla-edicion.py — edición manual de la malla.

Mide:
  1. modo edición y arrastre de un ramo a otro nivel;
  2. deshacer/rehacer con Ctrl+Z / Ctrl+Y y con botones;
  3. mover por texto, renombrar, desarmar y unir/desagrupar;
  4. quitar un ramo con su lista de restauración;
  5. eliminar la malla completa con confirmación;
  6. menú contextual de ramo, nivel y malla;
  7. persistencia del orden después de recargar;
  8. el modo rápido no borra notas ni el estado previo del ramo;
  9. 411 px sin desborde.
"""
from __future__ import annotations

import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
APP = RAIZ / "app" / "index.html"

sys.path.insert(0, str(AQUI))
from gatelib import Navegador, desborde, exigir, salir  # noqa: E402


def crear(page, cod, nom, nivel, curso=False):
    page.locator("#btn-nuevo-ramo").click()
    page.wait_for_timeout(100)
    page.locator("#ramo-codigo").fill(cod)
    page.locator("#ramo-nombre").fill(nom)
    page.locator("#ramo-nivel").fill(str(nivel))
    if curso:
        page.locator("#ramo-curso").check()
    page.locator("#modal-guardar").click()
    page.wait_for_timeout(150)


def estado(page):
    return page.evaluate("JSON.parse(localStorage.getItem('mimo.shell.v1'))")


def curso(page, cod):
    return next(c for c in estado(page)["cursos"] if c["codigo"] == cod)


def menu(page, selector):
    page.locator(selector).click(button="right")
    page.wait_for_timeout(120)


def main() -> int:
    fallas: list[str] = []
    with Navegador() as nav:
        ctx, page, errores = nav.abrir(APP, 1440, 950)
        page.on("dialog", lambda d: d.accept())
        page.locator("#btn-add").click()
        page.wait_for_timeout(120)
        page.locator(".bcard", has_text="Academics").locator("button", has_text="Instalar kit").click()
        page.wait_for_timeout(120)
        page.locator("#modal-x").click()
        page.wait_for_timeout(80)
        page.locator('#tabs .tab[data-ir="malla"]').click()
        page.wait_for_timeout(150)

        crear(page, "A100", "Alfa", 1)
        crear(page, "B100", "Beta", 1)
        crear(page, "C200", "Gamma", 2)
        crear(page, "D400", "Delta", 1, curso=True)
        # Notas sembradas para comprobar que el modo rápido no las borra.
        page.evaluate("""cod => {
            const e = JSON.parse(localStorage.getItem('mimo.shell.v1'));
            e.califs[cod] = {categorias:[{nombre:'General',peso:100}], componentes:[], examen:{activo:false,peso:0,nota:null,reemplaza:null}, eximicion:{activa:false,modo:'todas',condiciones:[]}, notaMin:4, meta:5};
            localStorage.setItem('mimo.shell.v1', JSON.stringify(e));
        }""", "D400")
        page.goto(APP.resolve().as_uri())
        page.wait_for_timeout(350)
        page.locator('#tabs .tab[data-ir="malla"]').click()
        page.wait_for_timeout(150)

        page.locator("#btn-editar-malla").click()
        page.wait_for_timeout(200)
        exigir(page.locator("#malla-edicion").is_visible(), "edición: la barra aparece", fallas)
        exigir(page.locator("[data-pick]").count() == 4, "edición: cada ramo tiene selector para unir", fallas)
        exigir(page.locator('.ramo-card[data-ramo="A100"]').get_attribute("draggable") == "true",
               "edición: los ramos se pueden arrastrar", fallas)

        # Arrastre: A100 de nivel 1 a nivel 2.
        page.locator('.ramo-card[data-ramo="A100"]').drag_to(page.locator('.malla-col[data-nivel="2"] .malla-col__nodos'))
        page.wait_for_timeout(400)
        exigir(curso(page, "A100")["nivel"] == 2, "edición: el arrastre cambia de nivel", fallas)

        page.keyboard.press("Control+z")
        page.wait_for_timeout(400)
        exigir(curso(page, "A100")["nivel"] == 1, "edición: Ctrl+Z deshace el arrastre", fallas)
        page.keyboard.press("Control+y")
        page.wait_for_timeout(400)
        exigir(curso(page, "A100")["nivel"] == 2, "edición: Ctrl+Y rehace el arrastre", fallas)

        # Mover por texto: B100 al nivel 5.
        menu(page, '.ramo-card[data-ramo="B100"]')
        exigir(page.locator('#menu-ctx [data-accion="ramo-renombrar"]').count() == 1,
               "menú: el ramo ofrece renombrar", fallas)
        page.locator('#menu-ctx [data-accion="ramo-mover"]').click()
        page.wait_for_timeout(100)
        page.locator("#malla-nivel").fill("5")
        page.locator("#modal-guardar").click()
        page.wait_for_timeout(350)
        exigir(curso(page, "B100")["nivel"] == 5, "edición: mover por texto cambia de nivel", fallas)

        # Renombrar.
        menu(page, '.ramo-card[data-ramo="B100"]')
        page.locator('#menu-ctx [data-accion="ramo-renombrar"]').click()
        page.wait_for_timeout(100)
        page.locator("#malla-nombre").fill("Beta renombrada")
        page.locator("#modal-guardar").click()
        page.wait_for_timeout(250)
        exigir(curso(page, "B100")["nombre"] == "Beta renombrada", "edición: renombrar conserva el código", fallas)

        # Desarmar C200 en 3.
        menu(page, '.ramo-card[data-ramo="C200"]')
        page.locator('#menu-ctx [data-accion="ramo-desarmar"]').click()
        page.wait_for_timeout(100)
        page.locator("#malla-partes").fill("3")
        page.locator("#modal-guardar").click()
        page.wait_for_timeout(350)
        partes = [c for c in estado(page)["cursos"] if c["codigo"].startswith("C200")]
        exigir(len(partes) == 3, "edición: desarmar crea 3 ramos", fallas)
        exigir(sum(c["creditos"] for c in partes) == 6, "edición: desarmar conserva los créditos", fallas)

        # Unir A100 + B100.
        page.locator('[data-pick="A100"]').check()
        page.locator('[data-pick="B100"]').check()
        page.wait_for_timeout(100)
        exigir(not page.locator("#malla-unir").is_disabled(), "edición: Unir se activa con dos seleccionados", fallas)
        page.locator("#malla-unir").click()
        page.wait_for_timeout(100)
        page.locator("#malla-grupo-nombre").fill("Grupo prueba")
        page.locator("#modal-guardar").click()
        page.wait_for_timeout(400)
        grupo = next((c for c in estado(page)["cursos"] if c.get("tipo") == "grupo"), None)
        exigir(bool(grupo) and grupo["nombre"] == "Grupo prueba", "edición: unir crea el grupo", fallas)
        exigir(curso(page, "A100").get("enMalla") is False and curso(page, "B100").get("enMalla") is False,
               "edición: unir oculta los ramos hijos", fallas)

        # Desagrupar.
        menu(page, '.ramo-card[data-ramo="' + grupo["codigo"] + '"]')
        page.locator('#menu-ctx [data-accion="ramo-desarmar"]').click()
        page.wait_for_timeout(400)
        exigir(curso(page, "A100").get("enMalla") is not False and curso(page, "B100").get("enMalla") is not False,
               "edición: desagrupar devuelve los ramos", fallas)
        exigir(not any(c.get("tipo") == "grupo" for c in estado(page)["cursos"]),
               "edición: desagrupar quita el grupo", fallas)

        # Quitar y restaurar A100.
        menu(page, '.ramo-card[data-ramo="A100"]')
        page.locator('#menu-ctx [data-accion="ramo-quitar"]').click()
        page.wait_for_timeout(300)
        exigir(curso(page, "A100").get("enMalla") is False, "edición: quitar ramo lo saca de la malla", fallas)
        exigir(page.locator("#malla-ocultos [data-restaurar-ramo]").count() == 1,
               "edición: el ramo quitado queda en la lista de restauración", fallas)
        page.locator("#malla-ocultos summary").click()
        page.wait_for_timeout(80)
        page.locator('#malla-ocultos [data-restaurar-ramo="A100"]').click()
        page.wait_for_timeout(300)
        exigir(curso(page, "A100").get("enMalla") is not False, "edición: restaurar devuelve el ramo", fallas)

        # Menú de nivel y de malla.
        page.locator('.malla-col[data-nivel="1"] .malla-col__cab').click(button="right")
        page.wait_for_timeout(100)
        exigir(page.locator('#menu-ctx [data-accion="nivel-mover"]').count() == 1,
               "menú: el nivel ofrece mover todos", fallas)
        page.keyboard.press("Escape")
        page.locator(".malla-intro").click(button="right")
        page.wait_for_timeout(100)
        exigir(page.locator('#menu-ctx [data-accion="malla-eliminar"]').count() == 1,
               "menú: la malla ofrece eliminarse", fallas)
        page.keyboard.press("Escape")

        # Persistencia del orden tras recargar.
        menu(page, '.ramo-card[data-ramo="B100"]')
        page.locator('#menu-ctx [data-accion="ramo-mover"]').click()
        page.wait_for_timeout(100)
        page.locator("#malla-nivel").fill("6")
        page.locator("#modal-guardar").click()
        page.wait_for_timeout(350)
        page.goto(APP.resolve().as_uri())
        page.wait_for_timeout(400)
        page.locator('#tabs .tab[data-ir="malla"]').click()
        page.wait_for_timeout(200)
        exigir(curso(page, "B100")["nivel"] == 6, "edición: el nivel se conserva al recargar", fallas)
        exigir(page.locator('.malla-col[data-nivel="6"] .ramo-card').first.get_attribute("data-ramo") == "B100",
               "edición: el orden se conserva al recargar", fallas)

        # Volver al orden original.
        if not page.locator("#malla-edicion").is_visible():
            page.locator("#btn-editar-malla").click()
            page.wait_for_timeout(150)
        page.locator("#malla-reset").click()
        page.wait_for_timeout(400)
        exigir(curso(page, "B100")["nivel"] == 1, "edición: volver al original restaura el nivel", fallas)
        exigir(page.locator('.ramo-card[data-ramo="A100"]').count() == 1,
               "edición: volver al original recupera los ramos", fallas)
        page.locator("#btn-editar-malla").click()
        page.wait_for_timeout(150)

        # Modo rápido: cierra y reabre sin borrar notas ni estado previo.
        page.locator("#malla-rapido").check()
        page.wait_for_timeout(100)
        page.locator('.ramo-card[data-ramo="D400"]').click()
        page.wait_for_timeout(300)
        exigir(curso(page, "D400")["cerrado"] and not curso(page, "D400")["enCurso"],
               "rápido: el ramo en curso se cierra", fallas)
        page.locator('.ramo-card[data-ramo="D400"]').click()
        page.wait_for_timeout(300)
        d = curso(page, "D400")
        exigir(not d["cerrado"] and d["enCurso"], "rápido: reabrir devuelve el estado en curso", fallas)
        exigir("D400" in estado(page)["califs"], "rápido: reabrir conserva las calificaciones", fallas)

        crear(page, "E500", "Épsilon", 1)
        page.locator('.ramo-card[data-ramo="E500"]').click()
        page.wait_for_timeout(250)
        page.locator('.ramo-card[data-ramo="E500"]').click()
        page.wait_for_timeout(250)
        e = curso(page, "E500")
        exigir(not e["cerrado"] and not e["enCurso"], "rápido: un ramo disponible vuelve a disponible", fallas)

        # Eliminar la malla completa, con dos confirmaciones.
        if not page.locator("#malla-edicion").is_visible():
            page.locator("#btn-editar-malla").click()
            page.wait_for_timeout(150)
        page.locator("#malla-eliminar-todo").click()
        page.wait_for_timeout(500)
        exigir(len(estado(page)["cursos"]) == 0 and page.locator("#malla-vacio").is_visible(),
               "edición: eliminar la malla deja el vacío", fallas)
        exigir(estado(page)["carrera"]["titulo"] == "", "edición: eliminar la malla limpia la carrera", fallas)

        exigir(not errores, f"edición: consola limpia ({errores[:2]})", fallas)
        ctx.close()

        # 411 px.
        ctx2, page2, errores2 = nav.abrir(APP, 411, 900)
        page2.on("dialog", lambda d: d.accept())
        page2.locator("#btn-add").click()
        page2.wait_for_timeout(120)
        page2.locator(".bcard", has_text="Academics").locator("button", has_text="Instalar kit").click()
        page2.wait_for_timeout(120)
        page2.locator("#modal-x").click()
        page2.wait_for_timeout(80)
        page2.locator('#tabs .tab[data-ir="malla"]').click()
        page2.wait_for_timeout(150)
        crear(page2, "A100", "Alfa", 1)
        page2.locator("#btn-panel-cerrar").click()
        page2.wait_for_timeout(100)
        page2.locator("#btn-editar-malla").click()
        page2.wait_for_timeout(200)
        exigir(page2.locator("#malla-edicion").is_visible(), "411: la barra de edición se ve", fallas)
        exigir(desborde(page2) == 0, f"411: sin desborde ({desborde(page2)} px)", fallas)
        exigir(not errores2, f"411: consola limpia ({errores2[:2]})", fallas)
        ctx2.close()

    return salir("gate-malla-edicion", fallas)


if __name__ == "__main__":
    sys.exit(main())
