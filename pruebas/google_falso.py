#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""google_falso.py — servidor OAuth mínimo para medir la autenticación de Mimo.

Imita lo que hace Google en el único tramo que Mimo ejecuta: canjear el `code`
por tokens, refrescar y revocar. Verifica PKCE de verdad (SHA-256 del
`code_verifier` contra el `code_challenge` que se le anuncia), cosa que un
servidor de mentira perezoso no haría y que es justo lo que hay que medir.

No habla con Google ni necesita red: escucha en 127.0.0.1 y contesta con CORS
para que la página `file://` pueda llamarlo.
"""
from __future__ import annotations

import base64
import hashlib
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

CODIGO = "codigo-de-prueba"
ACCESO = "acceso-de-prueba-1"
ACCESO_2 = "acceso-de-prueba-2"
REFRESCO = "refresco-de-prueba"
CUENTA = "prueba@ejemplo.cl"
SCOPE = ("https://www.googleapis.com/auth/calendar.calendarlist.readonly "
         "https://www.googleapis.com/auth/calendar.events.readonly "
         "https://www.googleapis.com/auth/calendar.calendars.readonly "
         "https://www.googleapis.com/auth/tasks.readonly")


def _b64url(datos: bytes) -> str:
    return base64.urlsafe_b64encode(datos).decode().rstrip("=")


def _id_token(cuenta: str = CUENTA) -> str:
    cabecera = _b64url(json.dumps({"alg": "none", "typ": "JWT"}).encode())
    cuerpo = _b64url(json.dumps({"email": cuenta, "sub": "1234567890"}).encode())
    return f"{cabecera}.{cuerpo}.firma"


class ServidorGoogle:
    """Los contadores y banderas que el gate mira: `peticiones`, `canjes`,
    `refrescos`, `revocaciones`, `desafio`, `verificadores`, `invalidar`."""

    def __init__(self) -> None:
        self.canjes = 0
        self.refrescos = 0
        self.revocaciones = 0
        self.peticiones: list[tuple[str, str]] = []
        self.desafio = ""                 # code_challenge que anunció la app
        self.verificadores: list[str] = []  # code_verifier recibidos
        self.pkce_ok = False
        self.invalidar_refresco = False
        self.token_revocado = ""
        self._lock = threading.Lock()
        servidor = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, fmt, *args):
                pass

            def _cabeceras(self, codigo: int, extra: dict | None = None):
                self.send_response(codigo)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                pedidas = self.headers.get("Access-Control-Request-Headers")
                self.send_header("Access-Control-Allow-Headers", pedidas or "Content-Type, Authorization")
                self.send_header("Access-Control-Allow-Private-Network", "true")
                self.send_header("Access-Control-Max-Age", "600")
                for k, v in (extra or {}).items():
                    self.send_header(k, v)
                self.end_headers()

            def _json(self, codigo: int, datos: dict):
                cuerpo = json.dumps(datos).encode()
                self._cabeceras(codigo, {"Content-Type": "application/json", "Content-Length": str(len(cuerpo))})
                self.wfile.write(cuerpo)

            def _texto(self, codigo: int, texto: str = ""):
                cuerpo = texto.encode()
                self._cabeceras(codigo, {"Content-Type": "text/plain", "Content-Length": str(len(cuerpo))})
                self.wfile.write(cuerpo)

            def do_OPTIONS(self):  # noqa: N802
                self._cabeceras(204)

            def do_GET(self):  # noqa: N802
                ruta = urlsplit(self.path).path
                with servidor._lock:
                    servidor.peticiones.append(("GET", ruta))
                if ruta == "/estado":
                    self._json(200, {
                        "canjes": servidor.canjes, "refrescos": servidor.refrescos,
                        "revocaciones": servidor.revocaciones, "desafio": servidor.desafio,
                        "verificadores": servidor.verificadores, "pkce_ok": servidor.pkce_ok,
                        "token_revocado": servidor.token_revocado,
                    })
                    return
                self._texto(404, "no")

            def do_POST(self):  # noqa: N802
                ruta = urlsplit(self.path).path
                largo = int(self.headers.get("Content-Length") or 0)
                cuerpo = self.rfile.read(largo).decode() if largo else ""
                datos = {k: v[0] for k, v in parse_qs(cuerpo).items()}
                with servidor._lock:
                    servidor.peticiones.append(("POST", ruta))
                if ruta == "/token":
                    self._token(datos)
                    return
                if ruta == "/revoke":
                    servidor.revocaciones += 1
                    servidor.token_revocado = datos.get("token", "")
                    self._texto(200, "")
                    return
                self._texto(404, "no")

            def _token(self, datos: dict):
                tipo = datos.get("grant_type", "")
                if tipo == "authorization_code":
                    if datos.get("code") != CODIGO:
                        self._json(400, {"error": "invalid_grant", "error_description": "código desconocido"})
                        return
                    verificador = datos.get("code_verifier", "")
                    servidor.verificadores.append(verificador)
                    reto = _b64url(hashlib.sha256(verificador.encode()).digest())
                    servidor.pkce_ok = bool(servidor.desafio) and reto == servidor.desafio
                    if not servidor.pkce_ok:
                        self._json(400, {"error": "invalid_grant", "error_description": "PKCE no coincide"})
                        return
                    servidor.canjes += 1
                    self._json(200, {
                        "access_token": ACCESO, "expires_in": 3600, "token_type": "Bearer",
                        "refresh_token": REFRESCO, "scope": SCOPE, "id_token": _id_token(),
                    })
                    return
                if tipo == "refresh_token":
                    servidor.refrescos += 1
                    if servidor.invalidar_refresco or datos.get("refresh_token") != REFRESCO:
                        self._json(400, {"error": "invalid_grant", "error_description": "token vencido"})
                        return
                    self._json(200, {
                        "access_token": ACCESO_2, "expires_in": 3600, "token_type": "Bearer", "scope": SCOPE,
                    })
                    return
                self._json(400, {"error": "unsupported_grant_type"})

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.puerto = self.httpd.server_address[1]
        self.hilo = threading.Thread(target=self.httpd.serve_forever, daemon=True)

    def __enter__(self):
        self.hilo.start()
        return self

    def __exit__(self, *exc):
        self.httpd.shutdown()
        self.httpd.server_close()

    @property
    def base(self) -> str:
        return f"http://127.0.0.1:{self.puerto}"
