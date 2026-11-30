/* catalogo.js — catálogo de mallas servido desde GitHub Pages.

   Vive fuera del shell para que la vista de Malla no cargue lógica de red.
   El shell le pasa su traductor (L) y la función que aplica la malla importada.
   Si no hay red, el catálogo muestra un estado vacío con Reintentar y no toca
   la malla que el usuario ya tiene. */
(function () {
  "use strict";

  /* Único punto de configuración del catálogo. Para pruebas se puede pisar con
     window.MIMO_CATALOGO_URL antes de cargar la app. */
  var CATALOGO_URL = "https://billibu-n.github.io/mallas-mimo/catalogo/";

  var estado = { datos: null, q: "", universidad: "", carrera: "", orden: "universidad", cargando: false };
  var opciones = null;
  var cacheIndice = null;

  function base() {
    var b = (typeof window !== "undefined" && window.MIMO_CATALOGO_URL) || CATALOGO_URL;
    return b.charAt(b.length - 1) === "/" ? b : b + "/";
  }
  function $ (sel) { return document.querySelector(sel); }
  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function normaliza(v) {
    return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function num(n) { return new Intl.NumberFormat("es-CL").format(Number(n) || 0); }
  function romanos(n) {
    var r = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    return r[n] || String(n);
  }
  function sctDe(m) { return m.sctTotal != null ? m.sctTotal : (m.sctTotalEstimado || 0); }

  function solicitar(url, ms) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 12000);
    return fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (d) { clearTimeout(timer); return d; })
      .catch(function (e) { clearTimeout(timer); throw e; });
  }

  function cargarIndice(forzar) {
    if (cacheIndice && !forzar) return Promise.resolve(cacheIndice);
    return solicitar(base() + "indice.json").then(function (d) {
      if (!d || d.schema !== "mallas-cl/indice" || !Array.isArray(d.mallas)) throw new Error("Índice inválido");
      cacheIndice = d;
      return d;
    });
  }

  function texto(opts, es, en, zh) {
    return typeof opts.L === "function" ? opts.L(es, en, zh) : es;
  }

  function plantilla(opts) {
    var L = function (a, b, c) { return texto(opts, a, b, c); };
    return '<div class="cat-malla" id="cat-malla">' +
      '<div class="cat-malla__barra">' +
        '<label class="cat-malla__campo cat-malla__campo--buscar"><span>' + L("Buscar", "Search", "搜索") + '</span>' +
          '<input class="entrada" id="cat-buscar" type="search" autocomplete="off" placeholder="' + L("Carrera o universidad…", "Degree or university…", "学位或大学…") + '"></label>' +
        '<label class="cat-malla__campo"><span>' + L("Universidad", "University", "大学") + '</span><select class="entrada" id="cat-uni"></select></label>' +
        '<label class="cat-malla__campo"><span>' + L("Carrera", "Degree", "学位") + '</span><select class="entrada" id="cat-carrera"></select></label>' +
        '<label class="cat-malla__campo"><span>' + L("Orden", "Sort", "排序") + '</span><select class="entrada" id="cat-orden">' +
          '<option value="universidad">' + L("Universidad y carrera", "University and degree", "大学和学位") + '</option>' +
          '<option value="carrera">' + L("Carrera (A–Z)", "Degree (A–Z)", "学位（A–Z）") + '</option>' +
          '<option value="cursos">' + L("Más cursos primero", "Most courses first", "课程最多") + '</option>' +
          '<option value="semestres">' + L("Menos semestres primero", "Fewest semesters first", "学期最少") + '</option>' +
          '<option value="anio">' + L("Plan más reciente", "Newest plan", "最新计划") + '</option>' +
        '</select></label>' +
      '</div>' +
      '<p class="cat-malla__estado" id="cat-estado" role="status" aria-live="polite">' + L("Cargando catálogo…", "Loading catalog…", "正在加载目录…") + '</p>' +
      '<div class="cat-malla__lista" id="cat-lista" aria-busy="true"></div>' +
      '<div class="cat-malla__vacio" id="cat-vacio" hidden>' +
        '<h3 id="cat-vacio-titulo">' + L("No se pudo cargar el catálogo", "The catalog could not be loaded", "无法加载目录") + '</h3>' +
        '<p id="cat-vacio-texto">' + L("Revisa tu conexión y vuelve a intentarlo. Tu malla actual no se toca.", "Check your connection and try again. Your current plan is untouched.", "请检查网络后重试。当前规划不会受影响。") + '</p>' +
        '<button class="btn" type="button" id="cat-reintentar">' + L("Reintentar", "Retry", "重试") + '</button>' +
      '</div>' +
    '</div>';
  }

  function carrerasDeLaUniversidad() {
    var cuenta = {};
    (estado.datos.mallas || []).forEach(function (m) {
      if (estado.universidad && m.universidadId !== estado.universidad) return;
      cuenta[m.carrera] = (cuenta[m.carrera] || 0) + 1;
    });
    return Object.keys(cuenta).sort(function (a, b) { return a.localeCompare(b, "es"); }).map(function (nombre) {
      return { nombre: nombre, mallas: cuenta[nombre] };
    });
  }

  function llenarSelects(opts) {
    var us = (estado.datos.universidades || []).slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, "es"); });
    $("#cat-uni").innerHTML = '<option value="">' + texto(opts, "Todas", "All", "全部") + '</option>' + us.map(function (u) {
      return '<option value="' + esc(u.id) + '">' + esc(u.nombre) + " (" + u.mallas + ")</option>";
    }).join("");
    $("#cat-uni").value = estado.universidad;

    var cs = carrerasDeLaUniversidad();
    if (estado.carrera && !cs.some(function (c) { return c.nombre === estado.carrera; })) estado.carrera = "";
    $("#cat-carrera").innerHTML = '<option value="">' + texto(opts, "Todas", "All", "全部") + '</option>' + cs.map(function (c) {
      return '<option value="' + esc(c.nombre) + '">' + esc(c.nombre) + " (" + c.mallas + ")</option>";
    }).join("");
    $("#cat-carrera").value = estado.carrera;
  }

  function visibles() {
    if (!estado.datos) return [];
    var q = normaliza(estado.q);
    var lista = estado.datos.mallas.filter(function (m) {
      if (estado.universidad && m.universidadId !== estado.universidad) return false;
      if (estado.carrera && m.carrera !== estado.carrera) return false;
      if (!q) return true;
      return normaliza([m.carrera, m.universidad, m.anio, m.id].join(" ")).indexOf(q) !== -1;
    });
    lista.sort(function (a, b) {
      if (estado.orden === "carrera") return a.carrera.localeCompare(b.carrera, "es") || a.universidad.localeCompare(b.universidad, "es");
      if (estado.orden === "cursos") return b.cursos - a.cursos || a.carrera.localeCompare(b.carrera, "es");
      if (estado.orden === "semestres") return a.semestres - b.semestres || a.carrera.localeCompare(b.carrera, "es");
      if (estado.orden === "anio") return (b.anio || 0) - (a.anio || 0) || a.carrera.localeCompare(b.carrera, "es");
      return a.universidad.localeCompare(b.universidad, "es") || a.carrera.localeCompare(b.carrera, "es");
    });
    return lista;
  }

  function tarjeta(opts, m) {
    var L = function (a, b, c) { return texto(opts, a, b, c); };
    var estimado = !m.creditosOficiales;
    var referencia = m.completa === false;
    var sct = num(sctDe(m)) + " SCT" + (estimado ? " " + L("(est.)", "(est.)", "（估计）") : "");
    var dominio = m.fuente && m.fuente.url ? String(m.fuente.url).replace(/^https?:\/\//, "").split("/")[0] : "";
    return '<article class="cat-malla__item" data-id="' + esc(m.id) + '">' +
      '<div class="cat-malla__item-cab"><div><h3>' + esc(m.carrera) + '</h3>' +
      '<p>' + esc(m.universidad) + '</p></div><span class="pill' + (referencia ? ' cat-malla__ref' : '') + '">' +
      (referencia ? L("Referencia", "Reference", "参考") : esc(m.anio || ("v" + (m.planVersion || "?")))) + '</span></div>' +
      '<p class="cat-malla__meta"><b>' + esc(m.semestres) + '</b> ' + L("semestres", "semesters", "学期") + ' · <b>' + esc(m.cursos) + '</b> ' +
        L("cursos", "courses", "课程") + ' · <b>' + esc(sct) + '</b>' + (estimado ? ' · ' + L("créditos estimados", "estimated credits", "估计学分") : '') + '</p>' +
      (dominio ? '<p class="cat-malla__fuente">' + L("Fuente", "Source", "来源") + ': ' + esc(dominio) +
        (referencia ? ' · ' + L("malla de referencia", "reference plan", "参考规划") : (estimado ? ' · ' + L("SCT estimados", "estimated SCT", "估计 SCT") : '')) + '</p>' : '') +
      '<div class="cat-malla__acciones">' +
        '<button class="btn btn-primario btn--chico" type="button" data-importar="' + esc(m.id) + '">' + L("Importar", "Import", "导入") + '</button>' +
        '<a class="btn btn--chico" href="' + esc(base() + m.archivo) + '" download>' + L("JSON", "JSON", "JSON") + '</a>' +
        '<a class="btn btn--chico" href="' + esc(base() + m.csv) + '" download>CSV</a>' +
        '<a class="btn btn--chico" href="' + esc(base() + m.xlsx) + '" download>Excel</a>' +
      '</div>' +
      '<p class="cat-malla__fallo" data-fallo hidden></p>' +
    '</article>';
  }

  function pintar(opts) {
    var lista = visibles();
    $("#cat-lista").innerHTML = lista.map(function (m) { return tarjeta(opts, m); }).join("");
    $("#cat-lista").setAttribute("aria-busy", "false");
    $("#cat-vacio").hidden = true;
    $("#cat-estado").textContent = lista.length
      ? lista.length + " " + texto(opts, "de", "of", "共") + " " + estado.datos.total + " " +
        texto(opts, "mallas", "plans", "个规划") + " · " + num(lista.reduce(function (n, m) { return n + m.cursos; }, 0)) + " " +
        texto(opts, "cursos", "courses", "门课程")
      : "";
    if (!lista.length) {
      $("#cat-vacio").hidden = false;
      $("#cat-vacio-titulo").textContent = texto(opts, "No hay mallas con esos filtros", "No plans match those filters", "没有符合筛选的规划");
      $("#cat-vacio-texto").textContent = texto(opts, "Prueba con otra universidad, otra carrera o borra la búsqueda.", "Try another university, another degree, or clear the search.", "请尝试其他大学、学位或清除搜索。");
      $("#cat-reintentar").hidden = true;
    }
  }

  function fallo(opts, e) {
    var offline = typeof navigator !== "undefined" && navigator.onLine === false;
    $("#cat-lista").innerHTML = "";
    $("#cat-lista").setAttribute("aria-busy", "false");
    $("#cat-vacio").hidden = false;
    $("#cat-vacio-titulo").textContent = offline
      ? texto(opts, "Sin conexión", "Offline", "离线")
      : texto(opts, "No se pudo cargar el catálogo", "The catalog could not be loaded", "无法加载目录");
    $("#cat-vacio-texto").textContent = offline
      ? texto(opts, "No hay red. Cuando vuelvas a estar en línea, reintenta. Tu malla actual no se toca.", "There is no network. Try again when you are back online. Your current plan is untouched.", "当前无网络。恢复联网后重试。当前规划不会受影响。")
      : texto(opts, "El catálogo no respondió (" + (e && e.message ? e.message : "sin detalle") + "). Revisa tu conexión. Tu malla actual no se toca.", "The catalog did not respond (" + (e && e.message ? e.message : "no detail") + "). Check your connection. Your current plan is untouched.", "目录无响应。请检查网络。当前规划不会受影响。");
    $("#cat-reintentar").hidden = false;
    $("#cat-estado").textContent = texto(opts, "Sin catálogo", "No catalog", "无目录");
  }

  function cargar(opts, forzar) {
    if (estado.cargando) return;
    estado.cargando = true;
    $("#cat-vacio").hidden = true;
    $("#cat-lista").setAttribute("aria-busy", "true");
    $("#cat-estado").textContent = texto(opts, "Cargando catálogo…", "Loading catalog…", "正在加载目录…");
    cargarIndice(forzar)
      .then(function (d) {
        estado.datos = d;
        llenarSelects(opts);
        pintar(opts);
      })
      .catch(function (e) { fallo(opts, e); })
      .then(function () { estado.cargando = false; });
  }

  function adaptar(doc) {
    var cursos = (doc.cursos || []).map(function (c) {
      var sct = c.sct != null ? c.sct : (c.sct_estimado || 0);
      return {
        codigo: String(c.codigo || "").toUpperCase(),
        nombre: String(c.nombre || c.codigo || ""),
        creditos: Number(sct) || 0,
        nivel: Number(c.semestre) || 1,
        semestre: romanos(Number(c.semestre) || 1),
        requisitos: Array.isArray(c.requisitos) ? c.requisitos.slice() : [],
        requisitos_o: Array.isArray(c.requisitos_o) ? c.requisitos_o.map(function (g) { return g.slice(); }) : [],
        tipo: String(c.tipo || ""),
        enMalla: true, cerrado: false, aprobado: false, enCurso: false,
        catalogo: { id: doc.id, codigo: c.codigo, fuente: doc.fuente && doc.fuente.url ? doc.fuente.url : "" }
      };
    });
    return {
      schema: "mimo.malla", version: 1, app: "Mimo",
      datos: {
        carrera: {
          titulo: String(doc.carrera && doc.carrera.nombre || doc.nombre || ""),
          universidad: String(doc.universidad && doc.universidad.nombre || ""),
          pais: String(doc.universidad && doc.universidad.pais || "Chile")
        },
        cursos: cursos,
        calificaciones: {}
      },
      extensiones: {
        catalogo: {
          id: doc.id, nombre: doc.nombre, universidad: doc.universidad && doc.universidad.nombre,
          fuente: doc.fuente && doc.fuente.url, consultado: doc.fuente && doc.fuente.consultado,
          licencia: doc.licencia || "CC-BY-4.0", creditosOficiales: !!(doc.plan && doc.plan.creditosOficiales)
        }
      }
    };
  }

  function importar(opts, id, boton) {
    var m = (estado.datos.mallas || []).filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    var original = boton.textContent;
    boton.disabled = true;
    boton.textContent = texto(opts, "Importando…", "Importing…", "正在导入…");
    var falloEl = boton.closest(".cat-malla__item").querySelector("[data-fallo]");
    if (falloEl) { falloEl.hidden = true; falloEl.textContent = ""; }
    solicitar(base() + m.archivo).then(function (doc) {
      if (!doc || doc.schema !== "mallas-cl/catalogo") throw new Error("malla inválida");
      var mimo = adaptar(doc);
      return Promise.resolve(opts.alImportar(mimo, doc)).then(function (ok) {
        boton.disabled = false;
        boton.textContent = original;
        if (ok !== false) {
          if (window.MimoModal && MimoModal.cerrar) MimoModal.cerrar("guardar");
        } else if (falloEl) {
          falloEl.hidden = false;
          falloEl.textContent = texto(opts, "No se importó: se canceló o falló el respaldo.", "Not imported: cancelled or the backup failed.", "未导入：已取消或备份失败。");
        }
      });
    }).catch(function (e) {
      boton.disabled = false;
      boton.textContent = original;
      if (falloEl) {
        falloEl.hidden = false;
        falloEl.textContent = texto(opts, "No se pudo descargar la malla (" + (e && e.message ? e.message : "sin detalle") + "). Reintenta.", "The plan could not be downloaded (" + (e && e.message ? e.message : "no detail") + "). Try again.", "无法下载规划。请重试。");
      }
    });
  }

  function enlazar(opts) {
    $("#cat-buscar").addEventListener("input", function (e) { estado.q = e.target.value; pintar(opts); });
    $("#cat-uni").addEventListener("change", function (e) {
      estado.universidad = e.target.value;
      llenarSelects(opts);
      pintar(opts);
    });
    $("#cat-carrera").addEventListener("change", function (e) { estado.carrera = e.target.value; pintar(opts); });
    $("#cat-orden").addEventListener("change", function (e) { estado.orden = e.target.value; pintar(opts); });
    $("#cat-reintentar").addEventListener("click", function () { cargar(opts, true); });
    $("#cat-lista").addEventListener("click", function (e) {
      var b = e.target.closest("[data-importar]");
      if (b) importar(opts, b.getAttribute("data-importar"), b);
    });
  }

  function abrir(opts) {
    opts = opts || {};
    opciones = opts;
    if (!opts.L) opts.L = function (a) { return a; };
    if (typeof opts.alImportar !== "function") {
      opts.alImportar = function () { return false; };
    }
    estado.q = "";
    estado.universidad = "";
    estado.carrera = "";
    estado.orden = "universidad";
    window.MimoModal.abrir({
      id: "catalogo-malla",
      titulo: texto(opts, "Catálogo de mallas", "Degree plan catalog", "课程规划目录"),
      sub: texto(opts, "Elige una malla publicada y se importa a Mimo. También puedes descargarla en JSON, CSV o Excel.", "Pick a published plan and import it into Mimo. You can also download it as JSON, CSV or Excel.", "选择已发布的规划并导入 Mimo，也可下载 JSON、CSV 或 Excel。"),
      html: plantilla(opts),
      ancho: "ancho",
      guardar: texto(opts, "Cerrar", "Close", "关闭"),
      cancelar: false,
      onGuardar: function () { return true; },
      despues: function () {
        enlazar(opts);
        cargar(opts, false);
      }
    });
  }

  window.MimoCatalogoMalla = {
    abrir: abrir,
    adaptar: adaptar,
    url: base,
    _estado: estado
  };
})();
