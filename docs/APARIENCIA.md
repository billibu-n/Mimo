# Apariencia: temas, fondos y modo sencillo

Mimo tiene un solo sistema de forma (`css/tokens.css`) y el color lo pone el tema.
La apariencia elegida se guarda en `prefs.apariencia` y se pinta con dos atributos en
`<body>`: `data-tema`, `data-fondo` y `data-simple`.

```json
"prefs": {
  "tema": "arena",
  "temaClaro": "arena",
  "temaOscuro": "grafito",
  "apariencia": { "fondo": "aurora", "simple": false }
}
```

`apariencia` es aditivo: un estado viejo sin el campo cae en `{fondo: "plano", simple: false}`.
`tema` sigue siendo el tema activo; `temaClaro`/`temaOscuro` son la pareja que usa el botón
sol/luna.

## Temas

18 paletas, cada una en `app/css/temas/tema-<clave>.css`. Todas declaran el mismo juego de
variables (28) y su `color-scheme` (claro u oscuro), además de pasar el contraste de
`pruebas/contraste.py` y `gate-estetica`.

En Ajustes se eligen **por grupos**: claros u oscuros, uno a la vez. El grupo que se muestra
sigue al tema activo (así el elegido siempre está a la vista) y mirar el otro grupo es un desvío
pasajero que dura hasta aplicar un tema: no se guarda, porque es vista y no preferencia. La lista
tiene alto acotado (`max-height: 168px`) y scroll propio; la rueda mueve la lista y no la página
(`overscroll-behavior: contain` más un oyente que corta la propagación), y mientras quedan temas
abajo un degradado al pie lo avisa (`data-mas`).

| Clave | Nombre | Modo |
|---|---|---|
| `clasico` | Clásico | claro |
| `bosque` | Bosque | claro |
| `sepia` | Sepia | claro |
| `pinky` | Pinky | claro |
| `arena` | Arena | claro |
| `menta` | Menta | claro |
| `lavanda` | Lavanda | claro |
| `cereza` | Cereza | claro |
| `alto-contraste-claro` | Alto contraste claro | claro |
| `deepsea` | DeepSea | oscuro |
| `medianoche` | Medianoche | oscuro |
| `negro` | Negro AMOLED | oscuro |
| `vino` | Vino | oscuro |
| `grafito` | Grafito | oscuro |
| `indigo` | Índigo | oscuro |
| `cobre` | Cobre | oscuro |
| `bosque-noche` | Bosque noche | oscuro |
| `alto-contraste` | Alto contraste oscuro | oscuro |

### Agregar un tema

1. Copia un `tema-*.css` del mismo modo y cambia la paleta; no cambies el nombre de las variables
   ni olvides su `color-scheme`.
2. Agrégalo a `TEMAS` y a `nombreTema()` en `js/shell.js`, y el `<link>` en `index.html`.
3. Corre `python3 pruebas/contraste.py`: mide el tema nuevo contra las cuatro superficies y los
   cuatro fondos, y dice qué token falla. Después, `gate-apariencia.py` y `gate-estetica.py`.

## Fondo

El fondo se pinta en el **lienzo** (`.contenido > .seccion`, la capa entre la ventana y las
tarjetas), no en las tarjetas: así el texto no pierde contraste. Las cuatro opciones salen de
las variables del tema, de modo que cada paleta tiene su versión.

| Clave | Qué hace |
|---|---|
| `plano` | el lienzo queda con su color de tema (por defecto) |
| `degradado` | degradado suave entre `--sup2` y `--sup3` |
| `malla` | trama de puntos con `--line` |
| `aurora` | dos halos con el acento (`--ac`) y el color `--q` al 7 % y 6 % |

El panel lateral y el pie quedan planos para no competir con el contenido. Los tintes del aurora
iban al 14 % y 12 %: con esa carga, el texto secundario y los enlaces bajaban de 4.5:1 en casi
todos los temas. Al 7 % y 6 % la aurora se sigue viendo y el texto no pierde contraste; lo mide
`pruebas/contraste.py`, que lee los porcentajes de `apariencia.css`.

## Contraste

`pruebas/contraste.py` es la medida de legibilidad del área. Lee los hex de cada tema y calcula
WCAG 2.1 sin navegador:

- `--fg`, `--muted`, `--muted2` y `--ac` (enlaces) ≥ 4.5 sobre `--bg`, `--sup`, `--sup2`, `--sup3`,
  el degradado medio, el aurora con `--ac` y el aurora con `--q`;
- `--ac-txt` sobre `--ac`, `--ac-txt-fuerte` sobre `--ac-fuerte` y los `--pill-*-fg` sobre su
  `--pill-*-bg` ≥ 4.5;
- `--ok`, `--warn`, `--bad` y `--q` ≥ 4.0 sobre el chip teñido que los usa de texto;
- `--line` ≥ 1.35 y `--line2` ≥ 1.25 sobre el lienzo, para que el borde se vea.

```bash
python3 pruebas/contraste.py          # tabla de los 18 temas
python3 pruebas/contraste.py --json   # lo consume gate-apariencia
```

Los bordes de los temas oscuros estaban entre 1.02 y 1.22: se veían como si no hubiera borde.
Ahora cada tema deriva `--line`/`--line2` del propio `--fg` sobre su `--sup2`, así que conservan
el tinte de la paleta.

## Modo sencillo

`prefs.apariencia.simple = true` pone `data-simple="1"` y:

- apaga el fondo del lienzo (queda plano, igual que la página);
- pone `--sombra: none` y quita las sombras duras de ventanas y tarjetas;
- deja `--lienzo` en el color de la página, así que todo se ve como una sola superficie.

Es la opción para quien quiere lo mínimo: sin adornos, sin degradados, sin sombras.

## Dónde está cada cosa

| Pieza | Archivo |
|---|---|
| paletas | `app/css/temas/tema-*.css` |
| fondos y modo sencillo | `app/css/apariencia.css` |
| estado y aplicación | `js/shell.js` (`apariencia()`, `aplicarApariencia()`, `cambiarFondo()`, `cambiarSimple()`) |
| controles | `index.html`, tarjeta **Apariencia** de Ajustes |
| contraste | `pruebas/contraste.py` |
| prueba | `pruebas/gate-apariencia.py` |
