#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gate-google-auth.py — el permiso de Google, de punta a punta y sin Google.

Mide contra un servidor OAuth falso (`pruebas/google_falso.py`):

  1. la app construye la URL de autorización con PKCE S256 y los cuatro permisos
     de lectura, y ninguno de escritura;
  2. el intercambio del código exige el `code_verifier` correcto (PKCE real);
  3. el token de refresco queda en la sesión y **ningún token toca `localStorage`**;
  4. `prefs.google` refleja la conexión y viaja en el estado;
  5. un token vencido se refresca una sola vez aunque se pidan tres a la vez;
  6. `invalid_grant` deja la tarjeta en «vuelve a conectar», no en error roto;
  7. un `state` que no corresponde se rechaza;
  8. desconectar revoca el token en Google y borra lo local;
  9. en el código: el llavero se llama con `cuenta`, la escucha devuelve `state` y
     el módulo no escribe tokens en `localStorage`.

Uso:
  python3 pruebas/gate-google-auth.py
"""
from __future__ import annotations

import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
APP = RAIZ / "app" / "index.html"
AUTH = RAIZ / "app" / "js" / "google" / "auth.js"
SYNC = RAIZ / "app" / "js" / "sync.js"
RUST = RAIZ / "escritorio" / "src-tauri" / "src" / "main.rs"

sys.path.insert(0, str(AQUI))
from gatelib import Navegador, exigir, salir  # noqa: E402
from google_falso import ACCESO, ACCESO_2, CODIGO, CUENTA, REFRESCO, ServidorGoogle  # noqa: E402


def configurar(page, base: str) -> None:
    page.evaluate("""(base) => window.MimoGoogleAuth.configurar({
        cliente: "cliente-de-prueba",
        destinos: {
          autorizacion: base + "/authorize",
          token: base + "/token",
          revocar: base + "/revoke"
        }
    })""", base)


def abrir_ajustes(page) -> None:
    if not page.locator("#google-card").is_visible():
        page.locator("#btn-ajustes").click()
    page.wait_for_timeout(300)


def vencer(page, base: str) -> None:
    """Deja el token de acceso vencido de verdad: se recarga la página, que es la
    única forma de olvidar el que vive en memoria. El refresco sigue en la sesión."""
    page.evaluate("""() => sessionStorage.setItem('mimo.google.acceso',
        JSON.stringify({token: 'viejo', expira: 0}))""")
    page.goto(APP.as_uri(), wait_until="load")
    page.wait_for_timeout(500)
    configurar(page, base)
    abrir_ajustes(page)


def conectar_hasta_la_url(page):
    """Pulsa Conectar y devuelve la URL de autorización que mostró la app."""
    page.locator("#google-conectar").click()
    page.wait_for_timeout(400)
    href = page.locator("#google-url").get_attribute("href") or ""
    return href


def canjear(page, url_autorizacion: str, servidor: ServidorGoogle, estado_alterno: str = ""):
    """Anuncia el desafío al servidor falso y entrega la dirección de vuelta."""
    params = parse_qs(urlsplit(url_autorizacion).query)
    servidor.desafio = (params.get("code_challenge") or [""])[0]
    estado = estado_alterno or (params.get("state") or [""])[0]
    vuelta = f"http://127.0.0.1:53682/callback?code={CODIGO}&state={estado}"
    page.locator("#google-callback").fill(vuelta)
    page.locator("#google-usar").click()
    page.wait_for_timeout(600)
    return params


def main() -> int:
    fallas: list[str] = []

    # --- estáticos: lo que no se puede medir con un servidor falso -------------
    texto_auth = AUTH.read_text(encoding="utf-8")
    exigir("localStorage.setItem" not in texto_auth and "localStorage.getItem" not in texto_auth,
           "código: el módulo de Google no escribe ni lee localStorage", fallas)
    exigir("code_challenge_method=S256" in texto_auth,
           "código: la autorización pide PKCE S256", fallas)
    exigir("llavero_guardar\", { cuenta:" in texto_auth or "cuenta: LLAVERO_CUENTA" in texto_auth,
           "código: el refresco va al llavero con nombre de cuenta", fallas)
    for nombre in ("llavero_guardar", "llavero_leer", "llavero_borrar"):
        exigir(f'{nombre}", {{ cuenta: LLAVERO_WEBDAV' in SYNC.read_text(encoding="utf-8"),
               f"código: {nombre} de WebDAV lleva cuenta (antes fallaba en silencio)", fallas)
    texto_rust = RUST.read_text(encoding="utf-8")
    exigir("struct RespuestaOAuth" in texto_rust and "estado: parametro_consulta(&consulta, \"state\")" in texto_rust,
           "código: la escucha de OAuth devuelve code, state y error", fallas)

    with ServidorGoogle() as servidor:
        with Navegador() as nav:
            ctx, page, errores = nav.abrir(APP, 1440, 950)
            page.on("dialog", lambda d: d.accept())
            abrir_ajustes(page)
            exigir(page.locator("#google-card").count() == 1, "ajustes: hay tarjeta de Google", fallas)
            exigir(page.locator("#google-conectar").is_disabled(),
                   "ajustes: sin client_id, conectar está deshabilitado", fallas)

            configurar(page, servidor.base)
            page.wait_for_timeout(200)
            exigir(not page.locator("#google-conectar").is_disabled(),
                   "ajustes: con client_id, conectar se habilita", fallas)

            # --- 1. URL de autorización -------------------------------------
            url = conectar_hasta_la_url(page)
            exigir(bool(url), "conectar: la app entrega la URL de autorización", fallas)
            params = parse_qs(urlsplit(url).query) if url else {}
            exigir(params.get("code_challenge_method") == ["S256"], "conectar: PKCE S256", fallas)
            exigir(bool(params.get("code_challenge")), "conectar: lleva code_challenge", fallas)
            exigir(bool(params.get("state")), "conectar: lleva state", fallas)
            exigir(params.get("access_type") == ["offline"], "conectar: pide token de refresco", fallas)
            permisos = " ".join(params.get("scope") or [])
            exigir("calendar.events.readonly" in permisos and "tasks.readonly" in permisos and
                   "calendar.calendars.readonly" in permisos and "calendar.calendarlist.readonly" in permisos,
                   f"conectar: pide los cuatro permisos de lectura — {permisos}", fallas)
            exigir("auth/calendar.events " not in permisos and "auth/tasks " not in permisos,
                   "conectar: no pide escritura", fallas)

            # --- 7 (antes) state que no corresponde --------------------------
            canjear(page, url, servidor, estado_alterno="otro-estado")
            exigir(page.evaluate("() => window.MimoGoogleAuth.estado().conectado") is False,
                   "state: una respuesta con otro state no conecta", fallas)
            exigir("state" in (page.locator("#google-pista").inner_text() or "").lower(),
                   "state: se explica el motivo", fallas)

            # --- 2 y 3. intercambio real ------------------------------------
            url = conectar_hasta_la_url(page)
            canjear(page, url, servidor)
            exigir(servidor.pkce_ok, "token: el verifier corresponde al desafío (PKCE)", fallas)
            exigir(servidor.canjes == 1, f"token: hubo un solo canje — {servidor.canjes}", fallas)
            conectado = page.evaluate("() => window.MimoGoogleAuth.estado()")
            exigir(conectado.get("conectado") is True, "token: queda conectado", fallas)
            exigir(conectado.get("cuenta") == CUENTA, f"token: se lee la cuenta — {conectado.get('cuenta')}", fallas)
            exigir(page.evaluate("() => sessionStorage.getItem('mimo.google.refresco')") == REFRESCO,
                   "token: el refresco queda en la sesión del navegador", fallas)
            exigir(page.evaluate("""() => {
                const todo = JSON.stringify(localStorage);
                return !todo.includes('refresco-de-prueba') && !todo.includes('acceso-de-prueba');
            }"""), "token: ningún token en localStorage", fallas)

            # --- 4. prefs.google --------------------------------------------
            prefs = page.evaluate("() => JSON.parse(localStorage.getItem('mimo.shell.v1')).prefs.google")
            exigir(prefs.get("conectado") is True and prefs.get("cuenta") == CUENTA and prefs.get("modo") == "lectura",
                   f"estado: prefs.google refleja la conexión — {prefs}", fallas)

            # --- 5. refresco serializado ------------------------------------
            vencer(page, servidor.base)
            refrescos_antes = servidor.refrescos
            tokens = page.evaluate("""async () => Promise.all([
                window.MimoGoogleAuth.token(),
                window.MimoGoogleAuth.token(),
                window.MimoGoogleAuth.token()
            ])""")
            exigir(len(set(tokens)) == 1 and tokens[0] == ACCESO_2,
                   f"refresco: tres peticiones a la vez usan un solo token — {tokens}", fallas)
            exigir(servidor.refrescos - refrescos_antes == 1,
                   f"refresco: se pidió una sola vez — {servidor.refrescos - refrescos_antes}", fallas)

            # --- 6. invalid_grant -------------------------------------------
            servidor.invalidar_refresco = True
            vencer(page, servidor.base)
            page.evaluate("async () => window.MimoGoogleAuth.token()")
            estado_vencido = page.evaluate("() => window.MimoGoogleAuth.estado()")
            exigir(estado_vencido.get("conectado") is False,
                   "invalid_grant: la sesión se marca vencida, no rota", fallas)
            exigir(page.evaluate("() => JSON.parse(localStorage.getItem('mimo.shell.v1')).prefs.google.conectado") is False,
                   "invalid_grant: prefs.google queda en desconectado", fallas)
            exigir(page.evaluate("() => sessionStorage.getItem('mimo.google.refresco')") is None,
                   "invalid_grant: se borra el refresco vencido", fallas)
            exigir(page.locator("#google-conectar").is_visible(),
                   "invalid_grant: la tarjeta ofrece volver a conectar", fallas)

            # --- 8. desconectar ---------------------------------------------
            servidor.invalidar_refresco = False
            url = conectar_hasta_la_url(page)
            canjear(page, url, servidor)
            exigir(page.evaluate("() => window.MimoGoogleAuth.estado().conectado") is True,
                   "desconectar: se vuelve a conectar", fallas)
            revocaciones = servidor.revocaciones
            page.locator("#google-desconectar").click()
            page.wait_for_timeout(600)
            exigir(servidor.revocaciones == revocaciones + 1, "desconectar: se revoca en Google", fallas)
            exigir(servidor.token_revocado == REFRESCO,
                   f"desconectar: se revoca el refresco — {servidor.token_revocado}", fallas)
            exigir(page.evaluate("() => window.MimoGoogleAuth.estado().conectado") is False,
                   "desconectar: queda desconectado", fallas)
            exigir(page.evaluate("() => sessionStorage.getItem('mimo.google.refresco')") is None,
                   "desconectar: no queda refresco", fallas)
            exigir(page.evaluate("() => JSON.parse(localStorage.getItem('mimo.shell.v1')).prefs.google.conectado") is False,
                   "desconectar: prefs.google queda apagado", fallas)
            exigir("Sin conectar" in page.locator("#google-estado").inner_text(),
                   f"desconectar: la tarjeta lo dice — {page.locator('#google-estado').inner_text()}", fallas)

            # El servidor falso devuelve 400 a propósito en la prueba de
            # `invalid_grant`; el navegador lo apunta como recurso fallido. Eso no
            # es un error de la app: se descarta ese ruido y se mira el resto.
            ruido = [e for e in errores if "Failed to load resource" not in e]
            exigir(not ruido, f"consola limpia — {ruido[:3]}", fallas)
            ctx.close()

    return salir("gate-google-auth", fallas)


if __name__ == "__main__":
    sys.exit(main())
