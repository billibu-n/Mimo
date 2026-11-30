# Mimo en Flatpak

Un solo artefacto para todas las distribuciones: el binario se compila contra el
runtime `org.gnome.Platform//49`, así que no depende del glibc ni del WebKitGTK
del sistema. El WebKit se parchea cuando se actualiza el runtime, no cuando cada
distribución se acuerda.

| Pieza | Valor |
|---|---|
| App ID | `cl.mimo.escritorio` |
| Runtime | `org.gnome.Platform//49` |
| SDK | `org.gnome.Sdk//49` + `org.freedesktop.Sdk.Extension.rust-stable` |
| Binario | `mimo`, instalado en `/app/bin` |
| Dependencias de Cargo | `cargo-sources.json` (1051 fuentes, generado desde `Cargo.lock`) |

## Construir en local

Antes hace falta `flatpak-builder` y el componedor de AppStream, que en algunas
distribuciones viene aparte:

```bash
# Fedora
sudo dnf install flatpak-builder appstream-compose
# Debian / Ubuntu
sudo apt install flatpak-builder appstream appstream-compose
```

```bash
flatpak remote-add --user --if-not-exists flathub https://flathub.org/repo/flathub.flatpakrepo
flatpak install --user -y flathub \
  org.gnome.Platform//49 org.gnome.Sdk//49 \
  org.freedesktop.Sdk.Extension.rust-stable//25.08

flatpak-builder --user --install --force-clean \
  --repo=packaging/flatpak/repo \
  packaging/flatpak/build \
  packaging/flatpak/cl.mimo.escritorio.yml

flatpak run cl.mimo.escritorio
```

Si no tienes `flatpak-builder`, se puede usar el Flatpak oficial:

```bash
flatpak install --user -y flathub org.flatpak.Builder
flatpak run --command=flatpak-builder --filesystem="$PWD" --share=network \
  org.flatpak.Builder --user --install --force-clean \
  --repo=packaging/flatpak/repo packaging/flatpak/build \
  packaging/flatpak/cl.mimo.escritorio.yml
```

## Empaquetar para publicar

```bash
flatpak build-bundle packaging/flatpak/repo Mimo-<versión>.flatpak cl.mimo.escritorio
sha256sum Mimo-<versión>.flatpak > Mimo-<versión>.flatpak.sha256
```

Instalar el bundle:

```bash
flatpak install --user ./Mimo-<versión>.flatpak
```

## Regenerar `cargo-sources.json`

Cada vez que cambie `Cargo.lock`:

```bash
python3 -m venv /tmp/venv-flatpak
/tmp/venv-flatpak/bin/pip install "aiohttp<4" "PyYAML<7" "tomlkit>=0.13.3"
curl -o /tmp/flatpak-cargo-generator.py \
  https://raw.githubusercontent.com/flatpak/flatpak-builder-tools/master/cargo/flatpak-cargo-generator.py
/tmp/venv-flatpak/bin/python /tmp/flatpak-cargo-generator.py \
  escritorio/src-tauri/Cargo.lock -o packaging/flatpak/cargo-sources.json
```

## Permisos y por qué

| Permiso | Motivo |
|---|---|
| `--share=network` | catálogo de mallas y WebDAV |
| `--talk-name=org.freedesktop.secrets` | llavero del sistema (si no, respaldo cifrado) |
| `--filesystem=home` | la carpeta de sincronización la elige el usuario y puede estar en cualquier parte de su carpeta personal |
| `--env=GTK_USE_PORTAL=1` | que el diálogo de carpetas use el portal y vea el equipo, no el sandbox |
| `--socket=wayland`, `--socket=fallback-x11`, `--device=dri` | dibujar la ventana |

`--filesystem=home` es el permiso más amplio de la lista. Está para que la
sincronización siga funcionando entre sesiones; con el portal de documentos solo
se podría escribir mientras la app estuviera abierta. Si Mimo va a Flathub, ese
permiso hay que cambiarlo por el portal y pedir la carpeta de nuevo al arrancar.

## Actualizaciones

Dentro del sandbox el binario es de solo lectura: `tauri-plugin-updater` no puede
reemplazarlo. `actualizaciones.rs` detecta `/.flatpak-info`, el frontend lo
muestra en Ajustes → Actualizaciones y la versión la mueve:

```bash
flatpak update cl.mimo.escritorio
```

Los `.flatpak` publicados en cada release no se autoactualizan; el canal con
actualizaciones automáticas sería un repositorio OSTree (por ejemplo, servido
desde GitHub Pages) más `flatpak remote-add`.

## Notas para Flathub

El manifiesto ya cumple lo que pide Flathub salvo tres cosas:

1. `type: dir` con `path: ../..` es cómodo para construir desde el repo, pero
   Flathub exige una fuente inmutable (tarball o `type: git` con `tag`).
2. `--filesystem=home` hay que reducirlo.
3. Falta captura de pantalla en el metainfo y el `flathub.json` si aplica.

El resto ya está: App ID, `.desktop` con el mismo nombre que la app, `metainfo.xml`
con `launchable`, licencia MIT y construcción sin red desde fuentes vendorizadas.
