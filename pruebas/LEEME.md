# Arnés de gates de MIMO v2 (M02)

**Esto mide la app real (`app/index.html`).** Los gates existen para no declarar verde por
impresión: cada uno devuelve 0/1 y cita su medida.

## Correr

```bash
python3 pruebas/correr-gates.py     # los 48 gates web, resumen al final
```

El binario de escritorio se mide aparte, porque compila. El gate lo arranca en modo headless
(`MIMO_HEADLESS=1`): la ventana existe, pero no aparece ni ocupa la barra de tareas.

```bash
cd escritorio
PATH="$HOME/.cargo/bin:$PATH" cargo tauri build --bundles rpm
cd .. && python3 pruebas/gate-tauri.py
```

Los gates que aceptan `--demo` exigen **dos** cosas: la app buena sale 0 y el fixture roto sale 1.
Un gate que no discrimina es un gate roto.

## Qué mide cada uno

| Gate | Bueno | Roto |
|---|---|---|
| `gate-shell` | el shell universal: instalar Tiempo, quitar hijo, kit Academics, tarea, nota, panel por sección, temas | sin demo: mide `app/index.html` |
| `gate-bloques` | registro válido, host dinámico, montaje/desmontaje, base fija, dependencias, eventos de dominio, ficha de catálogo, Calificaciones sin Malla y datos conservados; Tiempo sin Estudio y Estudio sin Tiempo | registro duplicado, base removible, host que no se desmonta, curso o sesión perdidos, evento que no se emite |
| `gate-arquitectura` | estático: orden de scripts, registro/dominio sin DOM, sin borrado en cascada, fuente de calendario, secciones fuera de `index.html`, vistas por bloque y gates en el arnés | un dominio toca `document`/`estado`, falta una vista, vuelve la copia de eventos o reaparece `evaluaciones` |
| `gate-diseno` | 5 tamaños, 8 espacios, 3 radios, 1 duración, 10 temas, contraste AA | `fg = bg` en un tema debe salir 1 |
| `gate-datos` | formato 2 -> v3 conserva 87 cursos, 18 aprobados, 54 sesiones y 3.838 min; ida y vuelta | catálogo no objeto debe rechazarse |
| `gate-busqueda` | Ctrl+K encuentra tareas, notas, eventos, ramos y periodos y navega | sin demo: mide `app/index.html` |
| `gate-correcciones` | respaldo académico importado (ramos, tareas, sesiones, metas, bloques), reloj editable, sesión corregida, clic derecho, pareja de temas, 4 grupos de Ajustes, KaTeX en Notas, enlace de registro y espaciado de la sync en 1440/411 | importación incompleta, reloj no editable, tema sin pareja, fórmula rota, sin enlace o tarjeta sin aire |
| `gate-sync` | guarda un `mimo-sync.json`, lo carga en otro contexto, detecta conflicto local/remoto, aplica cada lado y deja respaldo | archivo sin formato, conflicto no detectado o pérdida de la copia local |
| `gate-webdav` | WebDAV/Nextcloud local con ETag: sin clave no sube, el remoto va cifrado, `If-None-Match`/`If-Match`, segundo equipo, cola sin red que sobrevive a recargar y se reintenta al volver, conflicto y ambas salidas, clave mala y remoto corrupto | sin clave subiendo, texto claro en el remoto, cola que se pierde o conflicto que pisa una copia |
| `gate-ronda14` | calendario con semana del periodo (S1/S2/REC/EX) y mapa editable de receso/exámenes, alto contraste claro, chino simplificado, bandera de Sudamérica, split de dos secciones completas, arrastre/reordenación de pestañas, deshacer, componente→calendario, meta semanal del ramo, tabla semanal, techo y línea dentro de las barras, ESC y Ctrl+1..9 según el orden, pantalla de carga | periodo sin columna, tema claro ausente, idioma/arrastre rotos, sin deshacer, sin meta, ESC o atajos que no responden o carga que se queda |
| `gate-tauri` | binario release: app universal, tutorial precargado, navegación, nota en `localStorage`, Ajustes, familia tipográfica aplicada en el WebView, sync WebDAV nativa (sin preflight CORS), remoto cifrado, persistencia entre aperturas y RPM | falta el binario, la ventana no abre, el tutorial no se precarga, la fuente no llega al WebView o el remoto queda en claro |
| `gate-respaldo` | exportar/importar conserva los datos, crea copia previa, rechaza versión futura y el banner de cuota aparece si localStorage falla | importación sin copia previa, versión 99 aplicada o fallo de cuota silencioso |
| `gate-actualizacion` | configuración Tauri del updater, tarjeta de Ajustes, versión única y manifiesto por tipo de paquete (sin genérico ni Arch) | falta pubkey, endpoint `latest`, manifiesto con clave genérica o firma ausente |
| `gate-tutorial` | `app/tutorial.json` es un `mimo.backup` con la versión de la app, el proyecto Mimo, 11 tareas y la nota con Markdown | JSON inválido, versión distinta, sin proyecto o sin la nota |
| `gate-calificaciones` | notas por categoría, examen y eximición; escala 1.0–7.0 y umbral 4.0, nota final editable en su propia caja que pasa al Historial y persiste al recargar, activo/disponible/historial, alta desde el modal, retiro no destructivo con deshacer, cierre sin nota de examen, clic derecho y 411 | disponible confundido con activo, retiro que borra datos, final duplicada o inventada, curso atrapado en abierto o menú sin edición |
| `gate-malla-edicion` | edición de Malla: arrastre, Ctrl+Z/Y y botones, renombrar, mover por texto, desarmar, unir/desagrupar, quitar/restaurar, eliminar malla, menús de ramo/nivel/malla, persistencia y modo rápido sin pérdida de notas; 411 | sin modo edición, orden que no persiste, unión que pierde hijos, menú sin acciones o modo rápido que borra el estado |
| `gate-malla-catalogo` | catálogo de mallas en Malla: índice de GitHub Pages, filtros por universidad/carrera, orden, importación de 65 cursos con carrera y procedencia, Excel descargable, sin red con Reintentar y consola limpia | catálogo que no abre, filtros que no reducen, importación que no reemplaza o estado vacío ausente |
| `gate-malla-grafo` | grafo de Malla: entrada sin selección, 39 aristas ortogonales con arcos de radio 6, corredores compartidos (5 carriles para 6 columnas y 3 franjas para 13 saltos), trazo que no baja de las tarjetas ni entra en una ficha, selección con 3 aristas y 26 tarjetas atenuadas, estable al repintar, a 1440 y 411 | curva bezier, tramo inclinado, banda inferior, un carril por arista, línea sobre una ficha o selección que no atenúa el resto |
| `gate-tareas-tablero` | Tablero inicial con cinco filtros, anillo semanal, completar y tachar desde la tarjeta, prioridad arriba/abajo en el menú contextual, clic derecho en Tareas/Malla/Calendario, persistencia y 411 | vista inicial Hoy, sin filtros ni barra, sin completar desde tarjeta o sin prioridad en el menú |
| `gate-tareas-anillo` | anillo semanal de Tareas: ocurrencias hechas/pendientes, centro con el porcentaje pendiente, leyenda 2/1/3, completar lo mueve sin recargar, sigue en «Al día», vacío en 0 % y 411 sin desborde | sin anillo, cuentas de tareas en vez de ocurrencias, porcentaje o leyenda que no cambian al completar, o desborde |
| `gate-fuente` | tipografía: pila clásica con Noto Sans antes de Helvetica, diez familias del equipo, muestra y estado, «Otra fuente…» con botón Aplicar, persistencia y 411 | sin control, pila que deja Helvetica delante, familia que no entra, elección que no se guarda o campo que no aparece |
| `gate-panel` | el panel derecho nace cerrado, se arrastra en 240–560 px, conserva el ancho al recargar, responde a flechas/Inicio/doble clic, la tarjeta Paneles ya no existe y 411 | panel abierto al arrancar, asa ausente, ancho que no persiste, topes rotos o tarjeta vieja |
| `gate-atajos` | Ctrl+Z/Ctrl+Y respetan el historial nativo dentro de input/textarea, no borran la nota, y fuera del campo deshacen/rehacen la app con su aviso | atajo que borra una nota mientras se escribe o historial de la app sin aviso |
| `gate-sync-enlace` | la sección de sincronización abre la ventana única con cuatro paneles; el texto completo con prosa y el QR local (jsQR) se desarman en servidor, usuario, contraseña y ruta WebDAV; el enlace resultante se muestra enmascarado, se revela y se copia, y las partes se ven; el formulario manual sigue en el modal; javascript: se rechaza; el texto pegado no queda al cerrar; 411 | no abre la ventana, no lee el QR, no extrae, guarda una URL peligrosa o deja la contraseña en el formulario |
| `gate-tareas-modal` | modal de tarea: fecha vacía por defecto y tarea sin fecha en su tira, descripción con la barra y el renderizado de Notas (incluido KaTeX y saneado), panel que pinta el Markdown, recurrencia Diaria + L–V en dos clics con ocurrencias solo laborables, completar una ocurrencia sin cerrar la serie, persistencia y 411 | fecha obligatoria, campo plano, sin recurrencia, fin de semana dentro de L–V o serie que se cierra al completar una ocurrencia |
| `gate-calendario-motor` | cuatro vistas (Mes, Año, Semestre, Semana), 42 celdas de mes, 12 meses de año, 18 semanas con estudio, navegación por flechas/Hoy, salto de año a mes, corte desde la semana actual y categorías en mes/semana/semestre/detalle, a 1440 y 411 | motor sin Año/Semestre, mes sin 42 celdas, año sin 12 meses, corte ausente o categoría perdida |
| `gate-calendario-ramos` | ramos como categorías automáticas, con tinte e icono; un ramo sin color ni icono se identifica por su código; el interruptor filtra; tarea con «Mostrar en el calendario» y descripción Markdown del evento; evento→tarea; 411 | sin ramos, sin filtro, chip que pierde el código, tarea que no entra o descripción que se ignora |
| `gate-identidad-opcional` | la identidad permite «Sin color» y «Sin icono»; guarda vacío, no inventa un icono en la lista ni en Malla, el código sigue, persiste y 411 | controles ausentes, valores automáticos guardados, icono inventado o pérdida al recargar |
| `gate-categorias` | categorías de evento sueltas: creación desde la ventana y desde el carril, etiqueta en mes/semana/detalle, color estable, persistencia y 411 | sin `MimoIdentidad` la etiqueta pierde el color |
| `gate-apariencia` | temas por grupos claros/oscuros con cuenta, lista con alto acotado y scroll propio (la rueda no arrastra la página), los 18 temas pasan el contraste de `pruebas/contraste.py`, Negro AMOLED con fondo `#000000`, desplegable pintado por el tema, fondos sobre el lienzo, estilo sencillo y persistencia; 1440 y 411 | grupo que muestra los 18 a la vez, lista sin scroll, texto o enlaces bajo 4.5:1, negro que no es negro, desplegable blanco nativo o fondo en las tarjetas |
| `gate-google-auth` | permiso de Google contra un OAuth falso: URL con PKCE S256 y los cuatro permisos de lectura (sin escritura), canje con verificador correcto, refresco en la sesión y ningún token en `localStorage`, `prefs.google` reflejado, tres refrescos simultáneos que hacen uno solo, `invalid_grant` que deja «vuelve a conectar», `state` distinto rechazado, desconexión que revoca, y en el código: llavero con `cuenta` y escucha que devuelve `state` | sin PKCE, pidiendo escritura, token en `localStorage`, refrescos en paralelo, `invalid_grant` como error roto, `state` aceptado a ciegas o desconexión sin revocar |

## Fixtures

- `fixtures/respaldo-sintetico.json`: **datos inventados** con las mismas cuentas que el respaldo
  real (87/18/54/3.838). Es el que se versiona.
- El respaldo real **no se versiona**: el repo es público y contiene nombres, notas y sesiones del
  dueño. Para probarlo en local:
  `python3 pruebas/gate-datos.py --fichero /ruta/al/respaldo-real.json`.
- `fixtures/manifiestos-v1.1.json`: contrato mínimo de bloques, hijos y kit.

## Límites declarados

- `datos_v3.py` es un **adaptador de referencia** para medir la migración, no el almacén de la app.
  M20 lo sustituye conservando estas medidas.
- `gate-webdav` usa `webdav.py`, un servidor local con CORS y ETag. **No se probó contra un
  Nextcloud real**: si el servidor no envía CORS, el navegador bloquea la petición y queda el
  archivo manual. La app abierta como `file://` envía `Origin: null`; la lista de CORS del servidor
  debe aceptarlo o la app debe servirse desde un origen propio (o desde Tauri).
- El cifrado se mide con dos contextos y una contraseña compartida; no hay recuperación de clave.
  Si se pierde, la copia local sigue intacta y la remota no se puede leer.
