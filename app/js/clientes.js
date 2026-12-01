/* clientes.js — identificadores públicos de cada proveedor.
 *
 * Los `client_id` de OAuth no son secretos: viajan en el programa y Google los trata
 * como clientes públicos (PKCE hace el resto). Este archivo es el único lugar donde
 * se escriben, para no repartirlos por el código. Si un valor queda vacío, la
 * tarjeta del proveedor dice «falta configurar» y no intenta conectar.
 *
 * Cómo se llena: ver `docs/CONECTAR-NUBE.md` (Dropbox) y
 * `docs/PROPUESTA-SINCRONIZACION-GOOGLE.md` §4.7 (Google, tipo «Aplicación de escritorio»).
 */
(function () {
  "use strict";
  window.MimoClientes = window.MimoClientes || {
    google: "",
    dropbox: ""
  };
})();
