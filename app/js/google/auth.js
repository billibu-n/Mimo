/* google/auth.js — el permiso de Google, sin servidor propio.
 *
 * Mimo pide permiso a la cuenta del usuario y guarda lo mínimo para volver a
 * pedirlo sin molestarlo. Tres reglas que sostienen todo lo demás:
 *
 *   1. La contraseña del correo nunca pasa por aquí. El usuario la escribe en la
 *      página de Google, en su navegador; esto solo intercambia un `code` por un
 *      token. Google prohíbe OAuth dentro de un WebView, así que el escritorio
 *      abre el navegador del sistema.
 *   2. El token de refresco va al llavero del sistema (escritorio) o a la sesión
 *      (navegador). Nunca a `localStorage`, nunca al respaldo ni al snapshot.
 *   3. El token de acceso y el de refresco no se pisan entre peticiones: si llegan
 *      tres 401 a la vez, se refresca una vez y las demás esperan.
 *
 * El flujo de escritorio usa la escucha local que ya existía para el conector de
 * nube (`oauth_escucha` / `oauth_espera`). El del navegador no puede escuchar en
 * `127.0.0.1`, así que pide pegar la dirección de vuelta: es el mismo flujo, con
 * un paso manual.
 */
(function () {
  "use strict";

  var CLAVE_ACCESO = "mimo.google.acceso";
  var CLAVE_REFRESCO = "mimo.google.refresco";
  var CLAVE_SESION = "mimo.google.sesion";
  var LLAVERO_CUENTA = "google:refresh";
  var PUERTO = 53682;
  var REDIRECCION = "http://127.0.0.1:" + PUERTO + "/callback";
  var MARGEN = 60 * 1000; /* se considera vencido un minuto antes */

  /* Los cuatro permisos de lectura. Escribir en Google queda fuera de alcance:
     ver `docs/PROPUESTA-SINCRONIZACION-GOOGLE.md` §4.6. */
  var PERMISOS = [
    "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
    "https://www.googleapis.com/auth/calendar.events.readonly",
    "https://www.googleapis.com/auth/calendar.calendars.readonly",
    "https://www.googleapis.com/auth/tasks.readonly"
  ];

  var DESTINOS = {
    autorizacion: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    revocar: "https://oauth2.googleapis.com/revoke"
  };

  var cfg = {
    cliente: "",
    destinos: Object.assign({}, DESTINOS),
    permisos: PERMISOS.slice(),
    redireccion: REDIRECCION,
    puerto: PUERTO
  };

  var pendiente = null;       /* {verificador, estado, creado} del consentimiento en curso */
  var acceso = null;          /* {token, expira} en memoria */
  var refrescoEnCurso = null;
  var alCambiar = null;

  function L(es, en, zh) { return window.MimoI18n ? window.MimoI18n.L(es, en, zh) : es; }

  /* ---- entorno ------------------------------------------------------------ */
  function esTauri() {
    var t = window.__TAURI_INTERNALS__ || (window.__TAURI__ && window.__TAURI__.core);
    return !!(t && t.invoke);
  }
  function invocar(cmd, args) {
    var t = window.__TAURI_INTERNALS__ || (window.__TAURI__ && window.__TAURI__.core);
    return t.invoke(cmd, args);
  }

  /* Una sola puerta para las peticiones: en el escritorio las hace Rust (sin CORS),
     en el navegador las hace `fetch` (Google responde `Access-Control-Allow-Origin`
     incluso al origen `null` de `file://`; medido en la propuesta §10.1). */
  async function pedir(url, opciones) {
    var o = opciones || {};
    if (esTauri()) {
      var r = await invocar("http_pedir", {
        peticion: {
          metodo: o.method || "GET", url: url,
          cabeceras: o.headers || {},
          cuerpo: o.body == null ? null : String(o.body)
        }
      });
      return {
        ok: r.estado >= 200 && r.estado < 300, status: r.estado,
        texto: String(r.cuerpo == null ? "" : r.cuerpo)
      };
    }
    var ctrl = new AbortController();
    var corte = setTimeout(function () { ctrl.abort(); }, 20000);
    try {
      var res = await fetch(url, Object.assign({ cache: "no-store", signal: ctrl.signal }, o));
      return { ok: res.ok, status: res.status, texto: await res.text() };
    } finally {
      clearTimeout(corte);
    }
  }
  function json(texto) { try { return JSON.parse(texto); } catch (e) { return {}; } }

  /* ---- base64url y PKCE --------------------------------------------------- */
  function base64url(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function azar(n) {
    var b = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(b);
    else for (var i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
    return b;
  }
  async function desafio(verificador) {
    if (window.crypto && window.crypto.subtle) {
      var d = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador));
      return base64url(new Uint8Array(d));
    }
    throw new Error(L("Este navegador no permite el intercambio seguro (PKCE).",
                      "This browser cannot do the secure exchange (PKCE).",
                      "此浏览器不支持安全交换（PKCE）。"));
  }

  /* ---- almacenamiento ----------------------------------------------------- */
  function leerSesion(clave) {
    try { return sessionStorage.getItem(clave); } catch (e) { return null; }
  }
  function guardarSesion(clave, valor) {
    try {
      if (valor == null) sessionStorage.removeItem(clave);
      else sessionStorage.setItem(clave, valor);
    } catch (e) {}
  }
  function ponerAcceso(token, expira) {
    acceso = { token: token, expira: expira || 0 };
    guardarSesion(CLAVE_ACCESO, JSON.stringify(acceso));
  }
  function leerAcceso() {
    if (acceso) return acceso;
    var crudo = leerSesion(CLAVE_ACCESO);
    if (!crudo) return null;
    try { acceso = JSON.parse(crudo); } catch (e) { acceso = null; }
    return acceso;
  }
  /* El refresco: llavero del sistema si lo hay; si no, la sesión del navegador.
     `sessionStorage` no sobrevive a cerrar la ventana, que es justo lo que se
     quiere en el navegador. */
  async function ponerRefresco(token) {
    if (!token) return;
    if (esTauri()) {
      try {
        await invocar("llavero_guardar", { cuenta: LLAVERO_CUENTA, clave: token });
        guardarSesion(CLAVE_REFRESCO, null);
        return;
      } catch (e) { /* sin llavero: cae a la sesión */ }
    }
    guardarSesion(CLAVE_REFRESCO, token);
  }
  async function leerRefresco() {
    if (esTauri()) {
      try {
        var guardado = await invocar("llavero_leer", { cuenta: LLAVERO_CUENTA });
        if (guardado) return guardado;
      } catch (e) {}
    }
    return leerSesion(CLAVE_REFRESCO);
  }
  async function borrarRefresco() {
    if (esTauri()) {
      try { await invocar("llavero_borrar", { cuenta: LLAVERO_CUENTA }); } catch (e) {}
    }
    guardarSesion(CLAVE_REFRESCO, null);
  }
  async function olvidarTokens() {
    acceso = null;
    guardarSesion(CLAVE_ACCESO, null);
    guardarSesion(CLAVE_SESION, null);
    pendiente = null;
    await borrarRefresco();
  }

  function leerMeta() {
    var crudo = leerSesion(CLAVE_SESION);
    if (!crudo) return {};
    try { return JSON.parse(crudo) || {}; } catch (e) { return {}; }
  }
  function guardarMeta(meta) {
    guardarSesion(CLAVE_SESION, JSON.stringify(meta || {}));
    if (typeof alCambiar === "function") alCambiar(estado());
  }

  /* ---- estado ------------------------------------------------------------- */
  function cliente() {
    return cfg.cliente || (window.MimoClientes && window.MimoClientes.google) || "";
  }
  function configurado() { return !!cliente(); }
  function estado() {
    var meta = leerMeta();
    var a = leerAcceso();
    return {
      configurado: configurado(),
      conectado: !!(a && a.token) || !!meta.conectado,
      cuenta: meta.cuenta || "",
      desde: meta.desde || "",
      expira: a && a.expira ? a.expira : 0,
      destino: cfg.destinos.token,
      redireccion: cfg.redireccion,
      permisos: cfg.permisos.slice()
    };
  }

  /* ---- consentimiento ----------------------------------------------------- */
  async function conectar() {
    if (!configurado()) {
      throw new Error(L("Falta el identificador de cliente de Google en app/js/clientes.js.",
                        "The Google client id is missing in app/js/clientes.js.",
                        "app/js/clientes.js 中缺少 Google 客户端 ID。"));
    }
    var verificador = base64url(azar(32));
    var reto = await desafio(verificador);
    var estadoAleatorio = base64url(azar(16));
    pendiente = { verificador: verificador, estado: estadoAleatorio, creado: Date.now() };

    var url = cfg.destinos.autorizacion +
      "?client_id=" + encodeURIComponent(cliente()) +
      "&redirect_uri=" + encodeURIComponent(cfg.redireccion) +
      "&response_type=code" +
      "&scope=" + encodeURIComponent(cfg.permisos.join(" ")) +
      "&code_challenge=" + encodeURIComponent(reto) +
      "&code_challenge_method=S256" +
      "&state=" + encodeURIComponent(estadoAleatorio) +
      "&access_type=offline" +
      "&prompt=consent";

    if (esTauri()) {
      /* Escritorio: escucha local + navegador del sistema. `abrir_navegador` es
         obligatorio: Google rechaza OAuth dentro del WebView (`disallowed_useragent`). */
      await invocar("oauth_escucha", { puerto: cfg.puerto });
      await invocar("abrir_navegador", { url: url });
      var vuelta = await invocar("oauth_espera", { segundos: 180 });
      if (vuelta && vuelta.error) {
        throw new Error(L("No se autorizó el acceso: ", "Access was not granted: ", "未授权访问：") + vuelta.error);
      }
      return await completar("?code=" + encodeURIComponent(vuelta && vuelta.codigo || "") +
                             "&state=" + encodeURIComponent(vuelta && vuelta.estado || ""));
    }
    /* Navegador: se abre una pestaña y se ofrece pegar la dirección de vuelta. */
    try { window.open(url, "_blank", "noopener"); } catch (e) {}
    return { url: url, manual: true };
  }

  /* Recibe la dirección de vuelta (o su query) y la convierte en sesión. */
  async function completar(texto) {
    var crudo = String(texto || "").trim();
    if (!crudo) throw new Error(L("Pega la dirección completa de la barra del navegador.",
                                  "Paste the full address from the browser bar.",
                                  "请粘贴浏览器地址栏中的完整地址。"));
    var consulta = crudo;
    var i = crudo.indexOf("?");
    if (i >= 0) consulta = crudo.slice(i + 1);
    consulta = consulta.replace(/^[?#]/, "");
    var params = {};
    consulta.split("&").forEach(function (par) {
      if (!par) return;
      var j = par.indexOf("=");
      var k = j < 0 ? par : par.slice(0, j);
      var v = j < 0 ? "" : par.slice(j + 1);
      try { params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " ")); }
      catch (e) { params[k] = v; }
    });
    if (params.error) {
      throw new Error(L("Google devolvió un error: ", "Google returned an error: ", "Google 返回错误：") + params.error);
    }
    if (!params.code) {
      throw new Error(L("Esa dirección no trae el código de autorización.",
                        "That address does not carry the authorization code.",
                        "该地址不含授权码。"));
    }
    if (!pendiente) {
      throw new Error(L("No hay una conexión en curso. Empieza de nuevo desde «Conectar con Google».",
                        "There is no connection in progress. Start again from “Connect to Google”.",
                        "当前没有进行中的连接。请从“连接 Google”重新开始。"));
    }
    if (params.state && params.state !== pendiente.estado) {
      throw new Error(L("La respuesta no corresponde a esta solicitud (state distinto).",
                        "The response does not match this request (state mismatch).",
                        "响应与本次请求不匹配（state 不一致）。"));
    }
    var verificador = pendiente.verificador;
    var cuerpo = "client_id=" + encodeURIComponent(cliente()) +
      "&redirect_uri=" + encodeURIComponent(cfg.redireccion) +
      "&grant_type=authorization_code" +
      "&code=" + encodeURIComponent(params.code) +
      "&code_verifier=" + encodeURIComponent(verificador);
    var r = await pedir(cfg.destinos.token, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
      body: cuerpo
    });
    var datos = json(r.texto);
    if (!r.ok || !datos.access_token) {
      var motivo = datos.error_description || datos.error || ("HTTP " + r.status);
      throw new Error(L("Google no entregó el token: ", "Google did not hand over the token: ", "Google 未返回令牌：") + motivo);
    }
    var expira = Date.now() + (Number(datos.expires_in || 3600) - 60) * 1000;
    ponerAcceso(datos.access_token, expira);
    if (datos.refresh_token) await ponerRefresco(datos.refresh_token);
    pendiente = null;
    var meta = {
      conectado: true,
      desde: new Date().toISOString(),
      cuenta: await leerCuenta(datos.access_token, datos.id_token),
      permisos: String(datos.scope || "").split(" ").filter(Boolean)
    };
    guardarMeta(meta);
    return { cuenta: meta.cuenta, desde: meta.desde };
  }

  /* El correo de la cuenta: si Google manda `id_token` se lee de ahí (sin red);
     si no, se pregunta a la API de usuario. Si nada responde, queda vacío y la
     tarjeta muestra «cuenta de Google». */
  async function leerCuenta(token, idToken) {
    try {
      if (idToken) {
        var parte = String(idToken).split(".")[1];
        var relleno = parte.replace(/-/g, "+").replace(/_/g, "/");
        var datos = json(atob(relleno + "===".slice((relleno.length + 3) % 4)));
        if (datos.email) return String(datos.email);
      }
    } catch (e) {}
    try {
      var r = await pedir("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: "Bearer " + token, Accept: "application/json" }
      });
      var d = json(r.texto);
      if (d.email) return String(d.email);
    } catch (e) {}
    return "";
  }

  /* ---- token vivo --------------------------------------------------------- */
  function vencido(a) { return !a || !a.token || !a.expira || a.expira - MARGEN <= Date.now(); }

  async function refrescar() {
    var refresco = await leerRefresco();
    if (!refresco) return null;
    var r = await pedir(cfg.destinos.token, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
      body: "client_id=" + encodeURIComponent(cliente()) +
        "&grant_type=refresh_token" +
        "&refresh_token=" + encodeURIComponent(refresco)
    });
    var datos = json(r.texto);
    if (!r.ok || !datos.access_token) {
      /* `invalid_grant` es lo normal en una app en «Prueba» cuando pasan 7 días:
         no es un error roto, es «vuelve a conectar». */
      await olvidarTokens();
      var meta = leerMeta();
      meta.conectado = false;
      meta.motivo = datos.error || ("HTTP " + r.status);
      guardarMeta(meta);
      return null;
    }
    ponerAcceso(datos.access_token, Date.now() + (Number(datos.expires_in || 3600) - 60) * 1000);
    if (datos.refresh_token) await ponerRefresco(datos.refresh_token);
    return datos.access_token;
  }

  function token() {
    var a = leerAcceso();
    if (!vencido(a)) return Promise.resolve(a.token);
    if (refrescoEnCurso) return refrescoEnCurso;
    refrescoEnCurso = refrescar().then(function (t) {
      refrescoEnCurso = null;
      return t;
    }, function (e) {
      refrescoEnCurso = null;
      throw e;
    });
    return refrescoEnCurso;
  }

  /* Para quien ya tiene un token y recibe 401: un solo reintento. */
  async function conReintento(fn) {
    var t = await token();
    if (!t) throw new Error(L("La sesión de Google venció. Vuelve a conectar.",
                              "The Google session expired. Connect again.",
                              "Google 会话已过期，请重新连接。"));
    try { return await fn(t); }
    catch (e) {
      if (e && e.estado === 401) {
        guardarSesion(CLAVE_ACCESO, null);
        acceso = null;
        var nuevo = await refrescar();
        if (nuevo) return await fn(nuevo);
      }
      throw e;
    }
  }

  /* ---- desconectar -------------------------------------------------------- */
  async function desconectar() {
    var refresco = await leerRefresco();
    if (refresco) {
      try {
        await pedir(cfg.destinos.revocar, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "token=" + encodeURIComponent(refresco)
        });
      } catch (e) { /* sin red igual se borra lo local */ }
    }
    await olvidarTokens();
    if (typeof alCambiar === "function") alCambiar(estado());
  }

  /* ---- configuración (y costura para las pruebas) ------------------------- */
  function configurar(opciones) {
    var o = opciones || {};
    if (o.cliente !== undefined) cfg.cliente = o.cliente;
    if (o.destinos) cfg.destinos = Object.assign({}, cfg.destinos, o.destinos);
    if (o.permisos) cfg.permisos = o.permisos.slice();
    if (o.redireccion) cfg.redireccion = o.redireccion;
    if (o.puerto) cfg.puerto = o.puerto;
    if (typeof o.alCambiar === "function") alCambiar = o.alCambiar;
    /* Cambiar el cliente o los destinos cambia lo que muestra la tarjeta. */
    if (typeof alCambiar === "function") alCambiar(estado());
    return estado();
  }
  function reiniciarPrueba() {
    pendiente = null;
    acceso = null;
    refrescoEnCurso = null;
    alCambiar = null;
    cfg.cliente = "";
    cfg.destinos = Object.assign({}, DESTINOS);
    cfg.permisos = PERMISOS.slice();
    cfg.redireccion = REDIRECCION;
  }

  window.MimoGoogleAuth = {
    PERMISOS: PERMISOS,
    configurar: configurar,
    configurado: configurado,
    estado: estado,
    conectar: conectar,
    completar: completar,
    token: token,
    conReintento: conReintento,
    desconectar: desconectar,
    /* Solo pruebas: deja el módulo como recién cargado. */
    _reiniciarPrueba: reiniciarPrueba,
    _pendiente: function () { return pendiente ? Object.assign({}, pendiente) : null; }
  };
})();
