# Propuesta: sincronización con Google (Calendario y Tareas)

**Estado:** evaluación y diseño, con alcance decidido. No hay código de la integración.
**Fecha:** 2026-12-01 · **Rama:** `t/google-sync-propuesta` (desde `t/apariencia-legible`, `13e3fa3`).
**Estado de implementación (2026-12-01):** E1 hecha en la rama `t/google-auth` — `app/js/google/auth.js`,
`app/js/clientes.js`, tarjeta en Ajustes y `gate-google-auth` (48/48 en la suite). Falta el
`client_id` para probarla contra Google de verdad; E0 es tuyo. E2 y E3, pendientes.
**Decisiones del dueño (2026-12-01):** solo **lectura** (no se escribe en Google por ahora);
**interruptor en calendarios, etiquetas y eventos sueltos**; lo importado **se puede editar dentro
de Mimo** sin tocar Google; **identidad estable** para que reimportar no resucite lo borrado, con
elección entre «traer lo nuevo» y «sincronización limpia»; al desconectar, **lo importado se
queda**.
**Qué se leyó:** `app/js/sync.js`, `docs/SINCRONIZACION.md`, `docs/CONECTAR-NUBE.md`,
`escritorio/src-tauri/src/main.rs` (puente HTTP, escucha de OAuth, llavero), `app/js/esquema.js`,
`app/js/shell.js` (eventos, categorías, tareas), `packaging/flatpak/cl.mimo.escritorio.yml`, los
gates `gate-sync`, `gate-webdav`, `gate-arquitectura` y los documentos de descubrimiento de las dos
APIs de Google.
**Qué se midió:** CORS real desde `file://` con Chromium (ver §10.1), los permisos exigidos por
cada método según el documento de descubrimiento de Google (§10.2), y las cuotas y reglas de
publicación de Google (§2.2).
**Qué no se hizo:** no se creó ningún proyecto en Google Cloud, no se autorizó ninguna cuenta y no
se tocó una línea de la app.

---

## 0. Resumen para decidir

1. **La autenticación ya está a medio construir y lo que falta es poco.** Mimo ya tiene el puente
   HTTP nativo (`http_pedir`), la escucha de un solo uso en `127.0.0.1` (`oauth_escucha` /
   `oauth_espera`) y los comandos del llavero. La página todavía no las llama: están hechas para
   el conector de nube que quedó pendiente. El flujo de Google cabe entero ahí, sin servidor.
2. **El muro no es técnico, es de papeleo.** Calendario y Tareas usan permisos **sensibles**: en
   estado «Prueba» Google caduca el token de refresco **a los 7 días** y solo deja cien cuentas de
   prueba. Para que el dueño no reautorice cada semana hay que publicar la pantalla de
   consentimiento y pasar la verificación de permisos sensibles (vídeo, política de privacidad y
   justificación de cada permiso). No hay auditoría CASA: eso es solo para los permisos
   restringidos, y Calendario y Tareas no lo son.
3. **El navegador (`file://`) no puede recibir la redirección**, pero el CORS no estorba: medí que
   Google responde `Access-Control-Allow-Origin: null`, así que una página `file://` sí puede
   llamar a las APIs. Lo que falta es quién escuche en `127.0.0.1`. Sin app de escritorio queda
   pegar a mano la dirección de vuelta. Es feo y funciona; el camino bueno es el escritorio.
4. **Google no es «un archivo» como WebDAV.** El motor de sincronización de Mimo mueve el estado
   entero; Google se mueve por elementos (un evento, una tarea) con `etag` y cursores. Hacen falta
   dos pistas de sincronización distintas que comparten la autenticación, no una sola.
5. **El calendario de Google tiene dos niveles de taxonomía y Mimo uno.** En Google, el «calendario»
   (con su color y su casilla) es el nivel de arriba y la «etiqueta» de evento (`eventLabelId`,
   hasta 200 por calendario) el de abajo. Festivos y cumpleaños son calendarios de solo lectura.
   Mimo tiene categorías (`eventoTipos`) con color automático; hay que darles color propio y
   añadir el segundo nivel. Y cada nivel —calendario, etiqueta y **evento suelto**— necesita su
   interruptor para apagarlo y prenderlo, como ya lo tienen los ramos.
6. **Solo lectura no quiere decir «no editable».** Google no se toca, pero dentro de Mimo el
   evento importado se edita como cualquiera: el cambio queda local, marcado, y el sondeo no lo
   pisa. Lo que sí hay que resolver es la **identidad**: con una clave estable por elemento, Mimo
   sabe qué ya trajo, qué borraste tú y qué cambió allá — y no vuelve a aparecer lo borrado ni se
   duplica nada al reimportar (§5.4).

**Recomendación:** hacerlo, por etapas y en este orden: autenticación de escritorio → lectura de
Calendario (interruptores en los tres niveles e identidad) → lectura de Tareas. Escribir en Google
queda fuera hasta que se pida expresamente. La verificación de Google se pide solo si algún día
conecta gente fuera de la lista de prueba (§0.1); no bloquea nada mientras tanto.

### 0.1 Dos permisos que no son el mismo (y por qué se confunden)

En todo esto aparecen dos «permisos» que no tienen nada que ver. El documento los separa; conviene
tenerlos claros antes de seguir.

| | **Permiso de la persona** (el que importa) | **Trámite de la app ante Google** (opcional) |
|---|---|---|
| Qué es | El usuario entra a Google, ve «Mimo quiere ver y editar tus calendarios» y acepta | Un formulario en la consola de Google Cloud para que Google deje de tratar la app como «no verificada» |
| Quién lo hace | Cada usuario, la primera vez que conecta | El dueño del proyecto de Google, una vez |
| ¿Hace falta para sincronizar? | **Sí, siempre** | **No** |
| Qué cambia si no se hace | No hay sincronización: sin ese permiso Mimo no ve nada | Solo tres cosas: el aviso de «app no verificada», el tope de cien cuentas de prueba y que el permiso caduque a los 7 días |
| Costo | Dos clics y elegir la cuenta | Política de privacidad, un vídeo de 2–3 minutos y justificar cada permiso; días o semanas de espera |
| Qué **no** es | No es darle la contraseña a Mimo | No es publicar Mimo en una tienda, ni un directorio, ni que Google audite el código |

La contraseña del correo **nunca pasa por Mimo**: el usuario la escribe en la página de Google, en
el navegador, y Google le entrega a Mimo un permiso con fecha de vencimiento y alcance limitado.
Mimo no puede leer el correo ni cambiar la contraseña; solo puede lo que ese permiso dice, y se
revoca desde la cuenta de Google en cualquier momento.

**Para el caso de Mimo, el camino corto alcanza y sobra:** el dueño crea el proyecto (20 minutos,
una vez), lo deja en «Prueba», se agrega a sí mismo como usuario de prueba y conecta. El trámite de
verificación queda para el día —si llega— en que Mimo se reparta a gente que no esté en esa lista.
Y si algún día se quiere evitar ese trámite del todo, está la variante «trae tu propio cliente»:
cada usuario registra su proyecto y su `client_id`. Es más trabajo por usuario, pero cero trámite
para el proyecto.

### 0.2 «¿Y por qué hace falta un proyecto de Google Cloud si solo quiero sincronizar?»

Es la pregunta razonable, y la respuesta es que **Google no entrega los datos de una cuenta sin
saber qué aplicación se los está pidiendo**. Ese «quién» es el `client_id`: un identificador que se
crea una vez en un proyecto de Google Cloud (gratis, sin tarjeta) y que después viaja dentro del
programa. No es una cuenta nueva, ni un servidor, ni un servicio que se pague.

**Evolution y Thunderbird hacen exactamente lo mismo; lo que pasa es que el trámite ya está hecho
y escondido.** GNOME registró un cliente de Google y lo despacha en `gnome-online-accounts`; cuando
ese cliente se rompe, la gente lo arregla copiando el de GNOME al suyo — así se ve en los informes
de KDE ([bug 480779](https://bugs.kde.org/show_bug.cgi?id=480779)). Thunderbird lleva el cliente de
Mozilla. Ninguno de los dos le pide nada al usuario porque alguien ya hizo el registro por ellos.
Mimo, al ser una app independiente, tiene que hacerlo una vez y ya.

**Y no hay atajo por CalDAV.** Se podría pensar que conectarse «como Evolution» con usuario y
contraseña evita todo esto, pero la guía de CalDAV de Google lo dice explícito: el servidor
*«refuses to authenticate a request unless it arrives over HTTPS with OAuth 2.0»*, y para eso pide
**Client ID y Client Secret** ([guía de CalDAV](https://developers.google.com/workspace/calendar/caldav/v2/guide)).
O sea: el proyecto hace falta igual, y encima CalDAV no cubre Tareas.

**En la práctica, para Mimo:**

| Quién | Qué hace | Cuánto |
|---|---|---|
| El dueño del proyecto | Crea el proyecto, habilita dos APIs, crea el cliente «Desktop app» y pega el `client_id` en `app/js/clientes.js` | 20 minutos, una vez, gratis |
| Cada usuario | Pulsa «Conectar con Google», elige su cuenta y acepta | Dos clics |
| Nadie | Servidores, cuentas de servicio, tarjetas | — |

La única vía que no pide proyecto es el **ICS secreto** de un calendario público (§3, opción C):
solo lectura de eventos, sin tareas, sin etiquetas y sin poder elegir qué calendarios. Sirve para
festivos; no para lo que se quiere aquí.

### 0.3 «¿Entonces solo sincroniza con mi correo? ¿Y los demás usuarios?»

No. **El `client_id` identifica a Mimo, no a la persona.** Es como el RUT de la app ante Google:
uno solo, el mismo para todos. La cuenta la elige cada quien en la pantalla de Google, y cada
instalación guarda la suya. Nada de lo de un usuario pasa por la cuenta de otro.

Lo que sí cambia según el camino que se elija es **cuánta gente puede conectar** y **cada cuánto
tiene que reconectar**:

| Camino | Qué haces tú | Qué hace cada usuario | Límite |
|---|---|---|---|
| **A. Proyecto compartido en «Prueba»** (hoy) | Creas el proyecto una vez y agregas los correos a la lista de usuarios de prueba | Pulsa «Conectar con Google», elige su cuenta y acepta | 100 cuentas; el permiso caduca a los 7 días |
| **B. Proyecto compartido publicado** | El trámite de verificación una vez (vídeo, política, justificación) | Igual: dos clics | Sin límite de cuentas y sin reautorización semanal |
| **C. Cada usuario su proyecto** | Nada | 20 minutos en la consola de Google Cloud | Sin trámite para ti, pero es el trabajo engorroso que se quiere evitar |

Para ti y tu círculo, **A sobra**: se agregan los correos y cada uno conecta su propia cuenta. El
paso a B se justifica el día que Mimo lo use gente que no esté en esa lista o cuando moleste
reconectar cada semana.

### 0.4 «¿Y no se puede solo con correo y contraseña?»

Para Calendario y Tareas de Google, **no**: no hay forma de entrar con usuario y contraseña.
Google retiró las «apps menos seguras» y hasta su CalDAV exige OAuth. Lo que sí es cierto es que
**desde el punto de vista del usuario el flujo es exactamente «correo y contraseña»**: escribe su
correo y su clave en la página de Google, elige su cuenta y vuelve. La diferencia es *dónde* los
escribe:

- con contraseña dentro de Mimo, Mimo podría leer el correo y cambiar la clave;
- con OAuth, Mimo recibe un permiso limitado, con vencimiento y revocable, y nunca ve la clave.

El proyecto de Google Cloud no lo ve el usuario: lo creas tú una vez y queda escondido, igual que
en Evolution, Thunderbird o la cuenta de Google del teléfono.

---

## 1. Alcance y supuestos

**Dentro:** una cuenta de Google por equipo; **importar** (solo lectura) Calendario y Tareas;
etiquetas, festivos y cumpleaños, cada uno con su interruptor; tokens en el llavero del sistema;
panel en Ajustes; desconectar sin perder lo importado.

**Fuera (por ahora):** escribir en Google (crear, editar o borrar eventos y tareas); Google Drive
como transporte del snapshot (ya tiene su propio documento en `docs/CONECTAR-NUBE.md`); Gmail,
Contactos; varias cuentas a la vez; sincronización con la app cerrada; notificaciones push desde
Google.

**Supuestos** (donde no había especificación, se decidió esto):

| # | Supuesto | Por qué |
|---|---|---|
| S1 | Una cuenta de Google y un equipo por configuración | Es el caso real del dueño; varias cuentas multiplican la interfaz y los cursores sin demanda medida |
| S2 | La sincronización con Google es **opcional y por equipo**, y no sustituye a Mimo↔Mimo | El snapshot con WebDAV/carpeta sigue siendo el respaldo; Google es una fuente más |
| S3 | Se importa una ventana de fechas: 90 días atrás y 365 adelante, configurable | Sin ventana, el primer `events.list` puede traer años de historia y el teléfono tarda |
| S4 | Las recurrencias se **expanden** a instancias (`singleEvents=true`) y se recuerda la serie | El evento de Mimo no tiene `recurrence`; expandir es lo que ya hace el calendario con los ramos |
| S5 | **No se escribe en Google.** Nada de `insert`, `patch`, `delete`, `tasks.insert` | Decisión del dueño: la lectura alcanza; sin escritura no hay conflicto de ida y vuelta |
| S6 | Los elementos importados **se editan dentro de Mimo**; el cambio queda local y no viaja a Google | Decisión del dueño. El sondeo no pisa lo editado: lo marca y avisa (§5.4) |
| S7 | La sincronización es por sondeo: al abrir la app y cada 30 minutos con la ventana visible | Google no ofrece push sin un webhook HTTPS propio (ver §2.2) |
| S8 | El `client_id` es público, compartido y vive en `app/js/clientes.js` | Es la práctica de las apps de escritorio y lo que ya prevé `docs/CONECTAR-NUBE.md` |
| S9 | Al desconectar, **lo importado se queda** como dato local, sin vínculo; borrarlo es una acción aparte | Decisión del dueño; borrar datos por defecto es destructivo y no se puede deshacer |
| S10 | Interruptor en **tres niveles**: calendario, etiqueta y evento suelto; y lista, para las tareas | Es lo que ya hacen los ramos (`estado.calRamosOcultos`); el dueño lo pidió explícito |
| S11 | Festivos y cumpleaños se importan con el interruptor **apagado** por defecto | Llenan el mes de cosas que no son del usuario; se prenden cuando molesta lo contrario |
| S12 | La identidad de un elemento es `(calendario, id de Google)` —o `(lista, id)`—, no su contenido | Es lo único estable si el título cambia: sin eso, reimportar duplica o resucita lo borrado |
| S13 | Al reimportar, por defecto se **trae lo nuevo**; la **sincronización limpia** es una acción explícita | Lo limpio borra trabajo del usuario: nunca como opción por defecto |

---

## 2. Diagnóstico de viabilidad

### 2.1 Lo que Mimo ya tiene (y sirve tal cual)

| Pieza | Dónde | Estado |
|---|---|---|
| Puente HTTP nativo (`http_pedir`, reqwest, sin CORS) | `escritorio/src-tauri/src/main.rs` | Hecho y en uso por WebDAV |
| Escucha loopback de un solo uso (`oauth_escucha` / `oauth_espera`) | `main.rs`, puerto 53682 | **Hecha y sin usar** por la página |
| Abrir el navegador del sistema (`abrir_navegador`, http/https/mailto/tel) | `main.rs` | Hecho y en uso |
| Llavero del sistema (`llavero_guardar/leer/borrar`, keyring) | `main.rs` | Hecho; la página lo llama mal (ver §2.4) |
| Red en el Flatpak (`--share=network`) y llavero (`--talk-name=org.freedesktop.secrets`) | `packaging/flatpak/*.yml` | Hecho |
| Almacén cifrado con clave derivada (AES-GCM) como respaldo | `app/js/sync.js` | Hecho |
| Gate con proveedor falso para medir sin cuentas reales | `pruebas/gate-webdav.py` (servidor local) | Patrón reutilizable |

En otras palabras: **una parte importante de la infraestructura de OAuth que pide Google ya está
escrita**; lo que falta es la mitad de la página (PKCE, intercambio, refresco) y el conector de
cada API.

> Nota: `docs/CONECTAR-NUBE.md` dice que hay «PKCE en la página». En `app/js/sync.js` no hay
> todavía ni un `code_verifier`: ese documento describe lo que se pensó, no lo que corre. Lo
> medido es la tabla de arriba.

### 2.2 Lo que Google impone (medido en su documentación)

| Hecho | Consecuencia para Mimo | Fuente |
|---|---|---|
| Los permisos de Calendario son **sensibles** (el propio ejemplo de Google es «leer eventos del calendario») y los de Tareas, datos de usuario del mismo tipo | Verificación para publicar; sin ella, aviso de «app no verificada» | [scopes sensibles](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) |
| Con la pantalla en **«Prueba»** el token de refresco caduca **a los 7 días** y solo hay 100 cuentas | Reautorizar cada semana; inviable para uso diario | [OAuth 2.0](https://developers.google.com/identity/protocols/oauth2#expiration) |
| Cliente **Desktop app**: PKCE obligatorio, `client_secret` opcional, redirección a `http://127.0.0.1:<puerto>` con puerto libre | Encaja con `oauth_escucha`; no hay que fijar puerto como con Dropbox | [apps de escritorio](https://developers.google.com/identity/protocols/oauth2/native-app) |
| OAuth **dentro de un WebView** está prohibido (`disallowed_useragent`) | Hay que abrir el navegador del sistema: es lo que ya hace `abrir_navegador` | ídem |
| El flujo **OOB** (copiar el código a mano) está retirado | El «pegar la URL» del navegador hay que hacerlo con ida y vuelta por loopback, no con `oob` | ídem |
| **Sin webhook HTTPS no hay push** (`events.watch` pide un receptor HTTPS verificado) | Sondeo, no tiempo real | [push](https://developers.google.com/workspace/calendar/api/guides/push) |
| Etiquetas de evento: hasta **200 por calendario**, dentro de `labelProperties` en `Calendars` | El mapeo necesita el segundo nivel; leerlas es gratis (el `eventLabelVersion=1` solo hace falta al escribir, que no es el caso) | [labels](https://developers.google.com/workspace/calendar/api/guides/labels) |
| Cuotas: Calendario 10.000 peticiones/minuto por proyecto y 600/minuto por usuario; Tareas 50.000 consultas/día | Holgadísimo para uso personal; hay que agrupar peticiones (`batch`) y no sondear cada minuto | [cuotas de Calendar](https://developers.google.com/workspace/calendar/api/guides/quotas), [límites de Tasks](https://developers.google.com/workspace/tasks/limits) |
| Tareas: `due` es **solo fecha** («no representa el plazo»), sin hora ni repetición | Mimo no puede prometer ida y vuelta de hora ni de series en tareas | [Tasks API](https://developers.google.com/workspace/tasks/reference/rest/v1/tasks) |

### 2.3 Los tres obstáculos, en orden de dureza

Ninguno impide conectar la cuenta de hoy. El primero y el segundo son del **trámite de la app**
(§0.1), no del permiso de la persona:

1. **La caducidad de 7 días en «Prueba».** Es lo único que se nota en el uso diario: cada semana hay
   que volver a autorizar (dos clics, sin escribir nada). Se sortea publicando, y mientras tanto se
   asume. El código tiene que tratar el `invalid_grant` como «vuelve a conectar», no como error
   roto.
2. **La verificación de permisos sensibles.** Papeleo, no ingeniería: política de privacidad, vídeo
   que muestre el consentimiento y el uso, y justificar cada permiso. Solo hace falta para que
   conecte gente fuera de la lista de usuarios de prueba.
3. **El receptor de la redirección en el navegador.** Sin app de escritorio no hay socket; queda
   pegar la dirección de vuelta (§4.2), que es aceptable como plan B y malo como experiencia.

Nada de esto es un muro técnico: no hay ninguna pieza que la arquitectura de Mimo no pueda
alojar.

### 2.4 Un defecto que hay que arreglar antes de guardar tokens

El llavero está escrito pero **la página lo llama sin el nombre de cuenta**:

```js
// app/js/sync.js:355  →  { clave }  solamente
await invocarTauri("llavero_guardar", { clave: clave });
```
```rust
// main.rs:359  →  exige cuenta y clave
fn llavero_guardar(cuenta: String, clave: String) -> Result<(), String>
```

Con la firma actual, Tauri rechaza la llamada por falta de `cuenta`, el `catch` la traga y todo
cae al respaldo cifrado. O sea: **hoy el llavero no se usa nunca** (la contraseña de WebDAV
sobrevive por el envoltorio AES-GCM, que es lo que se ve funcionar). Para Google esto importa
más, porque un token de refresco es una credencial de larga vida. El arreglo es de una línea por
comando (`{ cuenta: "google:refresh", clave }`) y va en la etapa 1 junto con su gate. No lo hice:
es código de la integración, no de esta evaluación.

---

## 3. Opciones técnicas

| # | Opción | Ventajas | Desventajas | Veredicto |
|---|---|---|---|---|
| A | **OAuth de escritorio con loopback + PKCE** (navegador del sistema, `127.0.0.1`) | Lo que Google documenta; sin servidor; reusa `oauth_escucha`; el token no pasa por ninguna web | Solo en la app empaquetada; el puerto puede estar ocupado | **Recomendada** |
| B | **OAuth web en una pestaña, con la URL de vuelta pegada a mano** | Funciona desde `file://` sin servidor; el CORS no estorba (medido) | Experiencia pobre; el usuario ve una página de error del navegador; fácil de hacer mal | Plan B para el navegador |
| C | **ICS secreto de Google Calendar** (`.../private-<token>/basic.ics`) | Cero OAuth, cero proyecto en la nube; ideal para festivos y cumpleaños | Solo lectura; sin etiquetas ni tareas; la URL es una contraseña de facto | Complemento, no solución |
| D | **CalDAV** (`apidata.googleusercontent.com/caldav/v2`) | Estándar, sin proyecto propio si se reusa un cliente | Igual pide OAuth; no cubre Tareas (Google no expone VTODO); más XML y más casos raros | Descartada |
| E | **Proxy propio** (Worker que guarde el token) | Permitiría OAuth web sin pegar nada | Un servidor guardando tokens de todos: rompe la promesa local-first y añade un punto único de fallo | Descartada |
| F | **Cuenta de servicio** | Sin consentimiento por usuario | Hay que compartir cada calendario con un robot; las tareas no se comparten así | Descartada |

**Elección:** A para la app de escritorio (Flatpak, RPM, DEB, EXE), B en el navegador cuando el
usuario insista (con aviso), y C como atajo de solo lectura para festivos y cumpleaños si algún día
se quiere ofrecer «sin cuenta».

**Sobre otros calendarios.** La idea del dueño es sincronizar con «Google o Apple». El diseño deja
la autenticación (`google/auth.js`) separada del conector (`google/calendario.js`), y eso hace que
el siguiente proveedor no obligue a rehacer nada: **Apple Calendar no tiene OAuth para datos de
calendario**, se conecta por CalDAV con una contraseña de aplicación, o sea exactamente el caso
«escribo las credenciales y listo». Compartiría el mapeo de eventos y las categorías, no la
autenticación. Por eso conviene terminar Google primero: es el difícil.

---

## 4. Autenticación, en detalle

### 4.1 Flujo de escritorio (el bueno)

```
Mimo (página)                         Rust                        Navegador del sistema
     │                                   │                                   │
     │ 1. code_verifier (43-128)          │                                   │
     │    code_challenge = S256(verifier) │                                   │
     │    state = aleatorio               │                                   │
     ├──── oauth_escucha(53682) ────────►│ abre 127.0.0.1:53682              │
     │                                    │                                   │
     ├──── abrir_navegador(auth_url) ────►│──────────────────────────────────►│ accounts.google.com
     │                                    │                                   │  el usuario elige cuenta
     │                                    │                                   │  y acepta permisos
     │                                    │◄──── GET /callback?code=…&state=… │
     │◄─── oauth_espera(120 s) ───────────│ contesta «Listo, vuelve a Mimo»   │
     │                                    │                                   │
     ├──── http_pedir(POST /token) ──────►│ reqwest (sin CORS)                │
     │◄─── access_token + refresh_token ──│                                   │
     │                                    │                                   │
     ├──── llavero_guardar(cuenta, RT) ──►│ Secret Service / Credential Mgr   │
```

Pasos concretos sobre lo que ya existe:

1. Pedir `oauth_escucha` con el puerto 53682 (el mismo de Dropbox; los dos proveedores no se usan
   a la vez y el documento ya lo prevé).
2. Armar la URL de autorización con `client_id`, `redirect_uri=http://127.0.0.1:53682/callback`,
   `response_type=code`, `scope`, `code_challenge`, `code_challenge_method=S256`, `state`,
   `access_type=offline` y `prompt=consent` (estos dos últimos son los que garantizan que venga
   `refresh_token`).
3. `abrir_navegador(url)` y `oauth_espera(120)`.
4. Comparar el `state` que vuelve. **Hoy `oauth_escucha` solo extrae `code`**: hay que devolver
   también `state` y `error` (cambio pequeño y aislado en Rust, con su prueba).
5. `POST https://oauth2.googleapis.com/token` por `http_pedir` con `code`, `code_verifier`,
   `client_id`, `redirect_uri` y `grant_type=authorization_code`.
6. Guardar `refresh_token` en el llavero (`cuenta = "google:refresh"`), el `access_token` en
   memoria y en `sessionStorage`, y en `prefs.google` solo lo no secreto (correo, fecha, permisos).

### 4.2 Flujo en el navegador (`file://`)

No hay socket. Lo medido importa aquí: desde `file://` el origen es `null` y Google responde
`Access-Control-Allow-Origin: null`, así que `fetch` a `oauth2.googleapis.com` **sí** funciona
(§10.1). El problema es solo recibir el `code`:

1. Mimo abre una pestaña con la misma URL de autorización (un cliente **Desktop app** acepta el
   loopback aunque nadie escuche).
2. El navegador intenta `http://127.0.0.1:53682/callback?code=…` y muestra «no se puede conectar».
   La dirección queda en la barra.
3. Mimo pide: «copia la dirección completa de la barra y pégala aquí». Extrae `code` y `state`,
   los valida contra la sesión y hace el `POST /token` con `fetch`.

Es el flujo que Google llamaba OOB, hecho a mano y con PKCE. Coste: dos pasos raros para el
usuario. Por eso, en el navegador, la tarjeta de Google arranca con la etiqueta «experimental» y
la recomendación de usar la app de escritorio.

### 4.3 Dónde viven los tokens

| Superficie | Access token | Refresh token | Notas |
|---|---|---|---|
| Escritorio (Tauri/Flatpak/RPM/DEB) | memoria + `sessionStorage` | **llavero del sistema** (`google:refresh`) | Si no hay llavero, respaldo AES-GCM con la clave derivada de la sincronización |
| Navegador | memoria + `sessionStorage` | **solo la sesión** (no se guarda) | Se vuelve a autorizar al abrir; menos cómodo, más seguro. Se puede añadir «recordarme» cifrado con frase, más adelante |
| Cualquiera | nunca en `localStorage` en claro, nunca en `mimo.backup`, nunca en el snapshot remoto | ídem | El respaldo y el snapshot viajan; un token ahí sería una fuga |

Un estado viejo no se entera: si no hay `prefs.google`, la tarjeta arranca apagada y nada más
cambia. `prefs.google` (lo único que viaja en el snapshot) queda así:

```json
"google": {
  "conectado": true,
  "cuenta": "alguien@gmail.com",
  "permisos": ["calendar.events", "tasks"],
  "desde": "2026-12-01T15:04:05.000Z",
  "modo": "lectura",
  "ventana": { "atras": 90, "adelante": 365 },
  "sondeo": 15
}
```

### 4.4 Refresco, caducidad y cierre de sesión

- Cada petición va con `Authorization: Bearer <access>`. Un **401** dispara un refresco
  (`grant_type=refresh_token`) y **un solo reintento**; si vuelve a fallar, `prefs.google.conectado
  = false` y la tarjeta pasa a «Vuelve a conectar» (que es el caso normal con la app en «Prueba»
  y su token de 7 días).
- El refresco se serializa: si tres llamadas reciben 401 a la vez, se hace **un** refresco y las
  demás esperan (si no, Google invalida tokens por carreras).
- **Cerrar sesión** hace, en orden: `POST https://oauth2.googleapis.com/revoke?token=<refresh>`,
  borrar la entrada del llavero, borrar el cursor y los `etag` del equipo, y dejar
  `prefs.google.conectado = false`. Los elementos ya importados **se quedan** (marcados
  `origen: "google"` sin vínculo) y la tarjeta ofrece «quitar lo importado» como acción aparte y
  explícita.

### 4.5 Qué cambia según dónde corra

| | Escritorio | Navegador `file://` | Web servida por https (futuro) |
|---|---|---|---|
| Cómo se autoriza | loopback automático | pegar la URL de vuelta | Google Identity Services en pestaña |
| Permisos del cliente | Desktop app | Desktop app | Web app con *JavaScript origins* |
| Tokens | llavero | solo sesión | solo sesión |
| HTTP | `http_pedir` (sin CORS) | `fetch` (CORS permite `null`) | `fetch` |
| Sondeo con la app cerrada | no | no | no |
| Experiencia | buena | regular | buena |

### 4.6 Permisos: los mínimos, no «el paquete completo»

| Etapa | Permisos | Para qué |
|---|---|---|
| Lectura (E2, E3) — **el alcance de hoy** | `calendar.calendarlist.readonly`, `calendar.events.readonly`, `calendar.calendars.readonly`, `tasks.readonly` | Listar calendarios, leer eventos, leer etiquetas (`Calendars.get`) y leer listas y tareas |
| Escritura — **fuera de alcance** | `calendar.events`, `tasks` | Solo si algún día se pide escribir; hoy no se piden |

Los nombres van abreviados; el identificador completo es
`https://www.googleapis.com/auth/<nombre>` y la lista por método está en §10.2.
`calendar.calendars.readonly` no es opcional si se quieren etiquetas: `Calendars.get` no lo cubre
`calendar.events.readonly` (§10.2). No se pide `calendar` (acceso total, con ACL y borrado de
calendarios) ni `calendar.acls` ni `settings`: no hacen falta y encarecen la verificación.

Cuatro permisos de lectura es también la petición más fácil de justificar el día que haga falta
verificar: «Mimo muestra tu calendario y tus tareas dentro de la app; no escribe nada». Vale
anotar que los cuatro siguen siendo sensibles: leer no es un permiso «gratis» (§0.1).

### 4.7 Registro en Google Cloud (20 minutos, una vez)

1. Proyecto nuevo (`Mimo`) en <https://console.cloud.google.com>.
2. Habilitar **Google Calendar API** y **Google Tasks API**.
3. Pantalla de consentimiento: **External**, nombre, correo de soporte, política de privacidad,
   dominios autorizados. Añadirse como usuario de prueba (estado «Prueba»).
4. Credenciales → **ID de cliente OAuth** → tipo **Aplicación de escritorio**. Copiar el
   `client_id` a `app/js/clientes.js` (`window.MimoClientes.google = "…"`), que es público.
5. Cuando el flujo esté probado: rellenar la verificación de permisos sensibles (vídeo de 2–3
   minutos, justificación por permiso) y publicar. Ahí se acaban los 7 días y el tope de cien.

---

## 5. Mapeo Google → Mimo

### 5.1 Calendario: dos niveles, no uno

Google tiene **dos** taxonomías y Mimo hoy tiene una:

```
Google                                   Mimo hoy                Mimo propuesto
────────────────────────────────────     ──────────────────      ───────────────────────────
calendarList (calendario)  ───────────►  eventoTipos (categoría) eventoTipos + color + google{}
   └─ labelProperties.eventLabels (≤200)  (no existe)  ────────►  estado.eventoEtiquetas
        └─ event.eventLabelId            (no existe)  ────────►  evento.etiqueta
event (con start/end, colorId, …) ─────►  estado.eventos          estado.eventos + campos nuevos
```

**Qué hay que adaptar en el calendario de Mimo** (concreto, y todo aditivo):

1. **Color propio de la categoría.** `eventoTipos` pasa de `{id, nombre}` a `{id, nombre, color?,
   google?}`. `colorTipoEvento()` ya pinta con `--tag`: basta con devolver `t.color` cuando exista
   y caer al color automático (`MimoIdentidad.colorAuto`) cuando no. Sin esto, el mismo calendario
   tendría un color en Google y otro en Mimo.
2. **Segundo nivel: etiquetas.** `estado.eventoEtiquetas = [{id, nombre, color, categoria, google}]`
   y `evento.etiqueta`. En la ficha del evento y en el chip se pinta como punto de color; en la
   barra lateral, como segundo grupo dentro de su categoría, con casilla para ocultar. Sin este
   nivel, dos eventos del mismo calendario con etiquetas distintas se verían iguales: es
   exactamente lo que el usuario pidió conservar.
3. **Se edita dentro de Mimo, y Google no se entera.** El evento importado abre el formulario
   normal: se puede cambiar el título, la hora, la nota, la categoría. El cambio queda en Mimo y se
   marca como propio (`editado: true`); el sondeo no lo pisa (§5.4). La ficha agrega dos botones:
   **«Abrir en Google»** (`htmlLink`), para editarlo allá, y **«Duplicar como propio»**, para
   soltarlo del vínculo y quedarse con una copia independiente.
4. **Interruptor en tres niveles.** Como los ramos, cada elemento se prende y se apaga sin borrar
   nada:
   - **calendario** (`estado.calTiposOcultos`): apaga todos sus eventos de una vez;
   - **etiqueta** (`estado.calEtiquetasOcultas`): apaga solo las de esa etiqueta;
   - **evento suelto** (`estado.calEventosOcultos`, por `id` local): ese partido de fútbol que
     aparece todas las semanas.

   Los tres se recuerdan y son la forma de que la importación no ensucie la vista. **Hoy las
   categorías se listan con su cuenta pero no se pueden apagar** (`pintarTiposCalendario` las pinta
   como `<span>`); los ramos sí. Esa asimetría se arregla en E2, y es lo que pidió el dueño.
5. **Campos nuevos del evento**: `fechaFin` (para eventos de varios días, típico en vacaciones y
   festivos), `horaFin` (Google siempre tiene `end`), `lugar` (`location`), `etiqueta`, `google`
   (`{id, calendario, updated, etag, serie, inicioSerie}`). `nota` = `description`; `titulo` = `summary`.
6. **Todo el día**: ya encaja. Un evento de Google con `start.date` (sin hora) se importa con
   `fecha` y `hora: ""`, que es como Mimo representa «sin hora».
7. **La normalización tiene que dejar de tirar los campos nuevos.** `normalizarTiposEvento()`
   (`app/js/shell.js:1561`) reconstruye cada categoría como `{id, nombre}`: si se le añade `color`
   o `google`, se pierden en el primer repintado. Los eventos y las tareas sí usan `conservar()` y
   conservan lo que no conocen; las categorías no. Es un arreglo de tres líneas y va en E2.
8. **Zona horaria**: se pide `events.list` con `timeZone` = la zona del calendario y se guarda la
   hora de pared (`HH:MM`). Mimo no guarda zonas; si el usuario viaja, el evento se ve a la hora
   del calendario, no a la suya. Se anota como límite conocido.
9. **Recurrencia**: se expande (`singleEvents=true`, `timeMin`/`timeMax` de la ventana). Cada
   instancia guarda `google.serie = recurringEventId` y `google.inicioSerie = originalStartTime`,
   para que una reimportación actualice en vez de duplicar. Las excepciones vienen ya resueltas por
   `singleEvents`.

**Casos especiales que hay que reconocer por su `id` y su `eventType`, no por el idioma:**

| Calendario | `id` | Trato en Mimo |
|---|---|---|
| Festivos (Chile) | p. ej. `es.cl#holiday@group.v.calendar.google.com`; la regla es el sufijo `#holiday@group.v.calendar.google.com` | Categoría con el interruptor **apagado** al importar; los eventos duran el día entero. Se pueden editar, pero editar un festivo solo cambia tu copia |
| Cumpleaños | `addressbook#contacts@group.v.calendar.google.com` | Categoría con interruptor **apagado** al importar; los eventos traen `eventType: "birthday"` y `birthdayProperties`; se pintan con un icono de tarta y sin hora |
| Del usuario | cualquier otro | Categoría normal, escribible si `accessRole` es `owner`/`writer` |
| Suscripción ICS / compartido | `…@import.calendar.google.com` o `accessRole: reader` | Solo lectura |

### 5.2 Evento: campo por campo

| Google (`Event`) | Mimo (`estado.eventos[]`) | Regla |
|---|---|---|
| `id` | `google.id` | Clave del vínculo; el `id` de Mimo sigue siendo propio (`e…`), nunca el de Google |
| `summary` | `titulo` | Si está vacío, «Sin título» |
| `start.date` / `start.dateTime` | `fecha` (+ `hora`) | `date` → todo el día; `dateTime` → `fecha` + `hora` local del calendario |
| `end.date` / `end.dateTime` | `fechaFin` (+ `horaFin`) | `end` es exclusivo: para un evento de un día `end.date` es el día siguiente, se guarda **solo si** supera el inicio |
| `description` | `nota` | Markdown de Mimo; el texto de Google es plano y se conserva tal cual |
| `location` | `lugar` | Campo nuevo, solo se muestra en la ficha |
| `status: "cancelled"` | — | Se quita de Mimo en el sondeo; lo «duplicado como propio» no se toca (§5.4) |
| `eventLabelId` | `etiqueta` | Se resuelve contra `eventoEtiquetas` de ese calendario |
| `colorId` (1–11, legado) | color de la etiqueta o de la categoría | Solo si no hay `eventLabelId`; se traduce con `colors.get` |
| `recurringEventId` | `google.serie` | Anti-duplicado |
| `etag` / `updated` | `google.etag` / `google.updated` | Control de concurrencia y de eco |
| `htmlLink` | `google.enlace` | Para el botón «Abrir en Google» |
| `eventType: "birthday"` | icono + `soloLectura` | No se edita desde Mimo |
| `visibility`, `attendees`, `reminders`, `conferenceData` | — | Fuera del alcance: no se importan |

### 5.3 Tareas: la lista es la etiqueta

| Google (`Task` / `TaskList`) | Mimo (`estado.tareas[]`) | Regla |
|---|---|---|
| `tasklists.list` → `{id, title}` | `estado.tareasListas[] = {id, nombre, google}` | Equivalente de las categorías de evento, para tareas |
| `tasklist` (pertenencia) | `tarea.lista` | El «origen» que pidió el usuario; se pinta como chip en la tarjeta |
| `title` | `titulo` | Si viene vacío, «Sin título» |
| `status: "completed"` | `estado: "hecha"`, `hecha: true` | |
| `completed` (fecha) | `hechaEn` | Mimo ya guarda el día del cierre |
| `due` (**solo fecha**) | `fecha` | Se corta a `YYYY-MM-DD`; la trampa: Google manda medianoche UTC y en Chile eso es el día anterior a las 21:00, así que **nunca** se convierte con `new Date()` local |
| `notes` | `nota` | Texto plano; Mimo lo pinta como Markdown (un `*` se vuelve cursiva: se anota) |
| `parent` | `padre_id` | Mimo ya tiene subtareas |
| `position` | `orden` | Se ordena por `position` al importar; no se exporta |
| `deleted` | — | Se omite (`showDeleted=false`); si aparece, se quita de Mimo en el sondeo |
| `hidden` | `hecha` + `hidden` local | «Oculto» es una tarea completada de una lista ya vaciada: se importa hecha y sin ruido |
| `links`, `assignmentInfo`, `webViewLink` | — | Fuera de alcance |
| — | `prioridad`, `recurrencia`, `hora`, `contexto` | No vienen de Google y, como no se escribe, nunca chocan: son de la copia local |

Con esto, una tarea importada conserva lo que la define: **título, estado y fecha de cierre, fecha
de vencimiento, nota, jerarquía y la lista de origen**. Las tareas importadas también son de solo
lectura en el sentido de que no se suben: se editan dentro de Mimo como cualquier otra tarea.
«Duplicar como propia» las suelta del vínculo para ponerles prioridad, repetición y hora sin que el
sondeo las toque. Cada lista (`tareasListas`) trae su interruptor, y cada tarea importada el suyo
(`estado.tareasOcultas`), como los calendarios.

### 5.4 Identidad, borrados y reimportación

Esta es la parte que decide si la sincronización se siente bien o se siente rota. El dueño lo dijo
con todas las letras: *«debe tener una identidad, tal que si se vuelve a importar no se vuelva a
añadir lo borrado»*.

**La identidad.** Un elemento importado no se reconoce por su título ni por su fecha —eso cambia—
sino por la clave `(calendario, id de Google)` para eventos y `(lista, id)` para tareas. Esa clave
vive en el propio elemento (`google: {calendario, id, etag, updated}`) y el `id` local de Mimo se
**conserva** entre reimportaciones, cosa de que los interruptores por evento y el panel no pierdan
la selección.

**Qué hace cada reimportación**, por caso:

| Situación | Qué hace Mimo | Por qué |
|---|---|---|
| El elemento ya existe y no lo tocaste | Actualiza los campos con lo de Google | Es lo esperado: Google es la fuente |
| El elemento ya existe y **lo editaste** | **No lo pisa.** Lo marca «cambió en Google» y ofrece «ver la versión de Google» y «volver a la de Google» | El trabajo del usuario manda (S6) |
| El elemento ya existe y lo **apagaste** con su interruptor | Sigue apagado; actualiza los datos por debajo | Apagar es de vista, no de datos |
| Lo **borraste en Mimo** | No vuelve a aparecer: la clave queda en `estado.google.olvidados` | Es la petición literal del dueño |
| Lo **borraste en Google** (o `status: cancelled`) | Se quita de Mimo, avisando si estaba editado | Google es la fuente; lo copiado con «Duplicar» no se toca |
| Es **nuevo** | Se crea con un `id` local nuevo | — |

**Los tombstones viajan.** `estado.google.olvidados` es una lista de claves con fecha que entra en
el snapshot: si se restaura un respaldo en otro equipo, lo borrado no resucita. Se poda sola (se
guardan los últimos 1 000) y la tarjeta ofrece «olvidar la lista de borrados» para quien quiera
empezar de cero.

**Sincronización limpia.** Cuando ya hay algo importado —al reconectar tras desconectar, al cambiar
de cuenta o al pulsar «sincronizar todo»— la tarjeta **pregunta** qué hacer. Si es la primera vez no
hay nada que preguntar. Los dos caminos:

| Opción | Qué hace | Cuándo |
|---|---|---|
| **Traer lo nuevo** (por defecto) | Respeta borrados, ediciones y apagados; suma lo que falte | Siempre que no haya un desastre |
| **Sincronización limpia** | Borra los elementos importados (no los «duplicados como propios»), vacía `olvidados` y los cursores, y vuelve a importar la ventana completa | Cuando el usuario quiera partir de cero |

La limpieza pide confirmación con el número exacto de elementos que se van a borrar y **no** toca
lo que ya es de Mimo. Nunca es la opción por defecto (S13).

**Cursores y `410`.** El primer `events.list` no lleva `syncToken`; si Google responde `410 GONE`
(cursor viejo) se hace una importación completa de la ventana y se reconstruyen los cursores. El
`updatedMin` de Tareas cumple el mismo papel. Es el único caso que puede tardar; se muestra con una
barra y no bloquea la app.

---

## 6. Plan por etapas

Cada etapa cierra con un gate que se puede ejecutar sin cuentas reales (proveedor falso, como ya
hace `gate-webdav` con su servidor local). Los `gate-google-*` que se nombran abajo **todavía no
existen**: son el criterio de cierre de cada etapa, no una medida hecha.

| Etapa | Qué entra | Cierre medible |
|---|---|---|
| **E0. Registro** (sin código) | Proyecto, APIs, consentimiento, cliente Desktop, `clientes.js` | `gate-google-config` lee que el `client_id` está y que los permisos declarados son exactamente los cuatro de lectura |
| **E1. Autenticación** — **hecha** | `app/js/google/auth.js`: PKCE S256, `state`, loopback (escritorio) o pegar la dirección (navegador), refresco serializado, llavero con `cuenta`, revocación, tarjeta en Ajustes. De paso: el llavero de WebDAV ya manda `cuenta` (§2.4) y `oauth_espera` devuelve `code`, `state` y `error` | `gate-google-auth`: autoriza contra un OAuth falso, verifica PKCE, refresca al vencer, revoca al desconectar, rechaza un `state` ajeno y no deja tokens en `localStorage` |
| **E2. Calendario (lectura)** | `app/js/google/calendario.js`: `calendarList`, etiquetas, eventos de la ventana, categorías con color e **interruptor en los tres niveles**, identidad y tombstones, edición local que el sondeo no pisa, «traer lo nuevo» / «sincronización limpia», `fechaFin`/`horaFin`, cursores | `gate-google-calendario`: importa un juego fijo (festivo, cumpleaños, evento con etiqueta, evento de tres días, serie) y comprueba campos y colores; apaga y prende calendario, etiqueta y evento suelto; borra uno, reimporta y **no vuelve**; edita uno, reimporta y **conserva la edición**; y la limpieza borra lo importado sin tocar lo duplicado |
| **E3. Tareas (lectura)** | `app/js/google/tareas.js`: listas y tareas con interruptor, `due` sin desfase, `parent`, `hidden`, «hecha», chip de lista, identidad y tombstones | `gate-google-tareas`: importa dos listas con subtareas y completadas; comprueba estado, fecha, jerarquía y lista; apaga una lista y una tarea; borra una, reimporta y no vuelve; edita una y se conserva |
| **E4. Escritura** | **Fuera de esta propuesta.** Queda anotada para el día que se pida: `events.insert/patch/delete`, `tasks.insert/patch`, conflictos, lápidas, `eventLabelVersion=1` | — |
| **E5. Opcionales** | ICS de solo lectura sin cuenta; segunda cuenta; `batch`; Drive como transporte del snapshot reusando esta autenticación | Cada uno su gate, o no entra |

**Coste estimado** (por orden de magnitud, no promesa): E1 dos días, E2 tres, E3 dos. La app no
cambia de forma: todo es aditivo sobre `prefs`, `eventoTipos`, `eventos` y `tareas`.

**Qué implica no escribir en Google, en concreto:**

- No hay que subir nada: el peor caso es «lo veo distinto», nunca «lo pisé en Google».
- Lo importado **se edita en Mimo** y el sondeo no lo pisa; la ficha ofrece «Abrir en Google» para
  editarlo allá y «Duplicar como propio» para soltarlo del vínculo.
- La identidad y los tombstones (§5.4) son lo que evita que reimportar duplique o resucite lo
  borrado; la limpieza es una acción explícita, nunca el camino por defecto.
- El interruptor de calendarios, etiquetas y eventos sueltos (§5.1) es lo que hace que una
  importación grande no ensucie la vista.

---

## 7. Riesgos

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| 1 | Verificación de permisos sensibles rechazada o lenta | Media | Alto | Probar con cuenta propia mientras tanto; permisos mínimos y justificación honesta; el vídeo se graba con la app real |
| 2 | Token de 7 días en «Prueba» | Alta | Medio | Tratar `invalid_grant` como «vuelve a conectar»; publicar cuanto antes |
| 3 | El `client_id` es público y un fork consume la cuota | Media | Bajo | Cuotas por proyecto en la consola; vigilancia; es el mismo riesgo ya asumido para Drive |
| 4 | Dos sincronizaciones a la vez (snapshot + Google) duplican elementos | Media | Medio | Google es opt-in; los vínculos viajan en el elemento y el vínculo evita duplicar; gate que mezcla las dos. Como no se escribe en Google, no hay quién pise a quién |
| 5 | Desfase de un día en `due` de Tareas | Alta si se usa `Date` | Medio | Cortar la cadena `YYYY-MM-DD` y probarlo en zona Chile (UTC−3/−4) en el gate |
| 6 | Eventos de varios días y zonas horarias | Alta | Medio | `fechaFin`/`horaFin`; guardar hora de pared; gate con un evento que cruza el cambio de hora |
| 7 | Recurrencias que se reimportan y duplican | Media | Alto | `recurringEventId` + `originalStartTime` como clave del vínculo |
| 8 | Google cambia la API (Tasks v1 es veterana) | Baja | Medio | Capa `api.js` fina y con contrato propio; si cambia, se toca un archivo |
| 9 | Fuga de tokens por respaldo o snapshot | Baja | Alto | Tokens solo en llavero/sesión; `gate-google-auth` escanea el estado y el respaldo buscando cadenas de token |
| 10 | El usuario cree que Mimo «sube todo» a Google | Media | Medio | La tarjeta dice, en una línea: «Mimo lee tu calendario y tus tareas; no escribe nada». El botón «Abrir en Google» deja claro dónde se edita |
| 13 | El usuario edita un evento importado y el sondeo le pisa el cambio | Media | Alto | Bandera `editado`: lo editado no se sobrescribe, se avisa y se ofrece volver a la versión de Google. El gate lo comprueba reimportando |
| 14 | Reimportar resucita lo borrado o duplica elementos | Media | Alto | Clave `(calendario, id)` + `estado.google.olvidados`; el gate borra, reimporta y verifica que no vuelve |
| 15 | Los tombstones crecen sin control | Baja | Bajo | Poda a los últimos 1 000 y botón «olvidar la lista de borrados» |
| 11 | El llavero no existe (Linux mínimo, contenedor) | Media | Bajo | Respaldo cifrado ya implementado; la tarjeta lo dice |
| 12 | Ruido: 200 etiquetas × 20 calendarios en la barra lateral | Media | Medio | Etiquetas solo del calendario abierto, y plegadas por defecto |

---

## 8. Decisiones que quedan pendientes (para el dueño)

**Ya decidido (2026-12-01):** solo lectura (nada se escribe en Google); interruptores por
calendario, etiqueta, evento suelto y lista; lo importado se edita dentro de Mimo; identidad estable
con «traer lo nuevo» o «sincronización limpia»; al desconectar se queda lo importado; festivos y
cumpleaños apagados al importar.

Quedan abiertas:

1. **¿Quién va a conectar, además de ti?** Si es solo tu cuenta (o dos o tres personas agregadas
   como usuarios de prueba), no hay trámite que hacer y la sincronización funciona completa. El
   trámite de verificación (§0.1) solo aparece el día que quieras que conecte alguien que no esté
   en esa lista. Recomendación: dejarlo para entonces.
2. **¿Proyecto compartido o «trae tu propio cliente»?** Un `client_id` en el binario es lo normal
   en software libre; un fork podría abusar de la cuota. Alternativa: Mimo trae el suyo y acepta
   uno propio en Ajustes (campo avanzado). Recomendación: el compartido, con el campo avanzado
   disponible desde el primer día.
3. **¿Se escribe algún día?** Decidido: no por ahora. Si algún día se pide, la escritura entra
   como una etapa propia (E4 en la versión anterior de este documento) y suma dos permisos.
4. **¿La ventana de fechas por defecto (90 atrás / 365 adelante) sirve?** Es configurable; si el
   calendario del usuario tiene mucho pasado, se puede subir o bajar.
5. **¿«Duplicar como propio» copia la serie completa o solo la instancia?** Propuesta: solo la
   instancia que se está mirando; copiar series es otra conversación.
6. **¿Se ofrece también el ICS sin cuenta?** Es barato (solo lectura de festivos) y sirve de
   demostración sin papeleo. Recomendación: sí, como E5.
7. **¿Apple entra en la misma tanda?** Apple Calendar no usa OAuth: se conecta por CalDAV con una
   contraseña de aplicación, que es justo el caso «escribo las credenciales y listo». Compartiría
   el mapeo de eventos, pero no la autenticación; conviene evaluarlo aparte, después de que Google
   funcione.

---

## 9. Lo que esta propuesta no hace

- **No escribe en Google**: no crea, no edita y no borra eventos ni tareas allá. Lo importado se
  edita dentro de Mimo (local), con «Abrir en Google» y «Duplicar como propio» a mano.
- No promete ida y vuelta perfecta: los campos que Google no tiene quedan locales y se dice.
- No usa push ni sincroniza con la app cerrada.
- No toca el motor de snapshot ni el cifrado de `sync.js`.
- No crea calendarios nuevos en Google (nada de «Mimo» como calendario espejo): se importan los
  del usuario.
- No implementa nada: ni una línea de la integración. El único cambio de código que haría falta
  antes de E1 es el `cuenta` del llavero (§2.4), y va dentro de E1.

---

## 10. Anexos

### 10.1 Medición: CORS desde `file://`

Página local abierta con Chromium (`file:///tmp/gapi/cors-file.html`) haciendo tres `fetch`:

| Petición | Resultado en la página |
|---|---|
| `POST https://oauth2.googleapis.com/token` (cuerpo inválido) | **resuelve**; el `400` lo devuelve Google por el cuerpo incompleto, no el navegador por CORS |
| `GET https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest` | **resuelve**, `200` |
| `GET https://www.googleapis.com/calendar/v3/users/me/calendarList` con token falso | **resuelve**, `401` |

Cabecera observada con `curl -H "Origin: null"`: `access-control-allow-origin: null`.

**Conclusión:** el CORS no es el impedimento del navegador; lo es el receptor de la redirección.
Esto habilita el plan B (§4.2) y descarta la necesidad de un proxy.

### 10.2 Permisos exigidos por método (documento de descubrimiento de Google)

| Método | Permisos aceptados (los que interesan) |
|---|---|
| `calendarList.list` | `calendar.calendarlist.readonly`, `calendar.readonly`, `calendar` |
| `events.list` / `events.get` | `calendar.events.readonly`, `calendar.events`, `calendar.readonly`, `calendar` |
| `events.insert` / `patch` / `delete` * | `calendar.events`, `calendar.events.owned`, `calendar` |
| `calendars.get` (etiquetas) | `calendar.calendars.readonly`, `calendar.readonly`, `calendar` |
| `colors.get` | `calendar.calendarlist.readonly`, `calendar.events.readonly`, … |
| `tasklists.list` / `tasks.list` | `tasks.readonly`, `tasks` |
| `tasks.insert` / `patch` / `delete` / `move` * | `tasks` |

\* Los de escritura figuran solo como referencia: esta propuesta no los usa (§S5).

Leído de `https://www.googleapis.com/discovery/v1/apis/{calendar/v3,tasks/v1}/rest`, revisión
2026-11-18 y 2026-11-17.

### 10.3 Fuentes

- OAuth para apps de escritorio (loopback, PKCE, `disallowed_useragent`):
  <https://developers.google.com/identity/protocols/oauth2/native-app>
- Caducidad del token de refresco y estado «Prueba»:
  <https://developers.google.com/identity/protocols/oauth2#expiration>
- Permisos sensibles y su verificación:
  <https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification>
- Etiquetas de evento:
  <https://developers.google.com/workspace/calendar/api/guides/labels>
- Sincronización incremental (`syncToken`, `410`):
  <https://developers.google.com/workspace/calendar/api/guides/sync>
- Push notifications (webhook HTTPS):
  <https://developers.google.com/workspace/calendar/api/guides/push>
- Cuotas de Calendar y límites de Tasks:
  <https://developers.google.com/workspace/calendar/api/guides/quotas> ·
  <https://developers.google.com/workspace/tasks/limits>
- API de Tasks (campos y `due`):
  <https://developers.google.com/workspace/tasks/reference/rest/v1/tasks>
- Documentos internos: `docs/SINCRONIZACION.md`, `docs/CONECTAR-NUBE.md`, `docs/ESQUEMA.md`.
