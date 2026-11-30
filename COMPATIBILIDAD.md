# Compatibilidad de Mimo 1.2.0-beta.10

Mimo es una aplicación de escritorio Tauri 2. El mismo código y el mismo frontend se empaquetan
para Linux y Windows. Esta tabla dice qué está preparado y qué no.

## Plataformas preparadas

| Sistema | Formato | Arquitectura | Mínimo | Estado |
|---|---|---|---|---|
| Cualquier Linux | **Flatpak** `.flatpak` | x86_64 | Flatpak 1.12+ | construido y medido |
| Fedora | RPM | x86_64 | Fedora 40 (glibc 2.39) | construido y medido |
| Debian | DEB | amd64 | Debian 13 (glibc 2.41) | construido y medido |
| Ubuntu | DEB | amd64 | Ubuntu 24.04 (glibc 2.39) | construido; se instala con `apt` |
| Arch Linux | `PKGBUILD` | x86_64 | rolling, glibc actual | construido y medido |
| Windows 10/11 | NSIS `.exe` | x64 | WebView2 | construido y medido |

**El Flatpak es el formato recomendado en Linux.** Se compila una vez contra
`org.gnome.Platform//49` y esa misma imagen corre en Fedora, Debian, Ubuntu y Arch: el glibc y
el WebKitGTK vienen del runtime, no del sistema, así que no hay matriz de distribuciones ni
símbolos de glibc que cuadrar. El WebKit se parchea cuando se actualiza el runtime.

El RPM, el DEB y el `PKGBUILD` siguen publicándose y se construyen contra el sistema: el
binario Linux usa símbolos hasta **GLIBC_2.39**, por eso esos paquetes declaran
`glibc >= 2.39` (RPM) y `libc6 (>= 2.39)` (DEB). Ahí las dependencias de escritorio son
**WebKitGTK 4.1**, **GTK 3** y **OpenSSL** (TLS nativo).

## Lo que no está preparado

- **macOS**: no hay `.app` ni `.dmg`. El código no se probó en macOS.
- **iOS y Android**: Tauri 2 puede apuntar a móvil, pero eso no es este proyecto. Requiere
  inicializar las carpetas móviles, permisos, firma, tiendas y una interfaz adaptada. No se
  promete en 1.2.0.
- **Windows ARM64**: solo se prepara x64.
- **AppImage**: no se incluye; funciona mal con el ciclo de vida de WebKitGTK.
- **Snap**: no se incluye. Aportaría sobre todo en Ubuntu, donde ya está el DEB, y obliga a
  autoactualizaciones y a una cuenta de tienda aparte.
- **Flathub**: el manifiesto está listo para construirse y publicarse como bundle, pero la
  entrada en Flathub todavía no está hecha (ver `packaging/flatpak/README.md`).
- **Firma**: los paquetes llevan firma minisign para el actualizador y `SHA256SUMS`. El
  instalador Windows no tiene Authenticode, así que SmartScreen puede avisar.

## Cómo se construye cada uno

### Linux (Flatpak)

```bash
flatpak-builder --user --install --force-clean \
  --repo=packaging/flatpak/repo \
  packaging/flatpak/build \
  packaging/flatpak/cl.mimo.escritorio.yml

flatpak build-bundle packaging/flatpak/repo Mimo-<versión>.flatpak cl.mimo.escritorio
```

El detalle (runtime, permisos, `cargo-sources.json` y notas para Flathub) está en
`packaging/flatpak/README.md`. GitHub Actions lo construye en el job `flatpak`.

Dentro del sandbox el actualizador propio no puede escribir en `/app`: Mimo lo detecta y
Ajustes → Actualizaciones muestra `flatpak update cl.mimo.escritorio` en vez del botón.

### Linux (RPM + DEB)

En un Fedora con las dependencias de Tauri:

```bash
cd escritorio
cargo tauri build --bundles deb,rpm
```

Si el sistema no trae `dpkg-deb`, el DEB se puede construir dentro de un contenedor Debian; el
RPM no necesita nada extra. GitHub Actions lo hace en `ubuntu-24.04` con las dependencias de
Tauri instaladas.

### Windows (NSIS x64)

Se compila **en Windows** o en GitHub Actions (`windows-latest`). No se cruza desde Linux:

```powershell
cd escritorio
tauri build --bundles nsis
```

El instalador es por usuario y no pide administrador. Incluye el bootstrapper de WebView2: si
Windows no lo tiene, el instalador pide conexión para descargarlo.

### Arch Linux

```bash
cd packaging/arch
makepkg -si
```

El `PKGBUILD` compila desde el tarball del tag. Antes de publicar hay que reemplazar
`sha256sums=('SKIP')` por el SHA-256 real del tarball y regenerar `.SRCINFO`. Todavía no está
en AUR.

## Qué mide la puerta

`python3 pruebas/gate-tauri.py` mide el binario Linux real: carga la app, navega, crea
datos, sincroniza por WebDAV y comprueba el RPM. La compilación de Windows y Arch la valida el
flujo de GitHub Actions; no se afirma que se hayan probado en hardware Windows o Arch desde
este equipo Fedora.
