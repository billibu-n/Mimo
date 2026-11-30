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
variables (28) y pasan el contraste de `gate-estetica`.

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
| `negro` | Negro | oscuro |
| `vino` | Vino | oscuro |
| `grafito` | Grafito | oscuro |
| `indigo` | Índigo | oscuro |
| `cobre` | Cobre | oscuro |
| `bosque-noche` | Bosque noche | oscuro |
| `alto-contraste` | Alto contraste oscuro | oscuro |

### Agregar un tema

1. Copia un `tema-*.css` del mismo modo y cambia la paleta; no cambies el nombre de las variables.
2. Agrégalo a `TEMAS` y a `nombreTema()` en `js/shell.js`, y el `<link>` en `index.html`.
3. Corre `python3 pruebas/gate-estetica.py`: revisa variables, contraste de `--muted` sobre
   `--bg` y el badge informativo.

## Fondo

El fondo se pinta en el **lienzo** (`.contenido > .seccion`, la capa entre la ventana y las
tarjetas), no en las tarjetas: así el texto no pierde contraste. Las cuatro opciones salen de
las variables del tema, de modo que cada paleta tiene su versión.

| Clave | Qué hace |
|---|---|
| `plano` | el lienzo queda con su color de tema (por defecto) |
| `degradado` | degradado suave entre `--sup2` y `--sup3` |
| `malla` | trama de puntos con `--line` |
| `aurora` | dos halos con el acento (`--ac`) y el color `--q` al 14 % y 12 % |

El panel lateral y el pie quedan planos para no competir con el contenido.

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
| prueba | `pruebas/gate-apariencia.py` |
