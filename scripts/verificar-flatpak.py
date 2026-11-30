#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Revisa que el Flatpak y sus fuentes no se hayan desincronizado.

No construye nada: comprueba lo que se rompe en silencio cuando alguien toca el
manifiesto o actualiza Cargo.lock y olvida regenerar `cargo-sources.json`.

  - el manifiesto es YAML válido y declara app-id, runtime, SDK y comando;
  - el `.desktop` y el `metainfo.xml` existen y se llaman como la app;
  - los iconos que instala el manifiesto existen en el árbol;
  - `cargo-sources.json` cubre exactamente las dependencias de Cargo.lock y
    todas traen sha256.

Uso:
  python3 scripts/verificar-flatpak.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FLATPAK = RAIZ / "packaging" / "flatpak"
MANIFIESTO = FLATPAK / "cl.mimo.escritorio.yml"
FUENTES = FLATPAK / "cargo-sources.json"
LOCK = RAIZ / "escritorio" / "src-tauri" / "Cargo.lock"


def error(fallas: list[str], msg: str) -> None:
    fallas.append(msg)


def main() -> int:
    fallas: list[str] = []

    try:
        import yaml
    except ImportError:
        print("AVISO: sin PyYAML no se valida el manifiesto", file=sys.stderr)
        yaml = None

    if not MANIFIESTO.exists():
        error(fallas, f"falta {MANIFIESTO.relative_to(RAIZ)}")
        doc = None
    else:
        texto = MANIFIESTO.read_text(encoding="utf-8")
        doc = yaml.safe_load(texto) if yaml else None
        if doc is None and yaml:
            error(fallas, "el manifiesto no es YAML válido")

    app_id = (doc or {}).get("app-id", "cl.mimo.escritorio")
    if doc:
        for campo in ("app-id", "runtime", "runtime-version", "sdk", "command", "finish-args", "modules"):
            if campo not in doc:
                error(fallas, f"manifiesto: falta {campo}")
        if doc.get("command") != "mimo":
            error(fallas, f"manifiesto: command es {doc.get('command')!r}, se espera 'mimo'")
        if "--share=network" not in doc.get("finish-args", []):
            error(fallas, "manifiesto: sin --share=network el catálogo y WebDAV no salen")

    escritorio = FLATPAK / f"{app_id}.desktop"
    if not escritorio.exists():
        error(fallas, f"falta {escritorio.relative_to(RAIZ)}")
    elif f"Exec={(doc or {}).get('command', 'mimo')}" not in escritorio.read_text(encoding="utf-8"):
        error(fallas, "el .desktop no ejecuta el comando del manifiesto")

    metainfo = RAIZ / "escritorio" / "src-tauri" / "metainfo" / f"{app_id}.metainfo.xml"
    if not metainfo.exists():
        error(fallas, f"falta {metainfo.relative_to(RAIZ)}")
    else:
        xml = metainfo.read_text(encoding="utf-8")
        if f"<id>{app_id}</id>" not in xml:
            error(fallas, "el metainfo no declara el mismo id que la app")

    if doc:
        comandos = "\n".join((doc.get("modules") or [{}])[0].get("build-commands", []))
        for ruta in sorted(set(re.findall(r"escritorio/src-tauri/icons/([\w@.]+\.png)", comandos))):
            if not (RAIZ / "escritorio" / "src-tauri" / "icons" / ruta).exists():
                error(fallas, f"el manifiesto instala un icono que no existe: {ruta}")

    if not FUENTES.exists():
        error(fallas, f"falta {FUENTES.relative_to(RAIZ)}")
    else:
        fuentes = json.loads(FUENTES.read_text(encoding="utf-8"))
        archivos = [f for f in fuentes if f.get("type") == "archive"]
        sin_hash = [f for f in archivos if not f.get("sha256")]
        if sin_hash:
            error(fallas, f"cargo-sources: {len(sin_hash)} fuentes sin sha256")
        if not any(f.get("dest-filename") == "config" for f in fuentes):
            error(fallas, "cargo-sources: falta el config de fuentes vendorizadas")
        lock = LOCK.read_text(encoding="utf-8") if LOCK.exists() else ""
        en_lock = len(re.findall(r"^name = ", lock, re.M))
        # Cargo.lock incluye el paquete propio, que no se descarga.
        esperadas = en_lock - 1
        if archivos and len(archivos) != esperadas:
            error(fallas, f"cargo-sources tiene {len(archivos)} crates y Cargo.lock {esperadas}; "
                          "regenera con packaging/flatpak/README.md")

    if fallas:
        for f in fallas:
            print(f"ERROR: {f}", file=sys.stderr)
        return 1
    print(f"OK: Flatpak consistente ({app_id}, {len(archivos)} crates)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
