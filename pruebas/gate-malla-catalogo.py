#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gate-malla-catalogo.py — catálogo de mallas dentro de Malla.

Mide:
  1. el catálogo abre desde Malla y lista el índice de GitHub Pages;
  2. filtra por universidad y por carrera, y ordena por cantidad de cursos;
  3. importa una malla y reemplaza la malla actual con sus cursos y carrera;
  4. el enlace de Excel de cada malla existe y responde;
  5. sin red muestra un estado vacío claro y Reintentar vuelve a cargar;
  6. no hay errores de consola.

El servidor local imita a GitHub Pages: sirve `catalogo/` con CORS.
"""
from __future__ import annotations

import functools
import http.server
import os
import socketserver
import sys
import threading
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
APP = RAIZ / "app" / "index.html"
CATALOGO = Path(os.environ.get("MIMO_CATALOGO_REPO", str(RAIZ.parent / "mallas-mimo"))).resolve()

sys.path.insert(0, str(AQUI))
from gatelib import Navegador, exigir, salir  # noqa: E402


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def servidor():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(CATALOGO)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/catalogo/"


def instalar_academics(page):
    page.locator("#btn-add").click()
    page.wait_for_timeout(120)
    page.locator(".bcard", has_text="Academics").locator("button", has_text="Instalar kit").click()
    page.wait_for_timeout(120)
    page.locator("#modal-x").click()
    page.wait_for_timeout(80)


def abrir_malla(page):
    page.locator('#tabs .tab[data-ir="malla"]').click()
    page.wait_for_timeout(120)


def main() -> int:
    fallas: list[str] = []
    if not (CATALOGO / "catalogo" / "indice.json").exists():
        print(f"[ROJO] falta el catálogo en {CATALOGO}; define MIMO_CATALOGO_REPO", file=sys.stderr)
        return 1
    httpd, base = servidor()
    try:
        with Navegador() as nav:
            ctx, page, errores = nav.abrir(APP, 1440, 950)
            page.on("dialog", lambda d: d.accept())
            instalar_academics(page)
            abrir_malla(page)
            page.evaluate(f"window.MIMO_CATALOGO_URL = {base!r}")

            page.locator("#btn-catalogo-malla").click()
            page.wait_for_timeout(900)
            exigir(page.locator("#modal-editor-tit").inner_text().strip() == "Catálogo de mallas",
                   "catálogo: abre la ventana del catálogo", fallas)
            exigir(page.locator(".cat-malla__item").count() == 17,
                   "catálogo: lista las 17 mallas del índice", fallas)
            exigir("931 cursos" in page.locator("#cat-estado").inner_text(),
                   "catálogo: el estado suma los cursos", fallas)
            exigir(page.locator(".cat-malla__item a[href$='.xlsx']").count() == 17,
                   "catálogo: cada malla ofrece Excel", fallas)
            exigir(page.locator(".cat-malla__ref").count() == 2,
                   "catálogo: marca las mallas de referencia", fallas)
            exigir("365 SCT" in page.locator(".cat-malla__item", has_text="Ingeniería Civil en Computación").inner_text(),
                   "catálogo: Computación incluye los grupos del Título Profesional", fallas)

            page.locator("#cat-uni").select_option("uchile")
            page.wait_for_timeout(120)
            exigir(page.locator(".cat-malla__item").count() == 15,
                   "catálogo: filtra por universidad", fallas)
            page.locator("#cat-carrera").select_option("Psicología")
            page.wait_for_timeout(120)
            exigir(page.locator(".cat-malla__item").count() == 1 and
                   page.locator(".cat-malla__item h3").inner_text().strip() == "Psicología",
                   "catálogo: filtra por carrera", fallas)

            page.locator("#cat-uni").select_option("")
            page.locator("#cat-carrera").select_option("")
            page.locator("#cat-orden").select_option("cursos")
            page.wait_for_timeout(120)
            exigir(page.locator(".cat-malla__item h3").first.inner_text().strip() == "Ingeniería Civil Mecánica",
                   "catálogo: ordena por cantidad de cursos", fallas)

            enlace = page.locator(".cat-malla__item", has_text="Ingeniería Civil Mecánica").locator("a[href$='.xlsx']").get_attribute("href")
            exigir(bool(enlace) and enlace.startswith(base) and enlace.endswith(".xlsx"),
                   "catálogo: el Excel apunta al catálogo publicado", fallas)
            resp = page.request.get(enlace)
            exigir(resp.ok, "catálogo: el Excel descarga con 200", fallas)

            page.locator(".cat-malla__item", has_text="Ingeniería Civil Mecánica").locator("[data-importar]").click()
            page.wait_for_timeout(1400)
            exigir(not page.locator("#modal-editor").evaluate("el => el.classList.contains('on')"),
                   "catálogo: importar cierra la ventana", fallas)
            estado = page.evaluate("JSON.parse(localStorage.getItem('mimo.shell.v1'))")
            exigir(len(estado.get("cursos", [])) == 65,
                   "catálogo: importa los 65 cursos de Civil Mecánica", fallas)
            exigir(estado.get("carrera", {}).get("titulo") == "Ingeniería Civil Mecánica",
                   "catálogo: importa el título de la carrera", fallas)
            exigir(estado.get("carrera", {}).get("universidad") == "Universidad de Chile",
                   "catálogo: importa la universidad", fallas)
            exigir(page.locator("#malla-k-creditos").inner_text().strip() == "0 / 354",
                   "catálogo: la malla importada suma 354 SCT", fallas)
            exigir(estado.get("catalogo", {}).get("id") == "uchile-ingenieria-civil-mecanica-2021",
                   "catálogo: guarda la procedencia de la malla", fallas)

            # Sin red: estado vacío claro y recuperación con Reintentar.
            ctx2, page2, errores2 = nav.abrir(APP, 1100, 900)
            instalar_academics(page2)
            abrir_malla(page2)
            page2.evaluate(f"window.MIMO_CATALOGO_URL = {base!r}")
            ctx2.set_offline(True)
            page2.locator("#btn-catalogo-malla").click()
            page2.wait_for_timeout(700)
            exigir(page2.locator("#cat-vacio").is_visible(),
                   "catálogo sin red: muestra el estado vacío", fallas)
            exigir("Sin conexión" in page2.locator("#cat-vacio-titulo").inner_text(),
                   "catálogo sin red: explica que no hay conexión", fallas)
            exigir(page2.locator("#cat-reintentar").is_visible(),
                   "catálogo sin red: ofrece Reintentar", fallas)
            ctx2.set_offline(False)
            page2.locator("#cat-reintentar").click()
            page2.wait_for_timeout(900)
            exigir(page2.locator(".cat-malla__item").count() == 17,
                   "catálogo sin red: Reintentar recupera el índice", fallas)

            exigir(not errores, f"catálogo: consola limpia ({errores[:2]})", fallas)
            # El navegador registra el fallo de red como console.error; es el
            # comportamiento esperado del caso sin conexión, no un error de Mimo.
            errores2 = [e for e in errores2 if "ERR_INTERNET_DISCONNECTED" not in e]
            exigir(not errores2, f"catálogo sin red: consola limpia ({errores2[:2]})", fallas)
            ctx.close()
            ctx2.close()
    finally:
        httpd.shutdown()
    return salir("gate-malla-catalogo", fallas)


if __name__ == "__main__":
    sys.exit(main())
