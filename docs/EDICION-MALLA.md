# Edición manual de Malla

La malla importada o creada a mano se puede reorganizar desde la interfaz. La edición no
crea un formato nuevo: escribe sobre `estado.cursos` (el mismo `mimo.malla`) y guarda con
`localStorage["mimo.shell.v1"]`, igual que el resto de la app.

## Modo edición

**Malla → Editar malla** activa la barra de edición. Mientras está activo:

- Cada ramo se puede arrastrar a otra columna o a otra posición de la misma columna.
- Cada ramo tiene un selector para unir varios.
- Clic derecho sobre un ramo, un nivel o el fondo de la malla abre acciones.
- La barra ofrece **Deshacer**, **Rehacer**, **Unir (N)**, **Volver al orden original** y
  **Eliminar malla**.

El modo edición no se guarda: al recargar, la malla queda como estaba pero la edición se
apaga. El orden sí se guarda.

## Modelo

Cada curso conserva los campos de `mimo.malla` y agrega, sólo cuando hace falta:

| Campo | Para qué |
|---|---|
| `orden` | posición dentro del nivel; si falta, se ordena por código |
| `grupo` | en el ramo grupo: códigos de los ramos que contiene |
| `grupoDe` | en un ramo hijo: código del grupo que lo oculta |
| `ocultoMalla` | el ramo se quitó de la malla y se puede restaurar |
| `estadoAntes` | estado previo al cierre, para que el modo rápido sea reversible |

`normalizarCursos()` conserva estos campos porque usa `conservar()`. Al exportar, viajan
dentro del mismo JSON; no hay un archivo lateral.

## Acciones

- **Mover**: arrastre, o clic derecho → **Mover a nivel…**. El ramo queda al final del nivel
  de destino. También se puede mover un nivel completo.
- **Renombrar**: cambia `nombre`; el `codigo` no cambia, así que notas, sesiones y vínculos
  siguen apuntando al mismo ramo.
- **Desarmar**: divide un ramo en 2–8 partes. La primera conserva el código, las notas y los
  requisitos; las demás nacen sin notas. Los créditos se reparten; el resto va a las primeras.
- **Unir**: crea un ramo `GRP-*` con la suma de créditos y oculta los hijos con `grupoDe`.
  Las notas de los hijos se conservan y **Desagrupar** los devuelve.
- **Quitar**: oculta el ramo (`enMalla:false`) y lo deja en **Ramos quitados**. No borra sus
  notas ni sus sesiones. **Restaurar** lo devuelve.
- **Eliminar malla**: dos confirmaciones; borra ramos, calificaciones y datos de carrera.
  No se puede deshacer con el botón, pero el historial de la app conserva el paso anterior.

## Deshacer y rehacer

Cada acción de edición registra un paso en el historial de la app antes y después del cambio.
`Ctrl+Z` y `Ctrl+Y` usan ese historial; los botones llaman a las mismas funciones. Si el foco
está en un campo de texto, se respeta el historial nativo del navegador.

El historial es el de toda la app: deshacer puede revertir también un cambio hecho en otra
sección. Es deliberado: la malla no tiene un historial paralelo que se desincronice.

El historial vive en memoria: el orden y los grupos se conservan al recargar, pero los pasos
de deshacer/rehacer vuelven a empezar.

## Relación con el catálogo

Al importar desde el catálogo se guarda una copia del plan importado en `mallaOriginal`.
Las ediciones posteriores son locales:

- No se modifica el repositorio `mallas-mimo` ni el archivo descargado.
- **Volver al orden original** restaura esa copia; los ramos nuevos que hayas agregado se
  conservan y los grupos creados después se descartan.
- Si vuelves a importar otra malla, se reemplaza el plan y `mallaOriginal` pasa a ser la
  nueva importación.
- El JSON exportado incluye el orden y los grupos tal como quedaron. Para publicarlos en el
  catálogo hay que convertirlos al esquema `mallas-cl/catalogo`; la app no lo hace sola.

## Límites

- El arrastre usa HTML5 drag & drop: funciona con mouse. Con teclado se usan los menús
  contextuales (**Shift+F10** o la tecla Menú) y **Mover a nivel…**.
- Un grupo no puede contener otro grupo: al unir se aplanan los hijos.
- Repartir créditos en partes iguales puede dejar diferencias de 1 crédito; se asignan a las
  primeras partes.
- El modo rápido restaura `enCurso`/`cerrado`/`aprobado` y conserva las notas. Si el ramo no
  tenía estado previo guardado, reabrir lo deja en curso, como antes.
