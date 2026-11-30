# Catálogo de mallas

Mimo puede importar una malla desde un archivo o desde un catálogo publicado en GitHub
Pages. Este documento describe la segunda vía, que no reemplaza a la primera.

- **Repositorio:** <https://github.com/billibu-n/mallas-mimo>
- **Sitio:** <https://billibu-n.github.io/mallas-mimo/>
- **Índice que consume Mimo:** <https://billibu-n.github.io/mallas-mimo/catalogo/indice.json>
- **Esquema del catálogo:** `mallas-cl/catalogo` v1
- **Esquema de destino:** [`mimo.malla`](ESQUEMA.md) v1

## Dónde se configura

Un solo punto, en `app/js/bloques/malla/catalogo.js`:

```js
var CATALOGO_URL = "https://billibu-n.github.io/mallas-mimo/catalogo/";
```

Para pruebas se puede pisar antes de abrir la vista:

```js
window.MIMO_CATALOGO_URL = "http://127.0.0.1:8000/catalogo/";
```

La app no guarda una copia del catálogo. Cada vez que se abre la ventana pide
`indice.json` con `cache: "no-store"`; si falla, muestra el estado vacío y no toca la malla
que ya esté cargada.

Cobertura actual: **17 mallas**, 931 entradas. Incluye las 14 mallas de Título Profesional
de la FCFM (12 de ellas nuevas, versión 5 del catálogo Ucampus), Psicología, y las mallas
de referencia de UdeC y USACH.

**Ingeniería Civil Mecánica** es la única malla transcrita desde una imagen oficial de la
malla: 11 semestres, 65 entradas y 351 SCT, con los requisitos de cada tarjeta. El JSON
trae además `plan.etapas` (plan común I-IV, licenciatura V-VIII, especialidad IX-XI), que
hoy es informativa: Mimo dibuja por `semestre`.

## Flujo

1. **Malla → Catálogo** abre la ventana única.
2. Se pide `indice.json`; con él se llenan los filtros de universidad y carrera.
3. La lista se ordena en memoria por universidad/carrera, cursos, semestres o año.
4. **Importar** descarga `catalogo/<universidad>/<slug>.json`, lo adapta a `mimo.malla` y
   llama al mismo importador que usa el archivo: confirmación, respaldo previo y
   `reemplazarEstado`.
5. La ventana se cierra y la malla queda dibujada.

Cada tarjeta también ofrece **JSON**, **CSV** y **Excel**. Son descargas directas del
catálogo; no pasan por el estado de Mimo.

El índice marca con `"completa": false` las mallas de **referencia** (UdeC y USACH): tienen
los cursos y semestres, pero no códigos, SCT ni prerrequisitos oficiales. Mimo las muestra
con la etiqueta **Referencia** y igual permite importarlas.

## Adaptador `mallas-cl/catalogo` → `mimo.malla`

| Catálogo | Mimo |
|---|---|
| `carrera.nombre` | `datos.carrera.titulo` |
| `universidad.nombre` | `datos.carrera.universidad` |
| `universidad.pais` | `datos.carrera.pais` |
| `cursos[].codigo` | `cursos[].codigo` |
| `cursos[].nombre` | `cursos[].nombre` |
| `cursos[].sct` (o `sct_estimado`) | `cursos[].creditos` |
| `cursos[].semestre` | `cursos[].nivel` y `cursos[].semestre` (romano) |
| `cursos[].requisitos` | `cursos[].requisitos` |
| `cursos[].requisitos_o` | `cursos[].requisitos_o` |
| `cursos[].tipo` | `cursos[].tipo` |
| `id`, `fuente`, `licencia` | `extensiones.catalogo` y `catalogo` por curso |

Todos los cursos entran con `enMalla: true`, `aprobado: false` y `enCurso: false`.
Los campos que Mimo no conoce se conservan por la regla aditiva del esquema.

## Sin red

El caso sin conexión está cubierto por `pruebas/gate-malla-catalogo.py`. El gate busca el
repo del catálogo en `../mallas-mimo` (hermano de este repo); si está en otro sitio:

```bash
MIMO_CATALOGO_REPO=/ruta/a/mallas-mimo python3 pruebas/gate-malla-catalogo.py
```

Casos medidos:

- `navigator.onLine === false` → título **Sin conexión** y texto que aclara que la malla
  actual no se toca.
- Error HTTP, CORS o timeout (12 s) → título **No se pudo cargar el catálogo** con el
  detalle y **Reintentar**.
- Al volver la red, **Reintentar** recarga el índice y la lista aparece sin reiniciar Mimo.

## Actualizar el catálogo

En el repo `mallas-mimo`:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/construir.py
python3 scripts/validar.py
```

`construir.py` valida `datos/*.json`, escribe `catalogo/` y genera los Excel. El flujo de
GitHub Actions corre `construir.py --check` y `validar.py` en cada push.

## Atribución

El catálogo cita como referencia de producto a **Rodrigo Palacios (“Sbleit”)** y
[Mallapp](https://mallapp.cl/), con enlace a <https://sbleit.net/>. No usa sus datos ni su
API. Los planes se compilan desde fuentes oficiales y se publican bajo CC BY 4.0; el código,
bajo MIT. El detalle está en el `README.md` del repositorio del catálogo.
