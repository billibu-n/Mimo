/* shell.js — armazón M11/M12: pestañas base + bloques, panel de 4 y estado local.
   Sin motores: los datos son del usuario y viven en localStorage['mimo.shell.v1']. */
(function () {
  "use strict";

  var CLAVE = "mimo.shell.v1";
  var RESET = /[?&]reset=1\b/.test(location.search);
  var arranqueLimpio = false;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function conservar(destino, origen) {
    Object.keys(origen || {}).forEach(function (k) { if (!(k in destino)) destino[k] = origen[k]; });
    return destino;
  }
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  /* Dentro de un campo de texto manda el historial nativo del navegador: Ctrl+Z
     deshace lo escrito, no el estado entero de la app. */
  function enCampoTexto(el) {
    return !!(el && el.closest && el.closest("input, textarea, [contenteditable='true'], [contenteditable=''], [role='textbox']"));
  }

  var I18N = window.MIMO_I18N || {};
  function idioma() { return (estado && estado.prefs && estado.prefs.idioma) || "es"; }
  function t(k) {
    var d = I18N[idioma()] || I18N.es;
    var extra = window.MimoI18n && MimoI18n.extra ? MimoI18n.extra[k] : null;
    return extra || d[k] || I18N.es[k] || k;
  }
  function tf(k, vars) {
    var s = t(k);
    Object.keys(vars || {}).forEach(function (x) { s = s.replace("{" + x + "}", vars[x]); });
    return s;
  }
  function tr(k) { return t(k); }
  function L(es, en, zh) {
    var i = idioma();
    return i === "zh" ? zh : i === "en" ? en : es;
  }
  function localeActual() { return idioma() === "zh" ? "zh-CN" : idioma() === "en" ? "en-US" : "es-CL"; }
  var DIAS_SEMANA = {
    es: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
    en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
  };
  function diasSemana() {
    var d = (DIAS_SEMANA[idioma()] || DIAS_SEMANA.es).slice();
    if ((estado.prefs || {}).inicioSemana !== "domingo") d.push(d.shift());
    return d;
  }
  var TEMAS = [
    ["clasico", "Clásico", "claro"], ["bosque", "Bosque", "claro"], ["sepia", "Sepia", "claro"],
    ["pinky", "Pinky", "claro"], ["arena", "Arena", "claro"], ["menta", "Menta", "claro"],
    ["lavanda", "Lavanda", "claro"], ["cereza", "Cereza", "claro"],
    ["alto-contraste-claro", "Alto contraste claro", "claro"],
    ["deepsea", "DeepSea", "oscuro"], ["medianoche", "Medianoche", "oscuro"], ["negro", "Negro AMOLED", "oscuro"],
    ["vino", "Vino", "oscuro"], ["grafito", "Grafito", "oscuro"], ["indigo", "Índigo", "oscuro"],
    ["cobre", "Cobre", "oscuro"], ["bosque-noche", "Bosque noche", "oscuro"],
    ["alto-contraste", "Alto contraste oscuro", "oscuro"]
  ];
  var FONDOS = ["plano", "degradado", "malla", "aurora"];
  var BLOQUES = {
    tiempo: { nombre: "Tiempo", tipo: "seccion", origen: "nativo", naturaleza: "tiempo", tags: ["cronometro", "pomodoro", "alarmas"], icono: "i-tiempo", codigo: "04", desc: "Cronómetro, temporizador, pomodoro y alarmas." },
    malla: { nombre: "Malla", tipo: "seccion", origen: "nativo", naturaleza: "academico", tags: ["cursos", "prerrequisitos"], icono: "i-malla", codigo: "05", desc: "Cursos, niveles y prerrequisitos." },
    calificaciones: { nombre: "Calificaciones", tipo: "seccion", origen: "nativo", naturaleza: "academico", tags: ["notas", "examen"], icono: "i-libro", codigo: "06", desc: "Categorías, examen y eximición." },
    estudio: { nombre: "Estudio", tipo: "seccion", origen: "nativo", naturaleza: "academico", tags: ["horas", "metas"], icono: "i-estudio", codigo: "07", desc: "Horas por ramo y metas." },
    academics: { nombre: "Academics", tipo: "pack", origen: "kit", naturaleza: "kit", tags: ["kit", "malla", "calificaciones", "estudio"], icono: "i-libro", desc: "Kit: Malla, Calificaciones y Estudio.", instala: ["malla", "calificaciones", "estudio"] }
  };
  var DETALLES = {
    tiempo: { resumen: ["Cronómetro, temporizador, pomodoro y alarmas.", "Stopwatch, timer, pomodoro and alarms.", "秒表、计时器、番茄钟和闹钟。"],
      queHace: [["Cuenta el tiempo y registra sesiones.", "Counts time and logs sessions.", "计时并记录会话。"], ["Vínculo opcional con tareas y ramos.", "Optional link to tasks and courses.", "可选关联任务和课程。"], ["Alarmas con aviso nativo.", "Alarms with native notifications.", "带原生通知的闹钟。"]],
      datos: ["sesiones", "alarmas", "tiempoModo"], notas: ["Quitar Tiempo no borra las sesiones.", "Removing Time does not delete sessions.", "移除时间不会删除会话。"] },
    malla: { resumen: ["La carrera por niveles, con prerrequisitos y créditos.", "Your degree by level, with prerequisites and credits.", "按层级排列的课程规划，含先修和学分。"],
      queHace: [["Cursos y columnas por nivel.", "Courses and columns by level.", "课程和按层级分列。"], ["Prerrequisitos y desbloqueo.", "Prerequisites and unlocking.", "先修要求和解锁。"], ["Cierre de curso con o sin notas.", "Close a course with or without grades.", "有成绩或无成绩关闭课程。"]],
      datos: ["cursos", "carrera"], notas: ["Malla no es dueña de las calificaciones.", "The plan does not own grades.", "规划不拥有成绩。"] },
    calificaciones: { resumen: ["Categorías, componentes, examen y eximición.", "Categories, components, exam and exemption.", "分类、评分项、考试和免考。"],
      queHace: [["Calcula presentación y final.", "Calculates presentation and final grade.", "计算平时成绩和最终成绩。"], ["Cierra y reabre cursos.", "Closes and reopens courses.", "关闭和重新打开课程。"], ["Crea un curso aunque falte Malla.", "Creates a course even without the plan.", "即使没有规划也能创建课程。"]],
      datos: ["califs", "cursos"], notas: ["Sus componentes con fecha se derivan en el calendario.", "Dated components are derived in the calendar.", "带日期的评分项在日历中派生。"] },
    estudio: { resumen: ["Horas por ramo, meta semanal y avance.", "Hours per course, weekly goal and progress.", "按课程小时、每周目标和进度。"],
      queHace: [["Gráfico por semanas del periodo.", "Chart by term weeks.", "按学期周次绘图。"], ["Sesiones manuales.", "Manual sessions.", "手动会话。"], ["Metas por ramo y por semana.", "Goals per course and week.", "按课程和按周的目标。"]],
      datos: ["sesiones", "estudio"], notas: ["Estudio no es dueño de las sesiones: las comparte con Tiempo.", "Study does not own sessions: it shares them with Time.", "学习不拥有会话：与时间共享。"] },
    academics: { resumen: ["Kit: Malla, Calificaciones y Estudio.", "Kit: plan, grades and study.", "套件：规划、成绩和学习。"],
      queHace: [["Instala los tres bloques académicos.", "Installs the three academic blocks.", "安装三个学术模块。"], ["Se puede quitar sin borrar datos.", "Can be removed without deleting data.", "可移除而不删除数据。"]],
      datos: ["cursos", "califs", "sesiones"], notas: ["No incluye evaluaciones: se eliminó en R60.", "It does not include assessments: removed in R60.", "不包含评估：R60 已移除。"] }
  };

  var BASE = ["calendario", "tareas", "notas", "ajustes"];
  var BASE_META = {
    calendario: { origen: "nativo", naturaleza: "base", tags: ["eventos", "periodos"] },
    tareas: { origen: "nativo", naturaleza: "base", tags: ["tareas", "proyectos"] },
    notas: { origen: "nativo", naturaleza: "base", tags: ["notas", "etiquetas"] },
    ajustes: { origen: "nativo", naturaleza: "base", tags: ["ajustes", "temas"] }
  };
  var TAGS = {
    eventos: ["eventos", "events", "事件"], periodos: ["periodos", "terms", "学期"],
    tareas: ["tareas", "tasks", "任务"], proyectos: ["proyectos", "projects", "项目"],
    notas: ["notas", "notes", "笔记"], etiquetas: ["etiquetas", "tags", "标签"],
    ajustes: ["ajustes", "settings", "设置"], temas: ["temas", "themes", "主题"],
    cronometro: ["cronómetro", "stopwatch", "秒表"], pomodoro: ["pomodoro", "pomodoro", "番茄钟"],
    alarmas: ["alarmas", "alarms", "闹钟"], cursos: ["cursos", "courses", "课程"],
    prerrequisitos: ["prerrequisitos", "prerequisites", "先修"], examen: ["examen", "exam", "考试"],
    horas: ["horas", "hours", "小时"], metas: ["metas", "goals", "目标"],
    calendario: ["calendario", "calendar", "日历"],
    kit: ["kit", "kit", "套件"],
    registros: ["registros", "logs", "记录"], graficos: ["gráficos", "charts", "图表"],
    progreso: ["progreso", "progress", "进度"]
  };
  var NATURALEZAS = {
    base: ["Base", "Base", "基础"], tiempo: ["Tiempo", "Time", "时间"],
    academico: ["Académico", "Academic", "学术"], aporte: ["Aportes", "Contributions", "贡献"],
    personal: ["Personal", "Personal", "个人"], kit: ["Kit", "Kit", "套件"]
  };
  var ORIGENES = {
    nativo: ["Nativos", "Native", "原生"], kit: ["Kits", "Kits", "套件"],
    plugin: ["Plugins", "Plugins", "插件"]
  };
  var ORDEN = ["tiempo", "malla", "calificaciones", "estudio"];
  var HIJOS = (window.MimoTiempoHijos || []).map(function (h) { return [h.id, h.nombre[0]]; });

  /* Fase 1: los bloques se declaran en el registro. Por ahora los manifiestos
     envuelven las funciones existentes; el HTML y el estado siguen igual. */
  function registrarManifiestos() {
    if (!window.MimoRegistro) return;
    [
      { id: "calendario", nombre: "Calendario", tipo: "seccion", fija: true, orden: 10,
        origen: "nativo", naturaleza: "base", icono: "i-cal", codigo: "01", tags: ["eventos", "periodos"],
        detalle: { resumen: ["Todo lo que tiene fecha, en un solo sitio.", "Everything with a date, in one place.", "所有有日期的事，都在一处。"],
          queHace: [["Vista de mes, semana y agenda.", "Month, week and agenda views.", "月、周和议程视图。"], ["Eventos con contexto y periodos.", "Events with context and terms.", "带情境和学期的事件。"], ["Fuente de componentes de Calificaciones.", "Source for graded components.", "成绩评分项的来源。"]],
          datos: ["eventos", "periodos"], notas: ["Quitar Calificaciones no borra los eventos base.", "Removing Grades does not delete base events.", "移除成绩不会删除基础事件。"] },
        vista: window.MimoBloqueCalendarioVista, css: "calendario.css",
        pintar: pintarCalendario },
      { id: "tareas", nombre: "Tareas", tipo: "seccion", fija: true, orden: 20,
        origen: "nativo", naturaleza: "base", icono: "i-tareas", codigo: "02", tags: ["tareas", "proyectos"],
        detalle: { resumen: ["Proyectos y tareas; el progreso se calcula solo.", "Projects and tasks; progress is derived.", "项目和任务；进度自动计算。"],
          queHace: [["Hoy, árbol y tablero.", "Today, tree and board.", "今天、树状和看板。"], ["Proyectos con subtareas.", "Projects with subtasks.", "带子任务的项目。"], ["Fecha opcional, descripción Markdown y repetición.", "Optional date, Markdown description and repeat.", "日期可选、Markdown 描述和重复。"]],
          datos: ["tareas"], notas: ["Los datos de Tareas no se borran al quitar otros bloques.", "Task data is not deleted when other blocks are removed.", "移除其他模块不会删除任务数据。"] },
        vista: window.MimoBloqueTareasVista, css: "tareas.css",
        pintar: pintarTareas },
      { id: "notas", nombre: "Notas", tipo: "seccion", fija: true, orden: 30,
        origen: "nativo", naturaleza: "base", icono: "i-notas", codigo: "03", tags: ["notas", "etiquetas"],
        detalle: { resumen: ["Texto libre con Markdown, etiquetas y enlaces.", "Free text with Markdown, tags and links.", "带 Markdown、标签和链接的自由文本。"],
          queHace: [["Editor con vista previa.", "Editor with preview.", "带预览的编辑器。"], ["Markdown, tablas y fórmulas.", "Markdown, tables and formulas.", "Markdown、表格和公式。"], ["Enlaces a tareas y eventos.", "Links to tasks and events.", "链接到任务和事件。"], ["Búsqueda por etiqueta.", "Search by tag.", "按标签搜索。"]],
          datos: ["notas"], notas: ["Quitar Notas no está permitido: es base fija.", "Notes cannot be removed: it is fixed base.", "笔记不能移除：它是固定基础。"] },
        vista: window.MimoBloqueNotasVista, css: "notas.css",
        montar: window.MimoBloqueNotas && MimoBloqueNotas.montar,
        desmontar: window.MimoBloqueNotas && MimoBloqueNotas.desmontar,
        pintar: window.MimoBloqueNotas && MimoBloqueNotas.pintar },
      { id: "ajustes", nombre: "Ajustes", tipo: "seccion", fija: true, orden: 999,
        origen: "nativo", naturaleza: "base", icono: "i-ajustes", codigo: "08", tags: ["ajustes", "temas"],
        detalle: { resumen: ["Apariencia, idioma, datos y extensiones.", "Appearance, language, data and extensions.", "外观、语言、数据和扩展。"],
          queHace: [["Temas claros y oscuros.", "Light and dark themes.", "浅色和深色主题。"], ["Idioma y navegación.", "Language and navigation.", "语言和导航。"], ["Respaldo, sync y catálogo.", "Backup, sync and catalog.", "备份、同步和目录。"]],
          datos: ["prefs", "tema"], notas: ["Ajustes vive en el shell; no es un bloque instalable.", "Settings lives in the shell; it is not installable.", "设置位于外壳；不是可安装模块。"] },
        pintar: pintarAjustes }
    ].forEach(function (m) {
      try { MimoRegistro.registrar(m); } catch (e) { if (window.console) console.error(e); }
    });
    var pintores = {
      tiempo: pintarTiempo, malla: pintarMalla,
      calificaciones: pintarCalificaciones, estudio: pintarEstudio
    };
    Object.keys(BLOQUES).forEach(function (id, i) {
      var b = BLOQUES[id];
      try {
        MimoRegistro.registrar({
          id: id, nombre: b.nombre, tipo: b.tipo, origen: b.origen,
          naturaleza: b.naturaleza, tags: b.tags, icono: b.icono, codigo: b.codigo, desc: b.desc,
          fija: false, oculto: false, orden: 40 + i * 10,
          instala: b.instala || [], pintar: pintores[id] || null, detalle: DETALLES[id] || null,
          vista: window["MimoBloque" + id.charAt(0).toUpperCase() + id.slice(1) + "Vista"] || "",
          css: id + ".css",
          montar: window["MimoBloque" + id.charAt(0).toUpperCase() + id.slice(1)] && window["MimoBloque" + id.charAt(0).toUpperCase() + id.slice(1)].montar,
          desmontar: window["MimoBloque" + id.charAt(0).toUpperCase() + id.slice(1)] && window["MimoBloque" + id.charAt(0).toUpperCase() + id.slice(1)].desmontar
        });
      } catch (e) { if (window.console) console.error(e); }
    });
    HIJOS.forEach(function (h, i) {
      try {
        MimoRegistro.registrar({
          id: h[0], nombre: h[1], tipo: "hijo", padre: "tiempo", fija: false,
          oculto: true, orden: 41 + i, origen: "nativo", naturaleza: "tiempo",
          icono: "i-tiempo", tags: []
        });
      } catch (e) { if (window.console) console.error(e); }
    });
    try {
      MimoRegistro.registrar({
        id: "progreso", nombre: "Progreso", tipo: "seccion", fija: false, orden: 80,
        origen: "nativo", naturaleza: "personal", icono: "i-progreso", codigo: "09",
        tags: ["metas", "registros", "graficos"],
        desc: "Metas, registros y gráficos.",
        detalle: {
          resumen: ["Metas y registros; el progreso se calcula solo.", "Goals and entries; progress is derived.", "目标和记录；进度自动计算。"],
          queHace: [
            ["Metas diarias, semanales, mensuales, anuales o únicas.", "Daily, weekly, monthly, yearly or one-off goals.", "每日、每周、每月、每年或一次性目标。"],
            ["Registros con fecha, nota y deshacer.", "Entries with date, note and undo.", "带日期、备注和撤销的记录。"],
            ["Gráficos de barras y línea, rachas y cumplimiento.", "Bar and line charts, streaks and completion.", "柱状图、折线图、连续和完成率。"],
            ["Fuente opcional de sesiones de Estudio y vínculo con Tareas.", "Optional Study session source and task links.", "可选的学习时段来源和任务关联。"]
          ],
          datos: ["progreso"],
          notas: ["Quitar el bloque no borra las metas ni los registros.", "Removing the block does not delete goals or entries.", "移除模块不会删除目标或记录。"]
        },
        vista: window.MimoBloqueProgresoVista, css: "progreso.css",
        montar: window.MimoBloqueProgreso && MimoBloqueProgreso.montar,
        desmontar: window.MimoBloqueProgreso && MimoBloqueProgreso.desmontar,
        pintar: window.MimoBloqueProgreso && MimoBloqueProgreso.pintar,
        panel: window.MimoBloqueProgreso && MimoBloqueProgreso.panel
      });
    } catch (e) { if (window.console) console.error(e); }
    var fallas = MimoRegistro.validar();
    if (fallas.length && window.console) console.warn("MimoRegistro:", fallas);
    // El registro es la fuente de estructura; BLOQUES/BASE/ORDEN quedan como
    // vistas compatibles para el código que todavía los consulta.
    var nuevo = {};
    MimoRegistro.todos().forEach(function (b) {
      if (b.tipo === "seccion" && b.fija) return;
      nuevo[b.id] = {
        nombre: b.nombre, tipo: b.tipo, origen: b.origen, naturaleza: b.naturaleza,
        tags: b.tags, icono: b.icono, codigo: b.codigo, desc: b.desc, instala: b.instala, oculto: b.oculto
      };
    });
    BLOQUES = nuevo;
    BASE = MimoRegistro.base().map(function (b) { return b.id; });
    BASE_META = {};
    MimoRegistro.base().forEach(function (b) {
      BASE_META[b.id] = { origen: b.origen, naturaleza: b.naturaleza, tags: b.tags };
    });
    ORDEN = MimoRegistro.opcionales().map(function (b) { return b.id; });
  }
  registrarManifiestos();

  /* El motor de tipografía no descarga fuentes: ofrece familias del equipo y una
     caja libre. Cada pila termina en una familia genérica para que una fuente
     ausente no deje la app sin letra. */
  var FUENTES = {
    clasica: "var(--fuente-clasica)",
    sistema: "var(--fuente-sistema)",
    mono: "var(--fuente-mono)",
    cantarell: "Cantarell,var(--fuente-clasica)",
    adwaita: '"Adwaita Sans",var(--fuente-clasica)',
    liberation: '"Liberation Sans",Arial,var(--fuente-clasica)',
    nimbus: '"Nimbus Sans",Helvetica,Arial,var(--fuente-clasica)',
    carlito: "Carlito,Calibri,var(--fuente-clasica)",
    caladea: "Caladea,Cambria,serif",
    "liberation-serif": '"Liberation Serif","Times New Roman",serif',
    "latin-modern": '"Latin Modern Roman",serif',
    montserrat: "Montserrat,var(--fuente-clasica)",
    "noto-mono": '"Noto Sans Mono",ui-monospace,monospace',
    personalizada: null
  };
  var NOMBRES_FUENTE = {
    cantarell: "Cantarell", adwaita: "Adwaita Sans", liberation: "Liberation Sans",
    nimbus: "Nimbus Sans", carlito: "Carlito", caladea: "Caladea",
    "liberation-serif": "Liberation Serif", "latin-modern": "Latin Modern Roman",
    montserrat: "Montserrat", "noto-mono": "Noto Sans Mono"
  };
  function normalizarFuente(v) {
    v = String(v || "");
    return Object.prototype.hasOwnProperty.call(FUENTES, v) ? v : "clasica";
  }
  function limpiarNombreFuente(t) {
    /* Un nombre de fuente es una lista de familias, no CSS: se descartan llaves,
       puntos y coma, parentesis y comillas angulares para que no pueda cerrar la
       declaracion ni colar una url(). Las comas y las comillas simples/dobles se
       conservan porque son parte legitima del nombre. */
    t = String(t || "").replace(/[;{}<>\\]/g, " ").replace(/\burl\s*\(/gi, " ").replace(/\bvar\s*\(/gi, " ");
    t = t.replace(/[^a-zA-Z0-9\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc\u00f1\u00c1\u00c9\u00cd\u00d3\u00da\u00dc\u00d1\s,'"_-]/g, " ");
    return t.replace(/\s+/g, " ").trim().slice(0, 120);
  }
  var ANCHO_PANEL_DEFECTO = 320, ANCHO_PANEL_MIN = 240, ANCHO_PANEL_MAX = 560;
  function anchoPanelValido(v) {
    var n = parseFloat(v);
    if (!isFinite(n)) n = ANCHO_PANEL_DEFECTO;
    return Math.round(Math.min(ANCHO_PANEL_MAX, Math.max(ANCHO_PANEL_MIN, n)));
  }
  function porDefecto() {
    return {
      tema: "clasico", instalados: [], kits: {}, panel: {}, tareas: [], notas: [], eventos: [], eventoTipos: [], cursos: [], califs: {}, calRamosOcultos: [],
      carrera: { titulo: "", universidad: "", pais: "" },
      periodos: [], periodoActivo: null, sesiones: [], tiempoVinculo: "", tiempoRamo: "", tiempoSemana: "", tiempoDia: "",
      tiempoModo: "crono", tempMin: 25, pomo: { trabajo: 25, corto: 5, largo: 15, cada: 4, fase: "trabajo", trabajos: 0 },
      alarmas: [], estudio: { metaSemanal: 10, metasRamo: {}, metasSemana: {} }, splitSeccion: "tareas",
      prefs: { inicioSemana: "lunes", hora: "24", panelAncho: "320", navPos: "arriba", idioma: "es", escala: "100", notificaciones: true, navPlegada: false, navOculta: false,
        temaClaro: "clasico", temaOscuro: "deepsea", fuente: "clasica", fuenteNombre: "", ordenTabs: [], catalogoOrigen: "todos", catalogoTag: "",
        apariencia: { fondo: "plano", simple: false } },
      plegables: {}, mallaOriginal: null,
      progreso: { v: 1, categorias: [], metas: [], registros: [] },
      iconos: { v: 1, activo: "nativo", packs: [] },
      notaSel: null, tareaSel: null, eventoSel: null, ramoSel: null, califSel: null, tiempoHijos: HIJOS.map(function (x) { return x[0]; })
    };
  }
  function leer() {
    var d = porDefecto();
    if (RESET) { try { localStorage.removeItem(CLAVE); } catch (e) {} arranqueLimpio = true; if (window.MimoProgreso) MimoProgreso.normalizarEstado(d); return d; }
    try {
      var bruto = localStorage.getItem(CLAVE);
      if (bruto) {
        var x = JSON.parse(bruto);
        if (x && typeof x === "object") {
          Object.keys(d).forEach(function (k) { if (x[k] !== undefined) d[k] = x[k]; });
          if (!Array.isArray(d.instalados)) d.instalados = [];
          // `evaluaciones` se retiró del producto y del kit: se desvincula de estados viejos.
          d.instalados = d.instalados.filter(function (x) { return x !== "evaluaciones"; });
          if (!Array.isArray(d.tareas)) d.tareas = [];
          if (!Array.isArray(d.notas)) d.notas = [];
          if (!Array.isArray(d.eventoTipos)) d.eventoTipos = [];
          if (!Array.isArray(d.cursos)) d.cursos = [];
          if (!d.califs || typeof d.califs !== "object") d.califs = {};
          if (!d.carrera || typeof d.carrera !== "object") d.carrera = { titulo: "", universidad: "", pais: "" };
          ["titulo", "universidad", "pais"].forEach(function (k) { if (typeof d.carrera[k] !== "string") d.carrera[k] = ""; });
          if (d.mallaOriginal && (typeof d.mallaOriginal !== "object" || !Array.isArray(d.mallaOriginal.cursos))) d.mallaOriginal = null;
          if (!d.pomo || typeof d.pomo !== "object") d.pomo = { trabajo: 25, corto: 5, largo: 15, cada: 4, fase: "trabajo", trabajos: 0 };
          if (!Array.isArray(d.alarmas)) d.alarmas = [];
          if (!d.estudio || typeof d.estudio !== "object") d.estudio = { metaSemanal: 10, metasRamo: {}, metasSemana: {} };
          if (!d.estudio.metasRamo || typeof d.estudio.metasRamo !== "object") d.estudio.metasRamo = {};
          if (!d.estudio.metasSemana || typeof d.estudio.metasSemana !== "object") d.estudio.metasSemana = {};
          if (!d.prefs || typeof d.prefs !== "object") d.prefs = {};
          if (!Array.isArray(d.calRamosOcultos)) d.calRamosOcultos = [];
          d.prefs.panelAncho = String(anchoPanelValido(d.prefs.panelAncho));
          delete d.prefs.panelAbierto;
          if (!d.prefs.apariencia || typeof d.prefs.apariencia !== "object") d.prefs.apariencia = { fondo: "plano", simple: false };
          if (FONDOS.indexOf(d.prefs.apariencia.fondo) < 0) d.prefs.apariencia.fondo = "plano";
          d.prefs.apariencia.simple = !!d.prefs.apariencia.simple;
          if (!d.prefs.temaClaro) d.prefs.temaClaro = "clasico";
          if (!d.prefs.temaOscuro) d.prefs.temaOscuro = "deepsea";
          d.prefs.fuente = normalizarFuente(d.prefs.fuente);
          if (typeof d.prefs.fuenteNombre !== "string") d.prefs.fuenteNombre = "";
          else d.prefs.fuenteNombre = limpiarNombreFuente(d.prefs.fuenteNombre);
          if (!Array.isArray(d.tiempoHijos)) d.tiempoHijos = HIJOS.map(function (y) { return y[0]; });
          if (!d.kits || typeof d.kits !== "object") d.kits = {};
          Object.keys(d.kits).forEach(function (k) {
            if (!Array.isArray(d.kits[k])) { delete d.kits[k]; return; }
            d.kits[k] = d.kits[k].filter(function (x) { return x !== "evaluaciones"; });
          });
          delete d.kits.evaluaciones;
          if (!d.panel || typeof d.panel !== "object") d.panel = {};
          if (!d.progreso || typeof d.progreso !== "object") d.progreso = { v: 1, metas: [], registros: [] };
          if (!d.iconos || typeof d.iconos !== "object" || Array.isArray(d.iconos)) d.iconos = { v: 1, activo: "nativo", packs: [] };
          if (!Array.isArray(d.iconos.packs)) d.iconos.packs = [];
          if (window.MimoProgreso) MimoProgreso.normalizarEstado(d);
        }
      } else {
        arranqueLimpio = true;
      }
    } catch (e) { arranqueLimpio = true; }
    if (window.MimoProgreso) MimoProgreso.normalizarEstado(d);
    return d;
  }
  var estado = leer();
  textoGuardado = JSON.stringify(estado);
  var pantalla = "calendario";
  var vistaTareas = ["tablero", "hoy", "arbol"].indexOf(estado.vistaTareas) >= 0 ? estado.vistaTareas : "tablero";
  var filtroTareas = ["todas", "pendientes", "hoy", "ramos", "personal"].indexOf(estado.filtroTareas) >= 0 ? estado.filtroTareas : "todas";
  var vistaCalendario = ["mes", "anio", "semestre", "semana"].indexOf(estado.vistaCalendario) >= 0 ? estado.vistaCalendario : "mes";
  var calCursor = new Date();
  var formEventoId = null;
  var formPeriodoId = null;
  var mapaPeriodo = null;
  var tiempoSeg = 0, tiempoInt = null, tempSeg = 0, tempInicial = 0, pomoSeg = 0, pomoInicial = 0;
  /* El reloj no cuenta ticks: mide con la hora del equipo. Así un tick que llega
     tarde (pestaña dormida, repintado pesado) no regala ni roba segundos, y
     pausar/reanudar no reinicia la cuenta. `relojBase` es lo ya transcurrido en
     la fase actual; `relojInicio` el instante en que se reanudó. */
  var relojInicio = 0, relojBase = 0;
  var splitOn = false;
  var tabArrastrada = null;
  var splitNavHasta = 0;
  var catalogoBusqueda = "";
  var HISTORIAL_MAX = 60, historial = [], historialPos = -1, historialTimer = null, historialSilencio = false;
  var falloGuardado = false, copiaNativa = null;
  var ultimoGuardado = 0, textoGuardado = "";
  var fuenteTimer = null;

  function mostrarBannerAlmacen(texto, restaurar) {
    var b = $("#banner-almacen"), t = $("#banner-almacen-texto"), r = $("#banner-almacen-restaurar");
    if (!b || !t) return;
    t.textContent = texto;
    b.hidden = false;
    if (r) r.hidden = !restaurar;
  }
  function cerrarBannerAlmacen() {
    var b = $("#banner-almacen"); if (b) b.hidden = true;
  }
  function guardar() {
    var texto = JSON.stringify(estado);
    if (texto !== textoGuardado) { textoGuardado = texto; ultimoGuardado = Date.now(); pintarPie(); }
    var ok = true;
    try { localStorage.setItem(CLAVE, texto); } catch (e) {
      ok = false;
      falloGuardado = true;
      mostrarBannerAlmacen(L("No se pudo guardar en este equipo: el almacenamiento está lleno. Exporta un respaldo ahora.", "Could not save on this device: storage is full. Export a backup now.", "无法保存到此设备：存储已满。请立即导出备份。"), !!copiaNativa);
    }
    if (ok && falloGuardado) {
      falloGuardado = false;
      cerrarBannerAlmacen();
    }
    if (window.MimoAlmacen) {
      try { MimoAlmacen.guardar(texto); } catch (e) {}
    }
    if (!historialSilencio && historial.length) programarHistorial(texto);
    if (window.MimoSync && window.MimoSync.alCambiar) {
      try { window.MimoSync.alCambiar(); } catch (e) {}
    }
  }
  function programarHistorial(texto) {
    clearTimeout(historialTimer);
    historialTimer = setTimeout(function () {
      historialTimer = null;
      apuntarHistorial(texto);
    }, 500);
  }
  function apuntarHistorial(texto) {
    if (!texto) return;
    if (historialPos >= 0 && historial[historialPos] === texto) return;
    if (historialPos < historial.length - 1) historial = historial.slice(0, historialPos + 1);
    historial.push(texto);
    if (historial.length > HISTORIAL_MAX) historial.shift();
    historialPos = historial.length - 1;
    pintarHistorial();
  }
  function flushHistorial() {
    if (!historialTimer) return;
    clearTimeout(historialTimer);
    historialTimer = null;
    apuntarHistorial(JSON.stringify(estado));
  }
  function pintarHistorial() {
    var cuenta = $("#hist-cuenta");
    if (!cuenta) return;
    cuenta.textContent = historial.length
      ? L("Paso " + (historialPos + 1) + " de " + historial.length, "Step " + (historialPos + 1) + " of " + historial.length, "第 " + (historialPos + 1) + " / " + historial.length + " 步")
      : L("Sin pasos todavía.", "No steps yet.", "还没有步骤。");
    var d = $("#hist-deshacer"), r = $("#hist-rehacer");
    if (d) d.disabled = historialPos <= 0;
    if (r) r.disabled = historialPos >= historial.length - 1;
  }
  function restaurarHistorial(texto) {
    var nuevo;
    try { nuevo = JSON.parse(texto); } catch (e) { return; }
    historialSilencio = true;
    try { reemplazarEstado(nuevo); } finally { historialSilencio = false; }
    pintarHistorial();
  }
  function deshacer() {
    flushHistorial();
    if (historialPos <= 0) { aviso(L("No hay nada que deshacer.", "Nothing to undo.", "没有可撤销的步骤。")); return; }
    historialPos--;
    restaurarHistorial(historial[historialPos]);
    aviso(L("Deshecho: último cambio de la app.", "Undone: last app change.", "已撤销：应用的上一步。"));
  }
  function rehacer() {
    flushHistorial();
    if (historialPos >= historial.length - 1) { aviso(L("No hay nada que rehacer.", "Nothing to redo.", "没有可重做的步骤。")); return; }
    historialPos++;
    restaurarHistorial(historial[historialPos]);
    aviso(L("Rehecho: último cambio de la app.", "Redone: last app change.", "已重做：应用的上一步。"));
  }
  function guardarAhora() {
    guardar();
    flushHistorial();
    if (falloGuardado) {
      aviso(L("No se pudo guardar en este equipo. Exporta un respaldo.", "Could not save on this device. Export a backup.", "无法保存到此设备。请导出备份。"));
      return;
    }
    var sync = window.MimoSync, st = sync && sync.estado ? sync.estado() : null;
    if (st && st.meta && st.meta.provider) {
      try { sync.sincronizar(); } catch (e) {}
      aviso(L("Guardado. Sincronizando…", "Saved. Syncing…", "已保存。正在同步…"));
    } else {
      aviso(L("Guardado en este equipo.", "Saved on this device.", "已保存到本设备。"));
    }
  }
  function refrescarVista() {
    aplicarTema(estado.tema || "clasico", true);
    aplicarPrefs(); aplicarIdioma(); pintarTabs(); pintarCalendario(); pintarTareas(); pintarNotas();
    pintarMalla(); pintarCalificaciones(); pintarEstudio(); pintarTiempo(); pintarPeriodo(); pintarSplit(); pintarPanel(); pintarAjustes();
    aviso(L("Vista refrescada.", "View refreshed.", "视图已刷新。"));
  }
  function abrirHistorial() {
    $("#modal-historial").classList.add("on");
    pintarHistorial();
  }
  function cerrarHistorial() { $("#modal-historial").classList.remove("on"); }
  function aviso(texto, deshacer) {
    var t = $("#toast"); t.innerHTML = "";
    var span = document.createElement("span"); span.textContent = texto; t.appendChild(span);
    if (typeof deshacer === "function") {
      var b = document.createElement("button");
      b.type = "button"; b.className = "toast__accion"; b.textContent = L("Deshacer", "Undo", "撤销");
      b.addEventListener("click", function () {
        t.classList.remove("on"); clearTimeout(t._t);
        deshacer();
      });
      t.appendChild(b);
    }
    t.classList.add("on");
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove("on"); }, typeof deshacer === "function" ? 6500 : 2600);
  }
  /* ---- señal del pie: cuándo se guardó y cuándo se sincronizó ----
     El pie responde a la pregunta que la app no contestaba: ¿esto está guardado?
     ¿está en la nube? ¿de cuándo? Un punto de color y una hora corta; el detalle,
     en el título del botón. Clic: abre Ajustes en la tarjeta de sincronización. */
  function horaCorta(ms) {
    var d = new Date(ms);
    if (!isFinite(d.getTime())) return "";
    return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function fechaHora(ms) {
    try {
      var i = window.MimoI18n ? MimoI18n.idioma() : "es";
      var loc = i === "zh" ? "zh-CN" : i === "en" ? "en-US" : "es-CL";
      return new Date(ms).toLocaleString(loc, { dateStyle: "short", timeStyle: "short" });
    } catch (e) { return new Date(ms).toLocaleString(); }
  }
  function nombreDestino(meta) {
    if (!meta || !meta.provider) return L("Local", "Local", "本地");
    if (meta.provider === "webdav") return L("Nube", "Cloud", "云端");
    if (meta.provider === "carpeta") return L("Carpeta", "Folder", "文件夹");
    return L("Archivo", "File", "文件");
  }
  function pintarPie() {
    var b = $("#pie-sync"); if (!b) return;
    var punto = b.querySelector(".footer__punto");
    var salida = $("#pie-sync-texto");
    var sync = window.MimoSync, st = sync && sync.estado ? sync.estado() : null;
    var meta = st ? st.meta : null;
    var hayDestino = !!(meta && meta.provider);
    var pendiente = !!(st && (st.cola.pendiente || st.cambios));
    var texto, clase = "gris";
    if (!st) {
      texto = L("Local", "Local", "本地") + (ultimoGuardado ? " · " + horaCorta(ultimoGuardado) : "");
    } else if (st.sincronizando) {
      texto = L("Sincronizando…", "Syncing…", "同步中…"); clase = "girando";
    } else if (st.conflicto) {
      texto = L("Conflicto", "Conflict", "冲突"); clase = "err";
    } else if (hayDestino && !st.online) {
      texto = L("Sin conexión", "Offline", "离线") + (ultimoGuardado ? " · " + horaCorta(ultimoGuardado) : ""); clase = "warn";
    } else if (hayDestino && pendiente) {
      texto = L("Sin subir", "Not uploaded", "未上传") + (ultimoGuardado ? " · " + horaCorta(ultimoGuardado) : ""); clase = "warn";
    } else if (hayDestino && meta.lastSyncAt) {
      texto = nombreDestino(meta) + " · " + horaCorta(new Date(meta.lastSyncAt).getTime()); clase = "ok";
    } else if (hayDestino) {
      texto = L("Por sincronizar", "Not synced yet", "尚未同步"); clase = "warn";
    } else {
      texto = L("Local", "Local", "本地") + (ultimoGuardado ? " · " + horaCorta(ultimoGuardado) : "");
    }
    if (salida) salida.textContent = texto;
    if (punto) punto.className = "footer__punto footer__punto--" + clase;
    var detalle = [
      L("Último cambio guardado: ", "Last change saved: ", "上次更改已保存：") + (ultimoGuardado ? fechaHora(ultimoGuardado) : L("sin cambios", "no changes", "没有更改")),
      L("Última sincronización: ", "Last sync: ", "上次同步：") + (meta && meta.lastSyncAt ? fechaHora(new Date(meta.lastSyncAt).getTime()) : L("nunca", "never", "从未")),
      L("Destino: ", "Destination: ", "目标：") + nombreDestino(meta)
    ];
    if (pendiente) detalle.push(L("Hay cambios pendientes de subir.", "There are changes pending upload.", "有更改等待上传。"));
    if (st && st.cola && st.cola.ultimoError) detalle.push(L("Último error: ", "Last error: ", "上次错误：") + st.cola.ultimoError);
    b.title = detalle.join("\n");
    b.setAttribute("aria-label", texto + ". " + detalle[0] + ". " + detalle[1] + ".");
    var bs = $("#btn-sync");
    if (bs) {
      bs.className = "icono-btn sync sync--" + clase;
      bs.setAttribute("data-estado", texto);
      bs.title = detalle.join("\n");
      bs.setAttribute("aria-label", texto + ". " + detalle[0] + ". " + detalle[1] + ".");
    }
  }
  function abrirEnSync() {
    /* La configuración vive en una ventana con paneles: no hace falta ir a Ajustes
       para pegar el enlace ni para el respaldo manual. */
    if (window.MimoSync && typeof MimoSync.abrir === "function") { MimoSync.abrir(); return; }
    try { ir("ajustes"); } catch (e) {}
    var c = $("#sync-card");
    if (c && c.scrollIntoView) c.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function resumenEstado(s) {
    s = s || estado;
    return {
      tareas: (s.tareas || []).length,
      notas: (s.notas || []).length,
      eventos: (s.eventos || []).length,
      ramos: (s.cursos || []).length,
      sesiones: (s.sesiones || []).length,
      periodos: (s.periodos || []).length
    };
  }
  function estadoTieneDatos(s) {
    var r = resumenEstado(s);
    return !!(r.tareas || r.notas || r.eventos || r.ramos || r.sesiones || r.periodos);
  }
  function reemplazarEstado(nuevo) {
    nuevo = nuevo && typeof nuevo === "object" ? nuevo : {};
    estado = Object.assign(porDefecto(), nuevo);
    estado.prefs = Object.assign(porDefecto().prefs, nuevo.prefs || {});
    estado.estudio = Object.assign({ metaSemanal: 10, metasRamo: {}, metasSemana: {} }, nuevo.estudio || {});
    normalizarEventos(); normalizarTareas(); normalizarNotas(); normalizarCursos(); normalizarCalifs(); normalizarEstudio();
    if (!estado.iconos || typeof estado.iconos !== "object" || Array.isArray(estado.iconos)) estado.iconos = { v: 1, activo: "nativo", packs: [] };
    if (!Array.isArray(estado.iconos.packs)) estado.iconos.packs = [];
    if (window.MimoIconosPack) MimoIconosPack.refrescar();
    if (!estado.progreso || typeof estado.progreso !== "object") estado.progreso = { v: 1, metas: [], registros: [] };
    if (window.MimoProgreso) MimoProgreso.normalizarEstado(estado);
    guardar(); aplicarTema(estado.tema || "clasico"); aplicarPrefs(); aplicarIdioma();
    pintarTabs(); pintarCalendario(); pintarTareas(); pintarNotas(); pintarMalla(); pintarCalificaciones(); pintarEstudio(); pintarTiempo(); pintarPeriodo(); pintarSplit(); pintarPanel(); pintarAjustes();
    return estado;
  }

  /* ---- acciones: menú de clic derecho + borrado en toda la app ---- */
  var menuAcciones = {};
  var menuAbiertoEn = 0;

  function notaPorId(id) {
    return window.MimoBloqueNotas ? MimoBloqueNotas.porId(id) : null;
  }
  function crearNota() {
    return window.MimoBloqueNotas ? MimoBloqueNotas.crear() : null;
  }
  function crearTarea(tipo) {
    abrirFormulario(null);
    if (tipo === "proyecto") $("#tarea-tipo").value = "proyecto";
  }
  function abrirNota(id) {
    if (window.MimoBloqueNotas) MimoBloqueNotas.abrir(id);
  }
  function abrirTarea(id) {
    if (!tareaPorId(id)) return;
    estado.tareaSel = id;
    estado.panel.tareas = "detalle";
    guardar();
    if (pantalla !== "tareas") ir("tareas"); else { pintarTareas(); pintarPanel(); }
    abrirPanel();
  }
  function abrirEventoDetalle(id) {
    if (/^tarea-/.test(String(id || ""))) { abrirTarea(String(id).slice(6)); return; }
    if (!eventoPorId(id)) return;
    estado.eventoSel = id;
    estado.panel.calendario = "detalle";
    guardar();
    if (pantalla !== "calendario") ir("calendario"); else { pintarCalendario(); pintarPanel(); }
    abrirPanel();
  }
  var ORDEN_PRIORIDAD = ["baja", "media", "alta"];
  function cambiarPrioridadTarea(id, delta) {
    var t = tareaPorId(id); if (!t) return;
    var i = ORDEN_PRIORIDAD.indexOf(t.prioridad || "media");
    if (i < 0) i = 1;
    i = Math.max(0, Math.min(ORDEN_PRIORIDAD.length - 1, i + delta));
    t.prioridad = ORDEN_PRIORIDAD[i];
    guardar(); pintarTareas(); pintarPanel();
  }
  /* `fecha` llega del tablero (la ocurrencia concreta). En una serie no se toca
     `hecha`: se marca esa fecha y las demás siguen pendientes. */
  function alternarTarea(id, fecha) {
    var x = tareaPorId(id); if (!x) return;
    if (esRecurrente(x)) {
      var iso = fecha && MimoRecurrencia.ocurre(x.recurrencia, fecha) ? fecha : MimoRecurrencia.proximaPendiente(x.recurrencia, hoyISO());
      if (!iso) return;
      MimoRecurrencia.marcar(x.recurrencia, iso, !x.recurrencia.hechas[iso]);
      guardar(); pintarTareas(); pintarPanel();
      return;
    }
    var marcar = !x.hecha;
    x.hecha = marcar; x.estado = marcar ? "hecha" : "pendiente";
    x.hechaEn = marcar ? hoyISO() : "";
    if (marcar && x.tipo === "proyecto") descendientes(x).forEach(function (h) {
      h.hecha = true; h.estado = "hecha"; h.hechaEn = hoyISO();
    });
    guardar(); pintarTareas(); pintarPanel();
  }
  function crearEventoEn(fecha) {
    abrirEvento(null, fecha || "");
  }
  function borrarNota(id) {
    if (window.MimoBloqueNotas) MimoBloqueNotas.borrar(id);
  }
  function borrarPeriodo(id) {
    var p = (estado.periodos || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    if (!window.confirm(L("¿Borrar el periodo \"" + p.nombre + "\" y sus semanas?", "Delete the term \"" + p.nombre + "\" and its weeks?", "删除学期“" + p.nombre + "”及其周次？"))) return;
    var copia = Object.assign({}, p), activo = estado.periodoActivo;
    estado.periodos = estado.periodos.filter(function (x) { return x.id !== id; });
    if (estado.periodoActivo === id) estado.periodoActivo = estado.periodos.length ? estado.periodos[0].id : null;
    guardar(); pintarPeriodo();
    aviso(L("Periodo borrado. Sus eventos no se tocan.", "Term deleted. Its events are untouched.", "学期已删除。事件不受影响。"), function () {
      estado.periodos.push(copia); estado.periodoActivo = activo; guardar(); pintarPeriodo(); aviso(L("Periodo restaurado.", "Term restored.", "学期已恢复。"));
    });
  }
  function refrescarEstudio() {
    if (!window.MimoRegistro || instalado("estudio")) pintarEstudio();
  }
  function borrarSesion(ref) {
    var lista = estado.sesiones || [];
    var idx = typeof ref === "number" ? ref : lista.map(function (s) { return s.id; }).indexOf(String(ref));
    var s = lista[idx]; if (!s) return;
    if (!window.confirm(L("¿Borrar la sesión de " + fmtDuracion(s.minutos) + " del " + s.fecha + "?", "Delete the " + fmtDuracion(s.minutos) + " session on " + s.fecha + "?", "删除 " + s.fecha + " 的 " + fmtDuracion(s.minutos) + " 会话？"))) return;
    var copia = Object.assign({}, s);
    estado.sesiones = window.MimoDominioSesiones ? MimoDominioSesiones.borrar(estado.sesiones, s.id) : lista.filter(function (x) { return x.id !== s.id; });
    guardar(); pintarTiempo(); refrescarEstudio();
    aviso(L("Sesión borrada.", "Session deleted.", "会话已删除。"), function () {
      estado.sesiones.splice(Math.max(0, Math.min(idx, estado.sesiones.length)), 0, copia);
      if (window.MimoEventos) MimoEventos.emitir("sesiones.creada", copia);
      guardar(); pintarTiempo(); refrescarEstudio(); aviso(L("Sesión restaurada.", "Session restored.", "会话已恢复。"));
    });
  }
  function duracionInput(min) {
    var total = Math.max(0, Math.round((Number(min) || 0) * 60));
    var h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return [h, m, s].map(function (x) { return String(x).padStart(2, "0"); }).join(":");
  }
  function abrirSesionModal(id) {
    var s = (estado.sesiones || []).filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var opciones = [{ v: "", t: L("Sin ramo", "No course", "无课程") }];
    var actuales = cursosEnCurso();
    actuales.forEach(function (c) { opciones.push({ v: c.codigo, t: c.codigo + " — " + c.nombre }); });
    if (s.ramo && !actuales.some(function (c) { return c.codigo === s.ramo; })) {
      var viejo = ramoPorCodigo(s.ramo);
      if (viejo) opciones.push({ v: viejo.codigo, t: viejo.codigo + " — " + viejo.nombre + " (" + L("cerrado", "closed", "已关闭") + ")" });
    }
    var tareas = [{ v: "", t: L("Sin vínculo", "No link", "无关联") }];
    estado.tareas.forEach(function (t) { tareas.push({ v: t.id, t: t.titulo }); });
    if (s.vinculo && !estado.tareas.some(function (t) { return t.id === s.vinculo; })) {
      tareas.push({ v: s.vinculo, t: L("Tarea eliminada", "Deleted task", "已删除任务") });
    }
    var semanas = [{ v: "", t: L("Fuera del periodo", "Outside the term", "学期外") }];
    semanasTiempo().forEach(function (w) { semanas.push({ v: w.desde, t: etiquetaSemanaTiempo(w) }); });
    var semana = semanaDeFechaTiempo(s.fecha || hoyISO());
    MimoModal.abrir({
      id: "sesion",
      titulo: L("Editar sesión de estudio", "Edit study session", "编辑学习会话"),
      sub: L("Corrige el tiempo, el día, el ramo o la tarea. La fecha manda sobre la semana.", "Fix the time, day, course or task. The date rules over the week.", "修正时间、日期、课程或任务。日期优先于周。"),
      columnas: true,
      campos: [
        { id: "sesion-fecha", etiqueta: L("Día", "Day", "日期"), tipo: "date", valor: s.fecha || hoyISO(), ancho: "mitad" },
        { id: "sesion-duracion", etiqueta: L("Duración", "Duration", "时长"), valor: duracionInput(s.minutos), ph: "1:00:00", inputmode: "decimal", ancho: "mitad", ayuda: L("Horas:minutos:segundos", "Hours:minutes:seconds", "时:分:秒") },
        { id: "sesion-ramo", etiqueta: L("Ramo", "Course", "课程"), tipo: "select", valor: s.ramo || "", opciones: opciones, ancho: "mitad" },
        { id: "sesion-vinculo", etiqueta: L("Tarea", "Task", "任务"), tipo: "select", valor: s.vinculo || "", opciones: tareas, ancho: "mitad" },
        { id: "sesion-semana", etiqueta: L("Semana", "Week", "周"), tipo: "select", valor: semana ? semana.desde : "", opciones: semanas, ancho: "mitad", ayuda: L("Solo ajusta el día si está fuera de la semana.", "Only moves the day if it is outside the week.", "仅当日期在周外时调整。") },
        { id: "sesion-hora", etiqueta: L("Hora", "Time", "时间"), tipo: "time", valor: s.hora || "", ancho: "mitad" }
      ],
      guardar: L("Guardar", "Save", "保存"),
      borrar: { texto: L("Borrar", "Delete", "删除"), run: function () { borrarSesion(id); } },
      despues: function () {
        var fe = $("#sesion-fecha"), se = $("#sesion-semana");
        if (!fe || !se) return;
        se.onchange = function () {
          if (!se.value) return;
          var w = semanaDeFechaTiempo(se.value);
          if (w && (fe.value < w.desde || fe.value > w.hasta)) fe.value = w.desde;
        };
        fe.onchange = function () {
          var w = semanaDeFechaTiempo(fe.value);
          se.value = w ? w.desde : "";
        };
      },
      onGuardar: function () { return guardarSesionDesdeVentana(s); }
    });
  }
  function guardarSesionDesdeVentana(s) {
    var minutos = Math.min(1440, parseDuracion($("#sesion-duracion").value));
    if (!minutos) { aviso(L("La duración no puede quedar en cero.", "Duration cannot be zero.", "时长不能为零。")); return false; }
    if (window.MimoDominioSesiones) {
      MimoDominioSesiones.actualizar(s, {
        fecha: $("#sesion-fecha").value || s.fecha || hoyISO(),
        minutos: Math.round(minutos * 100) / 100,
        ramo: $("#sesion-ramo").value || "",
        vinculo: $("#sesion-vinculo") ? ($("#sesion-vinculo").value || "") : (s.vinculo || ""),
        hora: $("#sesion-hora").value || ""
      });
    } else {
      s.fecha = $("#sesion-fecha").value || s.fecha || hoyISO();
      s.minutos = Math.round(minutos * 100) / 100;
      s.ramo = $("#sesion-ramo").value || "";
      s.vinculo = $("#sesion-vinculo") ? ($("#sesion-vinculo").value || "") : (s.vinculo || "");
      s.hora = $("#sesion-hora").value || "";
    }
    guardar(); pintarTiempo(); refrescarEstudio();
    aviso(L("Sesión corregida: ", "Session updated: ", "会话已修正：") + fmtDuracion(s.minutos) + ".");
    return true;
  }
  function menuTitulo(tipo, texto) { return tipo + " · " + (texto || L("Sin título", "Untitled", "无标题")); }
  function menuDeContexto(el) {
    var cfEl = el.closest("[data-calif]");
    if (cfEl) {
      var codCalif = cfEl.getAttribute("data-calif");
      var cf = ramoPorCodigo(codCalif);
      if (!cf) return null;
      var irACalif = function () {
        califSel = codCalif; estado.califSel = codCalif; estado.ramoSel = codCalif;
        estado.panel.calificaciones = "detalle";
      };
      var itemsCalif = [
        { accion: "calif-abrir", texto: L("Abrir ficha", "Open details", "打开详情"), run: function () {
          irACalif(); guardar(); pintarCalificaciones(); pintarPanel(); abrirPanel();
        } },
        { accion: "calif-malla", texto: L("Ver en Malla", "View in plan", "在规划中查看"), run: function () {
          irACalif(); estado.panel.malla = "detalle"; guardar(); ir("malla", true); pintarPanel(); abrirPanel();
        } },
        { accion: "calif-editar", texto: L("Editar ramo", "Edit course", "编辑课程"), run: function () {
          irACalif(); abrirFormularioRamo(cf);
        } },
        { accion: "calif-identidad", texto: t("ident.abrir"), run: function () {
          irACalif(); abrirIdentidadCalif(codCalif);
        } }
      ];
      if (!cf.cerrado) {
        itemsCalif.push({ accion: cf.enCurso ? "calif-retirar" : "calif-activar",
          texto: cf.enCurso ? t("calif.retirar") : t("calif.agregar"), run: function () {
            irACalif();
            if (cf.enCurso) retirarCursoCalif(codCalif); else activarCursoCalif(codCalif);
          } });
      }
      itemsCalif.push({ sep: true });
      itemsCalif.push({ accion: "calif-estado", texto: cf.cerrado ? L("Reabrir curso", "Reopen course", "重新打开课程") : L("Cerrar curso", "Close course", "关闭课程"), run: function () {
        irACalif(); alternarRamo(codCalif);
      } });
      itemsCalif.push({ accion: "calif-borrar", texto: L("Borrar ramo", "Delete course", "删除课程"), peligro: true, run: function () {
        irACalif(); borrarRamo(codCalif);
      } });
      return { titulo: menuTitulo(L("Ramo", "Course", "课程"), cf.codigo + " — " + cf.nombre), items: itemsCalif };
    }

    var rEl = el.closest("[data-ramo]");
    if (rEl) {
      var r = ramoPorCodigo(rEl.getAttribute("data-ramo"));
      if (!r) return null;
      return { titulo: menuTitulo(L("Ramo", "Course", "课程"), r.codigo + " — " + r.nombre), items: [
        { accion: "ramo-abrir", texto: L("Abrir ficha", "Open details", "打开详情"), run: function () {
          estado.ramoSel = r.codigo; estado.panel.malla = "detalle";
          guardar(); pintarMalla(); pintarPanel();
          abrirPanel();
        } },
        { accion: "ramo-renombrar", texto: L("Renombrar", "Rename", "重命名"), run: function () { renombrarRamoMalla(r.codigo); } },
        { accion: "ramo-mover", texto: L("Mover a nivel…", "Move to level…", "移动到层级…"), run: function () { abrirMoverRamoMalla(r.codigo); } },
        { accion: "ramo-desarmar", texto: r.tipo === "grupo" ? L("Desagrupar", "Ungroup", "取消合并") : L("Desarmar en ramos…", "Split into courses…", "拆分为课程…"), run: function () { abrirDesarmarRamoMalla(r.codigo); } },
        { accion: "ramo-unir", texto: L("Unir con seleccionados", "Merge with selected", "与所选合并"), run: function () {
          mallaSeleccion[r.codigo] = 1;
          if (!mallaEdicion) { mallaEdicion = true; }
          pintarMalla();
          unirSeleccionMalla();
        } },
        { sep: true },
        { accion: "ramo-editar", texto: L("Editar datos", "Edit details", "编辑信息"), run: function () { abrirFormularioRamo(r); } },
        { accion: "ramo-estado", texto: r.cerrado ? L("Reabrir", "Reopen", "重新打开") : L("Cerrar curso", "Close course", "关闭课程"), run: function () { alternarRamo(r.codigo); } },
        { sep: true },
        { accion: "ramo-quitar", texto: L("Quitar de la malla", "Remove from plan", "从规划中移除"), peligro: true, run: function () { eliminarRamoMalla(r.codigo); } }
      ] };
    }

    var lEl = el.closest(".malla-col");
    if (lEl) {
      var nivel = Number(lEl.getAttribute("data-nivel"));
      if (nivel) {
        return { titulo: etiquetaNivel(nivel), items: [
          { accion: "nivel-nuevo", texto: L("Nuevo ramo en este nivel", "New course in this level", "在此层级新建课程"), run: function () { nuevoRamoEnNivel(nivel); } },
          { accion: "nivel-mover", texto: L("Mover todos a otro nivel…", "Move all to another level…", "全部移到其他层级…"), run: function () { abrirMoverNivelMalla(nivel); } },
          { accion: "nivel-ordenar", texto: L("Ordenar por código", "Sort by code", "按代码排序"), run: function () { ordenarNivelMalla(nivel); } }
        ] };
      }
    }

    var nEl = el.closest("[data-nota]");
    if (nEl) {
      var n = notaPorId(nEl.getAttribute("data-nota"));
      if (!n) return null;
      var ni = [
        { accion: "nota-abrir", texto: L("Abrir", "Open", "打开"), run: function () { abrirNota(n.id); } },
        { accion: "nota-fijar", texto: n.fijada ? L("Quitar fijada", "Unpin", "取消置顶") : L("Fijar", "Pin", "置顶"), run: function () {
          n.fijada = !n.fijada; guardar(); pintarNotas(); pintarPanel();
          aviso(n.fijada ? L("Nota fijada.", "Note pinned.", "笔记已置顶。") : L("Nota suelta.", "Note unpinned.", "笔记已取消置顶。"));
        } }
      ];
      if (n.enlaces && n.enlaces.length) {
        ni.push({ accion: "nota-desenlazar", texto: L("Quitar enlace", "Remove link", "移除链接"), run: function () {
          n.enlaces = []; guardar(); pintarNotas(); pintarPanel(); aviso(L("Enlace quitado.", "Link removed.", "链接已移除。"));
        } });
      }
      ni.push({ sep: true });
      ni.push({ accion: "nota-borrar", texto: L("Borrar nota", "Delete note", "删除笔记"), peligro: true, run: function () { borrarNota(n.id); } });
      return { titulo: menuTitulo(L("Nota", "Note", "笔记"), n.titulo), items: ni };
    }

    var eEl = el.closest("[data-evento]");
    if (eEl) {
      var ev = eventoPorId(eEl.getAttribute("data-evento"));
      if (!ev) return null;
      if (ev.origen === "tarea") {
        var tt = tareaPorId(ev.tareaId);
        if (!tt) return null;
        return { titulo: menuTitulo(L("Tarea", "Task", "任务"), tt.titulo), items: [
          { accion: "tarea-abrir", texto: L("Abrir detalle", "Open details", "打开详情"), run: function () { abrirTarea(tt.id); } },
          { accion: "tarea-editar", texto: L("Editar", "Edit", "编辑"), run: function () { abrirFormulario(tt); } },
          { accion: "tarea-estado", texto: tt.hecha ? L("Reabrir", "Reopen", "重开") : L("Completar", "Complete", "完成"), run: function () { alternarTarea(tt.id, tt.fecha); } }
        ] };
      }
      return { titulo: menuTitulo(L("Evento", "Event", "事件"), ev.titulo), items: [
        { accion: "evento-abrir", texto: L("Abrir detalle", "Open details", "打开详情"), run: function () { abrirEventoDetalle(ev.id); } },
        { accion: "evento-editar", texto: "Editar", run: function () { abrirEvento(ev); } },
        { sep: true },
        { accion: "evento-borrar", texto: L("Borrar evento", "Delete event", "删除事件"), peligro: true, run: function () { borrarEvento(ev.id); } }
      ] };
    }

    var tEl = el.closest("[data-tarea]");
    if (tEl) {
      var tar = tareaPorId(tEl.getAttribute("data-tarea"));
      if (!tar) return null;
      var it = [
        { accion: "tarea-abrir", texto: L("Abrir detalle", "Open details", "打开详情"), run: function () { abrirTarea(tar.id); } },
        { accion: "tarea-editar", texto: "Editar", run: function () { abrirFormulario(tar); } }
      ];
      var priIdx = ORDEN_PRIORIDAD.indexOf(tar.prioridad || "media");
      if (priIdx < ORDEN_PRIORIDAD.length - 1) it.push({ accion: "tarea-prioridad-sube", texto: t("tar.subirPrioridad"), run: function () { cambiarPrioridadTarea(tar.id, 1); } });
      if (priIdx > 0) it.push({ accion: "tarea-prioridad-baja", texto: t("tar.bajarPrioridad"), run: function () { cambiarPrioridadTarea(tar.id, -1); } });
      it.push({ sep: true });
      if (esRecurrente(tar)) {
        var hoyHecha = MimoRecurrencia.ocurre(tar.recurrencia, hoyISO()) && !!tar.recurrencia.hechas[hoyISO()];
        var hoyOcurre = MimoRecurrencia.ocurre(tar.recurrencia, hoyISO());
        if (proximaPendienteDe(tar)) it.push({
          accion: "tarea-estado",
          texto: hoyOcurre ? (hoyHecha ? L("Reabrir hoy", "Reopen today", "重新打开今天") : L("Completar hoy", "Complete today", "完成今天")) : L("Completar la próxima", "Complete next", "完成下一次"),
          run: function () { alternarTarea(tar.id, hoyOcurre ? hoyISO() : ""); }
        });
      } else {
        it.push({ accion: "tarea-estado", texto: tar.hecha ? t("tar.reabrir") : t("tar.completar"), run: function () { alternarTarea(tar.id); } });
      }
      it.push({ accion: "tarea-sub", texto: L("Agregar subtarea", "Add subtask", "添加子任务"), run: function () { abrirFormulario(null, tar.id); } });
      it.push({ sep: true });
      it.push({ accion: "tarea-borrar", texto: tar.tipo === "proyecto" ? L("Borrar proyecto y sus tareas", "Delete project and its tasks", "删除项目及其任务") : L("Borrar tarea", "Delete task", "删除任务"), peligro: true,
        run: function () { borrarTarea(tar.id); } });
      return { titulo: menuTitulo(tar.tipo === "proyecto" ? L("Proyecto", "Project", "项目") : L("Tarea", "Task", "任务"), tar.titulo), items: it };
    }

    var pEl = el.closest("[data-periodo-item]");
    if (pEl) {
      var p = (estado.periodos || []).filter(function (x) { return x.id === pEl.getAttribute("data-periodo-item"); })[0];
      if (!p) return null;
      var pi = [];
      if (estado.periodoActivo !== p.id) {
        pi.push({ accion: "periodo-usar", texto: L("Usar este periodo", "Use this term", "使用此学期"), run: function () {
          estado.periodoActivo = p.id; guardar(); pintarPeriodo(); aviso(L("Periodo activo.", "Term set active.", "学期已设为当前。"));
        } });
      }
      if (pi.length) pi.push({ sep: true });
      pi.push({ accion: "periodo-editar", texto: L("Editar periodo", "Edit term", "编辑学期"), run: function () { abrirPeriodo(p.id); } });
      pi.push({ accion: "periodo-borrar", texto: L("Borrar periodo", "Delete term", "删除学期"), peligro: true, run: function () { borrarPeriodo(p.id); } });
      return { titulo: menuTitulo(L("Periodo", "Term", "学期"), p.nombre), items: pi };
    }

    var sEl = el.closest("[data-sesion]");
    if (sEl) {
      var sid = sEl.getAttribute("data-sesion");
      var s = (estado.sesiones || []).filter(function (x) { return x.id === sid; })[0] ||
              (estado.sesiones || [])[parseInt(sid, 10)];
      if (!s) return null;
      return { titulo: menuTitulo(L("Sesión", "Session", "会话"), fmtDuracion(s.minutos) + " · " + s.fecha), items: [
        { accion: "sesion-editar", texto: L("Editar sesión", "Edit session", "编辑会话"), run: function () { abrirSesionModal(s.id); } },
        { sep: true },
        { accion: "sesion-borrar", texto: L("Borrar sesión", "Delete session", "删除会话"), peligro: true, run: function () { borrarSesion(s.id); } }
      ] };
    }

    var dEl = el.closest("[data-cal-dia]");
    if (dEl) {
      var fecha = dEl.getAttribute("data-cal-dia");
      return { titulo: L("Día ", "Day ", "日期 ") + fecha.split("-").reverse().join("/"), items: [
        { accion: "dia-evento", texto: L("Nuevo evento este día", "New event this day", "当天新建事件"), run: function () { crearEventoEn(fecha); } }
      ] };
    }

    var zEl = el.closest("[data-ctx-zona]");
    if (zEl) {
      var zona = zEl.getAttribute("data-ctx-zona");
      if (zona === "notas") {
        return { titulo: L("Notas", "Notes", "笔记"), items: [{ accion: "zona-nota", texto: L("Nueva nota", "New note", "新建笔记"), run: crearNota }] };
      }
      if (zona === "tareas") {
        return { titulo: L("Tareas", "Tasks", "任务"), items: [
          { accion: "zona-tarea", texto: L("Nueva tarea", "New task", "新建任务"), run: function () { crearTarea("tarea"); } },
          { accion: "zona-proyecto", texto: L("Nuevo proyecto", "New project", "新建项目"), run: function () { crearTarea("proyecto"); } }
        ] };
      }
      if (zona === "calendario") {
        return { titulo: L("Calendario", "Calendar", "日历"), items: [
          { accion: "zona-evento", texto: L("Nuevo evento", "New event", "新建事件"), run: function () { crearEventoEn(""); } },
          { accion: "zona-periodo", texto: L("Nuevo periodo", "New term", "新建学期"), run: abrirPeriodo }
        ] };
      }
      if (zona === "malla") {
        return { titulo: L("Malla", "Degree plan", "课程规划"), items: [
          { accion: "malla-editar", texto: mallaEdicion ? L("Salir de edición", "Exit edit mode", "退出编辑") : L("Editar malla", "Edit plan", "编辑规划"), run: toggleEdicionMalla },
          { accion: "malla-deshacer", texto: L("Deshacer", "Undo", "撤销"), run: deshacer },
          { accion: "malla-rehacer", texto: L("Rehacer", "Redo", "重做"), run: rehacer },
          { accion: "malla-reset", texto: L("Volver al orden original", "Restore original order", "恢复原始顺序"), run: resetMallaOriginal },
          { sep: true },
          { accion: "zona-ramo", texto: L("Nuevo ramo", "New course", "新建课程"), run: function () { abrirFormularioRamo(null); } },
          { accion: "zona-importar-malla", texto: L("Importar malla", "Import plan", "导入规划"), run: function () { $("#archivo-malla").click(); } },
          { sep: true },
          { accion: "malla-eliminar", texto: L("Eliminar malla completa", "Delete whole plan", "删除整个规划"), peligro: true, run: eliminarMallaCompleta }
        ] };
      }
      if (zona === "calificaciones") {
        var cSel = ramoPorCodigo(califSel);
        var itemsCalif = [
          { accion: "zona-calif-nuevo", texto: L("Nuevo ramo", "New course", "新建课程"), run: function () {
            if (instalado("malla")) abrirFormularioRamo(null); else abrirCursoCalif();
          } }
        ];
        if (instalado("malla")) itemsCalif.push({ accion: "zona-calif-malla", texto: L("Ver Malla", "View plan", "查看规划"), run: function () { ir("malla"); } });
        if (cSel) {
          itemsCalif.push({ sep: true });
          itemsCalif.push({ accion: "zona-calif-editar", texto: L("Editar ramo", "Edit course", "编辑课程"), run: function () { abrirFormularioRamo(cSel); } });
          itemsCalif.push({ accion: "zona-calif-identidad", texto: t("ident.abrir"), run: function () { abrirIdentidadCalif(cSel.codigo); } });
          if (!cSel.cerrado) {
            itemsCalif.push({ accion: cSel.enCurso ? "zona-calif-retirar" : "zona-calif-activar",
              texto: cSel.enCurso ? t("calif.retirar") : t("calif.agregar"), run: function () {
                if (cSel.enCurso) retirarCursoCalif(cSel.codigo); else activarCursoCalif(cSel.codigo);
              } });
          }
          itemsCalif.push({ accion: "zona-calif-estado", texto: cSel.cerrado ? L("Reabrir curso", "Reopen course", "重新打开课程") : L("Cerrar curso", "Close course", "关闭课程"), run: function () { alternarRamo(cSel.codigo); } });
          itemsCalif.push({ accion: "zona-calif-borrar", texto: L("Borrar ramo", "Delete course", "删除课程"), peligro: true, run: function () { borrarRamo(cSel.codigo); } });
        }
        return { titulo: L("Calificaciones", "Grades", "成绩"), items: itemsCalif };
      }
    }
    return null;
  }
  function abrirMenu(x, y, titulo, items) {
    var m = $("#menu-ctx"); if (!m || !items.length) return;
    menuAcciones = {};
    var html = titulo ? '<div class="menu-ctx__cab">' + esc(titulo) + "</div>" : "";
    items.forEach(function (it) {
      if (it.sep) { html += '<div class="menu-ctx__sep"></div>'; return; }
      menuAcciones[it.accion] = it.run;
      html += '<button type="button" role="menuitem" data-accion="' + esc(it.accion) + '"' +
        (it.peligro ? ' class="peligro"' : "") + ">" + esc(it.texto) + "</button>";
    });
    m.innerHTML = html;
    m.hidden = false;
    menuAbiertoEn = Date.now();
    m.style.left = "0px"; m.style.top = "0px";
    var r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)) + "px";
    m.style.top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) + "px";
    var primero = m.querySelector("button");
    if (primero) primero.focus({ preventScroll: true });
  }
  function cerrarMenu() {
    var m = $("#menu-ctx");
    if (!m || m.hidden) return;
    m.hidden = true; m.innerHTML = ""; menuAcciones = {};
  }
  function menuPorTeclado(el) {
    var ctx = menuDeContexto(el); if (!ctx) return;
    var r = el.getBoundingClientRect();
    abrirMenu(r.left, r.bottom + 4, ctx.titulo, ctx.items);
  }
  function icono(id) { return '<svg class="icono" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function nombre(id) {
    if (["calendario", "tareas", "notas", "ajustes", "tiempo", "malla", "calificaciones", "estudio", "progreso"].indexOf(id) !== -1) return t("nav." + id);
    return BLOQUES[id] ? BLOQUES[id].nombre : id;
  }
  function descripcionBloque(id) {
    var m = {
      tiempo: ["Cronómetro, temporizador, pomodoro y alarmas.", "Stopwatch, timer, pomodoro and alarms.", "秒表、计时器、番茄钟和闹钟。"],
      malla: ["Cursos, niveles y prerrequisitos.", "Courses, levels and prerequisites.", "课程、层级和先修要求。"],
      calificaciones: ["Categorías, examen y eximición.", "Categories, exam and exemption.", "分类、考试和免考。"],
      estudio: ["Horas por ramo y metas.", "Hours per course and goals.", "按课程小时和目标。"],
      progreso: ["Metas, registros y gráficos.", "Goals, entries and charts.", "目标、记录和图表。"],
      academics: ["Kit: Malla, Calificaciones y Estudio.", "Kit: plan, grades and study.", "套件：规划、成绩和学习。"]
    }[id];
    return m ? L(m[0], m[1], m[2]) : (BLOQUES[id] ? BLOQUES[id].desc : L("Sección base.", "Base section.", "基础分区。"));
  }
  function descripcionBase(id) {
    var m = {
      calendario: ["Eventos, periodos y agenda.", "Events, terms and agenda.", "事件、学期和日程。"],
      tareas: ["Proyectos, subtareas y prioridades.", "Projects, subtasks and priorities.", "项目、子任务和优先级。"],
      notas: ["Markdown, etiquetas y enlaces.", "Markdown, tags and links.", "Markdown、标签和链接。"],
      ajustes: ["Apariencia, datos y extensiones.", "Appearance, data and extensions.", "外观、数据和扩展。"]
    }[id];
    return m ? L(m[0], m[1], m[2]) : L("Sección fija. No se quita.", "Fixed section. It cannot be removed.", "固定分区，不能移除。");
  }
  function codigoDe(id) {
    var b = window.MimoRegistro && MimoRegistro.obtener ? MimoRegistro.obtener(id) : null;
    return (b && b.codigo) || (BLOQUES[id] && BLOQUES[id].codigo) || "";
  }
  function iconoDe(id) {
    return { calendario: "i-cal", tareas: "i-tareas", notas: "i-notas", ajustes: "i-ajustes" }[id] ||
      (BLOQUES[id] ? BLOQUES[id].icono : "i-plus");
  }
  function instalado(id) { return estado.instalados.indexOf(id) !== -1; }
  function secciones() {
    var out;
    if (window.MimoRegistro && MimoRegistro.secciones) {
      out = MimoRegistro.secciones(estado.instalados);
    } else {
      out = BASE.slice(0, 3);
      ORDEN.forEach(function (id) { if (instalado(id)) out.push(id); });
      out.push("ajustes");
    }
    if (out.indexOf("ajustes") === -1) out.push("ajustes");
    var orden = (estado.prefs && Array.isArray(estado.prefs.ordenTabs)) ? estado.prefs.ordenTabs : [];
    var base = {};
    out.forEach(function (id, i) { base[id] = i; });
    out.sort(function (a, b) {
      var ia = orden.indexOf(a), ib = orden.indexOf(b);
      if (ia < 0) ia = base[a] + 1000;
      if (ib < 0) ib = base[b] + 1000;
      return ia - ib;
    });
    var aj = out.indexOf("ajustes");
    if (aj >= 0) { out.splice(aj, 1); out.push("ajustes"); }
    return out;
  }
  function moverTab(origen, destino) {
    if (!origen || !destino || origen === destino || origen === "ajustes" || destino === "ajustes") return;
    var orden = secciones();
    var i = orden.indexOf(origen), j = orden.indexOf(destino);
    if (i < 0 || j < 0) return;
    orden.splice(i, 1);
    var pos = orden.indexOf(destino);
    if (i < j) pos += 1;
    orden.splice(pos, 0, origen);
    estado.prefs.ordenTabs = orden.filter(function (id) { return id !== "ajustes"; }).concat(["ajustes"]);
    guardar(); pintarTabs();
    var nuevo = $('#tabs .tab[data-ir="' + origen + '"]');
    if (nuevo) {
      nuevo.classList.add("tab-acomodo");
      setTimeout(function () { nuevo.classList.remove("tab-acomodo"); }, 320);
    }
  }

  /* El rótulo del botón de plegar dice lo que hará al pulsarlo, en el idioma de
     turno. Se pinta aquí y en aplicarPrefs: pintarTabs corre al cambiar idioma. */
  /* ☰: la barra de secciones se oculta entera y el contenido sube. */
  function pintarSecciones() {
    var bs = $("#btn-secciones"); if (!bs) return;
    var oculta = !!(estado.prefs || {}).navOculta;
    var rotulo = oculta ? L("Mostrar las secciones", "Show the sections", "显示分区")
                        : L("Ocultar las secciones", "Hide the sections", "隐藏分区");
    bs.setAttribute("aria-expanded", oculta ? "false" : "true");
    bs.setAttribute("aria-label", rotulo);
    bs.title = rotulo;
  }
  /* El botón del panel dice lo que hará: ocultarlo o mostrarlo. */
  function pintarBotonPanel() {
    var bp = $("#btn-panel"); if (!bp) return;
    var abierto = window.innerWidth > 1255
      ? !document.body.classList.contains("panel-oculto")
      : document.body.classList.contains("panel-abierto");
    var rotulo = abierto ? L("Ocultar el panel", "Hide the panel", "隐藏面板")
                         : L("Mostrar el panel", "Show the panel", "显示面板");
    bp.setAttribute("aria-expanded", abierto ? "true" : "false");
    bp.setAttribute("aria-label", rotulo);
    bp.title = rotulo;
  }
  function pintarPlegado() {
    var bp = $("#btn-plegar"); if (!bp) return;
    var plegada = !!(estado.prefs || {}).navPlegada;
    var rotulo = plegada ? L("Desplegar la barra", "Expand the bar", "展开栏")
                         : L("Plegar la barra", "Collapse the bar", "收起栏");
    bp.setAttribute("aria-expanded", plegada ? "false" : "true");
    bp.setAttribute("aria-label", rotulo);
    bp.title = rotulo;
  }
  function pintarTabs() {
    /* Ajustes no va en la barra: el engranaje del panel superior ya lo abre.
       La seccion sigue existiendo y se pinta igual; solo no ocupa una pestaña. */
    var enAjustes = pantalla === "ajustes";
    var ba = $("#btn-ajustes");
    if (ba) {
      if (enAjustes) ba.setAttribute("aria-current", "page");
      else ba.removeAttribute("aria-current");
    }
    $("#tabs").innerHTML = secciones().filter(function (id) { return id !== "ajustes"; }).map(function (id) {
      var on = id === pantalla ? " on" : "";
      var cod = codigoDe(id);
      return '<button class="tab' + on + '" type="button" role="tab" aria-selected="' + (id === pantalla) + '" data-ir="' + id + '" data-codigo="' + esc(cod) + '" title="' + esc(nombre(id)) + '" aria-label="' + esc(nombre(id)) + '">' +
        icono(iconoDe(id)) + '<span class="tab__nom">' + esc(nombre(id)) + "</span></button>";
    }).join("");
    $$("#tabs .tab").forEach(function (b) {
      var id = b.getAttribute("data-ir");
      b.setAttribute("draggable", id === "ajustes" ? "false" : "true");
      b.addEventListener("click", function () { ir(id); });
      b.addEventListener("dragstart", function (e) {
        tabArrastrada = id;
        b.classList.add("arrastrando");
        try {
          e.dataTransfer.setData("text/plain", id);
          e.dataTransfer.effectAllowed = "move";
        } catch (_) {}
      });
      b.addEventListener("dragend", function () {
        b.classList.remove("arrastrando");
        tabArrastrada = null;
        $$(".tab-sobre").forEach(function (x) { x.classList.remove("tab-sobre"); });
        $$(".pane-soltar").forEach(function (x) { x.classList.remove("pane-soltar"); });
      });
      b.addEventListener("dragover", function (e) {
        if (!tabArrastrada || tabArrastrada === id || id === "ajustes") return;
        e.preventDefault(); b.classList.add("tab-sobre");
      });
      b.addEventListener("dragleave", function () { b.classList.remove("tab-sobre"); });
      b.addEventListener("drop", function (e) {
        e.preventDefault(); b.classList.remove("tab-sobre");
        moverTab(tabArrastrada, id);
      });
    });
    var kb = $("#kpi-bloques");
    if (kb) kb.textContent = String(estado.instalados.length);
    pintarPlegado();
    pintarSecciones();
    pintarBotonPanel();
    pintarAjustes();
  }

  var montajes = {};
  function cargarCSSBloque(b) {
    if (!b || !b.css) return;
    var href = b.css.charAt(0) === "/" ? b.css : "css/bloques/" + b.css;
    if ($('link[data-bloque-css="' + href + '"]')) return;
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute("data-bloque-css", href);
    document.head.appendChild(link);
  }
  function contextoRuntime() {
    var ctx = {
      $: $, $$: $$, esc: esc, L: L, t: t, tf: tf, tr: tr, icono: icono,
      guardar: guardar, aviso: aviso, ir: ir, pintarTabs: pintarTabs, aplicarIdioma: aplicarIdioma,
      pintarPanel: pintarPanel, pintarPanelDe: pintarPanelDe, ctxDe: ctxDe,
      abrirPanel: abrirPanel, cerrarPanel: cerrarPanel, selloLocal: selloLocal,
      conservar: conservar, localeActual: localeActual,
      normalizarEventos: normalizarEventos, normalizarTareas: normalizarTareas,
      normalizarCursos: normalizarCursos, normalizarCalifs: normalizarCalifs,
      normalizarEstudio: normalizarEstudio, normalizarNotas: function () { return normalizarNotas(); },
      eventoPorId: eventoPorId, eventosTodos: eventosTodos, eventosDe: eventosDe,
      tareaPorId: tareaPorId, ramoPorCodigo: ramoPorCodigo, califDe: califDe,
      colorDeContexto: colorDeContexto, marcaContexto: marcaContexto, iconoContexto: iconoContexto,
      iconoRamo: iconoRamoHTML, marcaRamo: marcaRamo, identidad: function () { return window.MimoIdentidad || null; },
      abrirNota: function (id) { return abrirNota(id); },
      abrirTarea: function (id) { return abrirTarea(id); },
      abrirEventoDetalle: function (id) { return abrirEventoDetalle(id); },
      abrirFormulario: function (t, p) { return abrirFormulario(t, p); },
      abrirFormularioRamo: function (c) { return abrirFormularioRamo(c); },
      bindMalla: bindMalla, bindCalificaciones: bindCalificaciones,
      bindEstudio: bindEstudio, bindTiempo: bindTiempo,
      comprobarAlarmas: comprobarAlarmas,
      limpiarTiempo: function () { if (tiempoInt) { clearInterval(tiempoInt); tiempoInt = null; } }
    };
    Object.defineProperty(ctx, "estado", { get: function () { return estado; }, enumerable: true });
    Object.defineProperty(ctx, "pantalla", { get: function () { return pantalla; }, enumerable: true });
    Object.defineProperty(ctx, "splitOn", { get: function () { return splitOn; }, enumerable: true });
    return ctx;
  }
  function montarHost(id) {
    if (montajes[id]) return true;
    var b = window.MimoRegistro && MimoRegistro.obtener(id);
    if (!b) return false;
    var sec = seccionEl(id);
    if (!sec) {
      if (!b.vista) return false;
      sec = document.createElement("section");
      sec.className = "seccion";
      sec.setAttribute("data-pantalla", id);
      sec.id = "p-" + id;
      sec.hidden = true;
      sec.setAttribute("data-dinamica", "1");
      sec.innerHTML = typeof b.vista === "function" ? b.vista() : b.vista;
      $("#contenido").appendChild(sec);
    }
    cargarCSSBloque(b);
    if (b.montar) {
      MimoRegistro.montar(id, sec, contextoRuntime());
    }
    montajes[id] = true;
    return true;
  }
  function mostrarPaneles() {
    $$(".seccion[data-pantalla]").forEach(function (s) {
      var sid = s.getAttribute("data-pantalla");
      s.hidden = !(sid === pantalla || (splitOn && sid === estado.splitSeccion));
    });
  }
  function ctxDe(el) {
    return splitOn && el && el.closest && el.closest("#split-escena") ? estado.splitSeccion : pantalla;
  }
  function pintarPanelDe(ctx) {
    if (ctx === pantalla) pintarPanel(); else pintarPanelEn(ctx);
  }
  function pintarSeccion(id) {
    montarHost(id);
    if (window.MimoRegistro && MimoRegistro.pintar(id)) return;
    if (id === "calendario") pintarCalendario();
    else if (id === "tareas") pintarTareas();
    else if (id === "notas") pintarNotas();
    else if (id === "malla") pintarMalla();
    else if (id === "calificaciones") pintarCalificaciones();
    else if (id === "estudio") pintarEstudio();
    else if (id === "tiempo") pintarTiempo();
    else if (id === "ajustes") pintarAjustes();
  }
  function ir(id, conservarSeleccion) {
    if (secciones().indexOf(id) === -1) return;
    montarHost(id);
    if (splitOn && Date.now() < splitNavHasta) {
      if (id === estado.splitSeccion) {
        pintarSeccion(id);
        pintarPanelEn(id);
        return;
      }
      if (id === pantalla) return;
      estado.splitSeccion = id; guardar(); pintarSplit();
      return;
    }
    if (splitOn && id === estado.splitSeccion) {
      aviso(L("Esa sección ya está en la ventana derecha.", "That section is already in the right window.", "该分区已在右侧窗口。"));
      return;
    }
    pantalla = id;
    /* Entrar a Malla por la barra de secciones deja el tablero limpio: la
       selección de Calificaciones u otra vista no se arrastra. Los atajos que
       abren un ramo concreto (Ver en Malla, buscar) pasan conservarSeleccion. */
    if (id === "malla" && !conservarSeleccion) estado.ramoSel = null;
    mostrarPaneles();
    pintarTabs();
    pintarSeccion(id);
    pintarPanel();
    if (window.innerWidth <= 1255) cerrarPanel();
  }

  function temaModo(id) {
    var t = TEMAS.filter(function (x) { return x[0] === id; })[0];
    return t && t[2] === "claro" ? "claro" : "oscuro";
  }
  function temasDeModo(modo) {
    return TEMAS.filter(function (t) { return t[2] === modo; });
  }
  function nombreTema(id) {
    var t = TEMAS.filter(function (x) { return x[0] === id; })[0];
    if (!t) return id;
    var m = {
      clasico: ["Clásico", "Classic", "经典"],
      medianoche: ["Medianoche", "Midnight", "午夜"],
      negro: ["Negro AMOLED", "AMOLED black", "纯黑 AMOLED"],
      vino: ["Vino", "Wine", "酒红"],
      bosque: ["Bosque", "Forest", "森林"],
      sepia: ["Sepia", "Sepia", "棕褐"],
      "alto-contraste-claro": ["Alto contraste claro", "Light high contrast", "浅色高对比"],
      "alto-contraste": ["Alto contraste oscuro", "Dark high contrast", "深色高对比"],
      arena: ["Arena", "Sand", "沙丘"],
      menta: ["Menta", "Mint", "薄荷"],
      lavanda: ["Lavanda", "Lavender", "薰衣草"],
      cereza: ["Cereza", "Cherry", "樱桃"],
      grafito: ["Grafito", "Graphite", "石墨"],
      indigo: ["Índigo", "Indigo", "靛蓝"],
      cobre: ["Cobre", "Copper", "铜"],
      "bosque-noche": ["Bosque noche", "Night forest", "夜森林"]
    }[id];
    return m ? L(m[0], m[1], m[2]) : t[1];
  }
  function aplicarTema(t, sinPareja) {
    t = temaValido(t, "clasico");
    document.body.setAttribute("data-tema", t);
    estado.tema = t;
    if (!estado.prefs) estado.prefs = {};
    if (!sinPareja) {
      if (temaModo(t) === "claro") estado.prefs.temaClaro = t;
      else estado.prefs.temaOscuro = t;
    }
    grupoVisto = null;
    pintarTemas();
    pintarTemaIcono();
    guardar();
  }
  /* Apariencia: fondo del lienzo y modo sencillo. Aditivo sobre `prefs`, así que
     un estado viejo sin `apariencia` cae en plano y no se toca solo. */
  function apariencia() {
    if (!estado.prefs) estado.prefs = {};
    if (!estado.prefs.apariencia || typeof estado.prefs.apariencia !== "object") estado.prefs.apariencia = {};
    return estado.prefs.apariencia;
  }
  function fondoValido(f) {
    return FONDOS.indexOf(f) >= 0 ? f : "plano";
  }
  function aplicarApariencia() {
    var a = apariencia();
    document.body.setAttribute("data-fondo", fondoValido(a.fondo));
    document.body.setAttribute("data-simple", a.simple ? "1" : "0");
    pintarApariencia();
  }
  function pintarApariencia() {
    var a = apariencia(), f = fondoValido(a.fondo);
    $$("#pref-fondo .fondo-op").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-fondo") === f ? "true" : "false");
    });
    var c = $("#pref-simple");
    if (c) c.checked = !!a.simple;
  }
  function cambiarFondo(f) {
    apariencia().fondo = fondoValido(f);
    aplicarApariencia();
    guardar();
  }
  function cambiarSimple(on) {
    apariencia().simple = !!on;
    aplicarApariencia();
    guardar();
  }

  function pintarTemaIcono() {
    var b = $("#btn-tema");
    if (!b) return;
    var oscuro = temaModo(estado.tema) === "oscuro";
    var otro = oscuro ? (estado.prefs.temaClaro || "clasico") : (estado.prefs.temaOscuro || "deepsea");
    b.innerHTML = icono(oscuro ? "i-sol" : "i-luna");
    b.title = L("Cambiar a ", "Switch to ", "切换到 ") + (oscuro ? L("claro", "light", "浅色") : L("oscuro", "dark", "深色")) + " (" + nombreTema(otro) + ")";
  }
  /* Los temas se eligen por grupos: claros u oscuros, nunca los dos a la vez.
     La pantalla de Ajustes tenía los 18 botones seguidos y se comía el panel
     entero. El grupo que se muestra sigue al tema activo —así el elegido
     siempre queda a la vista— y mirar el otro grupo es un desvío pasajero que
     dura hasta que se aplica un tema. No se guarda: es vista, no preferencia. */
  var GRUPOS_TEMA = ["claro", "oscuro"];
  var grupoVisto = null;
  function temasDeGrupo(g) {
    return TEMAS.filter(function (t) { return t[2] === g; });
  }
  function grupoTemas() {
    if (GRUPOS_TEMA.indexOf(grupoVisto) >= 0) return grupoVisto;
    return temaModo(estado.tema) === "oscuro" ? "oscuro" : "claro";
  }
  function nombreGrupo(g) {
    return g === "oscuro" ? L("Oscuros", "Dark", "深色") : L("Claros", "Light", "浅色");
  }
  function cambiarGrupoTemas(g) {
    if (GRUPOS_TEMA.indexOf(g) < 0) return;
    grupoVisto = g;
    pintarTemas();
    var c = $("#temas");
    if (c) c.scrollTop = 0;
    marcarMasTemas();
  }
  /* La barra de scroll de Chromium y de WebKit es superpuesta y solo asoma al
     rodar: en reposo no se ve. `data-mas` enciende un degradado al pie de la
     lista mientras queden temas abajo, que es la señal de que hay más. */
  function marcarMasTemas() {
    var c = $("#temas");
    if (!c) return;
    var quedan = c.scrollHeight - c.scrollTop - c.clientHeight;
    c.setAttribute("data-mas", quedan > 2 ? "1" : "0");
  }
  /* La rueda sobre la lista no debe arrastrar la página: se desplaza la lista
     y se corta la propagación. `overscroll-behavior` hace lo mismo en los
     motores que lo soportan; el oyente cubre a los que no. */
  function ruedaTemas(e) {
    var c = e.currentTarget;
    if (!c || c.scrollHeight <= c.clientHeight) return;
    var paso = e.deltaY;
    if (e.deltaMode === 1) paso *= 18;
    if (paso === 0) return;
    var arriba = c.scrollTop > 0;
    var abajo = c.scrollTop + c.clientHeight < c.scrollHeight - 1;
    if ((paso < 0 && arriba) || (paso > 0 && abajo)) {
      c.scrollTop += paso;
      e.preventDefault();
      e.stopPropagation();
    }
  }
  /* La lista también se recorre con el teclado: tiene el foco y las flechas
     mueven su scroll, no el de la página. */
  function teclasTemas(e) {
    var c = e.currentTarget;
    var saltos = { ArrowDown: 40, ArrowUp: -40, PageDown: c.clientHeight - 40, PageUp: -(c.clientHeight - 40) };
    if (e.key === "Home") { c.scrollTop = 0; e.preventDefault(); return; }
    if (e.key === "End") { c.scrollTop = c.scrollHeight; e.preventDefault(); return; }
    var paso = saltos[e.key];
    if (!paso) return;
    if (c.scrollHeight <= c.clientHeight) return;
    c.scrollTop += paso;
    e.preventDefault();
  }
  function pintarTemas() {
    var c = $("#temas");
    if (!c) return;
    var grupo = grupoTemas();
    c.innerHTML = temasDeGrupo(grupo).map(function (t) {
      return '<button class="tema" type="button" data-tema="' + t[0] + '" aria-pressed="' +
        (estado.tema === t[0]) + '"><i aria-hidden="true"></i><span class="tema-nombre">' + esc(nombreTema(t[0])) + "</span></button>";
    }).join("");
    $$("#temas .tema").forEach(function (b) {
      b.addEventListener("click", function () {
        aplicarTema(b.getAttribute("data-tema"));
        aviso(L("Tema ", "Theme ", "主题 ") + nombreTema(b.getAttribute("data-tema")) + L(" aplicado.", " applied.", " 已应用。"));
      });
    });
    var cont = $("#pref-grupo-temas");
    if (cont) {
      cont.innerHTML = GRUPOS_TEMA.map(function (g) {
        var activo = g === grupo;
        return '<button class="tema-grupo" type="button" data-grupo="' + g + '" aria-pressed="' + activo + '">' +
          esc(nombreGrupo(g)) + '<span class="tema-grupo__n">' + temasDeGrupo(g).length + "</span></button>";
      }).join("");
      $$("#pref-grupo-temas .tema-grupo").forEach(function (b) {
        b.addEventListener("click", function () { cambiarGrupoTemas(b.getAttribute("data-grupo")); });
      });
    }
    marcarMasTemas();
    var sc = $("#pref-tema-claro"), so = $("#pref-tema-oscuro");
    if (sc) {
      sc.innerHTML = temasDeModo("claro").map(function (t) { return '<option value="' + t[0] + '">' + esc(nombreTema(t[0])) + "</option>"; }).join("");
      sc.value = estado.prefs.temaClaro || "clasico";
    }
    if (so) {
      so.innerHTML = temasDeModo("oscuro").map(function (t) { return '<option value="' + t[0] + '">' + esc(nombreTema(t[0])) + "</option>"; }).join("");
      so.value = estado.prefs.temaOscuro || "deepsea";
    }
  }

  /* ---- categorías (etiquetas) de los eventos ----
     Un evento puede llevar una categoría propia aunque no tenga ramo: es el
     «tipo» de Mimo Académics, que se pintaba en cada chip del calendario. La
     categoría se crea desde la ventana del evento o desde el carril, y se
     guarda como {id, nombre}; el nombre es del usuario, no se traduce. */
  function tiposEvento() {
    if (!Array.isArray(estado.eventoTipos)) estado.eventoTipos = [];
    return estado.eventoTipos;
  }
  function tipoEvento(id) {
    var v = String(id || "");
    if (!v) return null;
    return tiposEvento().filter(function (t) { return t.id === v; })[0] || null;
  }
  function nombreTipoEvento(id) {
    var t = tipoEvento(id);
    return t ? t.nombre : "";
  }
  function colorTipoEvento(id) {
    return window.MimoIdentidad ? MimoIdentidad.colorAuto("categoria:" + String(id || "")) : "var(--muted)";
  }
  function slugTipoEvento(nombre) {
    var base = String(nombre || "").toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "").slice(0, 40);
    if (!base) base = "cat-" + (window.MimoIdentidad ? MimoIdentidad.hash(nombre) : Date.now());
    return base;
  }
  function crearTipoEvento(nombre) {
    var limpio = String(nombre || "").trim();
    if (!limpio) return "";
    var mismo = tiposEvento().filter(function (t) {
      return t.nombre.toLowerCase() === limpio.toLowerCase();
    })[0];
    if (mismo) return mismo.id;
    var base = slugTipoEvento(limpio), id = base, n = 2;
    while (tipoEvento(id)) { id = base + "-" + n; n++; }
    tiposEvento().push({ id: id, nombre: limpio });
    return id;
  }
  function normalizarTiposEvento() {
    var vistos = {}, out = [];
    (Array.isArray(estado.eventoTipos) ? estado.eventoTipos : []).forEach(function (t, i) {
      var nombre = String(t && t.nombre || "").trim();
      if (!nombre) return;
      var id = String(t.id || "").trim() || slugTipoEvento(nombre);
      while (vistos[id]) id += "-" + (i + 1);
      vistos[id] = 1;
      out.push({ id: id, nombre: nombre });
    });
    estado.eventoTipos = out;
  }
  function normalizarEventos() {
    normalizarTiposEvento();
    estado.eventos = (estado.eventos || []).map(function (e, i) {
      var tipo = String(e.tipo || "").trim();
      if (tipo && !tipoEvento(tipo)) {
        var id = crearTipoEvento(tipo);
        tipo = id || tipo;
      }
      var ev = conservar({
        id: e.id || "e" + i,
        titulo: e.titulo || "Sin título",
        fecha: e.fecha || hoyISO(),
        hora: e.hora || "",
        contexto: e.contexto || "",
        tipo: "",
        nota: e.nota || ""
      }, e);
      ev.tipo = tipo;
      return ev;
    });
  }
  var calendarioFuentes = {};
  function registrarFuenteCalendario(id, fn) {
    if (typeof fn === "function") calendarioFuentes[id] = fn;
  }
  function eventosBase() {
    return (estado.eventos || []).filter(function (e) { return !/^calif-/.test(String(e.id || "")); });
  }
  function eventosFuente() {
    var out = [];
    Object.keys(calendarioFuentes).forEach(function (id) {
      try {
        var lista = calendarioFuentes[id]();
        (Array.isArray(lista) ? lista : []).forEach(function (e) {
          if (e && e.fecha) out.push(Object.assign({}, e, { origen: id }));
        });
      } catch (e) { if (window.console) console.warn("fuente de calendario " + id, e); }
    });
    return out;
  }
  function eventosTodos() { return eventosBase().concat(eventosFuente()); }
  function eventoPorId(id) { return eventosTodos().filter(function (e) { return e.id === id; })[0] || null; }
  /* El calendario lee los ramos como categorías: no hay que crear una categoría
     por ramo ni asignarle color. El evento ya trae `contexto`; aquí solo se
     resuelve a su código y se respeta el interruptor de la barra lateral. */
  function calRamoOculto(ctx) {
    var c = cursoDeContexto(ctx);
    var codigo = c ? c.codigo : String(ctx || "").trim().toUpperCase();
    if (!codigo) return false;
    return (estado.calRamosOcultos || []).indexOf(codigo) !== -1;
  }
  function eventosCalendario() {
    return eventosTodos().filter(function (e) { return !calRamoOculto(e.contexto); });
  }
  function eventosDe(fecha) {
    return eventosCalendario().filter(function (e) { return e.fecha === fecha; })
      .sort(function (a, b) { return (a.hora || "99:99") < (b.hora || "99:99") ? -1 : 1; });
  }
  function isoFecha(f) {
    return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0") + "-" + String(f.getDate()).padStart(2, "0");
  }
  function semanaDePeriodo(iso) {
    var p = periodoActivoObj();
    if (!p || !Array.isArray(p.semanas) || !p.semanas.length) return null;
    var w = p.semanas.filter(function (x) { return iso >= x.desde && iso <= x.hasta; })[0];
    if (!w) return null;
    var tipo = w.tipo || "clases";
    var clases = p.semanas.filter(function (x) { return (x.tipo || "clases") === "clases"; });
    var idx = clases.indexOf(w);
    return {
      numero: tipo === "clases" && idx >= 0 ? idx + 1 : 0,
      tipo: tipo,
      n: w.n,
      desde: w.desde,
      hasta: w.hasta
    };
  }
  function chipEvento(e) {
    var c = cursoDeContexto(e.contexto);
    var col = c ? colorDeRamo(c) : colorDeContexto(e.contexto);
    var estilo = col ? ' style="--chip:' + col + '"' : "";
    var tipo = tipoEvento(e.tipo);
    var etiqueta = tipo ? '<span class="evento-chip__tag" title="' + esc(tipo.nombre) + '" style="--tag:' + colorTipoEvento(tipo.id) + '">' + esc(tipo.nombre) + "</span>" : "";
    var ico = c ? iconoRamoHTML(c) : "";
    var codigo = c && !col ? '<span class="evento-chip__ramo">' + esc(c.codigo) + "</span>" : "";
    return '<button class="evento-chip' + (col ? " evento-chip--color" : "") + '" type="button" data-evento="' + esc(e.id) + '" title="' + esc(e.titulo) + ' · ' + esc(t("cal.clicDerecho")) + '"' + estilo + ">" +
      (e.hora ? '<b>' + esc(horaTexto(e.hora)) + "</b>" : "") +
      (ico ? '<span class="evento-chip__ico">' + ico + "</span>" : "") +
      '<span class="evento-chip__tit">' + esc(e.titulo) + "</span>" + codigo + etiqueta + "</button>";
  }
  function pintarTiposCalendario() {
    var caja = $("#cal-tipos"); if (!caja) return;
    var cuenta = {};
    eventosTodos().forEach(function (e) { if (e.tipo) cuenta[e.tipo] = (cuenta[e.tipo] || 0) + 1; });
    var tipos = tiposEvento();
    caja.innerHTML = tipos.length ? tipos.map(function (t) {
      return '<span class="cal-tipo" style="--tag:' + colorTipoEvento(t.id) + '"><i aria-hidden="true"></i>' +
        esc(t.nombre) + '<b>' + (cuenta[t.id] || 0) + "</b></span>";
    }).join("") : '<p class="muted">' + esc(L("Sin categorías propias.", "No custom categories.", "没有自定义分类。")) + "</p>";
  }
  /* Los ramos son categorías de primera clase: se listan solos, con su icono y
     su tinte, y la casilla los muestra u oculta en las cinco vistas. Un ramo sin
     color sigue apareciendo con su código y su icono, en gris. */
  function pintarCalRamos() {
    var caja = $("#cal-ramos"); if (!caja) return;
    var cuenta = {};
    eventosTodos().forEach(function (e) {
      var c = cursoDeContexto(e.contexto);
      if (c) cuenta[c.codigo] = (cuenta[c.codigo] || 0) + 1;
    });
    var lista = (estado.cursos || []).filter(function (c) {
      return c.enMalla !== false && (c.enCurso || cuenta[c.codigo]);
    }).sort(function (a, b) { return a.codigo < b.codigo ? -1 : 1; });
    if (!lista.length) {
      caja.innerHTML = '<p class="muted">' + esc(L("Sin ramos. Créalos en Malla y aparecerán aquí.", "No courses. Create them in the plan and they will appear here.", "没有课程。在规划中创建后会显示在这里。")) + "</p>";
      return;
    }
    caja.innerHTML = lista.map(function (c) {
      var col = colorDeRamo(c) || "var(--muted)";
      var ico = iconoRamoHTML(c) || '<i aria-hidden="true"></i>';
      var n = cuenta[c.codigo] || 0;
      return '<button class="cal-tipo cal-ramo" type="button" data-cal-ramo="' + esc(c.codigo) +
        '" style="--tag:' + col + '" aria-pressed="' + (!calRamoOculto(c.codigo)) + '" title="' +
        esc(c.codigo + " — " + c.nombre) + '">' + ico + '<span>' + esc(c.codigo) + "</span><b>" + n + "</b></button>";
    }).join("");
    $$("#cal-ramos [data-cal-ramo]").forEach(function (b) {
      b.addEventListener("click", function () {
        var cod = b.getAttribute("data-cal-ramo");
        var ocultos = estado.calRamosOcultos || [];
        var i = ocultos.indexOf(cod);
        if (i >= 0) ocultos.splice(i, 1); else ocultos.push(cod);
        estado.calRamosOcultos = ocultos;
        guardar(); pintarCalendario();
      });
    });
  }
  function pintarContextosCursos() {
    var dl = $("#contextos-ramos"); if (!dl) return;
    dl.innerHTML = cursosEnCurso()
      .map(function (c) { return '<option value="' + esc(c.codigo) + '">' + esc(c.nombre) + "</option>"; }).join("");
  }
  function _calTituloMes(y, m) {
    var nombre = new Date(y, m, 1).toLocaleDateString(localeActual(), { month: "long" });
    nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
    return idioma() === "zh" ? y + "年" + (m + 1) + "月" : nombre + " " + y;
  }
  function _calDiasLunes() {
    var d = (DIAS_SEMANA[idioma()] || DIAS_SEMANA.es).slice();
    d.push(d.shift()); // la semana del periodo empieza en lunes
    return d;
  }
  function _calPeriodoDeFecha(iso) {
    return (estado.periodos || []).filter(function (p) {
      return (p.semanas || []).some(function (w) { return iso >= w.desde && iso <= w.hasta; });
    })[0] || null;
  }
  function _calEtiquetaSemana(w) {
    if (!w) return "—";
    if (w.tipo === "receso") return "REC";
    if (w.tipo === "examenes") return "EX";
    return "S" + w.n;
  }
  function _calSemanaActualDe(p) {
    if (!p || !Array.isArray(p.semanas)) return null;
    return p.semanas.filter(function (w) { return hoyISO() >= w.desde && hoyISO() <= w.hasta; })[0] || null;
  }
  function _calSemanasVisibles(p) {
    if (!p || !Array.isArray(p.semanas) || !p.corteActual) return p ? (p.semanas || []) : [];
    var actual = _calSemanaActualDe(p);
    if (!actual) return p.semanas;
    var i = p.semanas.indexOf(actual);
    return i > 0 ? p.semanas.slice(i) : p.semanas;
  }
  function _calSemanaCortada(p, sem) {
    if (!p || !p.corteActual || !sem) return false;
    var actual = _calSemanaActualDe(p);
    return !!(actual && sem.desde < actual.desde);
  }
  function _calMinutosSemana(w) {
    var total = 0;
    sesionesActuales(estado.sesiones).forEach(function (s) {
      if (s.fecha >= w.desde && s.fecha <= w.hasta) total += Number(s.minutos) || 0;
    });
    return total;
  }
  function _calBarraSemana(w, total, maximo) {
    if (!total) return "";
    var por = {};
    sesionesActuales(estado.sesiones).forEach(function (s) {
      if (s.fecha >= w.desde && s.fecha <= w.hasta) {
        var k = s.ramo || "_";
        por[k] = (por[k] || 0) + (Number(s.minutos) || 0);
      }
    });
    var segs = Object.keys(por).map(function (k) {
      var c = k === "_" ? null : ramoPorCodigo(k);
      var color = c ? (colorDeRamo(c) || "var(--muted)") : "var(--muted)";
      return '<i style="width:' + (por[k] / total * 100).toFixed(2) + "%;background:" + color + '"></i>';
    }).join("");
    return '<div class="cal-barra" style="width:' + Math.max(8, total / Math.max(1, maximo) * 100).toFixed(1) + '%">' + segs + "</div>";
  }
  function _calMoverPeriodo(delta) {
    var ps = estado.periodos || [];
    if (ps.length < 2) return;
    var i = ps.map(function (p) { return p.id; }).indexOf(estado.periodoActivo);
    if (i < 0) i = 0;
    estado.periodoActivo = ps[(i + delta + ps.length) % ps.length].id;
    guardar(); pintarPeriodo();
  }
  function _calAlternarCorte() {
    var p = periodoActivoObj();
    if (!p) return;
    p.corteActual = !p.corteActual;
    guardar(); pintarCalendario();
  }
  function _calMover(delta) {
    if (vistaCalendario === "anio") calCursor.setFullYear(calCursor.getFullYear() + delta);
    else if (vistaCalendario === "semestre") _calMoverPeriodo(delta);
    else if (vistaCalendario === "semana") calCursor.setDate(calCursor.getDate() + delta * 7);
    else calCursor.setMonth(calCursor.getMonth() + delta);
    pintarCalendario();
  }
  function _calIrHoy() {
    calCursor = new Date();
    if (vistaCalendario === "semestre") {
      var p = _calPeriodoDeFecha(hoyISO());
      if (p && p.id !== estado.periodoActivo) { estado.periodoActivo = p.id; guardar(); pintarPeriodo(); }
      else pintarCalendario();
      var actual = document.querySelector("#cal-semestre tr.actual");
      if (actual && actual.scrollIntoView) actual.scrollIntoView({ block: "center" });
      return;
    }
    pintarCalendario();
  }
  function _calMesHTML() {
    var y = calCursor.getFullYear(), m = calCursor.getMonth();
    var primero = new Date(y, m, 1);
    var domingo = (estado.prefs || {}).inicioSemana === "domingo";
    var offset = domingo ? primero.getDay() : (primero.getDay() + 6) % 7;
    var inicio = new Date(y, m, 1 - offset);
    var dias = diasSemana(), periodoCal = periodoActivoObj();
    var conSemana = !!(periodoCal && Array.isArray(periodoCal.semanas) && periodoCal.semanas.length);
    var visibles = 0;
    var html = (conSemana ? '<div class="cal-dow cal-dow--sem">' + esc(t("cal.semana")) + "</div>" : "") +
      dias.map(function (d) { return '<div class="cal-dow">' + esc(d) + "</div>"; }).join("");
    for (var i = 0; i < 42; i++) {
      var f = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
      var iso = isoFecha(f);
      var sem = semanaDePeriodo(iso) || semanaDePeriodo(isoFecha(new Date(f.getTime() + 3 * 86400000)));
      if (sem && _calSemanaCortada(periodoCal, sem)) sem = null;
      if (i % 7 === 0 && conSemana) {
        if (sem) {
          var titulo = sem.numero ? tf("cal.tituloSemana", { n: sem.numero }) : sem.tipo === "receso" ? t("cal.tituloReceso") : t("cal.tituloExamenes");
          html += '<button class="cal-sem-col tipo-' + sem.tipo + '" type="button" data-semana="' + esc(sem.desde) + '" title="' + esc(titulo + ". " + t("cal.clicTipo")) + '">' + _calEtiquetaSemana(sem) + "</button>";
        } else {
          html += '<div class="cal-sem-col" title="' + esc(t("cal.fueraPeriodo")) + '">—</div>';
        }
      }
      var evs = eventosDe(iso);
      if (f.getMonth() === m) visibles += evs.length;
      var marca = "";
      if (sem && (sem.tipo === "receso" || sem.tipo === "examenes")) {
        marca = '<span class="cal-marca cal-marca-' + sem.tipo + '">' + esc(sem.tipo === "receso" ? t("cal.receso") : t("cal.examenes")) + "</span>";
      }
      html += '<div class="cal-dia' + (f.getMonth() !== m ? " fuera" : "") + (iso === hoyISO() ? " hoy" : "") +
        (sem ? " sem-" + sem.tipo : "") + '" data-cal-dia="' + iso + '"><span class="cal-num">' + f.getDate() + "</span>" + marca +
        '<div class="cal-evs">' + evs.map(chipEvento).join("") + "</div></div>";
    }
    return { html: html, visibles: visibles, clase: "cal-grid cal-grid--mes" + (conSemana ? " cal-grid--con-semana" : "") };
  }
  function _calAnioHTML() {
    var y = calCursor.getFullYear(), total = 0, periodoAnio = periodoActivoObj();
    var html = "";
    for (var m = 0; m < 12; m++) {
      var primero = new Date(y, m, 1);
      var domingo = (estado.prefs || {}).inicioSemana === "domingo";
      var offset = domingo ? primero.getDay() : (primero.getDay() + 6) % 7;
      var diasEnMes = new Date(y, m + 1, 0).getDate();
      html += '<section class="cal-mes"><div class="cal-mes-tit">' + esc(_calTituloMes(y, m)) + '</div><div class="cal-mes-grid">' +
        diasSemana().map(function (d) { return '<span class="cal-mes-cab">' + esc(d.slice(0, 2)) + "</span>"; }).join("");
      for (var i = 0; i < offset; i++) html += '<span class="cal-mes-cel vacia"></span>';
      for (var d = 1; d <= diasEnMes; d++) {
        var f = new Date(y, m, d), iso = isoFecha(f), evs = eventosDe(iso), sem = semanaDePeriodo(iso);
        if (sem && _calSemanaCortada(periodoAnio, sem)) sem = null;
        if (evs.length) total += evs.length;
        html += '<button class="cal-mes-cel num' + (evs.length ? " con" : "") + (sem ? " sem-" + sem.tipo : "") +
          '" type="button" data-cal-dia="' + iso + '" title="' + esc(t("cal.verMes") + " " + iso) + '">' + d +
          (evs.length ? '<i class="dot"></i>' : "") + "</button>";
      }
      html += "</div></section>";
    }
    return { html: html, visibles: total };
  }
  function _calSemestreHTML() {
    var p = periodoActivoObj();
    if (!p || !Array.isArray(p.semanas) || !p.semanas.length) {
      return { html: '<p class="empty">' + esc(t("cal.sinPeriodo")) + "</p>", visibles: 0 };
    }
    var dias = _calDiasLunes(), filas = [], maximo = 0, total = 0;
    var semanas = _calSemanasVisibles(p);
    semanas.forEach(function (w) {
      var min = _calMinutosSemana(w);
      maximo = Math.max(maximo, min);
      var celdas = [];
      for (var k = 0; k < 7; k++) {
        var f = new Date(w.desde + "T12:00:00");
        f.setDate(f.getDate() + k);
        var iso = isoFecha(f), evs = eventosDe(iso);
        total += evs.length;
        celdas.push('<td class="cal-sem-dia">' + evs.map(chipEvento).join("") + "</td>");
      }
      var rango = new Date(w.desde + "T12:00:00").toLocaleDateString(localeActual(), { day: "2-digit", month: "short" }) +
        " – " + new Date(w.hasta + "T12:00:00").toLocaleDateString(localeActual(), { day: "2-digit", month: "short" });
      var actual = hoyISO() >= w.desde && hoyISO() <= w.hasta;
      var pasada = hoyISO() > w.hasta;
      filas.push('<tr class="' + (actual ? "actual " : "") + (pasada ? "pasada " : "") + 'tipo-' + (w.tipo || "clases") + '">' +
        '<td class="cal-sem-bl"><b>' + _calEtiquetaSemana(w) + '</b><span class="cal-sem-rango">' + esc(rango) + "</span></td>" +
        celdas.join("") + '<td class="cal-sem-est"><b>' + esc(fmtHoras(min)) + "</b><span>" + esc(t("cal.estudio")) + "</span>" +
        _calBarraSemana(w, min, maximo) + "</td></tr>");
    });
    var tabla = '<div class="cal-sem-scroll"><table class="cal-sem"><thead><tr><th class="cal-sem-bl">' + esc(t("cal.semanaLarga")) + "</th>" +
      dias.map(function (d) { return "<th>" + esc(d) + "</th>"; }).join("") +
      '<th class="cal-sem-est">' + esc(t("cal.estudio")) + "</th></tr></thead><tbody>" + filas.join("") + "</tbody></table></div>";
    return { html: tabla, visibles: total };
  }
  function pintarCalendario() {
    normalizarEventos();
    pintarContextosCursos();
    pintarCalRamos();
    pintarTiposCalendario();
    var y = calCursor.getFullYear(), m = calCursor.getMonth();
    var total = eventosCalendario().length;
    $("#kpi-eventos").textContent = String(total);
    $("#kpi-tareas").textContent = String(estado.tareas.filter(function (t) { return t.fecha; }).length);
    var minReg = (estado.sesiones || []).reduce(function (a, s) { return a + (Number(s.minutos) || 0); }, 0);
    if ($("#kpi-horas")) $("#kpi-horas").textContent = fmtHoras(minReg);
    $$("#vista-calendario button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-cal-vista") === vistaCalendario);
    });
    var grid = $("#cal-grid"), anio = $("#cal-anio"), semestre = $("#cal-semestre");
    var esMes = vistaCalendario === "mes", esSemana = vistaCalendario === "semana";
    var esAnio = vistaCalendario === "anio", esSemestre = vistaCalendario === "semestre";
    grid.hidden = !(esMes || esSemana);
    anio.hidden = !esAnio;
    semestre.hidden = !esSemestre;
    var visibles = 0;
    if (esAnio) {
      var a = _calAnioHTML();
      anio.innerHTML = a.html; visibles = a.visibles;
      $("#cal-mes-titulo").textContent = idioma() === "zh" ? y + "年" : String(y);
    } else if (esSemestre) {
      var sm = _calSemestreHTML(), p = periodoActivoObj();
      semestre.innerHTML = sm.html; visibles = sm.visibles;
      $("#cal-mes-titulo").textContent = p ? p.nombre : t("cal.sinPeriodo");
    } else if (esSemana) {
      var lunes = new Date(calCursor.getFullYear(), calCursor.getMonth(), calCursor.getDate());
      var domingo = (estado.prefs || {}).inicioSemana === "domingo";
      lunes.setDate(lunes.getDate() - (domingo ? lunes.getDay() : ((lunes.getDay() + 6) % 7)));
      var dias = diasSemana();
      grid.className = "cal-grid cal-grid--semana";
      var semSemana = semanaDePeriodo(isoFecha(lunes)) || semanaDePeriodo(isoFecha(new Date(lunes.getTime() + 3 * 86400000)));
      var rotuloSemana = semSemana ? (semSemana.numero ? " · S" + semSemana.numero : semSemana.tipo === "receso" ? " · " + t("cal.receso") : semSemana.tipo === "examenes" ? " · " + t("cal.examenes") : "") : "";
      $("#cal-mes-titulo").textContent = t("cal.semanaDel") + " " + lunes.getDate() + "/" + (lunes.getMonth() + 1) + rotuloSemana;
      grid.innerHTML = dias.map(function (d, i) {
        var f = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i);
        var iso = isoFecha(f), evs = eventosDe(iso); visibles += evs.length;
        return '<div class="cal-semana-dia' + (iso === hoyISO() ? " hoy" : "") + '" data-cal-dia="' + iso + '"><b>' + esc(d) + " " + f.getDate() + "</b>" +
          (evs.length ? evs.map(chipEvento).join("") : '<span class="cal-vacio-dia">—</span>') + "</div>";
      }).join("");
    } else {
      var mes = _calMesHTML();
      grid.className = mes.clase; grid.innerHTML = mes.html; visibles = mes.visibles;
      $("#cal-mes-titulo").textContent = _calTituloMes(y, m);
    }
    $("#cal-cuenta").textContent = visibles + " " + t(visibles === 1 ? "cal.evento" : "cal.eventos");
    if ($("#btn-hoy")) $("#btn-hoy").setAttribute("title", esAnio ? t("cal.esteAnio") : esSemestre ? t("cal.esteSemestre") : esSemana ? t("cal.estaSemana") : t("cal.esteMes"));
    var pActivo = periodoActivoObj(), btnCorte = $("#cal-corte");
    if (btnCorte) {
      var cortado = !!(pActivo && pActivo.corteActual);
      btnCorte.setAttribute("aria-pressed", cortado ? "true" : "false");
      btnCorte.classList.toggle("on", cortado);
      btnCorte.disabled = !pActivo;
      btnCorte.title = pActivo ? t("cal.corteAyuda") : t("cal.sinPeriodo");
    }
    $("#cal-vacio").hidden = visibles > 0;
    $$("#cal-grid [data-semana]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        cambiarTipoSemanaCalendario(b.getAttribute("data-semana"));
      });
    });
    $$("#cal-anio [data-cal-dia]").forEach(function (b) {
      b.addEventListener("click", function () {
        var iso = b.getAttribute("data-cal-dia");
        calCursor = new Date(iso + "T12:00:00");
        vistaCalendario = "mes"; estado.vistaCalendario = "mes";
        guardar(); pintarCalendario();
      });
    });
    $$("#cal-grid [data-evento], #cal-anio [data-evento], #cal-semestre [data-evento]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-evento");
        if (/^tarea-/.test(String(id || ""))) { abrirTarea(String(id).slice(6)); return; }
        estado.eventoSel = id;
        var ctx = ctxDe(b);
        estado.panel[ctx] = "detalle";
        guardar(); pintarPanelDe(ctx); pintarCalendario();
        abrirPanel();
      });
    });
  }
  /* El evento se edita en la ventana única (js/nucleo/modal.js): la sección ya no
     lleva formulario propio. Campos, orden y validación son los de antes. */
  function abrirEvento(ev, fecha) {
    normalizarEventos();
    formEventoId = ev ? ev.id : null;
    var opcionesTipo = [{ v: "", t: L("Sin categoría", "No category", "无分类") }];
    tiposEvento().forEach(function (tp) { opcionesTipo.push({ v: tp.id, t: tp.nombre }); });
    if (ev && ev.tipo && !tipoEvento(ev.tipo)) opcionesTipo.push({ v: ev.tipo, t: ev.tipo });
    MimoModal.abrir({
      id: "evento",
      titulo: ev ? L("Editar evento", "Edit event", "编辑事件") : L("Nuevo evento", "New event", "新建事件"),
      sub: ev ? L("Cambia lo que haga falta; se guarda al confirmar.", "Change what you need; it is saved when you confirm.", "按需修改，确认后保存。")
              : L("Con el título basta; la fecha y la hora pueden quedar para después.", "The title is enough; date and time can wait.", "标题即可，日期和时间可以稍后补。"),
      campos: [
        { id: "evento-titulo", etiqueta: L("Título", "Title", "标题"), valor: ev ? ev.titulo : "", ph: L("Título del evento", "Event title", "事件标题") },
        { id: "evento-fecha", etiqueta: L("Fecha", "Date", "日期"), tipo: "date", valor: ev ? ev.fecha : (fecha || hoyISO()) },
        { id: "evento-hora", etiqueta: L("Hora", "Time", "时间"), tipo: "time", valor: ev ? ev.hora : "" },
        { id: "evento-tipo", etiqueta: L("Categoría", "Category", "分类"), tipo: "select", valor: ev ? ev.tipo : "", opciones: opcionesTipo },
        { id: "evento-tipo-nuevo", etiqueta: L("Nueva categoría (opcional)", "New category (optional)", "新分类（可选）"), valor: "", ph: L("Ej.: Laboratorio, Cumpleaños", "E.g.: Lab, Birthday", "例如：实验室、生日"), ayuda: L("Se crea y se asigna a este evento.", "It is created and assigned to this event.", "将创建并分配给此事件。") },
        { id: "evento-contexto", etiqueta: L("Contexto (opcional)", "Context (optional)", "情境（可选）"), valor: ev ? ev.contexto : "", lista: "contextos-ramos", ph: L("Ramo o lugar", "Course or place", "课程或地点") },
        { tipo: "html", html: window.MimoEditorMD ? MimoEditorMD.campoHTML({ id: "evento-nota", L: L, filas: 4 }) : "" },
        { tipo: "html", html: ev ? "" : '<label class="campo"><span>' + esc(L("Guardar como", "Save as", "保存为")) + '</span><select class="entrada" id="evento-destino"><option value="evento">' + esc(L("Evento del calendario", "Calendar event", "日历事件")) + '</option><option value="tarea">' + esc(L("Tarea", "Task", "任务")) + '</option></select><small class="muted">' + esc(L("La tarea se puede editar después en Tareas.", "The task can be edited later in Tasks.", "该任务之后可在任务中编辑。")) + "</small></label>" }
      ],
      guardar: ev ? L("Guardar", "Save", "保存") : L("Crear evento", "Create event", "创建事件"),
      despues: function (form) {
        if (window.MimoEditorMD) MimoEditorMD.montar(form, { id: "evento-nota", L: L, valor: ev ? (ev.nota || "") : "" });
      },
      onGuardar: guardarEventoDesdeVentana
    });
  }
  function abrirCategoriaEvento() {
    MimoModal.abrir({
      id: "categoria",
      titulo: L("Nueva categoría", "New category", "新分类"),
      sub: L("Agrupa eventos sueltos sin depender de un ramo. Después se elige en cada evento.", "Groups standalone events without a course. Then pick it in each event.", "无需课程即可归类独立事件。之后可在每个事件中选择。"),
      campos: [
        { id: "categoria-nombre", etiqueta: L("Nombre", "Name", "名称"), valor: "", ph: L("Ej.: Laboratorio, Cumpleaños", "E.g.: Lab, Birthday", "例如：实验室、生日") }
      ],
      guardar: L("Crear categoría", "Create category", "创建分类"),
      onGuardar: function () {
        var nombre = $("#categoria-nombre").value.trim();
        if (!nombre) { $("#categoria-nombre").focus(); return false; }
        crearTipoEvento(nombre);
        guardar(); pintarCalendario();
        aviso(L("Categoría creada.", "Category created.", "分类已创建。"));
        return true;
      }
    });
  }
  function guardarEventoDesdeVentana() {
    var titulo = $("#evento-titulo").value.trim();
    if (!titulo) { $("#evento-titulo").focus(); return false; }
    var destino = $("#evento-destino") ? $("#evento-destino").value : "evento";
    if (!formEventoId && destino === "tarea") {
      var nueva = {
        id: "t" + Date.now(), titulo: titulo, tipo: "tarea", padre_id: null,
        estado: "pendiente", hecha: false, prioridad: "media",
        fecha: $("#evento-fecha").value || hoyISO(), hora: $("#evento-hora").value || "",
        enCalendario: true, contexto: $("#evento-contexto").value.trim(),
        nota: $("#evento-nota") ? $("#evento-nota").value : "",
        recurrencia: null, orden: estado.tareas.length, creada: new Date().toISOString()
      };
      estado.tareas.push(nueva);
      estado.tareaSel = nueva.id;
      guardar(); pintarTareas(); pintarCalendario(); pintarPanel();
      aviso(L("Tarea creada con los datos del calendario.", "Task created from the calendar data.", "已用日历数据创建任务。"));
      return true;
    }
    var ev = formEventoId ? eventoPorId(formEventoId) : null;
    if (!ev) {
      ev = { id: "e" + Date.now() };
      estado.eventos.push(ev);
    }
    ev.titulo = titulo;
    ev.fecha = $("#evento-fecha").value || hoyISO();
    ev.hora = $("#evento-hora").value;
    var nuevaCat = $("#evento-tipo-nuevo").value.trim();
    ev.tipo = nuevaCat ? crearTipoEvento(nuevaCat) : $("#evento-tipo").value;
    ev.contexto = $("#evento-contexto").value.trim();
    ev.nota = $("#evento-nota") ? $("#evento-nota").value : (ev.nota || "");
    estado.eventoSel = ev.id;
    estado.panel[pantalla] = "detalle";
    formEventoId = null;
    guardar(); pintarCalendario(); pintarPanel();
    aviso(L("Evento guardado.", "Event saved.", "事件已保存。"));
    return true;
  }
  function borrarEvento(id) {
    var ev = eventoPorId(id); if (!ev) return;
    if (!window.confirm(L("¿Borrar \"" + ev.titulo + "\"?", "Delete \"" + ev.titulo + "\"?", "删除“" + ev.titulo + "”？"))) return;
    var copia = Object.assign({}, ev);
    estado.eventos = estado.eventos.filter(function (e) { return e.id !== id; });
    if (estado.eventoSel === id) estado.eventoSel = null;
    guardar(); pintarCalendario(); pintarPanel();
    aviso(L("Evento borrado.", "Event deleted.", "事件已删除。"), function () {
      estado.eventos.push(copia); estado.eventoSel = copia.id; guardar(); pintarCalendario(); pintarPanel(); aviso(L("Evento restaurado.", "Event restored.", "事件已恢复。"));
    });
  }

  function hoyISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function selloLocal() {
    var d = new Date();
    return hoyISO() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function normalizarTareas() {
    estado.tareas = (estado.tareas || []).map(function (t, i) {
      var e = t.estado || (t.hecha ? "hecha" : "pendiente");
      var rec = null;
      if (window.MimoRecurrencia && t.recurrencia && typeof t.recurrencia === "object") {
        rec = MimoRecurrencia.normalizar(Object.assign({}, t.recurrencia, {
          desde: t.recurrencia.desde || t.fecha || ""
        }));
        if (rec && !rec.desde) rec = null;
      }
      var tarea = conservar({
        id: t.id || "t" + i,
        titulo: t.titulo || "Sin título",
        tipo: t.tipo === "proyecto" ? "proyecto" : "tarea",
        padre_id: t.padre_id || null,
        estado: e,
        hecha: e === "hecha",
        hechaEn: t.hechaEn || (e === "hecha" ? (t.fecha || "") : ""),
        prioridad: t.prioridad || "media",
        fecha: t.fecha || "",
        hora: t.hora || "",
        enCalendario: t.enCalendario === true,
        contexto: t.contexto || "",
        nota: t.nota || "",
        recurrencia: rec,
        orden: typeof t.orden === "number" ? t.orden : i,
        creada: t.creada || ""
      }, t);
      /* `situacion` es la variable de fecha de la tarea: atrasada, en_fecha o
         sin_fecha. Se recalcula en cada normalización; se guarda para que los
         vínculos y las pruebas lean lo mismo que pinta el tablero. */
      tarea.situacion = situacionDe(tarea, undefined, tarea.hecha);
      return tarea;
    });
  }
  function tareaPorId(id) { return estado.tareas.filter(function (t) { return t.id === id; })[0] || null; }
  /* ---- motor de repetición: la tarea es la serie; cada fecha es una ocurrencia ---- */
  function esRecurrente(t) { return !!(t && t.recurrencia && t.recurrencia.frecuencia && window.MimoRecurrencia); }
  function itemDe(t, fecha) {
    if (!t) return null;
    var rec = esRecurrente(t);
    var iso = fecha || (rec ? "" : t.fecha || "");
    var hecha = rec ? !!(t.recurrencia.hechas && t.recurrencia.hechas[iso]) : !!t.hecha;
    var it = {
      t: t, fecha: iso, hecha: hecha, serie: rec,
      clave: t.id + "@" + (iso || "sin-fecha"),
      hechaEn: hecha ? (rec ? iso : (t.hechaEn || t.fecha || "")) : ""
    };
    it.situacion = situacionDe(t, iso, hecha);
    return it;
  }
  /* Todas las ocurrencias que caen entre dos fechas, incluidas las de una serie.
     Es la única puerta que usan el tablero, la barra y «Hoy». */
  function itemsEntre(desde, hasta, tareas) {
    var out = [];
    (tareas || estado.tareas || []).forEach(function (t) {
      if (esRecurrente(t)) {
        MimoRecurrencia.ocurrenciasEntre(t.recurrencia, desde, hasta).forEach(function (iso) { out.push(itemDe(t, iso)); });
      } else if (t.fecha && t.fecha >= desde && t.fecha <= hasta) {
        out.push(itemDe(t, t.fecha));
      }
    });
    return out.sort(function (a, b) {
      return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : ((a.t.orden || 0) - (b.t.orden || 0));
    });
  }
  function proximaDe(t) {
    return esRecurrente(t) ? MimoRecurrencia.proxima(t.recurrencia, hoyISO()) : (t.fecha || "");
  }
  function proximaPendienteDe(t) {
    return esRecurrente(t) ? MimoRecurrencia.proximaPendiente(t.recurrencia, hoyISO()) : (t.fecha || "");
  }
  /* La primera ocurrencia pendiente de una serie, mirando también hacia atrás.
     `proximaPendienteDe` empieza hoy y por eso no ve lo que quedó vencido. */
  function primeraPendienteDe(t) {
    if (!esRecurrente(t)) return t.fecha || "";
    var rec = t.recurrencia;
    if (!rec.desde) return "";
    var hoy = hoyISO();
    var occ = MimoRecurrencia.ocurrenciasEntre(rec, rec.desde, hoy);
    for (var i = 0; i < occ.length; i++) {
      if (!(rec.hechas && rec.hechas[occ[i]])) return occ[i];
    }
    return MimoRecurrencia.proximaPendiente(rec, hoy) || "";
  }
  function fechaReferenciaTarea(t) {
    return esRecurrente(t) ? primeraPendienteDe(t) : (t.fecha || "");
  }
  /* Tres situaciones de una tarea abierta: atrasada, en fecha o sin fecha.
     La hecha es otra cosa: se guarda aparte y no se mezcla con la fecha. */
  function situacionDe(t, fecha, hecha) {
    var f = fecha === undefined ? fechaReferenciaTarea(t) : (fecha || "");
    var h = hecha === undefined
      ? (esRecurrente(t) ? !!(f && t.recurrencia.hechas && t.recurrencia.hechas[f]) : !!t.hecha)
      : !!hecha;
    if (h) return "hecha";
    if (f) return f < hoyISO() ? "atrasada" : "en_fecha";
    if (esRecurrente(t) && MimoRecurrencia.serieCompleta && MimoRecurrencia.serieCompleta(t.recurrencia)) return "hecha";
    return "sin_fecha";
  }
  function etiquetaSituacion(s) {
    if (s === "atrasada") return L("Atrasada", "Overdue", "已逾期");
    if (s === "sin_fecha") return L("Sin fecha", "No date", "无日期");
    if (s === "hecha") return L("Hecha", "Done", "已完成");
    return L("En fecha", "On schedule", "按期");
  }
  function claveTarea(t, fecha) {
    var f = fecha === undefined ? (t.fecha || "") : (fecha || "");
    return t.id + "@" + (f || "sin-fecha");
  }
  function ordenarItems(a, b) {
    return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : ((a.t.orden || 0) - (b.t.orden || 0));
  }
  function sinDuplicados(items) {
    var vistos = {};
    return items.filter(function (i) {
      var k = i.clave || claveTarea(i.t, i.fecha);
      if (vistos[k]) return false;
      vistos[k] = 1;
      return true;
    });
  }
  /* Lo abierto que ya pasó de fecha: una tarjeta por tarea, y en una serie
     solo su ocurrencia pendiente más antigua. */
  function itemsAtrasados(tareas) {
    var out = [];
    (tareas || estado.tareas || []).forEach(function (t) {
      if (esRecurrente(t)) {
        var f = primeraPendienteDe(t);
        if (f && f < hoyISO()) out.push(itemDe(t, f));
      } else if (!t.hecha && t.fecha && t.fecha < hoyISO()) {
        out.push(itemDe(t, t.fecha));
      }
    });
    return sinDuplicados(out).sort(ordenarItems);
  }
  function itemsHoy(tareas) {
    var out = itemsAtrasados(tareas);
    itemsEntre(hoyISO(), hoyISO(), tareas).forEach(function (i) { if (!i.hecha) out.push(i); });
    return sinDuplicados(out).sort(ordenarItems);
  }
  /* Hechas por fecha de cierre, no por fecha de vencimiento: una tarea vieja
     que se completa hoy tiene que aparecer en la semana en que se cerró. */
  function itemsHechosSemana(tareas, desde, hasta) {
    var out = [];
    (tareas || estado.tareas || []).forEach(function (t) {
      if (esRecurrente(t)) {
        MimoRecurrencia.ocurrenciasEntre(t.recurrencia, desde, hasta).forEach(function (iso) {
          if (t.recurrencia.hechas && t.recurrencia.hechas[iso]) out.push(itemDe(t, iso));
        });
      } else if (t.hecha) {
        var f = t.hechaEn || t.fecha || "";
        if (f >= desde && f <= hasta) out.push(itemDe(t, t.fecha || ""));
      }
    });
    return sinDuplicados(out).sort(ordenarItems);
  }
  /* Lo que queda más allá de la semana visible: una tarea suelta con fecha
     posterior al domingo, o la próxima ocurrencia pendiente de una serie.
     Se ordena por fecha y luego por el orden manual de la tarea. */
  function itemsFuturos(tareas, despuesDe) {
    var out = [];
    (tareas || estado.tareas || []).forEach(function (t) {
      if (esRecurrente(t)) {
        var f = primeraPendienteDe(t);
        if (f && f > despuesDe) out.push(itemDe(t, f));
      } else if (!t.hecha && t.fecha && t.fecha > despuesDe) {
        out.push(itemDe(t, t.fecha));
      }
    });
    return sinDuplicados(out).sort(ordenarItems);
  }
  function hijosDe(id) { return estado.tareas.filter(function (t) { return t.padre_id === id; }); }
  function raicesTareas() {
    return estado.tareas.filter(function (t) { return !t.padre_id || !tareaPorId(t.padre_id); });
  }
  function profundidad(t) {
    var n = 0, p = t.padre_id, visto = {};
    while (p && !visto[p]) { visto[p] = 1; n++; var x = tareaPorId(p); p = x ? x.padre_id : null; }
    return n;
  }
  function descendientes(t) {
    var out = [], pila = hijosDe(t.id).slice();
    while (pila.length) {
      var x = pila.shift(); out.push(x);
      hijosDe(x.id).forEach(function (h) { pila.push(h); });
    }
    return out;
  }
  function progreso(t) {
    var ds = descendientes(t), hechas = ds.filter(function (x) { return x.hecha; }).length;
    var total = ds.length;
    return { total: total, hechas: hechas, pct: total ? Math.round(hechas / total * 100) : (t.hecha ? 100 : 0) };
  }
  function progresoDeTarea(id) {
    if (!window.MimoBloqueProgreso || !MimoBloqueProgreso.resumenTarea) return null;
    return MimoBloqueProgreso.resumenTarea(estado, id);
  }
  function etiquetaPrioridad(p) {
    return p === "alta" ? L("Alta", "High", "高") : p === "baja" ? L("Baja", "Low", "低") : L("Media", "Medium", "中");
  }
  function fechaCorta(f) {
    if (!f) return L("sin fecha", "no date", "无日期");
    if (f === hoyISO()) return L("hoy", "today", "今天");
    var p = f.split("-");
    return p.length === 3 ? p[2] + "/" + p[1] : f;
  }
  function filaTarea(t, nivel, item) {
    var p = progreso(t), hijos = hijosDe(t.id), rec = esRecurrente(t);
    var prox = rec ? primeraPendienteDe(t) : (t.fecha || "");
    var fechaItem = item ? item.fecha : (rec ? (prox || "") : (t.fecha || ""));
    var hecho = item ? item.hecha : (rec ? !!(fechaItem && t.recurrencia.hechas[fechaItem]) : !!t.hecha);
    var sit = item ? item.situacion : situacionDe(t, fechaItem, hecho);
    var puedeMarcar = !rec || !!prox;
    var fechaTxt = rec ? (prox ? fechaCorta(prox) : L("serie terminada", "series ended", "系列已结束")) : fechaCorta(t.fecha);
    if (t.hora) fechaTxt += " · " + horaTexto(t.hora);
    var serieBadge = rec
      ? ' <small class="tarea-serie" title="' + esc(resumenRecurrencia(t.recurrencia)) + '">↻ ' + esc(etiquetaCortaRecurrencia(t.recurrencia)) + "</small>"
      : "";
    var sub = t.tipo === "proyecto"
      ? '<span class="tarea-progreso" title="' + esc(L(p.hechas + " de " + p.total, p.hechas + " of " + p.total, p.hechas + "/" + p.total)) + '"><i style="width:' + p.pct + '%"></i></span><small class="tarea-pct">' + p.pct + "%</small>"
      : "";
    var html = '<div class="tarea-fila' + (estado.tareaSel === t.id ? " sel" : "") + (sit === "atrasada" ? " tarea-fila--atrasada" : "") + '" data-tarea="' + t.id + '" data-fecha="' + esc(fechaItem) + '" data-clave="' + esc(item ? item.clave : claveTarea(t, fechaItem)) + '" data-situacion="' + sit + '" role="button" tabindex="0" title="' + esc(tr("cal.clicDerecho")) + '" style="--nivel:' + nivel + '">' +
      '<button class="tarea-check' + (hecho ? " hecha" : "") + '" type="button" data-check="' + t.id + '" data-fecha="' + esc(fechaItem) + '"' + (puedeMarcar ? "" : " disabled") + ' aria-label="' + esc(hecho ? L("Marcar abierta", "Mark open", "标为未完成") : L("Marcar hecha", "Mark done", "标为完成")) + '">' + (hecho ? "✓" : "") + "</button>" +
      '<span class="tarea-nom' + (hecho ? " hecha" : "") + '">' + esc(t.titulo) + (t.tipo === "proyecto" ? ' <small class="tarea-tipo">' + esc(L("proyecto", "project", "项目")) + '</small>' : "") + serieBadge + "</span>" +
      '<span class="tarea-meta">' + esc(fechaTxt) + "</span>" +
      '<span class="pill pill--' + esc(t.prioridad) + '">' + esc(etiquetaPrioridad(t.prioridad)) + "</span>" + sub +
      '<button class="tarea-add" type="button" data-add-sub="' + t.id + '" title="' + esc(L("Agregar una tarea dentro", "Add a task inside", "添加子任务")) + '">+</button></div>';
    if (hijos.length) html += hijos.map(function (h) { return filaTarea(h, nivel + 1); }).join("");
    return html;
  }
  function tarjetaTablero(item) {
    var tar = item.t, p = progreso(tar);
    var pt = progresoDeTarea(tar.id);
    var sit = item.situacion || situacionDe(tar, item.fecha, item.hecha);
    return '<div class="tarjeta-tarea' + (estado.tareaSel === tar.id ? " sel" : "") + (item.hecha ? " hecha" : "") + (sit === "atrasada" ? " tarjeta-tarea--atrasada" : "") + '" data-tarea="' + tar.id + '" data-fecha="' + esc(item.fecha) + '" data-clave="' + esc(item.clave || claveTarea(tar, item.fecha)) + '" data-situacion="' + sit + '" role="button" tabindex="0" title="' + esc(tr("cal.clicDerecho")) + '">' +
      '<button class="tarea-check' + (item.hecha ? " hecha" : "") + '" type="button" data-check="' + tar.id + '" data-fecha="' + esc(item.fecha) + '" aria-label="' + esc(item.hecha ? t("tar.reabrir") : t("tar.completar")) + '">' + (item.hecha ? "✓" : "") + "</button>" +
      '<span class="tarjeta-cuerpo"><b>' + esc(tar.titulo) + (item.serie ? ' <small class="tarea-serie">↻ ' + esc(etiquetaCortaRecurrencia(tar.recurrencia)) + "</small>" : "") + "</b><small>" + esc(fechaCorta(item.hecha ? (item.hechaEn || item.fecha) : item.fecha)) + " · " + marcaContexto(tar.contexto) + esc(tar.contexto || L("sin contexto", "no context", "无情境")) + "</small>" +
      (sit !== "hecha" ? '<span class="tarea-situacion tarea-situacion--' + sit + '">' + esc(etiquetaSituacion(sit)) + "</span>" : "") +
      (pt ? '<span class="tarea-prog" title="' + esc(L("Progreso: ", "Progress: ", "进度：")) + esc(pt.meta.nombre) + '">' +
        (pt.proyecto.valor === null ? "—" : Number(pt.proyecto.valor).toLocaleString(localeActual(), { maximumFractionDigits: pt.meta.decimales || 0 })) + "/" +
        Number(pt.meta.objetivo).toLocaleString(localeActual(), { maximumFractionDigits: pt.meta.decimales || 0 }) + "</span>" : "") +
      (tar.tipo === "proyecto" ? '<span class="tarea-progreso"><i style="width:' + p.pct + '%"></i></span>' : "") + "</span></div>";
  }
  function bindTareas() {
    $$("#tareas-lista [data-tarea]").forEach(function (fila) {
      fila.addEventListener("click", function (ev) {
        if (ev.target.getAttribute("data-check") || ev.target.getAttribute("data-add-sub")) return;
        estado.tareaSel = fila.getAttribute("data-tarea");
        var ctx = ctxDe(fila);
        estado.panel[ctx] = "detalle";
        guardar(); pintarTareas(); pintarPanelDe(ctx);
        abrirPanel();
      });
      fila.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fila.click(); }
      });
    });
    $$("#tareas-lista [data-check]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        alternarTarea(b.getAttribute("data-check"), b.getAttribute("data-fecha") || "");
      });
    });
    $$("#tareas-lista [data-add-sub]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var padre = b.getAttribute("data-add-sub");
        abrirFormulario(null, padre);
      });
    });
  }
  /* Anillo de la semana: hechas contra pendientes. Se calcula sobre
     ocurrencias (una serie con tres días cuenta tres) y no sobre tareas: el
     tablero semanal muestra las ocurrencias. */
  function pintarAnilloTareas(hechas, pendientes) {
    var svg = $("#tareas-anillo");
    if (!svg) return;
    var total = hechas + pendientes;
    var pct = total ? Math.round(hechas / total * 100) : 0;
    var C = 2 * Math.PI * 50;
    var lenH = total ? (hechas / total) * C : 0;
    var html = '<circle cx="60" cy="60" r="50" fill="none" stroke="var(--pista)" stroke-width="14"></circle>';
    if (lenH > 0) {
      html += '<circle cx="60" cy="60" r="50" fill="none" stroke="var(--ok)" stroke-width="14" stroke-linecap="round" stroke-dasharray="' +
        lenH.toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(-90 60 60)"></circle>';
    }
    html += '<text class="tareas-anillo__pct" x="60" y="57" text-anchor="middle">' + pct + "%</text>" +
      '<text class="tareas-anillo__etq" x="60" y="74" text-anchor="middle">' + esc(L("al día", "on track", "已完成")) + "</text>";
    svg.innerHTML = html;
    svg.setAttribute("aria-label", L("Resumen de la semana: " + hechas + " hechas, " + pendientes + " pendientes de " + total + ".",
      "This week: " + hechas + " done, " + pendientes + " pending of " + total + ".",
      "本周：" + hechas + " 项已完成，" + pendientes + " 项待办，共 " + total + " 项。"));
    var set = function (id, v) { var el = $("#" + id); if (el) el.textContent = String(v); };
    set("tareas-ley-hechas", hechas); set("tareas-ley-pend", pendientes); set("tareas-ley-total", total);
  }
  function _pasaFiltroTareas(item, filtro) {
    if (filtro === "pendientes") return !item.hecha;
    if (filtro === "hoy") return !!item.fecha && item.fecha <= hoyISO();
    if (filtro === "ramos") return !!cursoDeContexto(item.t.contexto);
    if (filtro === "personal") return !cursoDeContexto(item.t.contexto);
    return true;
  }
  function pintarTareas() {
    normalizarTareas();
    var lista = $("#tareas-lista"), vacio = $("#tareas-vacio"), tareas = estado.tareas;
    /* Una serie cuenta una vez en «abiertas»/«hechas»: se cierra cuando ya no
       tiene una ocurrencia pendiente, mire hacia atrás o hacia adelante. */
    var hoy = itemsHoy(tareas);
    var abiertas = tareas.filter(function (t) { return esRecurrente(t) ? !!primeraPendienteDe(t) : !t.hecha; });
    var hechas = tareas.filter(function (t) { return esRecurrente(t) ? !primeraPendienteDe(t) : t.hecha; });
    /* La cifra de «hoy y atrasadas» es la misma que pinta la columna: las
       ocurrencias visibles con fecha hasta hoy, no una por tarea. */
    var lunesSemana = lunesDe(new Date()), domingoSemana = new Date(lunesSemana.getTime());
    domingoSemana.setDate(domingoSemana.getDate() + 6);
    var lunesSemanaIso = isoFecha(lunesSemana), domingoSemanaIso = isoFecha(domingoSemana);
    var semanaItems = itemsEntre(lunesSemanaIso, domingoSemanaIso, tareas);
    var hechasSemana = itemsHechosSemana(tareas, lunesSemanaIso, domingoSemanaIso);
    var atrasadas = itemsAtrasados(tareas);
    var hoyTablero = sinDuplicados(atrasadas.concat(semanaItems)).filter(function (i) {
      return !i.hecha && i.fecha && i.fecha <= hoyISO();
    });
    $("#kpi-hoy").textContent = String(hoyTablero.length);
    $("#kpi-abiertas").textContent = String(abiertas.length);
    $("#kpi-hechas").textContent = String(hechas.length);
    $("#kpi-progreso").textContent = (tareas.length ? Math.round(hechas.length / tareas.length * 100) : 0) + " %";
    $$("#vista-tareas button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-vista") === vistaTareas);
    });
    var filtros = $("#tareas-filtros");
    if (filtros) filtros.hidden = vistaTareas !== "tablero";
    $$("#tareas-filtros [data-filtro]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-filtro") === filtroTareas);
    });
    var cuenta = { todas: tareas.length, pendientes: abiertas.length,
      hoy: hoyTablero.length,
      ramos: tareas.filter(function (t) { return !!cursoDeContexto(t.contexto); }).length,
      personal: tareas.filter(function (t) { return !cursoDeContexto(t.contexto); }).length };
    Object.keys(cuenta).forEach(function (k) { var el = $("#tar-f-" + k); if (el) el.textContent = String(cuenta[k]); });
    pintarAnilloTareas(semanaItems.filter(function (i) { return i.hecha; }).length,
      semanaItems.filter(function (i) { return !i.hecha; }).length);
    if (!tareas.length) { lista.innerHTML = ""; vacio.hidden = false; bindTareas(); return; }
    vacio.hidden = true;
    if (vistaTareas === "arbol") {
      lista.innerHTML = raicesTareas().map(function (t) { return filaTarea(t, 0); }).join("");
    } else if (vistaTareas === "tablero") {
      /* «Hoy» es la bandeja de lo que ya toca: atrasadas + hoy. La semana
         queda para lo que todavía no vence y Hechas se mide por cierre. */
      var visibles = sinDuplicados(atrasadas.concat(semanaItems)).filter(function (i) { return _pasaFiltroTareas(i, filtroTareas); });
      var colHoy = visibles.filter(function (i) { return !i.hecha && i.fecha && i.fecha <= hoyISO(); });
      var colSemana = visibles.filter(function (i) { return !i.hecha && i.fecha > hoyISO() && i.fecha <= domingoSemanaIso; });
      var colHechas = hechasSemana.filter(function (i) { return _pasaFiltroTareas(i, filtroTareas); });
      var col = function (titulo, items, clave) {
        return '<div class="tablero-col"><h3>' + esc(titulo) + " <span>" + items.length + "</span></h3>" + (items.map(tarjetaTablero).join("") || '<p class="muted">' + esc(t(clave)) + '</p>') + "</div>";
      };
      /* Las abiertas sin fecha y las que caen más allá del domingo no caben
         en las tres columnas: van en dos bloques bajo el tablero. La segunda
         se ordena por fecha para que se lea como una agenda. */
      var sinFecha = tareas.filter(function (t) { return !esRecurrente(t) && !t.fecha; })
        .map(function (t) { return itemDe(t, ""); })
        .filter(function (i) { return !i.hecha && _pasaFiltroTareas(i, filtroTareas); });
      var futuras = itemsFuturos(tareas, domingoSemanaIso)
        .filter(function (i) { return _pasaFiltroTareas(i, filtroTareas); });
      var bloque = function (titulo, items, clave, clase) {
        return '<div class="tablero-bloque ' + clase + '"><h3>' + esc(titulo) + " <span>" + items.length + '</span></h3><div class="tablero-bloque__lista">' +
          (items.map(tarjetaTablero).join("") || '<p class="muted">' + esc(t(clave)) + '</p>') + "</div></div>";
      };
      lista.innerHTML = '<div class="tablero">' + col(t("tar.col.hoy"), colHoy, "tar.vacio.hoy") + col(t("tar.col.semana"), colSemana, "tar.vacio.semana") + col(t("tar.col.hechas"), colHechas, "tar.vacio.hechas") + "</div>" +
        '<div class="tablero-bajo">' + bloque(t("tar.col.sin_fecha"), sinFecha, "tar.vacio.sin_fecha", "tablero-sin-fecha") +
        bloque(t("tar.col.futuro"), futuras, "tar.vacio.futuro", "tablero-futuro") + "</div>";
    } else {
      /* «Al día»: lo accionable de hoy, una sola vez. Entran las tareas
         vencidas, las de hoy y las que no tienen fecha; quedan fuera las
         futuras y las hechas. Una serie entra con su ocurrencia pendiente
         más antigua y con la de hoy si son distintas. */
      var v = tareas.filter(function (t) {
        return !esRecurrente(t) && !t.hecha && (!t.fecha || t.fecha <= hoyISO());
      }).map(function (t) { return itemDe(t, t.fecha || ""); });
      hoy.forEach(function (i) { if (i.serie) v.push(i); });
      v = sinDuplicados(v);
      v.sort(function (a, b) {
        if (!a.fecha && !b.fecha) return 0;
        if (!a.fecha) return 1;
        if (!b.fecha) return -1;
        return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0;
      });
      lista.innerHTML = v.length ? v.map(function (i) { return filaTarea(i.t, 0, i); }).join("") : '<p class="muted">' + esc(L("Nada pendiente. Cambia a Árbol o Tablero.", "Nothing pending. Switch to Tree or Board.", "没有待办。请切换到树状或看板。")) + '</p>';
    }
    bindTareas();
  }
  var formEditId = null;
  /* Devuelve las opciones como datos (valor + rótulo): la ventana única las pinta. */
  function opcionesPadre(t) {
    var excluir = {};
    if (t) { excluir[t.id] = 1; descendientes(t).forEach(function (x) { excluir[x.id] = 1; }); }
    var out = [{ v: "", t: L("Sin padre", "No parent", "无父任务") }];
    estado.tareas.filter(function (x) {
      return !excluir[x.id] && profundidad(x) < 4;
    }).forEach(function (x) {
      out.push({ v: x.id, t: "— ".repeat(profundidad(x)) + (x.tipo === "proyecto" ? L("Proyecto: ", "Project: ", "项目：") : "") + x.titulo });
    });
    return out;
  }
  /* ---- ventana de tarea: fecha opcional, descripción Markdown y recurrencia ---- */
  var formRec = null;

  function sumarDiasISO(iso, n) {
    var d = new Date((iso || hoyISO()) + "T12:00:00");
    d.setDate(d.getDate() + n);
    return isoFecha(d);
  }
  function fechaLarga(iso) {
    if (!iso) return "";
    var d = new Date(iso + "T12:00:00");
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(localeActual(), { weekday: "short", day: "numeric", month: "short" });
  }
  function nombresDias() { return DIAS_SEMANA[idioma()] || DIAS_SEMANA.es; }
  function rangoDias(dias, nombres) {
    var d = (dias || []).slice().sort(function (a, b) { return a - b; });
    if (!d.length || d.length === 7) return L("todos los días", "every day", "每天");
    if (d.join(",") === "1,2,3,4,5") return L("L–V", "Mon–Fri", "周一至周五");
    if (d.join(",") === "0,6") return L("fin de semana", "weekends", "周末");
    return d.map(function (n) { return nombres[n]; }).join(", ");
  }
  function resumenRecurrencia(rec) {
    if (!rec || !rec.frecuencia) return L("No se repite", "Does not repeat", "不重复");
    var nombres = nombresDias();
    var cada;
    if (rec.frecuencia === "diaria") {
      cada = rec.intervalo === 1 ? L("Cada día", "Every day", "每天")
        : L("Cada " + rec.intervalo + " días", "Every " + rec.intervalo + " days", "每" + rec.intervalo + "天");
    } else if (rec.frecuencia === "semanal") {
      cada = rec.intervalo === 1 ? L("Cada semana", "Every week", "每周")
        : L("Cada " + rec.intervalo + " semanas", "Every " + rec.intervalo + " weeks", "每" + rec.intervalo + "周");
      var dias = rec.dias.length ? rec.dias : [new Date((rec.desde || hoyISO()) + "T12:00:00").getDay()];
      cada += " · " + rangoDias(dias, nombres);
    } else if (rec.frecuencia === "mensual") {
      cada = rec.intervalo === 1 ? L("Cada mes", "Every month", "每月")
        : L("Cada " + rec.intervalo + " meses", "Every " + rec.intervalo + " months", "每" + rec.intervalo + "个月");
      if (rec.desde) cada += L(" · día ", " · day ", " · 第 ") + parseInt(rec.desde.slice(8), 10);
    } else {
      cada = rec.intervalo === 1 ? L("Cada año", "Every year", "每年")
        : L("Cada " + rec.intervalo + " años", "Every " + rec.intervalo + " years", "每" + rec.intervalo + "年");
    }
    if (rec.frecuencia === "diaria" && rec.dias.length && rec.dias.length < 7) {
      cada += " · " + rangoDias(rec.dias, nombres);
    }
    var fin;
    if (rec.fin === "fecha" && rec.hasta) fin = L("hasta " + fechaLarga(rec.hasta), "until " + fechaLarga(rec.hasta), "至 " + fechaLarga(rec.hasta));
    else if (rec.fin === "cuenta") fin = L(rec.veces + " veces", rec.veces + " times", rec.veces + " 次");
    else fin = L("sin fin", "no end", "无结束");
    return cada + " · " + fin;
  }
  function etiquetaCortaRecurrencia(rec) {
    if (!rec || !rec.frecuencia) return "";
    var nombres = nombresDias();
    if (rec.frecuencia === "diaria") {
      return rec.dias.length && rec.dias.length < 7 ? rangoDias(rec.dias, nombres) : L("diaria", "daily", "每日");
    }
    if (rec.frecuencia === "semanal") {
      var dias = rec.dias.length ? rec.dias : [new Date((rec.desde || hoyISO()) + "T12:00:00").getDay()];
      return rangoDias(dias, nombres);
    }
    return rec.frecuencia === "mensual" ? L("mensual", "monthly", "每月") : L("anual", "yearly", "每年");
  }

  function fechaRapidaON(valor, clave) {
    var v = valor || "";
    if (clave === "sin") return !v;
    if (clave === "hoy") return v === hoyISO();
    if (clave === "manana") return v === sumarDiasISO(hoyISO(), 1);
    return false;
  }
  function campoFechaHTML(valor) {
    function boton(clave, texto) {
      var on = fechaRapidaON(valor, clave);
      return '<button class="btn btn--chico' + (on ? " on" : "") + '" type="button" data-fecha-rapida="' + clave + '" aria-pressed="' + on + '">' + esc(texto) + "</button>";
    }
    return '<div class="campo"><span>' + esc(L("Fecha", "Date", "日期")) + "</span>" +
      '<div class="fila fecha-fila"><input class="entrada" id="tarea-fecha" type="date" value="' + esc(valor || "") + '" aria-label="' + esc(L("Fecha (opcional)", "Date (optional)", "日期（可选）")) + '">' +
      boton("hoy", L("Hoy", "Today", "今天")) +
      boton("manana", L("Mañana", "Tomorrow", "明天")) +
      boton("sin", L("Sin fecha", "No date", "无日期")) + "</div>" +
      '<small class="muted">' + esc(L("Opcional: sin fecha queda en «Sin fecha»; si se repite, empieza hoy.", "Optional: with no date it stays under “No date”; if it repeats, it starts today.", "可选：没有日期时留在“无日期”；若重复，从今天开始。")) + "</small></div>";
  }

  function recurrenciaHTML(rec) {
    var frec = rec ? rec.frecuencia : "";
    var intervalo = rec ? rec.intervalo : 1;
    var fin = rec ? rec.fin : "nunca";
    var dias = rec ? rec.dias : [];
    var nombres = nombresDias();
    var orden = [1, 2, 3, 4, 5, 6, 0];
    var frecs = [
      ["", L("No se repite", "Does not repeat", "不重复")],
      ["diaria", L("Diaria", "Daily", "每天")],
      ["semanal", L("Semanal", "Weekly", "每周")],
      ["mensual", L("Mensual", "Monthly", "每月")],
      ["anual", L("Anual", "Yearly", "每年")]
    ];
    var botones = frecs.map(function (f) {
      return '<button class="btn btn--chico' + (freqON(f[0], frec) ? " on" : "") + '" type="button" data-rec-frec="' + f[0] + '" aria-pressed="' + (freqON(f[0], frec) ? "true" : "false") + '">' + esc(f[1]) + "</button>";
    }).join("");
    var diasBotones = orden.map(function (n) {
      var on = dias.indexOf(n) !== -1;
      return '<button class="rec-dia' + (on ? " on" : "") + '" type="button" data-dia="' + n + '" aria-pressed="' + (on ? "true" : "false") + '" title="' + esc(nombres[n]) + '">' + esc(nombres[n]) + "</button>";
    }).join("");
    return '<div class="campo rec" id="tarea-rec" role="group" aria-label="' + esc(L("Repetición", "Repeat", "重复")) + '">' +
      '<div class="rec-frec" role="group" aria-label="' + esc(L("Frecuencia de la tarea", "Task frequency", "任务频率")) + '">' + botones + "</div>" +
      '<div class="rec-cuerpo" id="tarea-rec-cuerpo"' + (frec ? "" : " hidden") + ">" +
      '<div class="rec-linea"><label class="rec-cada">' + esc(L("Cada", "Every", "每")) +
      ' <input class="entrada" id="tarea-rec-intervalo" type="number" min="1" max="99" value="' + intervalo + '" aria-label="' + esc(L("Intervalo", "Interval", "间隔")) + '">' +
      ' <span id="tarea-rec-unidad">' + esc(L("días", "days", "天")) + "</span></label>" +
      '<label class="rec-fin">' + esc(L("Termina", "Ends", "结束")) + ' <select class="entrada" id="tarea-rec-fin">' +
      '<option value="nunca"' + (fin === "nunca" ? " selected" : "") + ">" + esc(L("nunca", "never", "从不")) + "</option>" +
      '<option value="fecha"' + (fin === "fecha" ? " selected" : "") + ">" + esc(L("el día", "on date", "日期")) + "</option>" +
      '<option value="cuenta"' + (fin === "cuenta" ? " selected" : "") + ">" + esc(L("después de", "after", "次数后")) + "</option>" +
      '</select></label><input class="entrada" id="tarea-rec-hasta" type="date" value="' + esc(rec && rec.hasta ? rec.hasta : "") + '"' + (fin === "fecha" ? "" : " hidden") + ">" +
      '<label class="rec-veces" id="tarea-rec-veces-caja"' + (fin === "cuenta" ? "" : " hidden") + '><input class="entrada" id="tarea-rec-veces" type="number" min="1" max="999" value="' + (rec ? rec.veces : 10) + '"> ' + esc(L("veces", "times", "次")) + "</label></div>" +
      '<div class="rec-dias" id="tarea-rec-dias"' + (frec === "mensual" || frec === "anual" ? " hidden" : "") + '><span>' + esc(L("Días", "Days", "星期")) + "</span>" + diasBotones +
      '<span class="rec-atajos"><button class="btn btn--chico" type="button" data-rec-atajo="laborables">' + esc(L("L–V", "Mon–Fri", "周一至周五")) + "</button>" +
      '<button class="btn btn--chico" type="button" data-rec-atajo="todos">' + esc(L("Todos", "All", "全部")) + "</button>" +
      '<button class="btn btn--chico" type="button" data-rec-atajo="finde">' + esc(L("Fin de semana", "Weekend", "周末")) + "</button></span></div>" +
      '<p class="rec-resumen muted" id="tarea-rec-resumen"></p>' +
      '<p class="rec-proximas muted" id="tarea-rec-proximas"></p></div></div>';
  }
  function freqON(a, b) { return String(a) === String(b || ""); }

  function leerRecurrenciaForm() {
    var caja = $("#tarea-rec");
    if (!caja || !window.MimoRecurrencia) return null;
    var b = caja.querySelector("[data-rec-frec].on");
    var frec = b ? b.getAttribute("data-rec-frec") : "";
    if (!frec) return null;
    var fecha = $("#tarea-fecha");
    var desde = (fecha && fecha.value) || hoyISO();
    var dias = $$("#tarea-rec-dias [data-dia].on").map(function (x) { return parseInt(x.getAttribute("data-dia"), 10); });
    var fin = $("#tarea-rec-fin") ? $("#tarea-rec-fin").value : "nunca";
    var hasta = $("#tarea-rec-hasta") ? $("#tarea-rec-hasta").value : "";
    var veces = $("#tarea-rec-veces") ? parseInt($("#tarea-rec-veces").value, 10) : 10;
    return MimoRecurrencia.normalizar({
      frecuencia: frec,
      intervalo: $("#tarea-rec-intervalo") ? parseInt($("#tarea-rec-intervalo").value, 10) : 1,
      dias: dias, desde: desde, fin: fin, hasta: hasta, veces: veces,
      hechas: formRec && formRec.hechas ? formRec.hechas : {}
    });
  }

  function montarFormularioTarea(form, t, rec) {
    formRec = rec || null;
    if (window.MimoEditorMD) {
      MimoEditorMD.montar(form, { id: "tarea-nota", L: L, valor: t ? (t.nota || "") : "" });
    }
    var caja = $("#tarea-rec");
    if (!caja) return;

    function actualizar() {
      var activa = caja.querySelector("[data-rec-frec].on");
      var frecuencia = activa ? activa.getAttribute("data-rec-frec") : "";
      var cuerpo = $("#tarea-rec-cuerpo");
      if (!cuerpo) return;
      if (!frecuencia) { cuerpo.hidden = true; return; }
      cuerpo.hidden = false;
      var u = {
        diaria: [L("día", "day", "天"), L("días", "days", "天")],
        semanal: [L("semana", "week", "周"), L("semanas", "weeks", "周")],
        mensual: [L("mes", "month", "个月"), L("meses", "months", "个月")],
        anual: [L("año", "year", "年"), L("años", "years", "年")]
      }[frecuencia] || ["", ""];
      var intervaloEl = $("#tarea-rec-intervalo");
      var n = intervaloEl ? Math.max(1, parseInt(intervaloEl.value, 10) || 1) : 1;
      if ($("#tarea-rec-unidad")) $("#tarea-rec-unidad").textContent = n === 1 ? u[0] : u[1];
      var fin = $("#tarea-rec-fin") ? $("#tarea-rec-fin").value : "nunca";
      if ($("#tarea-rec-hasta")) $("#tarea-rec-hasta").hidden = fin !== "fecha";
      if ($("#tarea-rec-veces-caja")) $("#tarea-rec-veces-caja").hidden = fin !== "cuenta";
      var diasCaja = $("#tarea-rec-dias");
      if (diasCaja) diasCaja.hidden = !(frecuencia === "diaria" || frecuencia === "semanal");
      var r = leerRecurrenciaForm();
      if (!r) return;
      if ($("#tarea-rec-resumen")) $("#tarea-rec-resumen").textContent = resumenRecurrencia(r);
      if ($("#tarea-rec-proximas")) {
        var desde = ($("#tarea-fecha") && $("#tarea-fecha").value) || hoyISO();
        var fechas = [], iso = desde, guarda = 0;
        while (fechas.length < 5 && guarda++ < 400) {
          if (MimoRecurrencia.ocurre(r, iso)) fechas.push(iso);
          iso = sumarDiasISO(iso, 1);
        }
        $("#tarea-rec-proximas").textContent = fechas.length
          ? L("Próximas: ", "Next: ", "接下来：") + fechas.map(fechaLarga).join(" · ")
          : L("Sin próximas fechas con esta regla.", "No upcoming dates with this rule.", "该规则没有接下来的日期。");
      }
    }

    function marcarDias(lista) {
      $$("#tarea-rec-dias [data-dia]").forEach(function (b) {
        var on = lista.indexOf(parseInt(b.getAttribute("data-dia"), 10)) !== -1;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      actualizar();
    }

    caja.querySelectorAll("[data-rec-frec]").forEach(function (b) {
      b.addEventListener("click", function () {
        caja.querySelectorAll("[data-rec-frec]").forEach(function (x) {
          x.classList.toggle("on", x === b);
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        if (b.getAttribute("data-rec-frec") === "semanal" && !$$("#tarea-rec-dias [data-dia].on").length) {
          var iso = ($("#tarea-fecha") && $("#tarea-fecha").value) || hoyISO();
          var d = new Date(iso + "T12:00:00").getDay();
          marcarDias([d]);
          return;
        }
        actualizar();
      });
    });
    caja.querySelectorAll("#tarea-rec-dias [data-dia]").forEach(function (b) {
      b.addEventListener("click", function () {
        var dias = $$("#tarea-rec-dias [data-dia].on").map(function (x) { return parseInt(x.getAttribute("data-dia"), 10); });
        if (b.classList.contains("on")) marcarDias(dias.filter(function (n) { return n !== parseInt(b.getAttribute("data-dia"), 10); }));
        else marcarDias(dias.concat([parseInt(b.getAttribute("data-dia"), 10)]));
      });
    });
    caja.querySelectorAll("[data-rec-atajo]").forEach(function (b) {
      b.addEventListener("click", function () {
        var atajo = b.getAttribute("data-rec-atajo");
        marcarDias(atajo === "laborables" ? [1, 2, 3, 4, 5] : atajo === "finde" ? [6, 0] : [0, 1, 2, 3, 4, 5, 6]);
      });
    });
    if ($("#tarea-rec-fin")) $("#tarea-rec-fin").addEventListener("change", actualizar);
    if ($("#tarea-rec-intervalo")) $("#tarea-rec-intervalo").addEventListener("input", actualizar);
    if ($("#tarea-rec-hasta")) $("#tarea-rec-hasta").addEventListener("change", actualizar);
    if ($("#tarea-rec-veces")) $("#tarea-rec-veces").addEventListener("input", actualizar);
    function marcarFechaRapida() {
      var f = $("#tarea-fecha");
      var v = f ? f.value : "";
      form.querySelectorAll("[data-fecha-rapida]").forEach(function (b) {
        var on = fechaRapidaON(v, b.getAttribute("data-fecha-rapida"));
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    form.querySelectorAll("[data-fecha-rapida]").forEach(function (b) {
      b.addEventListener("click", function () {
        var f = $("#tarea-fecha"); if (!f) return;
        var v = b.getAttribute("data-fecha-rapida");
        f.value = v === "hoy" ? hoyISO() : v === "manana" ? sumarDiasISO(hoyISO(), 1) : "";
        marcarFechaRapida();
        actualizar();
      });
    });
    if ($("#tarea-fecha")) $("#tarea-fecha").addEventListener("change", function () { marcarFechaRapida(); actualizar(); });
    marcarFechaRapida();
    actualizar();
  }

  function abrirFormulario(t, padreId) {
    normalizarTareas();
    formEditId = t ? t.id : null;
    var rec = t && t.recurrencia ? MimoRecurrencia.normalizar(t.recurrencia) : null;
    formRec = rec;
    MimoModal.abrir({
      id: "tarea",
      ancho: "ancho",
      columnas: true,
      titulo: t ? L("Editar tarea", "Edit task", "编辑任务") : L("Nueva tarea", "New task", "新建任务"),
      sub: t ? L("Cambia lo que haga falta; se guarda al confirmar.", "Change what you need; it is saved when you confirm.", "按需修改，确认后保存。")
              : L("Fecha a la vista; hora, organización, repetición y nota en paneles que abres si hacen falta.", "Date up front; time, organization, repeat and note in panels you open if needed.", "日期在前面；时间、组织、重复和备注放在需要时展开的面板里。"),
      campos: [
        { id: "tarea-titulo", ancho: "todo", etiqueta: L("Qué hay que hacer", "What needs doing", "要做什么"), valor: t ? t.titulo : "", ph: L("¿Qué hay que hacer?", "What needs doing?", "要做什么？") },
        { id: "tarea-tipo", ancho: "mitad", etiqueta: L("Tipo", "Type", "类型"), tipo: "select", valor: t ? t.tipo : "tarea",
          opciones: [{ v: "tarea", t: L("Tarea", "Task", "任务") }, { v: "proyecto", t: L("Proyecto", "Project", "项目") }] },
        { id: "tarea-prioridad", ancho: "mitad", etiqueta: L("Prioridad", "Priority", "优先级"), tipo: "select", valor: t ? t.prioridad : "media",
          opciones: [{ v: "alta", t: L("Alta", "High", "高") }, { v: "media", t: L("Media", "Medium", "中") }, { v: "baja", t: L("Baja", "Low", "低") }] },
        { tipo: "html", ancho: "todo", html: campoFechaHTML(t ? t.fecha : "") },
        { tipo: "grupo", grupo: "horario", titulo: L("Horario", "Schedule", "时间安排"),
          abierto: !!(t && (t.hora || t.enCalendario)),
          campos: [
            { id: "tarea-hora", ancho: "mitad", etiqueta: L("Hora (opcional)", "Time (optional)", "时间（可选）"), tipo: "time", valor: t ? (t.hora || "") : "" },
            { id: "tarea-calendario", ancho: "mitad", etiqueta: L("Mostrar en el calendario", "Show on the calendar", "在日历中显示"), tipo: "check", valor: !!(t && t.enCalendario) }
          ] },
        { tipo: "grupo", grupo: "organizacion", titulo: L("Organización", "Organization", "组织"),
          abierto: !!(t && (t.padre_id || t.contexto)) || !!padreId,
          campos: [
            { id: "tarea-padre", ancho: "mitad", etiqueta: L("Dentro de", "Inside", "所属"), tipo: "select", valor: t ? (t.padre_id || "") : (padreId || ""), opciones: opcionesPadre(t) },
            { id: "tarea-contexto", ancho: "mitad", etiqueta: L("Contexto (opcional)", "Context (optional)", "情境（可选）"), valor: t ? t.contexto : "", ph: L("Contexto (opcional)", "Context (optional)", "情境（可选）") }
          ] },
        { tipo: "grupo", grupo: "repeticion", titulo: L("Repetición", "Repeat", "重复"), abierto: !!rec,
          campos: [{ tipo: "html", ancho: "todo", html: recurrenciaHTML(rec) }] },
        { tipo: "grupo", grupo: "nota", titulo: L("Nota", "Note", "备注"), abierto: !!(t && t.nota),
          campos: [{ tipo: "html", ancho: "todo", html: window.MimoEditorMD ? MimoEditorMD.campoHTML({ id: "tarea-nota", L: L, filas: 4 }) : "" }] }
      ],
      guardar: t ? L("Guardar", "Save", "保存") : L("Crear tarea", "Create task", "创建任务"),
      despues: function (form) { montarFormularioTarea(form, t, rec); },
      onGuardar: guardarTareaDesdeVentana
    });
  }
  function guardarTareaDesdeVentana() {
    var titulo = $("#tarea-titulo").value.trim();
    if (!titulo) { $("#tarea-titulo").focus(); return false; }
    var editando = !!formEditId;
    var tipo = $("#tarea-tipo").value === "proyecto" ? "proyecto" : "tarea";
    var padre = $("#tarea-padre").value || null;
    var rec = leerRecurrenciaForm();
    if (rec && $("#tarea-rec-fin") && $("#tarea-rec-fin").value === "fecha" && !$("#tarea-rec-hasta").value) {
      aviso(L("Pon el día en que termina la repetición.", "Set the day the repeat ends.", "请选择重复结束的日期。"));
      $("#tarea-rec-hasta").focus();
      return false;
    }
    var fecha = $("#tarea-fecha").value || "";
    if (rec) {
      if (!fecha) fecha = rec.desde || hoyISO();
      rec.desde = fecha;
      if (rec.fin === "fecha" && rec.hasta && rec.hasta < fecha) {
        aviso(L("La repetición no puede terminar antes de empezar.", "The repeat cannot end before it starts.", "重复结束日期不能早于开始日期。"));
        $("#tarea-rec-hasta").focus();
        return false;
      }
    }
    var t;
    if (formEditId) {
      t = tareaPorId(formEditId);
      if (!t) return true;
    } else {
      t = { id: "t" + Date.now(), creada: new Date().toISOString(), orden: estado.tareas.length };
      estado.tareas.push(t);
    }
    if (padre === t.id) padre = null;
    t.titulo = titulo;
    t.tipo = tipo;
    t.padre_id = padre;
    t.fecha = fecha;
    t.hora = $("#tarea-hora") ? ($("#tarea-hora").value || "") : (t.hora || "");
    t.enCalendario = $("#tarea-calendario") ? !!$("#tarea-calendario").checked : !!t.enCalendario;
    t.prioridad = $("#tarea-prioridad").value;
    t.contexto = $("#tarea-contexto").value.trim();
    t.nota = $("#tarea-nota") ? $("#tarea-nota").value : (t.nota || "");
    t.recurrencia = rec;
    if (rec) { t.hecha = false; t.estado = "pendiente"; t.hechaEn = ""; }
    if (!t.estado) { t.estado = "pendiente"; t.hecha = false; t.hechaEn = ""; }
    estado.tareaSel = t.id;
    estado.panel[pantalla] = "detalle";
    formEditId = null;
    formRec = null;
    if (vistaTareas === "hoy") {
      vistaTareas = "arbol";
      estado.vistaTareas = "arbol";
      $$("#vista-tareas button").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-vista") === "arbol"); });
    }
    guardar(); pintarTareas(); pintarPanel();
    if (rec) aviso(L("Guardado. " + resumenRecurrencia(rec) + ".", "Saved. " + resumenRecurrencia(rec) + ".", "已保存。" + resumenRecurrencia(rec) + "。"));
    else if (editando) aviso(L("Tarea guardada.", "Task saved.", "任务已保存。"));
    else aviso(tipo === "proyecto" ? L("Proyecto creado. Añade tareas dentro.", "Project created. Add tasks inside.", "项目已创建。可在其中添加任务。") : L("Tarea creada.", "Task created.", "任务已创建。"));
    return true;
  }
  function borrarTarea(id) {
    var t = tareaPorId(id); if (!t) return;
    var familia = [t.id].concat(descendientes(t).map(function (x) { return x.id; }));
    var texto = esRecurrente(t)
      ? L("¿Borrar la serie \"" + t.titulo + "\" y sus " + (familia.length - 1) + " tareas dentro?", "Delete the series \"" + t.titulo + "\" and its " + (familia.length - 1) + " tasks inside?", "删除系列“" + t.titulo + "”及其中的 " + (familia.length - 1) + " 个任务？")
      : L("¿Borrar \"" + t.titulo + "\" y sus " + (familia.length - 1) + " tareas dentro?", "Delete \"" + t.titulo + "\" and its " + (familia.length - 1) + " tasks inside?", "删除“" + t.titulo + "”及其中的 " + (familia.length - 1) + " 个任务？");
    if (!window.confirm(texto)) return;
    estado.tareas = estado.tareas.filter(function (x) { return familia.indexOf(x.id) === -1; });
    if (familia.indexOf(estado.tareaSel) !== -1) estado.tareaSel = null;
    guardar(); pintarTareas(); pintarPanel(); aviso(L("Tarea borrada.", "Task deleted.", "任务已删除。"));
  }

  /* ---- U4a: Malla de cursos, niveles, prerrequisitos y créditos ---- */
  var formRamoId = null, mallaBusqueda = "", mallaFiltro = "todos", mallaRapido = false;
  var mallaEdicion = false, mallaSeleccion = {}, mallaDrag = null;

  function normalizarCursos() {
    if (window.MimoDominioCursos) {
      estado.cursos = MimoDominioCursos.normalizar(estado.cursos);
    } else {
      estado.cursos = estado.cursos || [];
    }
    // La identidad se valida aquí: color #rrggbb e icono del catálogo, o nada.
    if (window.MimoIdentidad) estado.cursos.forEach(MimoIdentidad.normalizar);
  }
  function ramoPorCodigo(cod) {
    if (window.MimoDominioCursos) return MimoDominioCursos.obtener(estado.cursos, cod);
    var c = String(cod || "").trim().toUpperCase();
    return (estado.cursos || []).filter(function (x) { return x.codigo === c; })[0] || null;
  }
  function notificarCurso(c) {
    if (c && window.MimoDominioCursos) MimoDominioCursos.actualizar(c, {});
  }
  /* El código es la identidad del ramo: al cambiarlo, todo lo que lo nombra
     tiene que seguirlo. Antes se movían las notas y los requisitos, pero las
     sesiones, las metas y los contextos se quedaban con el código viejo y
     desaparecían de Estudio y Tiempo. */
  function renombrarCursoEnEstado(viejo, nuevo) {
    if (!viejo || !nuevo || viejo === nuevo) return;
    var mismo = function (v) { return String(v || "").trim().toUpperCase() === viejo; };
    (estado.sesiones || []).forEach(function (s) { if (s && mismo(s.ramo)) s.ramo = nuevo; });
    var est = estado.estudio || {};
    if (est.metasRamo && Object.prototype.hasOwnProperty.call(est.metasRamo, viejo)) {
      est.metasRamo[nuevo] = est.metasRamo[viejo];
      delete est.metasRamo[viejo];
    }
    Object.keys(est.minutosSemana || {}).forEach(function (semana) {
      var fila = est.minutosSemana[semana];
      if (!fila || !Object.prototype.hasOwnProperty.call(fila, viejo)) return;
      fila[nuevo] = fila[viejo];
      delete fila[viejo];
    });
    (estado.eventos || []).forEach(function (e) { if (e && mismo(e.contexto)) e.contexto = nuevo; });
    (estado.tareas || []).forEach(function (t) { if (t && mismo(t.contexto)) t.contexto = nuevo; });
    if (mismo(estado.tiempoRamo)) estado.tiempoRamo = nuevo;
  }
  function cursosEnCurso() {
    return (estado.cursos || []).filter(function (c) { return !!c.enCurso && !c.cerrado; });
  }
  function sesionesActuales(lista) {
    var ok = {};
    cursosEnCurso().forEach(function (c) { ok[c.codigo] = 1; });
    return (Array.isArray(lista) ? lista : []).filter(function (s) {
      return !s.ramo || !!ok[s.ramo];
    });
  }
  function creditosDe(c) { return Number(c.creditos) || 0; }
  function etiquetaNivel(n) { return Number(n) === 99 ? L("Electivos", "Electives", "选修") : L("Nivel ", "Level ", "层级 ") + n; }
  function etiquetaEstado(e) {
    return { aprobado: L("aprobado", "passed", "已通过"), curso: L("en curso", "in progress", "进行中"),
      disponible: L("disponible", "available", "可选"), bloqueado: L("bloqueado", "locked", "已锁定"),
      reprobado: L("reprobado", "failed", "未通过") }[e] || e;
  }
  function requisitosTexto(c) {
    var reqs = (c.requisitos || []).slice();
    (c.requisitos_o || []).forEach(function (g) { reqs.push(g.join(L(" o ", " or ", " 或 "))); });
    return reqs.join(" · ");
  }
  // aprobado manda; si no, en curso; si no, disponible solo cuando TODOS los requisitos
  // (y al menos uno de cada grupo "o") están aprobados. Un código que no existe bloquea.
  function estadoDeRamo(c, visto) {
    if (!c) return "bloqueado";
    if (c.cerrado) return c.aprobado ? "aprobado" : "reprobado";
    if (visto && visto[c.codigo]) return "bloqueado";
    if (c.enCurso) return "curso";
    var reqs = c.requisitos || [], grupos = c.requisitos_o || [];
    if (!reqs.length && !grupos.length) return "disponible";
    var v2 = Object.assign({}, visto || {}); v2[c.codigo] = 1;
    var ok = reqs.every(function (r) {
      var x = ramoPorCodigo(r);
      return !!x && estadoDeRamo(x, v2) === "aprobado";
    });
    (grupos || []).forEach(function (g) {
      if (!ok) return;
      var uno = g.some(function (r) {
        var x = ramoPorCodigo(r);
        return !!x && estadoDeRamo(x, v2) === "aprobado";
      });
      if (!uno) ok = false;
    });
    return ok ? "disponible" : "bloqueado";
  }
  function faltantesDe(c) {
    var out = [];
    (c.requisitos || []).forEach(function (r) {
      var x = ramoPorCodigo(r);
      if (!x || estadoDeRamo(x) !== "aprobado") out.push(r);
    });
    (c.requisitos_o || []).forEach(function (g) {
      var uno = g.some(function (r) { var x = ramoPorCodigo(r); return !!x && estadoDeRamo(x) === "aprobado"; });
      if (!uno) out.push(g.join(" o "));
    });
    return out;
  }
  function iconoEstado(e) {
    return { aprobado: "i-check", curso: "i-play", disponible: "i-plus", bloqueado: "i-lock", reprobado: "i-x" }[e] || "i-plus";
  }
  function desbloqueaDe(cod) {
    return estado.cursos.filter(function (x) {
      if (x.enMalla === false) return false;
      return (x.requisitos || []).indexOf(cod) !== -1 ||
        (x.requisitos_o || []).some(function (g) { return g.indexOf(cod) !== -1; });
    });
  }
  function chipRamo(cod, alternativa) {
    if (!cod) return '<span class="pt-chip bloqueado">' + esc(alternativa) + "</span>";
    var c = ramoPorCodigo(cod);
    var e = c ? estadoDeRamo(c) : "bloqueado";
    return '<button class="pt-chip ' + e + '" type="button" data-chip-ramo="' + esc(cod) + '">' + esc(alternativa || cod) + "</button>";
  }
  function detalleMallaHTML() {
    var c = ramoPorCodigo(estado.ramoSel);
    if (!c) {
      return '<div class="malla-detalle__vacio"><span class="malla-detalle__icono">' + icono("i-malla") +
        "</span><div><b>" + esc(L("Elige un ramo", "Pick a course", "选择一门课程")) + "</b><p>" + esc(L("Elige un ramo para ver qué necesitas y qué desbloqueas.", "Pick a course to see what it needs and what it unlocks.", "选择一门课程，查看需要什么、能解锁什么。")) + "</p></div></div>";
    }
    var e = estadoDeRamo(c), faltan = faltantesDe(c);
    var antes = [];
    (c.requisitos || []).forEach(function (r) {
      if (antes.map(function (x) { return x.cod; }).indexOf(r) === -1) antes.push({ cod: r, txt: r });
    });
    (c.requisitos_o || []).forEach(function (g) {
      antes.push({ cod: g.length === 1 ? g[0] : null, txt: g.join(" o ") });
    });
    var desp = desbloqueaDe(c.codigo);
    var aprob = Number(c.aprobacion);
    return '<div class="malla-detalle__cab"><div><span class="malla-detalle__cod">' + esc(c.codigo) + "</span>" +
      "<h3>" + esc(c.nombre) + "</h3><p>" + creditosDe(c) + " cr · " + esc(etiquetaNivel(c.nivel)) +
      " · <b class=\"malla-estado-" + e + "\">" + esc(etiquetaEstado(e)) + "</b>" +
      (aprob ? " · " + Math.round(aprob) + esc(L(" % de aprobación", "% approval", "% 通过率")) : "") + "</p></div>" +
      '<div class="fila"><button class="btn btn--chico" type="button" data-malla-editar="' + esc(c.codigo) + '">' + esc(L("Editar", "Edit", "编辑")) + '</button>' +
      '<button class="btn btn--chico" type="button" data-malla-identidad="' + esc(c.codigo) + '">' + esc(t("ident.abrir")) + '</button>' +
      (mallaEdicion ? '<button class="btn btn--chico peligro" type="button" data-malla-quitar="' + esc(c.codigo) + '">' + esc(L("Quitar ramo", "Remove course", "移除课程")) + '</button>' : '') +
      '<button class="btn btn--chico" type="button" data-malla-limpiar>' + esc(L("Quitar selección", "Clear selection", "清除选择")) + '</button></div></div>' +
      '<div class="malla-chips"><div><b>' + esc(L("Antes necesitas", "You need first", "先修要求")) + '</b>' +
      (antes.length ? antes.map(function (x) { return chipRamo(x.cod, x.txt); }).join("") : '<span class="muted">' + esc(L("Sin prerrequisitos.", "No prerequisites.", "没有先修要求。")) + '</span>') +
      "</div><div><b>" + esc(L("Este ramo desbloquea", "This course unlocks", "此课程解锁")) + "</b>" +
      (desp.length ? desp.map(function (x) { return chipRamo(x.codigo, x.codigo); }).join("") : '<span class="muted">' + esc(L("No desbloquea otro ramo del plan.", "It does not unlock another course in the plan.", "它不会解锁规划中的其他课程。")) + '</span>') +
      "</div></div>" +
      (faltan.length ? '<p class="malla-falta">' + esc(L("Todavía falta: ", "Still missing: ", "还缺：")) + esc(faltan.join(", ")) + "</p>" : "");
  }
  function pintarCarrera() {
    var c = estado.carrera || {};
    var t = $("#malla-carrera-titulo"), casa = $("#malla-carrera-casa");
    if (t) t.textContent = c.titulo || L("Tu carrera", "Your degree", "你的学位");
    if (casa) {
      var partes = [c.universidad, c.pais].filter(Boolean);
      casa.textContent = partes.length ? partes.join(" · ") : L("Agrega la universidad y el país.", "Add your university and country.", "添加你的大学和国家。");
    }
  }
  /* ---- edición manual de la malla: orden, agrupación, historial ---- */
  function mallaVisibles() {
    return (estado.cursos || []).filter(function (c) { return c.enMalla !== false; });
  }
  function mallaNivelMax() {
    var max = 12;
    (estado.cursos || []).forEach(function (c) { max = Math.max(max, parseInt(c.nivel, 10) || 1); });
    return max;
  }
  function mallaOrdenDe(c, i) {
    var n = Number(c.orden);
    return isFinite(n) ? n : 100000 + i;
  }
  function mallaListaNivel(nivel, excepto) {
    return mallaVisibles().filter(function (c) {
      return Number(c.nivel) === Number(nivel) && c.codigo !== excepto;
    }).map(function (c, i) { return { c: c, i: i }; })
      .sort(function (a, b) { return (mallaOrdenDe(a.c, a.i) - mallaOrdenDe(b.c, b.i)) || (a.c.codigo < b.c.codigo ? -1 : 1); })
      .map(function (x) { return x.c; });
  }
  function mallaCodigoLibre(base) {
    var cod = String(base || "GRP").toUpperCase(), n = 1, usado = {};
    (estado.cursos || []).forEach(function (c) { usado[c.codigo] = 1; });
    var out = cod;
    while (usado[out]) { n++; out = cod + "-" + n; }
    return out;
  }
  function mallaGuardarOriginal() {
    if (estado.mallaOriginal) return;
    estado.mallaOriginal = {
      v: 1,
      cursos: JSON.parse(JSON.stringify(estado.cursos || [])),
      carrera: JSON.parse(JSON.stringify(estado.carrera || {}))
    };
  }
  function mallaCommit(fn) {
    mallaGuardarOriginal();
    apuntarHistorial(JSON.stringify(estado));
    fn();
    normalizarCursos();
    guardar();
    flushHistorial();
    mallaSeleccion = {};
    pintarMalla();
    pintarCalificaciones();
    pintarPanel();
  }
  function moverRamoMalla(cod, nivel, indice) {
    var c = ramoPorCodigo(cod); if (!c) return;
    var destinoNivel = Math.max(1, parseInt(nivel, 10) || c.nivel);
    var viejoNivel = Number(c.nivel) || 1;
    var viejos = mallaListaNivel(viejoNivel, cod);
    var destino = viejoNivel === destinoNivel ? viejos.slice() : mallaListaNivel(destinoNivel, cod);
    var idx = Math.max(0, Math.min(Number(indice) || 0, destino.length));
    if (viejoNivel === destinoNivel) {
      var actual = viejos.indexOf(c);
      if (actual === idx || (actual === -1 && idx === viejos.length)) return;
    }
    mallaCommit(function () {
      c.nivel = destinoNivel;
      destino.splice(idx, 0, c);
      destino.forEach(function (x, i) { x.orden = i; });
      if (viejoNivel !== destinoNivel) viejos.forEach(function (x, i) { x.orden = i; });
      estado.ramoSel = cod;
    });
  }
  function moverNivelMalla(origen, destino) {
    origen = parseInt(origen, 10); destino = parseInt(destino, 10);
    if (!origen || !destino || origen === destino) return;
    var mover = mallaListaNivel(origen);
    if (!mover.length) return;
    var restantes = mallaListaNivel(destino);
    mallaCommit(function () {
      mover.forEach(function (c, i) {
        c.nivel = destino;
        c.orden = restantes.length + i;
      });
      mallaListaNivel(origen).forEach(function (x, i) { x.orden = i; });
      mallaListaNivel(destino).forEach(function (x, i) { x.orden = i; });
    });
  }
  function renombrarRamoMalla(cod) {
    var c = ramoPorCodigo(cod); if (!c) return;
    MimoModal.abrir({
      id: "malla-renombrar",
      titulo: L("Renombrar ramo", "Rename course", "重命名课程"),
      sub: L("El código no cambia: así se conservan notas, sesiones y vínculos.", "The code does not change, so grades, sessions and links stay.", "代码不变，成绩、时段和关联都会保留。"),
      campos: [{ id: "malla-nombre", etiqueta: L("Nombre", "Name", "名称"), valor: c.nombre, ph: L("Nombre del ramo", "Course name", "课程名称") }],
      guardar: L("Guardar", "Save", "保存"),
      onGuardar: function () {
        var v = String($("#malla-nombre").value || "").trim();
        if (!v) { aviso(L("El nombre no puede quedar vacío.", "The name cannot be empty.", "名称不能为空。")); return false; }
        mallaCommit(function () { c.nombre = v; notificarCurso(c); });
        return true;
      }
    });
  }
  function abrirMoverRamoMalla(cod) {
    var c = ramoPorCodigo(cod); if (!c) return;
    MimoModal.abrir({
      id: "malla-mover",
      titulo: L("Mover ramo", "Move course", "移动课程"),
      sub: L("Elige el nivel. El ramo queda al final de ese nivel; también puedes arrastrarlo.", "Choose the level. The course goes to the end of that level; you can also drag it.", "选择层级。课程会放在该层级末尾，也可以拖动。"),
      campos: [{ id: "malla-nivel", etiqueta: L("Nivel", "Level", "层级"), tipo: "number", min: 1, max: mallaNivelMax() + 2, paso: 1, valor: c.nivel }],
      guardar: L("Mover", "Move", "移动"),
      onGuardar: function () {
        var n = parseInt($("#malla-nivel").value, 10);
        if (!isFinite(n) || n < 1) { aviso(L("Nivel inválido.", "Invalid level.", "层级无效。")); return false; }
        moverRamoMalla(c.codigo, n, 9999);
        return true;
      }
    });
  }
  function abrirMoverNivelMalla(origen) {
    MimoModal.abrir({
      id: "malla-mover-nivel",
      titulo: L("Mover todos los ramos del nivel " + origen, "Move every course in level " + origen, "移动层级 " + origen + " 的全部课程"),
      sub: L("Los ramos se agregan al final del nivel de destino.", "Courses are appended at the end of the target level.", "课程会添加到目标层级末尾。"),
      campos: [{ id: "malla-nivel-destino", etiqueta: L("Nivel de destino", "Target level", "目标层级"), tipo: "number", min: 1, max: mallaNivelMax() + 2, paso: 1, valor: origen }],
      guardar: L("Mover", "Move", "移动"),
      onGuardar: function () {
        var n = parseInt($("#malla-nivel-destino").value, 10);
        if (!isFinite(n) || n < 1 || n === Number(origen)) { aviso(L("Elige otro nivel.", "Choose another level.", "请选择其他层级。")); return false; }
        moverNivelMalla(origen, n);
        return true;
      }
    });
  }
  function abrirDesarmarRamoMalla(cod) {
    var c = ramoPorCodigo(cod); if (!c) return;
    if (c.tipo === "grupo" && c.grupo && c.grupo.length) { desagruparRamoMalla(cod); return; }
    MimoModal.abrir({
      id: "malla-desarmar",
      titulo: L("Desarmar ramo", "Split course", "拆分课程"),
      sub: L("Separa el ramo en partes. La primera conserva el código y sus notas; las demás nacen sin notas.", "Split the course into parts. The first keeps the code and its grades; the rest start empty.", "将课程拆成多部分。第一部分保留代码和成绩，其余为空。"),
      campos: [{ id: "malla-partes", etiqueta: L("¿En cuántos ramos?", "Into how many courses?", "拆成几门课程？"), tipo: "number", min: 2, max: 8, paso: 1, valor: 3 }],
      guardar: L("Desarmar", "Split", "拆分"),
      onGuardar: function () {
        var n = parseInt($("#malla-partes").value, 10);
        if (!isFinite(n) || n < 2 || n > 8) { aviso(L("Elige entre 2 y 8 partes.", "Choose between 2 and 8 parts.", "请选择 2 到 8 部分。")); return false; }
        mallaCommit(function () {
          var total = Math.max(0, Number(c.creditos) || 0);
          var base = Math.floor(total / n), resto = total % n;
          var nivel = Number(c.nivel) || 1;
          var orden = Number(c.orden) || 0;
          var nombre = c.nombre;
          c.nombre = nombre + " (1/" + n + ")";
          c.creditos = base + (resto > 0 ? 1 : 0);
          c.orden = orden;
          for (var i = 2; i <= n; i++) {
            var parte = {
              codigo: mallaCodigoLibre(c.codigo + "-" + i),
              nombre: nombre + " (" + i + "/" + n + ")",
              creditos: base + (i <= resto ? 1 : 0),
              nivel: nivel, orden: orden + i - 1, requisitos: [], requisitos_o: [],
              tipo: c.tipo === "grupo" ? "obligatorio" : c.tipo, enMalla: true,
              cerrado: false, aprobado: false, enCurso: false
            };
            if (c.color) parte.color = c.color;
            if (c.icono) parte.icono = c.icono;
            estado.cursos.push(parte);
            notificarCurso(parte);
          }
          mallaListaNivel(nivel).forEach(function (x, i) { x.orden = i; });
          notificarCurso(c);
        });
        return true;
      }
    });
  }
  function unirSeleccionMalla() {
    var codigos = Object.keys(mallaSeleccion).filter(function (cod) {
      var c = ramoPorCodigo(cod); return c && c.enMalla !== false;
    });
    if (codigos.length < 2) { aviso(L("Marca al menos dos ramos para unir.", "Check at least two courses to merge.", "请至少勾选两门课程再合并。")); return; }
    var hijos = [];
    codigos.forEach(function (cod) {
      var c = ramoPorCodigo(cod); if (!c) return;
      if (c.tipo === "grupo" && c.grupo && c.grupo.length) hijos = hijos.concat(c.grupo);
      else hijos.push(cod);
    });
    hijos = hijos.filter(function (x, i) { return hijos.indexOf(x) === i; });
    if (hijos.length < 2) { aviso(L("No hay suficientes ramos para unir.", "There are not enough courses to merge.", "没有足够的课程可合并。")); return; }
    var nombres = hijos.map(function (cod) { var c = ramoPorCodigo(cod); return c ? c.nombre : cod; });
    var porDefecto = L("Grupo: ", "Group: ", "组：") + nombres.slice(0, 3).join(" + ") + (nombres.length > 3 ? " +…" : "");
    MimoModal.abrir({
      id: "malla-unir",
      titulo: L("Unir ramos", "Merge courses", "合并课程"),
      sub: L("Los ramos elegidos se ocultan dentro de un ramo grupo. Sus notas se conservan y puedes desagrupar.", "The chosen courses are hidden inside a group course. Their grades are kept and you can ungroup.", "所选课程会隐藏在一个组课程中。成绩保留，也可以取消合并。"),
      campos: [{ id: "malla-grupo-nombre", etiqueta: L("Nombre del grupo", "Group name", "组名称"), valor: porDefecto }],
      guardar: L("Unir", "Merge", "合并"),
      onGuardar: function () {
        var nombre = String($("#malla-grupo-nombre").value || "").trim() || porDefecto;
        var nivel = Math.min.apply(null, hijos.map(function (cod) { var c = ramoPorCodigo(cod); return c ? Number(c.nivel) || 1 : 1; }));
        var orden = Math.min.apply(null, hijos.map(function (cod) { var c = ramoPorCodigo(cod); return c ? Number(c.orden) || 0 : 0; }));
        var creditos = hijos.reduce(function (n, cod) { var c = ramoPorCodigo(cod); return n + (c ? Number(c.creditos) || 0 : 0); }, 0);
        var grupoCod = mallaCodigoLibre("GRP");
        mallaCommit(function () {
          hijos.forEach(function (cod) {
            var c = ramoPorCodigo(cod); if (!c) return;
            c._nivelAntes = Number(c.nivel) || 1;
            c._ordenAntes = c.orden == null ? null : c.orden;
            c.enMalla = false; c.grupoDe = grupoCod;
          });
          var g = {
            codigo: grupoCod, nombre: nombre, creditos: creditos, nivel: nivel, orden: orden,
            requisitos: [], requisitos_o: [], tipo: "grupo", grupo: hijos, enMalla: true,
            cerrado: false, aprobado: false, enCurso: false
          };
          estado.cursos.push(g); notificarCurso(g);
          estado.ramoSel = grupoCod;
        });
        return true;
      }
    });
  }
  function desagruparRamoMalla(cod) {
    var c = ramoPorCodigo(cod); if (!c || c.tipo !== "grupo" || !c.grupo) return;
    if (!window.confirm(L("¿Desagrupar \"" + c.nombre + "\" y volver a mostrar sus " + c.grupo.length + " ramos?", "Ungroup \"" + c.nombre + "\" and show its " + c.grupo.length + " courses again?", "取消合并“" + c.nombre + "”并重新显示其 " + c.grupo.length + " 门课程？"))) return;
    mallaCommit(function () {
      var nivel = Number(c.nivel) || 1;
      var orden = Number(c.orden) || 0;
      c.grupo.forEach(function (hcod, i) {
        var h = ramoPorCodigo(hcod); if (!h) return;
        h.enMalla = true;
        h.nivel = h._nivelAntes == null ? nivel : h._nivelAntes;
        h.orden = h._ordenAntes == null ? orden + i : h._ordenAntes;
        delete h.grupoDe; delete h._nivelAntes; delete h._ordenAntes;
      });
      estado.cursos = estado.cursos.filter(function (x) { return x.codigo !== c.codigo; });
      estado.ramoSel = null;
    });
  }
  function eliminarRamoMalla(cod) {
    var c = ramoPorCodigo(cod); if (!c) return;
    if (!window.confirm(L("¿Quitar \"" + c.codigo + " — " + c.nombre + "\" de la malla? Sus notas y sesiones se conservan y puedes restaurarlo desde «Ramos quitados».", "Remove \"" + c.codigo + " — " + c.nombre + "\" from the plan? Its grades and sessions are kept; you can restore it from \"Removed courses\".", "从规划中移除“" + c.codigo + " — " + c.nombre + "”？成绩和时段会保留，可从“已移除课程”恢复。"))) return;
    mallaCommit(function () {
      c.enMalla = false; c.ocultoMalla = true;
      if (estado.ramoSel === cod) estado.ramoSel = null;
    });
  }
  function restaurarRamoMalla(cod) {
    var c = ramoPorCodigo(cod); if (!c) return;
    mallaCommit(function () {
      c.enMalla = true; delete c.ocultoMalla; delete c.grupoDe;
      estado.ramoSel = cod;
    });
  }
  function eliminarMallaCompleta() {
    var nom = (estado.carrera && estado.carrera.titulo) || L("esta malla", "this plan", "此规划");
    if (!window.confirm(L("¿Eliminar \"" + nom + "\" completa? Se borran sus ramos y calificaciones.", "Delete \"" + nom + "\" completely? Its courses and grades will be erased.", "要完整删除“" + nom + "”吗？课程和成绩都会清除。"))) return;
    if (!window.confirm(L("Última confirmación: se perderán los ramos y las calificaciones de esta malla. ¿Continuar?", "Last confirmation: the courses and grades of this plan will be lost. Continue?", "最后确认：此规划的课程和成绩将丢失。继续吗？"))) return;
    mallaCommit(function () {
      estado.cursos = []; estado.califs = {};
      estado.carrera = { titulo: "", universidad: "", pais: "" };
      estado.mallaOriginal = null; estado.ramoSel = null; estado.califSel = null;
      califSel = null;
    });
  }
  function resetMallaOriginal() {
    if (!estado.mallaOriginal || !Array.isArray(estado.mallaOriginal.cursos)) {
      aviso(L("Todavía no hay un orden original guardado.", "There is no original order saved yet.", "尚未保存原始顺序。")); return;
    }
    if (!window.confirm(L("¿Volver a la malla original? Se restaura el orden, los nombres y los ramos quitados; los ramos nuevos se conservan.", "Restore the original plan? Order, names and removed courses come back; new courses are kept.", "恢复原始规划？顺序、名称和被移除的课程会恢复，新课程保留。"))) return;
    mallaCommit(function () {
      var orig = JSON.parse(JSON.stringify(estado.mallaOriginal.cursos || []));
      var codigos = {};
      orig.forEach(function (c) { codigos[c.codigo] = 1; });
      var extra = (estado.cursos || []).filter(function (c) { return !codigos[c.codigo] && c.tipo !== "grupo"; });
      estado.cursos = orig.concat(extra);
      if (estado.mallaOriginal.carrera) estado.carrera = JSON.parse(JSON.stringify(estado.mallaOriginal.carrera));
      estado.ramoSel = null;
    });
  }
  function ordenarNivelMalla(nivel) {
    var lista = mallaListaNivel(nivel);
    if (!lista.length) return;
    mallaCommit(function () {
      lista.slice().sort(function (a, b) { return a.codigo < b.codigo ? -1 : 1; }).forEach(function (c, i) { c.orden = i; });
    });
  }
  function nuevoRamoEnNivel(nivel) {
    abrirFormularioRamo(null, nivel);
  }
  function toggleEdicionMalla() {
    mallaEdicion = !mallaEdicion;
    mallaSeleccion = {};
    mallaDrag = null;
    if (mallaEdicion) {
      mallaRapido = false;
      mallaBusqueda = ""; mallaFiltro = "todos";
      var buscar = $("#malla-buscar"), filtrar = $("#malla-filtro");
      if (buscar) buscar.value = "";
      if (filtrar) filtrar.value = "todos";
    }
    pintarMalla();
    aviso(mallaEdicion
      ? L("Edición activa: arrastra un ramo o usa clic derecho.", "Edit mode on: drag a course or right-click.", "编辑已开启：拖动课程或右键操作。")
      : L("Edición desactivada. El orden queda guardado.", "Edit mode off. The order is saved.", "编辑已关闭。顺序已保存。"));
  }

  function pintarMallaEdicion() {
    var barra = $("#malla-edicion"); if (barra) barra.hidden = !mallaEdicion;
    var btn = $("#btn-editar-malla");
    if (btn) {
      btn.setAttribute("aria-pressed", mallaEdicion ? "true" : "false");
      btn.textContent = mallaEdicion ? L("Salir de edición", "Exit edit mode", "退出编辑") : L("Editar malla", "Edit plan", "编辑规划");
    }
    var cajaOculta = $("#malla-ocultos");
    if (cajaOculta && !mallaEdicion) cajaOculta.hidden = true;
    var rapido = $("#malla-rapido");
    if (rapido) { rapido.disabled = mallaEdicion; if (mallaEdicion) rapido.checked = false; }
    if (!mallaEdicion) return;
    var elegidos = Object.keys(mallaSeleccion).filter(function (cod) { var c = ramoPorCodigo(cod); return c && c.enMalla !== false; }).length;
    var unir = $("#malla-unir");
    if (unir) { unir.disabled = elegidos < 2; unir.textContent = L("Unir (" + elegidos + ")", "Merge (" + elegidos + ")", "合并（" + elegidos + "）"); }
    var des = $("#malla-deshacer"), reh = $("#malla-rehacer");
    if (des) des.disabled = historialPos <= 0;
    if (reh) reh.disabled = historialPos >= historial.length - 1;
    var reset = $("#malla-reset"); if (reset) reset.disabled = !estado.mallaOriginal;
    var ocultos = (estado.cursos || []).filter(function (c) { return c.enMalla === false && c.ocultoMalla; });
    var caja = $("#malla-ocultos"), lista = $("#malla-ocultos-lista"), cuenta = $("#malla-ocultos-cuenta");
    if (caja) caja.hidden = !ocultos.length;
    if (cuenta) cuenta.textContent = String(ocultos.length);
    if (lista) {
      lista.innerHTML = ocultos.map(function (c) {
        return '<div class="malla-ocultos__item"><span>' + esc(c.codigo) + " — " + esc(c.nombre) + "</span>" +
          '<button class="btn btn--chico" type="button" data-restaurar-ramo="' + esc(c.codigo) + '">' + esc(L("Restaurar", "Restore", "恢复")) + "</button></div>";
      }).join("");
      $$("#malla-ocultos-lista [data-restaurar-ramo]").forEach(function (b) {
        b.addEventListener("click", function () { restaurarRamoMalla(b.getAttribute("data-restaurar-ramo")); });
      });
    }
  }

  function pintarMalla() {
    var cols = $("#malla-cols"); if (!cols) return;
    normalizarCursos();
    pintarCarrera();
    var cursos = estado.cursos.filter(function (c) { return c.enMalla !== false; });
    var total = 0, aprobCred = 0, aprobN = 0, cursoN = 0, libres = 0;
    var cuenta = { aprobado: 0, curso: 0, disponible: 0, bloqueado: 0, reprobado: 0 };
    cursos.forEach(function (c) {
      var e = estadoDeRamo(c);
      total += creditosDe(c);
      cuenta[e] = (cuenta[e] || 0) + 1;
      if (e === "aprobado") aprobCred += creditosDe(c);
      if (e === "aprobado" && c.tipo !== "cupo") aprobN++;
      if (e === "curso") cursoN++;
      if (e === "disponible" && c.tipo !== "cupo") libres++;
    });
    var pct = total ? Math.round(aprobCred / total * 100) : 0;
    if ($("#malla-k-creditos")) $("#malla-k-creditos").textContent = aprobCred + " / " + total;
    if ($("#malla-k-pct")) $("#malla-k-pct").textContent = pct + " %";
    if ($("#malla-k-ramos")) $("#malla-k-ramos").textContent = aprobN + (cursoN ? " · " + cursoN + " " + L("curso", "course", "门课程") : "");
    if ($("#malla-k-libres")) $("#malla-k-libres").textContent = String(libres);
    if ($("#malla-progreso-barra")) $("#malla-progreso-barra").style.width = pct + "%";
    if ($("#malla-progreso-txt")) $("#malla-progreso-txt").textContent = pct + " %";
    var pg = $(".malla-progreso"); if (pg) pg.setAttribute("aria-valuenow", String(pct));
    Object.keys(cuenta).forEach(function (k) { var el = $("#malla-lg-" + k); if (el) el.textContent = String(cuenta[k]); });
    var nivelesTodos = {};
    cursos.forEach(function (c) { nivelesTodos[c.nivel] = 1; });
    if ($("#malla-niveles-cuenta")) $("#malla-niveles-cuenta").textContent = Object.keys(nivelesTodos).length + " " + L("niveles", "levels", "个层级");
    var vacio = $("#malla-vacio"), scroll = $("#malla-scroll"), detalle = $("#malla-detalle");
    if (!cursos.length) {
      if (vacio) vacio.hidden = false;
      if (scroll) scroll.hidden = true;
      if (detalle) { detalle.hidden = true; detalle.innerHTML = ""; }
      cols.innerHTML = "";
      var svg0 = $("#malla-lineas"); if (svg0) svg0.innerHTML = "";
      if ($("#malla-tablero")) $("#malla-tablero").classList.remove("malla--sel");
      pintarMallaEdicion();
      return;
    }
    if (vacio) vacio.hidden = true;
    if (scroll) scroll.hidden = false;
    if (detalle) detalle.hidden = false;
    if (estado.ramoSel && !ramoPorCodigo(estado.ramoSel)) estado.ramoSel = null;
    var tablero = $("#malla-tablero");
    if (tablero) {
      tablero.classList.toggle("malla--sel", !!estado.ramoSel);
      tablero.classList.toggle("malla--edicion", !!mallaEdicion);
    }
    var vinculados = _mallaVinculos(estado.ramoSel);
    if ($("#malla-quitar-sel")) $("#malla-quitar-sel").hidden = !estado.ramoSel;
    if ($("#malla-pista")) $("#malla-pista").textContent = estado.ramoSel
      ? t("malla.pistaSel")
      : t("malla.pista");
    var q = mallaBusqueda.toLowerCase();
    var visibles = cursos.filter(function (c) {
      var e = estadoDeRamo(c);
      if (mallaFiltro === "aprobados" && e !== "aprobado") return false;
      if (mallaFiltro === "disponibles" && e !== "disponible") return false;
      if (mallaFiltro === "bloqueados" && e !== "bloqueado") return false;
      if (mallaFiltro === "curso" && e !== "curso") return false;
      return !q || (c.codigo + " " + c.nombre).toLowerCase().indexOf(q) !== -1;
    });
    if (!visibles.length) {
      cols.innerHTML = '<p class="muted malla-sin">' + esc(L("Ningún ramo coincide con el filtro.", "No course matches the filter.", "没有课程符合筛选条件。")) + '</p>';
      var svg1 = $("#malla-lineas"); if (svg1) svg1.innerHTML = "";
      if (detalle) detalle.innerHTML = detalleMallaHTML();
      pintarMallaEdicion();
      return;
    }
    var niveles = {};
    visibles.forEach(function (c) { (niveles[c.nivel] = niveles[c.nivel] || []).push(c); });
    cols.innerHTML = Object.keys(niveles).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
      var lista = niveles[n].map(function (c, i) { return { c: c, i: i }; })
        .sort(function (a, b) { return (mallaOrdenDe(a.c, a.i) - mallaOrdenDe(b.c, b.i)) || (a.c.codigo < b.c.codigo ? -1 : 1); })
        .map(function (x) { return x.c; });
      var cr = lista.reduce(function (a, c) { return a + creditosDe(c); }, 0);
      return '<section class="malla-col" data-nivel="' + n + '"><header class="malla-col__cab" tabindex="0"><b>' + esc(etiquetaNivel(n)) +
        "</b><span>" + cr + " cr · " + lista.length + " " + esc(L("ramo", "course", "门课程")) + "</span></header>" +
        '<div class="malla-col__nodos">' + lista.map(function (c) {
          var e = estadoDeRamo(c), req = requisitosTexto(c), faltan = faltantesDe(c);
          var titulo = c.nombre + (req ? " · " + L("requiere ", "requires ", "需要 ") + req : "") + (faltan.length ? " · " + L("faltan: ", "missing: ", "缺少：") + faltan.join(", ") : "");
          var claseSel = estado.ramoSel ? (c.codigo === estado.ramoSel ? " sel" : (vinculados[c.codigo] ? " malla-card--vinculo" : " malla-card--apagada")) : "";
          var pick = mallaEdicion ? '<label class="ramo-check" title="' + esc(L("Seleccionar para unir", "Select to merge", "选择以合并")) +
            '"><input type="checkbox" data-pick="' + esc(c.codigo) + '" aria-label="' + esc(L("Seleccionar ", "Select ", "选择 ") + c.codigo) + '"' +
            (mallaSeleccion[c.codigo] ? " checked" : "") + "></label>" : "";
          return '<div class="ramo-wrap" data-wrap="' + esc(c.codigo) + '">' + pick +
            '<button class="ramo-card ramo-card--' + e + claseSel + '" type="button" data-ramo="' + esc(c.codigo) +
            '" data-orden="' + esc(c.orden == null ? "" : c.orden) + '" draggable="' + (mallaEdicion ? "true" : "false") + '" title="' + esc(titulo) + '">' +
            '<span class="ramo-card__top"><b>' + marcaRamo(c) + esc(c.codigo) + '</b><span class="ramo-card__ico">' + iconoRamoHTML(c) + "</span></span>" +
            '<span class="ramo-card__nom">' + esc(c.nombre) + "</span>" +
            '<span class="ramo-card__meta">' + creditosDe(c) + " cr</span>" +
            '<span class="ramo-card__est">' + esc(etiquetaEstado(e)) + "</span></button></div>";
        }).join("") + "</div></section>";
    }).join("");
    if (mallaEdicion) enlazarEdicionMalla();
    $$("#malla-cols [data-ramo]").forEach(function (b) {
      b.addEventListener("click", function () {
        var cod = b.getAttribute("data-ramo");
        if (mallaRapido && !mallaEdicion) { alternarRamo(cod); return; }
        estado.ramoSel = estado.ramoSel === cod ? null : cod;
        estado.panel.malla = "detalle";
        guardar(); pintarMalla(); pintarPanel();
        if (estado.ramoSel) abrirPanel();
      });
    });
    if (detalle) detalle.innerHTML = detalleMallaHTML();
    $$("#malla-detalle [data-chip-ramo]").forEach(function (b) {
      b.addEventListener("click", function () {
        estado.ramoSel = b.getAttribute("data-chip-ramo"); estado.panel.malla = "detalle";
        guardar(); pintarMalla(); pintarPanel();
      });
    });
    var ed = $("#malla-detalle [data-malla-editar]");
    if (ed) ed.addEventListener("click", function () { abrirFormularioRamo(ramoPorCodigo(ed.getAttribute("data-malla-editar"))); });
    var idm = $("#malla-detalle [data-malla-identidad]");
    if (idm) idm.addEventListener("click", function () { abrirIdentidadCalif(idm.getAttribute("data-malla-identidad")); });
    var limpiar = $("#malla-detalle [data-malla-limpiar]");
    if (limpiar) limpiar.addEventListener("click", limpiarSeleccionMalla);
    var quitar = $("#malla-detalle [data-malla-quitar]");
    if (quitar) quitar.addEventListener("click", function () { eliminarRamoMalla(quitar.getAttribute("data-malla-quitar")); });
    pintarMallaEdicion();
    if (window.requestAnimationFrame) window.requestAnimationFrame(dibujarLineasMalla); else setTimeout(dibujarLineasMalla, 30);
  }
  function limpiarDropMalla() {
    $$("#malla-cols .malla-col.drop").forEach(function (x) { x.classList.remove("drop"); });
    $$("#malla-cols .drop-antes, #malla-cols .drop-despues").forEach(function (x) { x.classList.remove("drop-antes"); x.classList.remove("drop-despues"); });
  }
  function enlazarEdicionMalla() {
    $$("#malla-cols [data-pick]").forEach(function (inp) {
      inp.addEventListener("click", function (e) { e.stopPropagation(); });
      inp.addEventListener("change", function (e) {
        var cod = inp.getAttribute("data-pick");
        if (e.target.checked) mallaSeleccion[cod] = 1; else delete mallaSeleccion[cod];
        pintarMallaEdicion();
      });
    });
    $$("#malla-cols [data-ramo]").forEach(function (b) {
      b.addEventListener("dragstart", function (e) {
        if (!mallaEdicion) return;
        mallaDrag = b.getAttribute("data-ramo");
        b.classList.add("drag");
        if (e.dataTransfer) { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", mallaDrag); }
      });
      b.addEventListener("dragend", function () { mallaDrag = null; b.classList.remove("drag"); limpiarDropMalla(); });
    });
    $$("#malla-cols .malla-col").forEach(function (col) {
      col.addEventListener("dragover", function (e) {
        if (!mallaEdicion || !mallaDrag) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        limpiarDropMalla();
        col.classList.add("drop");
        var card = e.target.closest("[data-ramo]");
        if (card && card.getAttribute("data-ramo") !== mallaDrag) {
          var r = card.getBoundingClientRect();
          card.classList.add(e.clientY > r.top + r.height / 2 ? "drop-despues" : "drop-antes");
        }
      });
      col.addEventListener("dragleave", function (e) {
        if (!col.contains(e.relatedTarget)) limpiarDropMalla();
      });
      col.addEventListener("drop", function (e) {
        if (!mallaEdicion) return;
        e.preventDefault();
        var cod = mallaDrag || (e.dataTransfer && e.dataTransfer.getData("text/plain"));
        mallaDrag = null;
        limpiarDropMalla();
        if (!cod) return;
        var cards = Array.prototype.filter.call(col.querySelectorAll("[data-ramo]"), function (x) {
          return x.getAttribute("data-ramo") !== cod;
        });
        var idx = cards.length, card = e.target.closest("[data-ramo]");
        if (card && card.getAttribute("data-ramo") !== cod) {
          var r = card.getBoundingClientRect();
          idx = cards.indexOf(card) + (e.clientY > r.top + r.height / 2 ? 1 : 0);
        }
        moverRamoMalla(cod, Number(col.getAttribute("data-nivel")), idx);
      });
    });
  }
  function limpiarSeleccionMalla() {
    estado.ramoSel = null; guardar(); pintarMalla(); pintarPanel();
  }
  /* ---------------------------------------------------------------------
     Grafo de Malla: trazado compacto por los huecos entre fichas.

     Cada arista sale del borde derecho de su ramo y viaja por los huecos de
     columna y por las franjas libres entre dos fichas. Las aristas comparten
     carril vertical y franja horizontal: no se abre uno nuevo por cada cruce
     ni se baja a una banda inferior. La selección atenúa el resto y deja
     limpias solo las líneas del ramo elegido.
     --------------------------------------------------------------------- */
  function _mallaToken(el, nombre, porDefecto) {
    var v = window.getComputedStyle(el).getPropertyValue(nombre).trim();
    var n = parseFloat(v);
    return isFinite(n) ? n : porDefecto;
  }
  function _mallaGeo(cont) {
    var caja = cont.getBoundingClientRect();
    var cols = [], indice = {}, nodos = {};
    $$("#malla-cols .malla-col").forEach(function (colEl) {
      var r = colEl.getBoundingClientRect();
      indice[String(colEl.getAttribute("data-nivel"))] = cols.length;
      cols.push({ nivel: String(colEl.getAttribute("data-nivel")), left: r.left - caja.left, right: r.right - caja.left, top: r.top - caja.top, bottom: r.bottom - caja.top });
    });
    $$("#malla-cols [data-ramo]").forEach(function (el) {
      var r = el.getBoundingClientRect(), col = el.closest(".malla-col");
      var clave = el.getAttribute("data-ramo");
      nodos[clave] = {
        codigo: clave, el: el, col: indice[String(col && col.getAttribute("data-nivel"))],
        left: r.left - caja.left, right: r.right - caja.left,
        top: r.top - caja.top, bottom: r.bottom - caja.top, height: r.height
      };
    });
    return { caja: caja, cols: cols, nodos: nodos };
  }
  function _mallaAristas(nodos) {
    var vistos = {}, aristas = [];
    estado.cursos.forEach(function (c) {
      var destino = nodos[c.codigo]; if (!destino) return;
      var reqs = (c.requisitos || []).slice();
      (c.requisitos_o || []).forEach(function (g) {
        g.forEach(function (r) { if (reqs.indexOf(r) === -1) reqs.push(r); });
      });
      reqs.forEach(function (req) {
        var origen = nodos[req]; if (!origen) return;
        if (origen.col > destino.col) return; // hacia atrás no hay carril
        var clave = req + ">" + c.codigo;
        if (vistos[clave]) return;
        vistos[clave] = 1;
        aristas.push({ de: req, a: c.codigo, oi: origen.col, di: destino.col, src: origen, dst: destino });
      });
    });
    return aristas.sort(function (a, b) {
      return (a.oi - b.oi) || (a.src.top - b.src.top) || (a.di - b.di) || (a.dst.top - b.dst.top) ||
        (a.de < b.de ? -1 : a.de > b.de ? 1 : 0) || (a.a < b.a ? -1 : a.a > b.a ? 1 : 0);
    });
  }
  function _mallaReparto(aristas) {
    var salida = {}, entrada = {};
    aristas.forEach(function (e) {
      (salida[e.de] = salida[e.de] || []).push(e);
      (entrada[e.a] = entrada[e.a] || []).push(e);
    });
    /* Las salidas usan la mitad superior del borde y las entradas la inferior:
       así una línea que sale y otra que entra en la misma fila no comparten
       altura ni se pisan en el corredor. */
    function punto(nodo, i, n, salida) {
      var medio = nodo.top + nodo.height / 2;
      var min = salida ? nodo.top + 6 : medio + 1.5;
      var max = salida ? medio - 1.5 : nodo.bottom - 6;
      if (max <= min) return medio + (salida ? -1.5 : 1.5);
      if (n <= 1) return (min + max) / 2;
      return min + (max - min) * (i + 1) / (n + 1);
    }
    Object.keys(salida).forEach(function (cod) {
      salida[cod].sort(function (a, b) { return (a.di - b.di) || (a.dst.top - b.dst.top) || (a.a < b.a ? -1 : 1); });
      salida[cod].forEach(function (e, i) { e.y1 = punto(e.src, i, salida[cod].length, true); });
    });
    Object.keys(entrada).forEach(function (cod) {
      entrada[cod].sort(function (a, b) { return (a.oi - b.oi) || (a.src.top - b.src.top) || (a.de < b.de ? -1 : 1); });
      entrada[cod].forEach(function (e, i) { e.y2 = punto(e.dst, i, entrada[cod].length, false); });
    });
  }
  /* Un solo carril por hueco de columna. Todos los cables que cruzan ese
     hueco comparten la misma x: el trazado no abre un carril por arista. */
  function _mallaLane(geo, g, aire) {
    var izq = geo.cols[g] ? geo.cols[g].right : 0;
    var der = geo.cols[g + 1] ? geo.cols[g + 1].left : izq + 80;
    return { g: g, x: izq + Math.max(aire, (der - izq) / 2) };
  }
  /* Huecos horizontales libres entre las fichas de las columnas intermedias.
     Se comparten: varias aristas pueden usar la misma franja. */
  function _mallaHuecos(geo, columnas, radio) {
    var ocupados = [];
    columnas.forEach(function (col) {
      Object.keys(geo.nodos).forEach(function (cod) {
        var n = geo.nodos[cod];
        if (n.col === col) ocupados.push([n.top, n.bottom]);
      });
    });
    if (!ocupados.length) return [];
    ocupados.sort(function (a, b) { return a[0] - b[0]; });
    var out = [], prev = null;
    ocupados.forEach(function (iv) {
      if (prev === null) { prev = iv[1]; return; }
      if (iv[0] - prev >= 2 * radio + 2) out.push((prev + iv[0]) / 2);
      prev = Math.max(prev, iv[1]);
    });
    return out;
  }
  /* Huecos de una sola columna, para la ruta escalonada cuando no hay una
     franja común. Incluye el aire sobre la primera ficha y bajo la última. */
  function _mallaHuecosCol(geo, col, fondo, radio) {
    var ivs = [];
    Object.keys(geo.nodos).forEach(function (cod) {
      var n = geo.nodos[cod];
      if (n.col === col) ivs.push([n.top, n.bottom]);
    });
    if (!ivs.length) return [];
    ivs.sort(function (a, b) { return a[0] - b[0]; });
    var out = [], arriba = ivs[0][0] - radio - 1;
    if (arriba > radio) out.push(arriba);
    for (var i = 0; i + 1 < ivs.length; i++) {
      if (ivs[i + 1][0] - ivs[i][1] >= 2 * radio + 2) out.push((ivs[i][1] + ivs[i + 1][0]) / 2);
    }
    var abajo = ivs[ivs.length - 1][1] + radio + 1;
    if (abajo < fondo - radio) out.push(abajo);
    return out;
  }
  function _mallaCercano(lista, y) {
    var elegido = null, dist = Infinity;
    lista.forEach(function (v) {
      var d = Math.abs(v - y);
      if (d < dist) { dist = d; elegido = v; }
    });
    return elegido;
  }
  function _mallaSinDuplicados(puntos) {
    return puntos.filter(function (p, i) {
      var q = puntos[i - 1];
      return i === 0 || Math.abs(p.x - q.x) > 0.01 || Math.abs(p.y - q.y) > 0.01;
    });
  }
  /* Ruta ortogonal por los huecos entre fichas. Los ramos largos buscan una
     franja común entre las columnas intermedias; si no existe, escalonan por
     el hueco de cada columna. Nunca entran en una ficha y no bajan del
     tablero. */
  function _mallaRecorrido(geo, e, fondo, radio, aire) {
    var laneS = _mallaLane(geo, e.oi, aire);
    if (e.di === e.oi) {
      return { puntos: _mallaSinDuplicados([
        { x: e.src.right, y: e.y1 }, { x: laneS.x, y: e.y1 },
        { x: laneS.x, y: e.y2 }, { x: e.dst.right, y: e.y2 }
      ]), track: null, g: e.oi };
    }
    if (e.di === e.oi + 1) {
      return { puntos: _mallaSinDuplicados([
        { x: e.src.right, y: e.y1 }, { x: laneS.x, y: e.y1 },
        { x: laneS.x, y: e.y2 }, { x: e.dst.left, y: e.y2 }
      ]), track: null, g: e.oi };
    }
    var laneD = _mallaLane(geo, e.di - 1, aire);
    var intermedias = [];
    for (var k = e.oi + 1; k < e.di; k++) intermedias.push(k);
    var medio = (e.y1 + e.y2) / 2;
    var comunes = _mallaHuecos(geo, intermedias, radio);
    if (comunes.length) {
      var yTrack = _mallaCercano(comunes, medio);
      return { puntos: _mallaSinDuplicados([
        { x: e.src.right, y: e.y1 }, { x: laneS.x, y: e.y1 },
        { x: laneS.x, y: yTrack }, { x: laneD.x, y: yTrack },
        { x: laneD.x, y: e.y2 }, { x: e.dst.left, y: e.y2 }
      ]), track: yTrack, g: e.di - 1 };
    }
    var puntos = [{ x: e.src.right, y: e.y1 }, { x: laneS.x, y: e.y1 }];
    var prevX = laneS.x, prevY = e.y1, primerTrack = null;
    for (var j = e.oi + 1; j < e.di; j++) {
      var ys = _mallaHuecosCol(geo, j, fondo, radio);
      var yk = _mallaCercano(ys, medio);
      if (yk === null) yk = prevY;
      if (primerTrack === null) primerTrack = yk;
      puntos.push({ x: prevX, y: yk });
      var lane = _mallaLane(geo, j, aire);
      puntos.push({ x: lane.x, y: yk });
      prevX = lane.x; prevY = yk;
    }
    puntos.push({ x: prevX, y: e.y2 });
    puntos.push({ x: e.dst.left, y: e.y2 });
    return { puntos: _mallaSinDuplicados(puntos), track: primerTrack, g: e.di - 1 };
  }
  function _mallaVinculos(cod) {
    var out = {};
    if (!cod) return out;
    var c = ramoPorCodigo(cod);
    if (!c) return out;
    out[cod] = 1;
    (c.requisitos || []).forEach(function (r) { out[r] = 1; });
    (c.requisitos_o || []).forEach(function (g) { g.forEach(function (r) { out[r] = 1; }); });
    desbloqueaDe(cod).forEach(function (x) { out[x.codigo] = 1; });
    return out;
  }
  function _mallaCamino(puntos, radio) {
    function n(v) { return Number(v.toFixed(2)); }
    var d = "M" + n(puntos[0].x) + " " + n(puntos[0].y);
    for (var i = 1; i < puntos.length - 1; i++) {
      var prev = puntos[i - 1], p = puntos[i], sig = puntos[i + 1];
      var ux = Math.sign(p.x - prev.x), uy = Math.sign(p.y - prev.y);
      var vx = Math.sign(sig.x - p.x), vy = Math.sign(sig.y - p.y);
      var dentro = Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
      var fuera = Math.abs(sig.x - p.x) + Math.abs(sig.y - p.y);
      var r = Math.min(radio, dentro / 2, fuera / 2);
      if (r < 0.5) { d += " L" + n(p.x) + " " + n(p.y); continue; }
      var a = { x: p.x - ux * r, y: p.y - uy * r };
      var b = { x: p.x + vx * r, y: p.y + vy * r };
      var sweep = (ux * vy - uy * vx) > 0 ? 1 : 0;
      d += " L" + n(a.x) + " " + n(a.y) + " A" + n(r) + " " + n(r) + " 0 0 " + sweep + " " + n(b.x) + " " + n(b.y);
    }
    var fin = puntos[puntos.length - 1];
    d += " L" + n(fin.x) + " " + n(fin.y);
    return d;
  }
  function dibujarLineasMalla() {
    var cont = $("#malla-tablero"), svg = $("#malla-lineas"), colsEl = $("#malla-cols");
    if (!cont || !svg || !colsEl) return;
    colsEl.style.removeProperty("--malla-sep");
    cont.style.removeProperty("padding-bottom");
    cont.style.removeProperty("padding-right");
    var radio = _mallaToken(cont, "--malla-radio", 6);
    var aire = _mallaToken(cont, "--malla-aire", 8);
    var geo = _mallaGeo(cont);
    var aristas = _mallaAristas(geo.nodos);
    if (!aristas.length) {
      svg.innerHTML = "";
      svg.setAttribute("width", 0); svg.setAttribute("height", 0);
      return;
    }
    _mallaReparto(aristas);
    var fondo = 0;
    Object.keys(geo.nodos).forEach(function (cod) { fondo = Math.max(fondo, geo.nodos[cod].bottom); });
    var sel = estado.ramoSel, partes = [], maxX = 0, maxY = fondo;
    aristas.forEach(function (e) {
      var ruta = _mallaRecorrido(geo, e, fondo, radio, aire);
      ruta.puntos.forEach(function (p) { maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); });
      var clase = sel ? (e.a === sel ? "req" : e.de === sel ? "des" : "tenue") : "";
      var clases = "malla-linea" + (clase ? " malla-linea--" + clase : "");
      var track = ruta.track === null ? "" : ' data-malla-track="' + Number(ruta.track.toFixed(2)) + '"';
      partes.push('<path class="' + clases + '" d="' + _mallaCamino(ruta.puntos, radio) +
        '" data-malla-de="' + esc(e.de) + '" data-malla-a="' + esc(e.a) + '" data-malla-span="' + (e.di - e.oi) +
        '" data-malla-corredor="' + ruta.g + '"' + track + "/>");
    });
    var anchoNatural = Math.max(cont.scrollWidth, cont.clientWidth);
    var extraDer = Math.max(0, maxX + 10 - anchoNatural);
    cont.style.paddingRight = extraDer > 0 ? (2 + extraDer) + "px" : "";
    var ancho = Math.max(cont.scrollWidth, cont.clientWidth);
    var alto = Math.max(cont.scrollHeight, fondo + 12, maxY + 8);
    svg.setAttribute("viewBox", "0 0 " + ancho + " " + alto);
    svg.setAttribute("width", ancho); svg.setAttribute("height", alto);
    svg.innerHTML = partes.join("");
  }
  function alternarRamo(cod) {
    var c = ramoPorCodigo(cod); if (!c) return;
    if (c.cerrado) { reabrirCurso(cod); return; }
    cerrarCurso(cod);
  }
  /* Cerrar un curso es una sola acción venga de Malla, del panel o de
     Calificaciones. Si no hay notas, se pide confirmación y se cierra como
     aprobado manualmente. Si falta la nota del examen, usa la presentación
     como final provisional: un curso reabierto para editar su identidad no
     queda atrapado en abierto. */
  function cerrarCurso(cod) {
    var c = ramoPorCodigo(cod); if (!c) return;
    if (c.cerrado) { aviso(L("El curso ya está cerrado.", "The course is already closed.", "课程已关闭。")); return; }
    var conCalif = instalado("calificaciones");
    var q = conCalif ? califDe(cod) : null;
    var P = q ? presentacionDe(q) : null, nf = q ? notaFinalDe(q) : null;
    if (P === null && nf === null) {
      var pregunta = conCalif
        ? L("\"" + c.codigo + "\" no tiene notas. ¿Marcarlo como aprobado manualmente y cerrar el curso?", "\"" + c.codigo + "\" has no grades. Mark it as passed manually and close the course?", "“" + c.codigo + "”没有成绩。要手动标为已通过并关闭课程吗？")
        : L("Calificaciones no está instalado. ¿Cerrar \"" + c.codigo + "\" como aprobado manualmente?", "Grades is not installed. Close \"" + c.codigo + "\" as passed manually?", "成绩未安装。要手动将“" + c.codigo + "”关闭为通过吗？");
      if (!window.confirm(pregunta)) return;
      marcarCierreCurso(c, "aprobado", null);
      return;
    }
    if (nf === null) {
      var resProv = P >= q.notaMin ? "aprobado" : "reprobado";
      if (!window.confirm(tf("calif.cierreSinExamen", { nota: fmtNota(P), resultado: etiquetaEstado(resProv) }))) return;
      marcarCierreCurso(c, resProv, P);
      return;
    }
    var res = nf >= q.notaMin ? "aprobado" : "reprobado";
    if (!window.confirm(L("¿Cerrar \"" + c.codigo + " — " + c.nombre + "\" con final " + fmtNota(nf) + "? Quedará " + res.toUpperCase() + ".", "Close \"" + c.codigo + " — " + c.nombre + "\" with a final grade of " + fmtNota(nf) + "? It will be " + res.toUpperCase() + ".", "以 " + fmtNota(nf) + " 的最终成绩关闭“" + c.codigo + " — " + c.nombre + "”？结果将为 " + res.toUpperCase() + "。"))) return;
    marcarCierreCurso(c, res, nf);
  }
  function marcarCierreCurso(c, res, nf) {
    /* Guarda el estado anterior para que un cierre accidental (modo rápido,
       panel o Calificaciones) se pueda deshacer y devuelva el ramo exactamente
       a como estaba: en curso, disponible o bloqueado. */
    if (!c.cerrado) {
      c.estadoAntes = {
        cerrado: false, aprobado: false, resultado: "",
        notaCierre: c.notaCierre == null ? null : c.notaCierre,
        cerradoEn: String(c.cerradoEn || ""), enCurso: !!c.enCurso
      };
    }
    c.cerrado = true; c.aprobado = res === "aprobado"; c.resultado = res;
    c.notaCierre = nf === null ? null : Math.round(nf * 10) / 10;
    c.cerradoEn = selloLocal(); c.enCurso = false;
    notificarCurso(c);
    califFiltro = "historial";
    guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel();
    if (nf === null) aviso(c.codigo + L(" cerrado como aprobado (sin notas).", " closed as passed (no grades).", " 已关闭为通过（无成绩）。"));
    else aviso(L("Curso cerrado: ", "Course closed: ", "课程已关闭：") + etiquetaEstado(res) + " · " + fmtNota(nf));
  }
  function reabrirCurso(cod) {
    var c = ramoPorCodigo(cod); if (!c || !c.cerrado) return;
    if (!window.confirm(L("¿Reabrir \"" + c.codigo + " — " + c.nombre + "\"? Dejará de contar como " + (c.aprobado ? "aprobado" : "reprobado") + " y volverá a su estado anterior.", "Reopen \"" + c.codigo + " — " + c.nombre + "\"? It will stop counting as " + (c.aprobado ? "passed" : "failed") + " and return to its previous state.", "重新打开“" + c.codigo + " — " + c.nombre + "”？它将不再计为" + (c.aprobado ? "已通过" : "未通过") + "，并回到之前的状态。"))) return;
    var antes = c.estadoAntes;
    if (antes) {
      c.cerrado = !!antes.cerrado; c.aprobado = !!antes.aprobado; c.resultado = String(antes.resultado || "");
      c.notaCierre = antes.notaCierre == null ? null : antes.notaCierre;
      c.cerradoEn = String(antes.cerradoEn || "");
      c.enCurso = !!antes.enCurso && !c.cerrado;
      delete c.estadoAntes;
    } else {
      c.cerrado = false; c.aprobado = false; c.resultado = "";
      c.notaCierre = null; c.cerradoEn = ""; c.enCurso = true;
    }
    notificarCurso(c);
    califFiltro = c.cerrado ? "historial" : (c.enCurso ? "activos" : "disponibles");
    guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel();
    aviso(L("Curso reabierto. Sus notas siguen ahí.", "Course reopened. Its grades are still there.", "课程已重新打开。成绩仍然保留。"));
  }
  function abrirFormularioRamo(c, nivelInicial) {
    normalizarCursos();
    formRamoId = c ? c.codigo : null;
    MimoModal.abrir({
      id: "ramo",
      titulo: c ? L("Editar ramo", "Edit course", "编辑课程") : L("Nuevo ramo", "New course", "新建课程"),
      sub: c ? L("El código es la identidad del ramo; cambiarlo arrastra notas y sesiones.", "The code is the course identity; changing it carries grades and sessions over.", "代码是课程标识，修改会带走成绩和时段。")
              : L("Código, nombre y créditos. Los requisitos se escriben separados por comas.", "Code, name and credits. Prerequisites go separated by commas.", "代码、名称和学分。先修课程用逗号分隔。"),
      campos: [
        { id: "ramo-codigo", etiqueta: L("Código", "Code", "代码"), valor: c ? c.codigo : "", ph: L("Código (MA1001)", "Code (MA1001)", "代码（MA1001）") },
        { id: "ramo-nombre", etiqueta: L("Nombre", "Name", "名称"), valor: c ? c.nombre : "", ph: L("Nombre del ramo", "Course name", "课程名称") },
        { id: "ramo-creditos", etiqueta: L("Créditos", "Credits", "学分"), tipo: "number", min: 0, max: 40, paso: 1, valor: c ? c.creditos : 6 },
        { id: "ramo-nivel", etiqueta: L("Nivel", "Level", "层级"), tipo: "number", min: 1, max: 99, paso: 1, valor: c ? c.nivel : (nivelInicial || 1) },
        { id: "ramo-color", etiqueta: L("Color", "Color", "颜色"), tipo: "color", valor: c ? colorDeRamo(c) : MimoIdentidad.colorAuto("nuevo") },
        { id: "ramo-requisitos", etiqueta: L("Requisitos", "Prerequisites", "先修要求"), valor: c ? (c.requisitos || []).join(", ") : "", ph: L("Requisitos: MA1001, FI2001", "Prerequisites: MA1001, FI2001", "先修：MA1001, FI2001") },
        { id: "ramo-aprobado", tipo: "check", etiqueta: L("Aprobado (cierra)", "Passed (closes)", "已通过（关闭）"), valor: !!(c && c.cerrado && c.aprobado) },
        { id: "ramo-curso", tipo: "check", etiqueta: L("En curso", "In progress", "进行中"), valor: !!(c && !c.cerrado && c.enCurso) }
      ],
      guardar: c ? L("Guardar", "Save", "保存") : L("Crear ramo", "Create course", "创建课程"),
      onGuardar: guardarRamoDesdeVentana
    });
  }
  function borrarRamo(cod) {
    normalizarCursos();
    var c = ramoPorCodigo(cod); if (!c) return;
    var dependientes = estado.cursos.filter(function (x) {
      return (x.requisitos || []).indexOf(cod) !== -1 ||
        (x.requisitos_o || []).some(function (g) { return g.indexOf(cod) !== -1; });
    }).length;
    if (!window.confirm(L("¿Borrar \"" + c.codigo + " — " + c.nombre + "\"? Sus calificaciones se conservan como historial." + (dependientes ? " Se quitará de los requisitos de " + dependientes + " ramo(s)." : ""), "Delete \"" + c.codigo + " — " + c.nombre + "\"? Its grades are kept as history." + (dependientes ? " It will be removed from the prerequisites of " + dependientes + " course(s)." : ""), "删除“" + c.codigo + " — " + c.nombre + "”？其成绩将作为历史保留。" + (dependientes ? " 它将从 " + dependientes + " 门课程的先修要求中移除。" : "")))) return;
    estado.cursos = window.MimoDominioCursos ? MimoDominioCursos.borrar(estado.cursos, cod) :
      estado.cursos.filter(function (x) { return x.codigo !== cod; });
    estado.cursos.forEach(function (x) {
      x.requisitos = (x.requisitos || []).filter(function (r) { return r !== cod; });
      x.requisitos_o = (x.requisitos_o || []).map(function (g) {
        return g.filter(function (r) { return r !== cod; });
      }).filter(function (g) { return g.length; });
      notificarCurso(x);
    });
    if (estado.ramoSel === cod) estado.ramoSel = null;
    if (estado.califSel === cod) estado.califSel = null;
    if (califSel === cod) califSel = null;
    guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel(); aviso(L("Ramo borrado.", "Course deleted.", "课程已删除。"));
  }
  function cursosDesdeDoc(doc) {
    var raw = [], aprob = {}, enCurso = {};
    if (doc && doc.estado && typeof doc.estado === "object") {
      var act = doc.estado.activo;
      var sem = (doc.estado.sem || {})[act] || {};
      (sem.ramos || []).forEach(function (r) { if (r && r.codigo) enCurso[String(r.codigo).toUpperCase()] = 1; });
      ((doc.estado.agregados || {})[act] || []).forEach(function (r) { if (r && r.codigo) enCurso[String(r.codigo).toUpperCase()] = 1; });
    }
    if (doc && doc.datos && Array.isArray(doc.datos.cursos)) {
      raw = doc.datos.cursos;
      var ap = doc.datos.aprobados;
      if (Array.isArray(ap)) ap.forEach(function (c) { aprob[c] = 1; });
      else if (ap && typeof ap === "object") aprob = ap;
    } else if (doc && doc.estado && doc.estado.catalogo && typeof doc.estado.catalogo === "object") {
      raw = Object.keys(doc.estado.catalogo).map(function (k) {
        return Object.assign({ codigo: k }, doc.estado.catalogo[k]);
      });
      aprob = doc.estado.aprobados || {};
    } else if (doc && Array.isArray(doc.cursos)) {
      raw = doc.cursos;
    } else return null;
    return raw.map(function (c) {
      if (!c || typeof c !== "object") return null;
      var cod = String(c.codigo || c.code || "").trim().toUpperCase();
      if (!cod) return null;
      return {
        codigo: cod, nombre: c.nombre || c.name || cod,
        creditos: parseInt(c.creditos || c.credits, 10) || 0,
        nivel: parseInt(c.nivel, 10) || 0,
        aprobacion: Number(c.aprobacion) || null,
        tipo: String(c.tipo || ""), enMalla: c.en_malla !== false,
        requisitos: Array.isArray(c.requisitos) ? c.requisitos : [],
        requisitos_o: Array.isArray(c.requisitos_o) ? c.requisitos_o : [],
        aprobado: !!(c.aprobado || (Array.isArray(aprob) ? aprob.indexOf(cod) !== -1 : aprob[cod])),
        enCurso: !!c.enCurso || c.estado === "curso" || !!enCurso[cod]
      };
    }).filter(Boolean);
  }
  function respaldarAntesDeImportar() {
    if (window.MimoAlmacen && MimoAlmacen.esTauri()) {
      return MimoAlmacen.respaldar("antes-de-importar", JSON.stringify(estado)).then(function (info) {
        if (!info) { aviso(L("No se pudo crear el respaldo previo.", "Could not create the previous backup.", "无法创建之前的备份。")); return false; }
        aviso(L("Respaldo previo guardado: ", "Previous backup saved: ", "之前的备份已保存：") + info.nombre);
        return true;
      }).catch(function () {
        aviso(L("No se pudo crear el respaldo previo. No se importó nada.", "Could not create the previous backup. Nothing was imported.", "无法创建之前的备份。未导入任何内容。"));
        return false;
      });
    }
    try {
      var doc = window.MimoEsquema ? MimoEsquema.exportarBackup(estado) : estado;
      var blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "mimo-backup-antes-de-importar.json"; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      return Promise.resolve(true);
    } catch (e) { return Promise.resolve(false); }
  }

  async function aplicarMallaImportada(doc, etiqueta) {
    try {
      var r = window.MimoEsquema ? MimoEsquema.importar(doc, estado) : null;
      if (!r || !r.estado.cursos || !r.estado.cursos.length) {
        aviso(L("La malla no trae cursos.", "The plan has no courses.", "该规划没有课程。"));
        return false;
      }
      var cuantos = r.estado.cursos.length;
      var actual = estado.cursos.length;
      var deQuien = etiqueta
        ? L("“" + etiqueta + "” ", "\u201c" + etiqueta + "\u201d ", "“" + etiqueta + "” ")
        : L("la nueva malla ", "the new plan ", "新规划 ");
      if (actual && !window.confirm(L("¿Reemplazar la malla actual (" + actual + " ramos) por " + deQuien + "(" + cuantos + " ramos)?",
        "Replace the current plan (" + actual + " courses) with " + deQuien + "(" + cuantos + " courses)?",
        "用 " + deQuien + "（" + cuantos + " 门课程）替换当前规划（" + actual + " 门）？"))) return false;
      if (!(await respaldarAntesDeImportar())) return false;
      var nuevo = Object.assign({}, estado, {
        cursos: r.estado.cursos,
        califs: r.estado.califs || {},
        carrera: r.estado.carrera || estado.carrera
      });
      if (doc.extensiones && doc.extensiones.catalogo) nuevo.catalogo = doc.extensiones.catalogo;
      nuevo.mallaOriginal = { v: 1, cursos: JSON.parse(JSON.stringify(nuevo.cursos || [])), carrera: JSON.parse(JSON.stringify(nuevo.carrera || {})) };
      reemplazarEstado(nuevo);
      aviso(L("Malla importada: ", "Degree plan imported: ", "课程规划已导入：") + cuantos +
        L(" ramos y ", " courses and ", " 门课程和 ") + Object.keys(estado.califs || {}).length +
        L(" calificaciones.", " grade records.", " 条成绩记录。"));
      return true;
    } catch (e) {
      aviso(L("No se pudo importar la malla.", "The plan could not be imported.", "无法导入规划。"));
      return false;
    }
  }

  function importarMalla(file) {
    var lector = new FileReader();
    lector.onload = async function () {
      try {
        var x = JSON.parse(lector.result);
        await aplicarMallaImportada(x, "");
      } catch (e) { aviso(L("No se pudo leer la malla.", "The plan could not be read.", "无法读取规划。")); }
    };
    lector.readAsText(file);
  }

  function abrirCatalogoMalla() {
    if (!window.MimoCatalogoMalla) {
      aviso(L("El catálogo no está disponible.", "The catalog is not available.", "目录不可用。"));
      return;
    }
    MimoCatalogoMalla.abrir({
      L: L,
      alImportar: function (doc, original) {
        var etiqueta = original && original.nombre ? original.nombre : "";
        if (original && original.universidad && original.universidad.nombre) etiqueta += " · " + original.universidad.nombre;
        return aplicarMallaImportada(doc, etiqueta);
      }
    });
  }

  function exportarMalla() {
    normalizarCursos();
    var doc = window.MimoEsquema ? MimoEsquema.exportarMalla(estado) : { v: 1, tipo: "mimo-malla", cursos: estado.cursos };
    var blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "mimo-malla.json"; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    aviso(L("Malla exportada.", "Degree plan exported.", "课程规划已导出。"));
  }

  var califSel = null, califFiltro = "activos";
  function califPorDefecto() {
    return {
      categorias: [{ nombre: L("General", "General", "常规"), peso: 100 }], componentes: [],
      examen: { activo: true, peso: 40, nota: null, reemplaza: null },
      eximicion: { activa: false, modo: "todas", condiciones: [] },
      notaMin: 4, meta: 5, notaFinalManual: null
    };
  }
  function notaNum(v) {
    if (v === "" || v === null || v === undefined) return null;
    var n = Number(String(v).replace(",", "."));
    if (!isFinite(n)) return null;
    while (n >= 10) n = n / 10;
    if (n > 7) n = 7;
    if (n < 1) n = 1;
    return Math.round(n * 10) / 10;
  }
  function nivelDeCodigo(cod, tipo) {
    if (String(tipo || "") === "cupo" || /^CUPO/i.test(String(cod || ""))) return 99;
    var m = String(cod || "").match(/(\d)/);
    var n = m ? parseInt(m[1], 10) : 1;
    return n >= 1 && n <= 9 ? n : 1;
  }
  function temaValido(id, alterno) {
    return TEMAS.some(function (t) { return t[0] === id; }) ? id : alterno;
  }
  function convertirAcademics(x) {
    var e = x && x.estado;
    if (!e || typeof e !== "object") return null;
    var n = porDefecto();
    var activo = String(e.activo || "");
    var sem = (e.sem && e.sem[activo]) || {};
    var viejoCurso = {};

    // 1. Periodos: extras + semestres + las claves de e.sem que falten.
    var fuentes = [], vistosSem = {};
    (Array.isArray(e.extras) ? e.extras : []).concat(Array.isArray(x.semestres) ? x.semestres : []).forEach(function (p) {
      if (!p || !p.id || vistosSem[p.id]) return;
      vistosSem[p.id] = 1; fuentes.push(p);
    });
    Object.keys(e.sem || {}).forEach(function (id) {
      if (!vistosSem[id]) { vistosSem[id] = 1; fuentes.push({ id: id, nombre: id, semanas: [] }); }
    });
    n.periodos = fuentes.map(function (p) {
      var semanas = (Array.isArray(p.semanas) ? p.semanas : []).map(function (w, i) {
        return { n: i + 1, desde: String(w.lunes || w.desde || ""), hasta: String(w.domingo || w.hasta || ""), tipo: w.tipo || "clases" };
      });
      return { id: String(p.id), nombre: String(p.nombre || p.id), inicio: String(p.inicio || (semanas[0] && semanas[0].desde) || ""), semanas: semanas };
    });
    n.periodoActivo = n.periodos.some(function (p) { return p.id === activo; }) ? activo : (n.periodos[0] ? n.periodos[0].id : null);

    // 2. Cursos: los del semestre activo y los aprobados de otros semestres.
    var cursos = {}, orden = [];
    function agregarCurso(c, cod) {
      cod = String(cod || (c && c.codigo) || "").trim().toUpperCase();
      if (!cod || cursos[cod]) return;
      if (c) viejoCurso[cod] = c;
      var aprob = !!(e.aprobados && e.aprobados[cod]);
      var enActivo = !!(e.agregados && e.agregados[activo] && (e.agregados[activo] || []).some(function (z) {
        return String(z.codigo || "").toUpperCase() === cod;
      }));
      var tipo = /^CUPO/i.test(cod) ? "cupo" : "";
      cursos[cod] = {
        codigo: cod, nombre: String((c && (c.nombre || c.alias)) || cod),
        creditos: Math.max(0, parseInt(c && c.creditos, 10) || 0),
        nivel: nivelDeCodigo(cod, tipo), requisitos: [], requisitos_o: [], aprobacion: null,
        tipo: tipo, enMalla: true,
        cerrado: aprob, aprobado: aprob, resultado: aprob ? "aprobado" : "",
        notaCierre: null, cerradoEn: "", enCurso: enActivo && !aprob
      };
      orden.push(cod);
    }
    ((e.agregados && e.agregados[activo]) || []).forEach(function (c) { agregarCurso(c, c && c.codigo); });
    Object.keys(e.aprobados || {}).forEach(function (cod) { if (e.aprobados[cod]) agregarCurso(null, cod); });
    n.cursos = orden.map(function (cod) { return cursos[cod]; });

    // 3. Calificaciones: cats/comps/examen/exim del semestre; si faltan, las del curso.
    var cats = sem.cats || {}, comps = sem.comps || {}, exam = sem.examen || {}, exim = sem.exim || {};
    var metasRamo = sem.metas_ramo || {};
    n.califs = {};
    n.cursos.forEach(function (cur) {
      var cod = cur.codigo, viejo = viejoCurso[cod] || {};
      var q = califPorDefecto();
      var listaCat = cats[cod] || viejo.categorias || [];
      var listaComp = comps[cod] || viejo.componentes || [];
      var ex = exam[cod] || viejo.examen || {};
      var exi = exim[cod] || viejo.eximicion || {};
      q.categorias = (Array.isArray(listaCat) ? listaCat : []).map(function (cat) {
        return { nombre: String(cat.nombre || L("General", "General", "常规")), peso: Math.max(0, Number(cat.peso) || 0) };
      });
      if (!q.categorias.length) q.categorias = [{ nombre: L("General", "General", "常规"), peso: 100 }];
      q.componentes = (Array.isArray(listaComp) ? listaComp : []).map(function (c, i) {
        return {
          nombre: String(c.nombre || (L("Componente ", "Component ", "评分项 ") + (i + 1))),
          categoria: String(c.categoria || q.categorias[0].nombre),
          nota: notaNum(c.nota), fecha: String(c.fecha || ""), peso: Math.max(0.1, Number(c.peso) || 1)
        };
      });
      var pesoEx = Number(ex.peso);
      q.examen = {
        activo: ex.activo !== false,
        peso: isNaN(pesoEx) ? 40 : Math.max(0, Math.min(100, Math.round(pesoEx <= 1 ? pesoEx * 100 : pesoEx))),
        nota: notaNum(ex.nota),
        reemplaza: null
      };
      var rep = parseInt(ex.reemplaza, 10);
      if (!isNaN(rep) && rep >= 0 && rep < q.componentes.length) q.examen.reemplaza = rep;
      q.eximicion = {
        activa: !!exi.activa, modo: exi.modo === "alguna" ? "alguna" : "todas",
        condiciones: (Array.isArray(exi.condiciones) ? exi.condiciones : []).map(function (c) {
          return {
            tipo: ["presentacion", "categoria", "componente"].indexOf(c.tipo) !== -1 ? c.tipo : "presentacion",
            ref: String(c.ref || ""), op: [">=", ">", "<=", "<"].indexOf(c.op) !== -1 ? c.op : ">=",
            valor: notaNum(c.valor) || 1
          };
        })
      };
      var metaRamo = metasRamo[cod] && Number(metasRamo[cod].nota);
      q.meta = isFinite(metaRamo) && metaRamo > 0 ? Math.min(7, metaRamo) : 5;
      n.califs[cod] = q;
    });

    // 4. Tareas: las `nuevas` del semestre, con sus hechas y prioridades.
    var hechas = sem.hechas || {}, prios = sem.prioridades || {};
    n.tareas = (Array.isArray(sem.nuevas) ? sem.nuevas : []).map(function (t, i) {
      var vid = String(t.id || "");
      var hecha = !!hechas[vid];
      return {
        id: "ti" + (vid || i), titulo: String(t.texto || "Sin título"), tipo: "tarea",
        padre_id: null, estado: hecha ? "hecha" : "pendiente", hecha: hecha,
        prioridad: prios[vid] || "media", fecha: String(t.fecha || ""),
        contexto: String(t.ramo && t.ramo !== "OTROS" ? t.ramo : ""),
        nota: String(t.detalle || ""), orden: i, creada: ""
      };
    });

    // 5. Sesiones y metas de estudio.
    n.sesiones = (Array.isArray(sem.sesiones) ? sem.sesiones : []).map(function (s, i) {
      return {
        id: String(s.id || ("si" + i)), fecha: String(s.fecha || ""),
        minutos: Math.max(0, Number(s.minutos) || 0), ramo: String(s.ramo || "").toUpperCase(),
        vinculo: "", hora: String(s.hora || ""), tipo: "importado"
      };
    });
    n.estudio = { metaSemanal: Math.max(0, Number((sem.metas || {}).semanal) || 0), metasRamo: {}, metasSemana: {} };
    Object.keys(metasRamo).forEach(function (cod) {
      var v = metasRamo[cod];
      n.estudio.metasRamo[String(cod).toUpperCase()] = Math.max(0, Number(v && (v.horas !== undefined ? v.horas : v)) || 0);
    });

    // 6. Tema, pareja claro/oscuro e idioma.
    var av = (e.ajustes && e.ajustes.av) || {};
    n.tema = temaValido(av.tema, temaValido(av.temaOscuro, "clasico"));
    n.prefs.temaClaro = temaValido(av.temaClaro, "clasico");
    n.prefs.temaOscuro = temaValido(av.temaOscuro, "deepsea");
    var idi = String(e.idioma || (e.ajustes && e.ajustes.idioma) || av.idioma || "es").toLowerCase();
    n.prefs.idioma = (idi === "en" || idi === "zh") ? idi : "es";
    // Un respaldo académico trae datos de Malla, Calificaciones y Estudio: se instalan sus
    // bloques para que se vean al abrir, sin pedirle al usuario que adivine el catálogo.
    n.instalados = ["tiempo", "malla", "calificaciones", "estudio"];
    n.kits = { academics: ["malla", "calificaciones", "estudio"] };
    return n;
  }

  function fmtNota(v) { return v === null || v === undefined ? "—" : (Math.round(v * 10) / 10).toFixed(1); }
  function fmtNota2(v) { return v === null || v === undefined ? "—" : (Math.round(v * 100) / 100).toFixed(2); }
  function textoNecesario(v) {
    if (v === null || v === undefined) return "—";
    if (v <= 1) return "no hace falta";
    if (v > 7) return "imposible";
    return fmtNota2(v);
  }
  function normalizarCalifs() {
    normalizarCursos();
    if (!estado.califs || typeof estado.califs !== "object") estado.califs = {};
    estado.cursos.forEach(function (cur) {
      var q = estado.califs[cur.codigo];
      if (!q || typeof q !== "object") return;
      if (!Array.isArray(q.categorias) || !q.categorias.length) q.categorias = [{ nombre: L("General", "General", "常规"), peso: 100 }];
      q.categorias = q.categorias.map(function (cat, i) {
        return conservar({ nombre: String(cat.nombre || L("Categoría ", "Category ", "分类 ") + (i + 1)), peso: Math.max(0, Number(cat.peso) || 0) }, cat);
      });
      var sumaCat = q.categorias.reduce(function (a, c) { return a + c.peso; }, 0);
      if (sumaCat > 0 && sumaCat <= 1.5) q.categorias.forEach(function (c) { c.peso = Math.round(c.peso * 100 / sumaCat * 100) / 100; });
      var vistosCat = {};
      q.categorias.forEach(function (cat) {
        var base = cat.nombre, n = 1;
        while (vistosCat[cat.nombre]) { n++; cat.nombre = base + " " + n; }
        vistosCat[cat.nombre] = 1;
      });
      q.componentes = (Array.isArray(q.componentes) ? q.componentes : []).map(function (x, i) {
        return conservar({
          nombre: String(x.nombre || L("Componente ", "Component ", "评分项 ") + (i + 1)),
          categoria: String(x.categoria || q.categorias[0].nombre),
          nota: notaNum(x.nota), fecha: String(x.fecha || ""), peso: Math.max(0.1, Number(x.peso) || 1)
        }, x);
      });
      q.componentes.forEach(function (x) {
        if (!q.categorias.some(function (c) { return c.nombre === x.categoria; })) x.categoria = q.categorias[0].nombre;
      });
      var ex = q.examen || {};
      q.examen = conservar({
        activo: ex.activo !== false,
        peso: Math.max(0, Math.min(100, Number(ex.peso))),
        nota: notaNum(ex.nota),
        reemplaza: null
      }, ex);
      if (isNaN(q.examen.peso)) q.examen.peso = 40;
      var rep = parseInt(ex.reemplaza, 10);
      if (!isNaN(rep) && rep >= 0 && rep < q.componentes.length) q.examen.reemplaza = rep;
      var exi = q.eximicion || {};
      q.eximicion = conservar({ activa: !!exi.activa, modo: exi.modo === "alguna" ? "alguna" : "todas", condiciones: [] }, exi);
      q.eximicion.condiciones = [];
      (Array.isArray(exi.condiciones) ? exi.condiciones : []).forEach(function (c) {
        var tipo = ["presentacion", "categoria", "componente"].indexOf(c.tipo) !== -1 ? c.tipo : "presentacion";
        var op = [">=", ">", "<=", "<"].indexOf(c.op) !== -1 ? c.op : ">=";
        q.eximicion.condiciones.push(conservar({ tipo: tipo, ref: String(c.ref || ""), op: op, valor: notaNum(c.valor) || 1 }, c));
      });
      q.notaMin = notaNum(q.notaMin) || 4;
      q.meta = notaNum(q.meta) || 5;
      q.notaFinalManual = notaNum(q.notaFinalManual);
      estado.califs[cur.codigo] = q;
    });
  }
  function califDe(cod) {
    if (!estado.califs || typeof estado.califs !== "object") estado.califs = {};
    if (!estado.califs[cod]) estado.califs[cod] = califPorDefecto();
    return estado.califs[cod];
  }
  function valorComp(c, i) {
    if (!c.componentes[i]) return null;
    var ex = c.examen;
    if (ex && ex.reemplaza === i && ex.nota !== null && ex.nota !== undefined) return Number(ex.nota);
    var n = c.componentes[i].nota;
    return n === null || n === undefined ? null : Number(n);
  }
  function promedioCategoria(c, cat) {
    var sp = 0, sn = 0;
    c.componentes.forEach(function (x, i) {
      if ((x.categoria || "General") !== cat.nombre) return;
      var v = valorComp(c, i); if (v === null) return;
      var p = Number(x.peso) || 1;
      sp += p; sn += p * v;
    });
    return sp ? sn / sp : null;
  }
  function presentacionDe(c) {
    var sp = 0, sn = 0;
    c.categorias.forEach(function (cat) {
      var p = promedioCategoria(c, cat); if (p === null) return;
      var w = Number(cat.peso) || 0;
      sp += w; sn += w * p;
    });
    return sp ? sn / sp : null;
  }
  function condicionValor(c, cond) {
    if (cond.tipo === "presentacion") return presentacionDe(c);
    if (cond.tipo === "categoria") {
      var cat = c.categorias.filter(function (x) { return x.nombre === cond.ref; })[0];
      return cat ? promedioCategoria(c, cat) : null;
    }
    var i = c.componentes.map(function (x) { return x.nombre; }).indexOf(cond.ref);
    return i >= 0 ? valorComp(c, i) : null;
  }
  function estadoEximicion(c) {
    var ex = c.eximicion;
    var detalle = (ex.condiciones || []).map(function (cond) {
      var v = condicionValor(c, cond);
      var ok = false;
      if (v !== null) {
        var x = Number(cond.valor);
        ok = cond.op === ">=" ? v >= x : cond.op === "<=" ? v <= x : cond.op === ">" ? v > x : v < x;
      }
      return { cond: cond, actual: v, ok: ok };
    });
    var cumple = ex.activa && detalle.length > 0 &&
      (ex.modo === "alguna" ? detalle.some(function (d) { return d.ok; }) : detalle.every(function (d) { return d.ok; }));
    return { activa: ex.activa, modo: ex.modo, detalle: detalle, cumple: cumple,
      sinDatos: detalle.some(function (d) { return d.actual === null; }) };
  }
  function notaFinalDe(c) {
    if (c.notaFinalManual !== null && c.notaFinalManual !== undefined) return Number(c.notaFinalManual);
    var P = presentacionDe(c); if (P === null) return null;
    if (estadoEximicion(c).cumple) return P;
    if (!c.examen.activo) return P;
    if (c.examen.nota === null || c.examen.nota === undefined) return null;
    return (1 - c.examen.peso / 100) * P + (c.examen.peso / 100) * c.examen.nota;
  }
  function estadoCalifDe(c, curso) {
    if (!curso) return { texto: t("calif.estado.disponible"), clase: "pill-warn" };
    if (curso.cerrado) {
      return curso.aprobado
        ? { texto: L("aprobado", "passed", "已通过"), clase: "pill-ok" }
        : { texto: L("reprobado", "failed", "未通过"), clase: "pill-bad" };
    }
    if (curso.enCurso) return { texto: t("calif.estado.activo"), clase: "pill-ok" };
    return { texto: t("calif.estado.disponible"), clase: "pill-warn" };
  }
  function necesarioDe(c, objetivo) {
    if (!c.examen.activo || c.examen.peso <= 0) return null;
    var P = presentacionDe(c); if (P === null) return null;
    var f0 = (1 - c.examen.peso / 100) * P;
    var f1 = f0 + (c.examen.peso / 100);
    if (Math.abs(f1 - f0) < 1e-9) return null;
    return (objetivo - f0) / (f1 - f0);
  }
  /* Agrupa sesiones por ramo para el plegable: cada ramo es una categoría con su
     cuenta y sus horas. El orden es el de la lista (la más reciente primero). */
  function agruparPorRamo(sesiones) {
    var orden = [], mapa = {};
    (sesiones || []).forEach(function (s) {
      var k = s.ramo || "_";
      if (!mapa[k]) { mapa[k] = { ramo: s.ramo || "", items: [], minutos: 0 }; orden.push(k); }
      mapa[k].items.push(s);
      mapa[k].minutos += Number(s.minutos || 0);
    });
    return orden.map(function (k) { return mapa[k]; });
  }
  function tituloDeRamo(codigo) {
    var r = codigo ? ramoPorCodigo(codigo) : null;
    return r ? r.codigo + " — " + r.nombre : L("Sin ramo", "No course", "无课程");
  }

  function htmlDetalleCalif(cur, q) {
    if (!cur) return '<p class="muted">' + esc(L("Selecciona un ramo.", "Select a course.", "选择一门课程。")) + '</p>';
    var P = presentacionDe(q), nf = notaFinalDe(q), est = estadoCalifDe(q, cur), ex = estadoEximicion(q);
    var nfMostrar = q.notaFinalManual !== null && q.notaFinalManual !== undefined
      ? q.notaFinalManual : (cur.cerrado && cur.notaCierre !== null ? cur.notaCierre : nf);
    var disponible = !cur.cerrado && !cur.enCurso;
    var bloqueDisponible = disponible
      ? '<div class="calif-disponible"><div><b>' + esc(t("calif.disponibleTitulo")) + "</b><span>" +
        esc(t("calif.disponibleTexto")) + '</span></div><button class="btn btn-primario btn--chico" type="button" data-accion-calif="activar">' +
        esc(t("calif.agregar")) + "</button></div>"
      : "";
    var necMin = necesarioDe(q, q.notaMin), necMeta = necesarioDe(q, q.meta);
    var filasCat = q.categorias.map(function (cat, i) {
      var p = promedioCategoria(q, cat);
      return '<tr><td><input class="entrada calif-entrada" type="text" data-cat-nombre="' + i + '" value="' + esc(cat.nombre) + '"></td>' +
        '<td class="num"><input class="entrada calif-entrada calif-num" type="number" min="0" max="100" step="5" data-cat-peso="' + i + '" value="' + (Number(cat.peso) || 0) + '"></td>' +
        '<td class="num">' + fmtNota(p) + '</td>' +
        '<td class="num"><button class="calif-x" type="button" data-accion-calif="cat-quitar" data-i="' + i + '" title="' + esc(L("Quitar categoría", "Remove category", "移除分类")) + '" aria-label="' + esc(L("Quitar categoría", "Remove category", "移除分类")) + '">×</button></td></tr>';
    }).join("");
    var opcionesCat = q.categorias.map(function (cat) {
      return '<option value="' + esc(cat.nombre) + '">' + esc(cat.nombre) + "</option>";
    }).join("");
    var filasComp = q.componentes.map(function (comp, i) {
      var reemplaza = q.examen.reemplaza === i;
      var celdaNota = reemplaza
        ? '<span class="muted">' + (q.examen.nota === null ? L("lo pone el examen", "set by the exam", "由考试决定") : fmtNota(q.examen.nota)) + "</span>"
        : '<input class="entrada calif-entrada calif-num" type="number" min="1" max="7" step="0.1" data-comp-nota="' + i + '" value="' + (comp.nota === null ? "" : comp.nota) + '">';
      return '<tr><td><input class="entrada calif-entrada" type="text" data-comp-nombre="' + i + '" value="' + esc(comp.nombre) + '"></td>' +
        '<td><select class="entrada calif-entrada" data-comp-cat="' + i + '">' + q.categorias.map(function (cat) {
          return '<option value="' + esc(cat.nombre) + '"' + (cat.nombre === comp.categoria ? " selected" : "") + ">" + esc(cat.nombre) + "</option>";
        }).join("") + "</select></td>" +
        '<td class="num">' + celdaNota + "</td>" +
        '<td><div class="calif-fecha"><input class="entrada calif-entrada" type="date" data-comp-fecha="' + i + '" value="' + esc(comp.fecha) + '"><button class="btn btn--chico" type="button" data-accion-calif="comp-cal" data-i="' + i + '" title="' + esc(L("Pasar al calendario", "Send to calendar", "发送到日历")) + '" aria-label="' + esc(L("Pasar al calendario", "Send to calendar", "发送到日历")) + '">Cal</button></div></td>' +
        '<td class="num"><button class="calif-x" type="button" data-accion-calif="comp-quitar" data-i="' + i + '" title="' + esc(L("Quitar componente", "Remove component", "移除评分项")) + '" aria-label="' + esc(L("Quitar componente", "Remove component", "移除评分项")) + '">×</button></td></tr>';
    }).join("");
    var opcionesComp = q.componentes.map(function (comp, i) {
      return '<option value="' + i + '"' + (q.examen.reemplaza === i ? " selected" : "") + ">" + esc(comp.nombre) + "</option>";
    }).join("");
    var filasCond = q.eximicion.condiciones.map(function (cond, i) {
      var ref = "";
      if (cond.tipo === "presentacion") ref = '<span class="muted calif-ref">' + esc(L("la presentación", "the presentation grade", "平时成绩")) + '</span>';
      else if (cond.tipo === "categoria") {
        ref = '<select class="entrada calif-entrada" data-cond-ref="' + i + '">' + q.categorias.map(function (cat) {
          return '<option value="' + esc(cat.nombre) + '"' + (cat.nombre === cond.ref ? " selected" : "") + ">" + esc(cat.nombre) + "</option>";
        }).join("") + "</select>";
      } else {
        ref = '<select class="entrada calif-entrada" data-cond-ref="' + i + '">' + q.componentes.map(function (comp) {
          return '<option value="' + esc(comp.nombre) + '"' + (comp.nombre === cond.ref ? " selected" : "") + ">" + esc(comp.nombre) + "</option>";
        }).join("") + "</select>";
      }
      return '<div class="calif-cond">' +
        '<select class="entrada calif-entrada" data-cond-tipo="' + i + '">' +
          '<option value="presentacion"' + (cond.tipo === "presentacion" ? " selected" : "") + ">" + esc(L("Presentación", "Presentation", "平时成绩")) + "</option>" +
          '<option value="categoria"' + (cond.tipo === "categoria" ? " selected" : "") + ">" + esc(L("Categoría", "Category", "分类")) + "</option>" +
          '<option value="componente"' + (cond.tipo === "componente" ? " selected" : "") + ">" + esc(L("Componente", "Component", "评分项")) + "</option></select>" +
        ref +
        '<select class="entrada calif-entrada calif-op" data-cond-op="' + i + '">' +
          ["<", "<=", ">=", ">"].map(function (op) { return '<option' + (cond.op === op ? " selected" : "") + ">" + op + "</option>"; }).join("") +
        "</select>" +
        '<input class="entrada calif-entrada calif-num" type="number" min="1" max="7" step="0.1" data-cond-valor="' + i + '" value="' + cond.valor + '">' +
        '<button class="calif-x" type="button" data-accion-calif="cond-quitar" data-i="' + i + '" title="' + esc(L("Quitar condición", "Remove condition", "移除条件")) + '" aria-label="' + esc(L("Quitar condición", "Remove condition", "移除条件")) + '">×</button></div>';
    }).join("");
    var textoExim = !q.eximicion.activa ? L("La eximición está desactivada para este ramo.", "Exemption is off for this course.", "本课程未启用免考。") :
      !q.eximicion.condiciones.length ? L("Sin condiciones: con ninguna, el ramo no se exime.", "No conditions: without any, the course is not exempted.", "没有条件：没有条件时课程不能免考。") :
      ex.sinDatos ? L("Faltan notas para saber si te eximes.", "Grades are missing to know whether you are exempt.", "缺少成绩，无法判断是否免考。") :
      ex.cumple ? L("Con estas notas, ya te eximes.", "With these grades, you are already exempt.", "按这些成绩，你已免考。") : L("Con estas notas, todavía no te eximes.", "With these grades, you are not exempt yet.", "按这些成绩，你还未免考。");
    var claseFinal = cur.cerrado ? (cur.aprobado ? "ok" : "bad") : "warn";
    var cierre = cur.cerrado
      ? '<div class="calif-cierre calif-cierre--' + (cur.aprobado ? "ok" : "bad") + '"><div><b>Curso cerrado · ' +
        esc(cur.aprobado ? L("APROBADO", "PASSED", "已通过") : L("REPROBADO", "FAILED", "未通过")) + "</b><span>" + esc(L("Final ", "Final ", "最终 ")) +
        fmtNota(nfMostrar) + (cur.cerradoEn ? " · " + esc(cur.cerradoEn) : "") +
        '</span></div><button class="btn btn--chico" type="button" data-accion-calif="reabrir-curso">' + esc(L("Reabrir curso", "Reopen course", "重新打开课程")) + '</button></div>'
      : '<div class="calif-cierre"><div><b>' + esc(L("Curso abierto", "Course open", "课程开放")) + '</b><span>' + esc(L("La final es provisional. Al cerrar, el resultado se fija con las notas, el examen y la eximición.", "The final grade is provisional. When you close it, the result is fixed with the grades, the exam and the exemption.", "最终成绩为暂定。关闭时，结果将由成绩、考试和免考共同确定。")) + '</span></div><div class="calif-cierre__acciones"><button class="btn btn--chico" type="button" data-accion-calif="retirar">' + esc(t("calif.retirar")) + '</button><button class="btn btn-primario btn--chico" type="button" data-accion-calif="cerrar-curso">' + esc(L("Cerrar curso", "Close course", "关闭课程")) + '</button></div></div>';
    return '<div class="card calif-card' + (disponible ? " calif-card--disponible" : "") + '">' +
      '<div class="calif-cab"><div class="calif-cab__izq">' + iconoRamoHTML(cur, "ramo-ico--lg") +
        "<div><h2>" + esc(cur.codigo) + " — " + esc(cur.nombre) + "</h2>" +
        '<p class="muted">' + creditosDe(cur) + " " + esc(L("créditos", "credits", "学分")) + " · " + esc(etiquetaNivel(cur.nivel)) + " · " + esc(L("meta ", "goal ", "目标 ")) + fmtNota(q.meta) + "</p></div>" +
        '</div>' +
        '<div class="calif-cab__der"><button class="btn btn--chico" type="button" data-accion-calif="editar">' +
          esc(L("Editar", "Edit", "编辑")) + '</button>' +
        '<button class="btn btn--chico calif-ident" type="button" data-accion-calif="identidad" title="' +
          esc(t("ident.abrir")) + '" aria-label="' + esc(t("ident.abrir")) + '">' +
          iconoRamoHTML(cur) + '<span>' + esc(L("Identidad", "Identity", "标识")) + '</span></button>' +
        '<span class="pill ' + est.clase + '">' + esc(est.texto) + "</span></div></div>" +
      bloqueDisponible +
      '<div class="calif-cuerpo"' + (disponible ? " hidden" : "") + ">" +
      '<div class="calif-resumen">' +
        '<div class="calif-caja calif-caja--ac"><b>' + fmtNota(P) + "</b><span>" + esc(L("Presentación", "Presentation", "平时成绩")) + "</span></div>" +
        '<div class="calif-caja calif-caja--' + claseFinal + ' calif-caja--final">' +
          '<input class="calif-final__valor" type="text" inputmode="decimal" maxlength="4" data-nota-final value="' + esc(fmtNota(nfMostrar)) + '" aria-label="' + esc(t("calif.finalManual")) + '" title="' + esc(t("calif.finalManualAyuda")) + '" autocomplete="off" spellcheck="false">' +
          "<span>" + (cur.cerrado ? L("Final", "Final", "最终") : L("Final provisional", "Provisional final", "暂定最终")) + "</span></div>" +
        '<div class="calif-caja calif-caja--est"><b>' + esc(est.texto) + "</b><span>" + esc(L("Estado", "Status", "状态")) + "</span></div>" +
        '<div class="calif-caja calif-caja--warn"><b>' + (ex.cumple ? L("eximido", "exempt", "免考") : q.examen.activo ? textoNecesario(necMin) : L("sin examen", "no exam", "无考试")) + "</b><span>" + esc(L("Examen para ", "Exam for ", "考试目标 ")) + fmtNota(q.notaMin) + "</span></div>" +
      "</div>" + cierre +
      '<div class="calif-ajustes">' +
        '<label class="campo">' + esc(L("Nota mínima", "Minimum grade", "最低成绩")) + ' <input class="entrada calif-num" type="number" min="1" max="7" step="0.1" data-nota-min value="' + q.notaMin + '"></label>' +
        '<label class="campo">' + esc(L("Meta", "Goal", "目标")) + ' <input class="entrada calif-num" type="number" min="1" max="7" step="0.1" data-meta value="' + q.meta + '"></label>' +
        '<span class="muted">' + esc(L("Examen para la meta: ", "Exam for the goal: ", "达成目标的考试：")) + (q.examen.activo ? textoNecesario(necMeta) : L("sin examen", "no exam", "无考试")) + "</span>" +
        '<span class="muted">' + esc(tf("calif.escala", { min: fmtNota(q.notaMin) })) + "</span>" +
      "</div>" +
      MimoPlegable.html({ id: "calif:" + cur.codigo + ":cats", abierto: true,
        titulo: L("Categorías", "Categories", "分类"),
        cuenta: q.categorias.length + " " + L("categorías", "categories", "分类"),
        cuerpo:
        '<p class="muted calif-nota">' + esc(L("Cada categoría pesa sobre la presentación.", "Each category weighs over the presentation grade.", "每个分类占平时成绩的比重。")) + '</p>' +
        '<div class="calif-tabla-wrap"><table class="calif-tabla"><thead><tr><th>' + esc(L("Categoría", "Category", "分类")) + '</th><th class="num">' + esc(L("Peso %", "Weight %", "权重 %")) + '</th><th class="num">' + esc(L("Promedio", "Average", "平均")) + '</th><th></th></tr></thead><tbody>' +
        (filasCat || '<tr><td colspan="4" class="muted">' + esc(L("Sin categorías.", "No categories.", "没有分类。")) + '</td></tr>') + "</tbody></table></div>" +
        '<button class="btn btn--chico" type="button" data-accion-calif="cat-add">' + esc(L("+ Categoría", "+ Category", "+ 分类")) + '</button>' }) +
      MimoPlegable.html({ id: "calif:" + cur.codigo + ":comps",
        titulo: L("Componentes y notas", "Components and grades", "评分项与成绩"),
        cuenta: q.componentes.length + " " + L("componentes", "components", "评分项"),
        cuerpo:
        '<div class="calif-tabla-wrap"><table class="calif-tabla"><thead><tr><th>' + esc(L("Componente", "Component", "评分项")) + '</th><th>' + esc(L("Categoría", "Category", "分类")) + '</th><th class="num">' + esc(L("Nota", "Grade", "成绩")) + '</th><th>' + esc(L("Fecha", "Date", "日期")) + '</th><th></th></tr></thead><tbody>' +
        (filasComp || '<tr><td colspan="5" class="muted">' + esc(L("Sin componentes todavía.", "No components yet.", "还没有评分项。")) + '</td></tr>') + "</tbody></table></div>" +
        '<button class="btn btn--chico" type="button" data-accion-calif="comp-add">' + esc(L("+ Componente", "+ Component", "+ 评分项")) + '</button>' }) +
      MimoPlegable.html({ id: "calif:" + cur.codigo + ":examen",
        titulo: L("Examen", "Exam", "考试"),
        cuenta: q.examen.activo ? L("activo", "on", "启用") : L("apagado", "off", "关闭"),
        cuerpo: '<div class="calif-examen">' +
        '<label class="check"><input type="checkbox" data-exam-activo' + (q.examen.activo ? " checked" : "") + "> " + esc(L("Activo", "Active", "启用")) + "</label>" +
        '<label class="campo">' + esc(L("Peso %", "Weight %", "权重 %")) + ' <input class="entrada calif-num" type="number" min="0" max="100" step="5" data-exam-peso value="' + q.examen.peso + '"></label>' +
        '<label class="campo">' + esc(L("Nota", "Grade", "成绩")) + ' <input class="entrada calif-num" type="number" min="1" max="7" step="0.1" data-exam-nota value="' + (q.examen.nota === null ? "" : q.examen.nota) + '"></label>' +
        '<label class="campo">' + esc(L("Reemplaza", "Replaces", "替代")) + ' <select class="entrada calif-entrada" data-exam-reemplaza><option value="">—</option>' + opcionesComp + "</select></label>" +
      "</div>" }) +
      MimoPlegable.html({ id: "calif:" + cur.codigo + ":exim",
        titulo: L("Eximición", "Exemption", "免考"),
        cuenta: q.eximicion.activa ? q.eximicion.condiciones.length + " " + L("condiciones", "conditions", "条件") : L("apagada", "off", "关闭"),
        cuerpo:
        '<label class="check"><input type="checkbox" data-exim-activa' + (q.eximicion.activa ? " checked" : "") + "> " + esc(L("El ramo se puede eximir", "The course can be exempted", "课程可以免考")) + "</label>" +
        '<label class="campo">' + esc(L("Deben cumplirse", "Must meet", "须满足")) + ' <select class="entrada" data-exim-modo>' +
          '<option value="todas"' + (q.eximicion.modo === "todas" ? " selected" : "") + ">" + esc(L("Todas", "All", "全部")) + "</option>" +
          '<option value="alguna"' + (q.eximicion.modo === "alguna" ? " selected" : "") + ">" + esc(L("Al menos una", "At least one", "至少一项")) + "</option></select></label>" +
        (filasCond || '<p class="muted">' + esc(L("Sin condiciones: mientras no haya ninguna, el ramo no se exime.", "No conditions: while there are none, the course is not exempted.", "没有条件：在添加条件前，课程不能免考。")) + '</p>') +
        '<button class="btn btn--chico" type="button" data-accion-calif="cond-add">' + esc(L("+ Condición", "+ Condition", "+ 条件")) + '</button>' +
        '<p class="calif-exim-estado ' + (ex.cumple ? "ok" : "") + '">' + esc(textoExim) + "</p>" }) +
      "</div>" +
      "</div>";
  }
  /* Identidad del ramo: color e icono, en la ventana única. El color se elige con
     el selector RGB o con la paleta del tema; el icono, del catálogo del proyecto
     (js/dominio/iconos-ramo.js), con buscador y filtro por categoría para que 121
     iconos no se conviertan en una pared. Se guarda el id del icono. */
  function abrirIdentidadCalif(cod) {
    var cur = ramoPorCodigo(cod); if (!cur) return;
    /* El color y el icono son opcionales. Si el ramo no trae la propiedad, se
       muestra el valor estable por código; el botón «Sin color» / «Sin icono»
       guarda una cadena vacía, que es una decisión explícita del usuario. */
    var color = MimoIdentidad.tieneColor(cur) ? String(cur.color || "") : colorDeRamo(cur);
    var icono = MimoIdentidad.tieneIcono(cur) ? String(cur.icono || "") : iconoDeRamo(cur);
    var vista = function () {
      var ico = icono ? iconoRamoHTML({ codigo: cur.codigo, color: color, icono: icono }, "ramo-ico--lg") : "";
      return '<div class="ident-preview" id="ident-preview">' + (ico || '<span class="ident-sin-icono" aria-hidden="true">—</span>') +
        '<div><b>' + esc(cur.codigo) + "</b><small>" + esc(t("ident.vista")) + "</small></div></div>";
    };

    var paleta = MimoIdentidad.PALETA.map(function (h) {
      return '<button class="ident-color" type="button" data-ident-color="' + esc(h) + '" style="--sw:' + esc(h) +
        '" aria-label="' + esc(h) + '" aria-pressed="' + (h.toLowerCase() === String(color).toLowerCase()) + '"></button>';
    }).join("");

    MimoModal.abrir({
      id: "identidad",
      titulo: t("ident.titulo"),
      sub: t("ident.sub"),
      html: vista() +
        '<div class="ident-grupo"><span class="ident-etq">' + esc(t("ident.color")) + "</span>" +
          '<div class="ident-fila"><input class="entrada ident-rgb" id="ident-color" type="color" value="' + esc(color || "#2563eb") + '" aria-label="' + esc(t("ident.color")) + '">' +
          '<button class="btn btn--chico ident-sin" type="button" data-ident-sin-color aria-pressed="' + (!color) + '">' + esc(t("ident.sinColor")) + "</button></div></div>" +
        '<div class="ident-grupo"><span class="ident-etq">' + esc(t("ident.paleta")) + '</span><div class="ident-paleta" role="group" aria-label="' + esc(t("ident.paleta")) + '">' + paleta + "</div></div>" +
        '<div class="ident-grupo" id="ident-grupo-icono"><span class="ident-etq">' + esc(t("ident.iconos")) + "</span>" +
          '<div id="ident-panel"></div></div>',
      guardar: L("Guardar", "Save", "保存"),
      despues: function (form) {
        var sinColor = form.querySelector("[data-ident-sin-color]");
        var pintarVista = function () {
          $("#ident-preview").outerHTML = vista();
          form.querySelectorAll("[data-ident-color]").forEach(function (x) {
            x.setAttribute("aria-pressed", x.getAttribute("data-ident-color").toLowerCase() === String(color).toLowerCase());
          });
          if (sinColor) sinColor.setAttribute("aria-pressed", color ? "false" : "true");
        };
        if (window.MimoSelectorIconos) {
          MimoSelectorIconos.montarPanel(form.querySelector("#ident-panel"), {
            idPrefijo: "ident", valor: icono, L: L, color: color, sinIcono: true,
            onCambio: function (v) { icono = v; pintarVista(); }
          });
        }
        form.querySelectorAll("[data-ident-color]").forEach(function (b) {
          b.addEventListener("click", function () {
            color = b.getAttribute("data-ident-color");
            $("#ident-color").value = color;
            pintarVista();
          });
        });
        $("#ident-color").addEventListener("input", function () { color = $("#ident-color").value; pintarVista(); });
        if (sinColor) sinColor.addEventListener("click", function () { color = ""; pintarVista(); });
      },
      onGuardar: function () {
        if (color && !MimoIdentidad.esColor(color)) return false;
        cur.color = color ? color.toLowerCase() : "";
        cur.icono = icono ? (MimoIdentidad.iconoVigente(icono) || "") : "";
        notificarCurso(cur);
        guardar();
        pintarCalificaciones(); pintarMalla(); pintarEstudio(); pintarTiempo(); pintarCalendario(); pintarTareas(); pintarPanel();
        aviso(t("ident.guardada"));
        return true;
      }
    });
  }

  function pintarCalificaciones() {
    var lista = $("#calif-lista"), det = $("#calif-detalle");
    if (!lista || !det) return;
    normalizarCursos(); normalizarCalifs();
    var enMalla = estado.cursos.filter(function (c) { return c.enMalla !== false; });
    var grupos = {
      activos: enMalla.filter(function (c) { return c.enCurso && !c.cerrado; }),
      disponibles: enMalla.filter(function (c) { return !c.enCurso && !c.cerrado; }),
      historial: enMalla.filter(function (c) { return c.cerrado; })
    };
    if (!grupos[califFiltro]) califFiltro = "activos";
    var cursos = grupos[califFiltro];
    var vacio = $("#calif-vacio"), layout = $("#calif-layout");
    var sinMalla = !instalado("malla");
    if ($("#btn-calif-malla")) $("#btn-calif-malla").hidden = sinMalla;
    if ($("#calif-crear-ramo")) $("#calif-crear-ramo").hidden = sinMalla;
    if ($("#btn-calif-curso")) $("#btn-calif-curso").hidden = !sinMalla;
    if ($("#calif-anadir")) $("#calif-anadir").hidden = sinMalla;
    if ($("#calif-vacio-texto-malla")) $("#calif-vacio-texto-malla").hidden = sinMalla;
    if ($("#calif-vacio-texto-sola")) $("#calif-vacio-texto-sola").hidden = !sinMalla;
    $$("#calif-filtro [data-calif-filtro]").forEach(function (b) {
      var on = b.getAttribute("data-calif-filtro") === califFiltro;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (!enMalla.length) {
      if (vacio) vacio.hidden = false;
      if (layout) layout.hidden = true;
      return;
    }
    if (vacio) vacio.hidden = true;
    if (layout) layout.hidden = false;
    if (!cursos.length) {
      califSel = null; estado.califSel = null;
      var mensaje = califFiltro === "disponibles" ? t("calif.sinDisponibles")
        : califFiltro === "historial" ? t("calif.sinHistorial") : t("calif.sinActivos");
      lista.innerHTML = '<p class="muted calif-sin">' + esc(mensaje) + "</p>";
      det.innerHTML = htmlDetalleCalif(null, null);
      return;
    }
    var enLista = function (cod) { return cursos.some(function (c) { return c.codigo === cod; }); };
    if (!califSel || !ramoPorCodigo(califSel) || !enLista(califSel)) {
      califSel = estado.califSel && enLista(estado.califSel) ? estado.califSel : cursos[0].codigo;
    }
    estado.califSel = califSel; estado.ramoSel = califSel;
    lista.innerHTML = cursos.slice().sort(function (a, b) { return a.codigo < b.codigo ? -1 : 1; }).map(function (cur) {
      var q = califFiltro === "disponibles" ? (estado.califs[cur.codigo] || califPorDefecto()) : califDe(cur.codigo);
      var est = estadoCalifDe(q, cur);
      var nfLista = q.notaFinalManual !== null && q.notaFinalManual !== undefined
        ? q.notaFinalManual : (cur.cerrado && cur.notaCierre !== null ? cur.notaCierre : notaFinalDe(q));
      var resumen = califFiltro === "disponibles"
        ? esc(t("calif.notasGuardadas"))
        : esc(L("P ", "P ", "平时 ")) + fmtNota(presentacionDe(q)) + " · " + esc(L("Final ", "Final ", "最终 ")) + fmtNota(nfLista);
      return '<button class="calif-item' + (cur.codigo === califSel ? " on" : "") + '" type="button" data-calif="' + esc(cur.codigo) + '">' +
        '<span class="calif-item__nom">' + iconoRamoHTML(cur) + "<b>" + esc(cur.codigo) + "</b> " + esc(cur.nombre) + "</span>" +
        '<small>' + resumen + "</small>" +
        '<em class="pill ' + est.clase + '">' + esc(est.texto) + "</em></button>";
    }).join("");
    var qSel = califFiltro === "disponibles" ? (estado.califs[califSel] || califPorDefecto()) : califDe(califSel);
    det.innerHTML = htmlDetalleCalif(ramoPorCodigo(califSel), qSel);
  }
  function activarCursoCalif(cod) {
    var c = ramoPorCodigo(cod);
    if (!c || c.cerrado || c.enCurso) return;
    c.enCurso = true;
    notificarCurso(c);
    califFiltro = "activos"; califSel = cod; estado.califSel = cod; estado.ramoSel = cod;
    estado.panel.calificaciones = "detalle";
    guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel();
    aviso(tf("calif.agregado", { codigo: cod }));
  }
  function retirarCursoCalif(cod) {
    var c = ramoPorCodigo(cod);
    if (!c || !c.enCurso) return;
    if (!window.confirm(tf("calif.retirarPregunta", { codigo: cod }))) return;
    c.enCurso = false;
    notificarCurso(c);
    califSel = null; estado.califSel = null;
    guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel();
    aviso(tf("calif.retirado", { codigo: cod }), function () {
      var x = ramoPorCodigo(cod); if (!x) return;
      x.enCurso = true; notificarCurso(x);
      califFiltro = "activos"; califSel = cod; estado.califSel = cod; estado.ramoSel = cod;
      guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel();
    });
  }
  function abrirAgregarCalif() {
    normalizarCursos();
    var disponibles = estado.cursos.filter(function (c) {
      return c.enMalla !== false && !c.enCurso && !c.cerrado;
    }).sort(function (a, b) { return a.codigo < b.codigo ? -1 : 1; });
    var html = !disponibles.length
      ? '<p class="muted calif-sin">' + esc(t("calif.agregarVacio")) + "</p>"
      : '<div class="calif-add__lista">' + disponibles.map(function (c) {
          return '<button class="calif-add__item" type="button" data-calif-add="' + esc(c.codigo) + '">' +
            '<span>' + iconoRamoHTML(c) + "<b>" + esc(c.codigo) + "</b> " + esc(c.nombre) +
            "<small>" + esc(t("calif.estado.disponible")) + "</small></span>" +
            '<span class="btn btn--chico">' + esc(t("calif.agregar")) + "</span></button>";
        }).join("") + "</div>";
    MimoModal.abrir({
      id: "calif-add",
      titulo: t("calif.agregarTitulo"),
      sub: t("calif.agregarSub"),
      html: html,
      guardar: t("acc.cerrar"),
      cancelar: t("acc.cerrar"),
      onGuardar: function () { return true; },
      despues: function (form) {
        form.querySelectorAll("[data-calif-add]").forEach(function (b) {
          b.addEventListener("click", function () {
            var cod = b.getAttribute("data-calif-add");
            MimoModal.cerrar("guardar");
            activarCursoCalif(cod);
          });
        });
      }
    });
  }
  function cambioCalif(e) {
    var el = e.target, q = califDe(califSel); if (!q || !el) return;
    var i = parseInt(el.getAttribute("data-i"), 10);
    if (el.hasAttribute("data-cat-nombre") || el.hasAttribute("data-cat-peso")) {
      var ic = parseInt(el.getAttribute("data-cat-nombre") || el.getAttribute("data-cat-peso"), 10);
      if (!q.categorias[ic]) return;
      if (el.hasAttribute("data-cat-nombre")) {
        var viejo = q.categorias[ic].nombre, nuevo = el.value.trim() || "Categoría";
        q.categorias[ic].nombre = nuevo;
        q.componentes.forEach(function (x) { if (x.categoria === viejo) x.categoria = nuevo; });
        q.eximicion.condiciones.forEach(function (c) { if (c.tipo === "categoria" && c.ref === viejo) c.ref = nuevo; });
      } else q.categorias[ic].peso = Math.max(0, Number(el.value) || 0);
    } else if (el.hasAttribute("data-comp-nombre") || el.hasAttribute("data-comp-cat") || el.hasAttribute("data-comp-nota") || el.hasAttribute("data-comp-fecha")) {
      var ix = parseInt(el.getAttribute("data-comp-nombre") || el.getAttribute("data-comp-cat") || el.getAttribute("data-comp-nota") || el.getAttribute("data-comp-fecha"), 10);
      if (!q.componentes[ix]) return;
      if (el.hasAttribute("data-comp-nombre")) q.componentes[ix].nombre = el.value.trim() || "Componente";
      else if (el.hasAttribute("data-comp-cat")) q.componentes[ix].categoria = el.value;
      else if (el.hasAttribute("data-comp-nota")) q.componentes[ix].nota = notaNum(el.value);
      else q.componentes[ix].fecha = el.value;
      if (instalado("calendario") && (el.hasAttribute("data-comp-fecha") || el.hasAttribute("data-comp-nombre"))) pintarCalendario();
    } else if (el.hasAttribute("data-exam-activo")) q.examen.activo = el.checked;
    else if (el.hasAttribute("data-exam-peso")) q.examen.peso = Math.max(0, Math.min(100, Number(el.value) || 0));
    else if (el.hasAttribute("data-exam-nota")) q.examen.nota = notaNum(el.value);
    else if (el.hasAttribute("data-exam-reemplaza")) q.examen.reemplaza = el.value === "" ? null : parseInt(el.value, 10);
    else if (el.hasAttribute("data-exim-activa")) q.eximicion.activa = el.checked;
    else if (el.hasAttribute("data-exim-modo")) q.eximicion.modo = el.value;
    else if (el.hasAttribute("data-cond-tipo") || el.hasAttribute("data-cond-ref") || el.hasAttribute("data-cond-op") || el.hasAttribute("data-cond-valor")) {
      var icond = parseInt(el.getAttribute("data-cond-tipo") || el.getAttribute("data-cond-ref") || el.getAttribute("data-cond-op") || el.getAttribute("data-cond-valor"), 10);
      var cond = q.eximicion.condiciones[icond]; if (!cond) return;
      if (el.hasAttribute("data-cond-tipo")) { cond.tipo = el.value; cond.ref = ""; }
      else if (el.hasAttribute("data-cond-ref")) cond.ref = el.value;
      else if (el.hasAttribute("data-cond-op")) cond.op = el.value;
      else cond.valor = notaNum(el.value) || 1;
    } else if (el.hasAttribute("data-nota-min")) q.notaMin = notaNum(el.value) || 4;
    else if (el.hasAttribute("data-meta")) q.meta = notaNum(el.value) || 5;
    else if (el.hasAttribute("data-nota-final")) {
      q.notaFinalManual = String(el.value).trim() === "" ? null : notaNum(el.value);
      var curFinal = ramoPorCodigo(califSel);
      if (curFinal && curFinal.cerrado) {
        var nf2 = notaFinalDe(q);
        curFinal.notaCierre = nf2;
        if (nf2 !== null) {
          curFinal.aprobado = nf2 >= q.notaMin;
          curFinal.resultado = curFinal.aprobado ? "aprobado" : "reprobado";
        }
        notificarCurso(curFinal);
      }
    }
    var curCierre = ramoPorCodigo(califSel);
    if (curCierre && curCierre.cerrado && q.notaFinalManual === null) {
      var nfCierre = notaFinalDe(q);
      curCierre.notaCierre = nfCierre;
      if (nfCierre !== null) {
        curCierre.aprobado = nfCierre >= q.notaMin;
        curCierre.resultado = curCierre.aprobado ? "aprobado" : "reprobado";
      }
      notificarCurso(curCierre);
    }
    guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel();
  }
  function eventoCompId(codigo, i) { return "calif-" + codigo + "-" + i; }
  /* Las tareas con fecha pueden entrar al calendario; la casilla de la ventana
     de tarea decide. No se duplican: el calendario lee la tarea viva. */
  function fuenteTareasCalendario() {
    return (estado.tareas || []).filter(function (t) {
      return t && t.fecha && t.enCalendario === true;
    }).map(function (t) {
      return {
        id: "tarea-" + t.id, titulo: t.titulo, fecha: t.fecha, hora: t.hora || "",
        contexto: t.contexto || "", nota: t.nota || "", origen: "tarea", tareaId: t.id
      };
    });
  }
  function fuenteCalificaciones() {
    if (!instalado("calificaciones")) return [];
    var out = [];
    Object.keys(estado.califs || {}).forEach(function (cod) {
      var q = estado.califs[cod];
      if (!q || !Array.isArray(q.componentes)) return;
      q.componentes.forEach(function (comp, i) {
        if (!comp || !comp.fecha) return;
        out.push({
          id: eventoCompId(cod, i), titulo: comp.nombre + " · " + cod,
          fecha: comp.fecha, hora: comp.hora || "", contexto: cod,
          nota: comp.categoria || "", codigo: cod, indice: i
        });
      });
    });
    return out;
  }
  function accionCalif(e) {
    var b = e.target.closest("[data-accion-calif]"); if (!b) return;
    var accion = b.getAttribute("data-accion-calif"), i = parseInt(b.getAttribute("data-i"), 10);
    if (accion === "activar") { activarCursoCalif(califSel); return; }
    if (accion === "retirar") { retirarCursoCalif(califSel); return; }
    if (accion === "editar") { abrirFormularioRamo(ramoPorCodigo(califSel)); return; }
    if (accion === "identidad") { abrirIdentidadCalif(califSel); return; }
    if (accion === "cerrar-curso") { cerrarCurso(califSel); return; }
    if (accion === "reabrir-curso") { reabrirCurso(califSel); return; }
    var q = califDe(califSel); if (!q) return;
    if (accion === "comp-cal") {
      var comp = q.componentes[i];
      if (!comp || !comp.fecha) { aviso(L("Ponle una fecha al componente primero.", "Give the component a date first.", "请先给评分项设置日期。")); return; }
      guardar(); pintarCalificaciones(); if (instalado("calendario")) pintarCalendario();
      aviso(L("Componente pasado al calendario.", "Component sent to the calendar.", "评分项已发送到日历。"));
      return;
    }
    if (accion === "cat-add") q.categorias.push({ nombre: L("Categoría ", "Category ", "分类 ") + (q.categorias.length + 1), peso: 0 });
    else if (accion === "comp-add") q.componentes.push({ nombre: L("Componente ", "Component ", "评分项 ") + (q.componentes.length + 1), categoria: q.categorias[0].nombre, nota: null, fecha: "", peso: 1 });
    else if (accion === "cond-add") q.eximicion.condiciones.push({ tipo: "presentacion", ref: "", op: ">=", valor: 5 });
    else if (accion === "cat-quitar") {
      if (q.categorias.length <= 1) { aviso(L("Debe quedar al menos una categoría.", "At least one category must remain.", "至少保留一个分类。")); return; }
      if (!window.confirm(L("¿Quitar la categoría \"" + q.categorias[i].nombre + "\"?", "Remove the category \"" + q.categorias[i].nombre + "\"?", "移除分类“" + q.categorias[i].nombre + "”？"))) return;
      var nombre = q.categorias[i].nombre;
      q.categorias.splice(i, 1);
      q.componentes.forEach(function (x) { if (x.categoria === nombre) x.categoria = q.categorias[0].nombre; });
    } else if (accion === "comp-quitar") {
      var compQuitar = q.componentes[i];
      if (!compQuitar) return;
      if (!window.confirm(tf("calif.quitarEvaluacion", { nombre: compQuitar.nombre }))) return;
      q.componentes.splice(i, 1);
      if (q.examen.reemplaza === i) q.examen.reemplaza = null;
      else if (q.examen.reemplaza > i) q.examen.reemplaza--;
    } else if (accion === "cond-quitar") {
      if (!window.confirm(t("calif.quitarCondicion"))) return;
      q.eximicion.condiciones.splice(i, 1);
    }
    guardar(); pintarCalificaciones(); pintarPanel();
  }

  /* ---- U4c: Estudio, horas por ramo y meta semanal ---- */
  var PALETA_ESTUDIO = ["#2563eb", "#16a34a", "#b45309", "#7c3aed", "#0e7490", "#be123c", "#0f766e", "#a16207", "#dc2626"];
  function normalizarEstudio() {
    if (!estado.estudio || typeof estado.estudio !== "object") estado.estudio = { metaSemanal: 10, metasRamo: {}, metasSemana: {} };
    estado.estudio.metaSemanal = Math.max(0, Number(estado.estudio.metaSemanal) || 0);
    if (!estado.estudio.metasRamo || typeof estado.estudio.metasRamo !== "object") estado.estudio.metasRamo = {};
    if (!estado.estudio.metasSemana || typeof estado.estudio.metasSemana !== "object") estado.estudio.metasSemana = {};
    estado.sesiones = window.MimoDominioSesiones
      ? MimoDominioSesiones.normalizar(estado.sesiones)
      : (estado.sesiones || []);
  }
  function hexColor(v) {
    return /^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v) : "";
  }
  /* El color y el icono del ramo salen de un solo sitio (js/dominio/identidad.js):
     el usuario manda; si no eligió, el hash del código decide, siempre igual. */
  function colorAutoDe(cod) {
    return window.MimoIdentidad ? MimoIdentidad.colorAuto(cod) : PALETA_ESTUDIO[0];
  }
  function colorDeRamo(c) {
    if (!c) return "";
    return window.MimoIdentidad ? MimoIdentidad.colorDe(c) : (hexColor(c.color) || colorAutoDe(c.codigo));
  }
  function iconoDeRamo(c) {
    return window.MimoIdentidad ? MimoIdentidad.iconoDe(c) : "i-libro";
  }
  function marcaRamo(c) {
    if (!window.MimoIdentidad) return "";
    if (MimoIdentidad.tieneColor(c) && !MimoIdentidad.colorDe(c)) return "";
    return MimoIdentidad.puntoHTML(c);
  }
  function iconoRamoHTML(c, clase) {
    return window.MimoIdentidad ? MimoIdentidad.iconoHTML(c, clase) : "";
  }
  function colorEstudio(cod) {
    var c = ramoPorCodigo(cod);
    return c ? (colorDeRamo(c) || "var(--muted)") : "var(--muted)";
  }
  function cursoDeContexto(ctx) {
    var q = String(ctx || "").trim();
    if (!q) return null;
    var c = ramoPorCodigo(q);
    if (!c) c = (estado.cursos || []).filter(function (x) { return String(x.nombre || "").toLowerCase() === q.toLowerCase(); })[0];
    return c || null;
  }
  function colorDeContexto(ctx) {
    var c = cursoDeContexto(ctx);
    return c ? colorDeRamo(c) : "";
  }
  function marcaContexto(ctx) { var c = cursoDeContexto(ctx); return c ? marcaRamo(c) : ""; }
  function iconoContexto(ctx) { var c = cursoDeContexto(ctx); return c ? iconoRamoHTML(c) : ""; }
  function fmtHoras(min) {
    min = Number(min) || 0;
    if (min <= 0) return "0 h";
    if (min < 60) return Math.round(min) + " min";
    return (Math.round(min / 6) / 10).toString().replace(".", ",") + " h";
  }
  function fmtDuracion(min) {
    var total = Math.round((Number(min) || 0) * 60);
    var h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    if (h) return h + " h " + String(m).padStart(2, "0") + " min" + (s ? " " + String(s).padStart(2, "0") + " s" : "");
    if (m) return m + " min" + (s ? " " + s + " s" : "");
    return s + " s";
  }
  function parseDuracion(txt) {
    var s = String(txt || "").trim().replace(",", ".");
    if (!s) return 0;
    if (s.indexOf(":") !== -1) {
      var p = s.split(":").map(function (x) { return parseInt(x, 10) || 0; });
      if (p.length === 2) return p[0] * 60 + p[1];
      if (p.length === 3) return p[0] * 60 + p[1] + p[2] / 60;
      return 0;
    }
    return Math.max(0, Number(s) || 0);
  }
  function isoDeFecha(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function lunesDe(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }
  function semanasEstudio() {
    var p = periodoActivoObj();
    if (p && p.semanas && p.semanas.length) {
      return p.semanas.map(function (w) {
        return { etiqueta: "S" + w.n, desde: w.desde, hasta: w.hasta, tipo: w.tipo || "clases" };
      });
    }
    var l = lunesDe(new Date()), out = [];
    for (var i = 7; i >= 0; i--) {
      var a = new Date(l.getTime()); a.setDate(a.getDate() - i * 7);
      var b = new Date(a.getTime()); b.setDate(b.getDate() + 6);
      out.push({ etiqueta: (a.getDate()) + "/" + (a.getMonth() + 1), desde: isoDeFecha(a), hasta: isoDeFecha(b), tipo: "clases" });
    }
    return out;
  }
  function pintarEstudio() {
    if (!$("#est-grafico")) return;
    normalizarCursos(); normalizarEstudio();
    var cursos = cursosEnCurso();
    var actuales = {};
    cursos.forEach(function (c) { actuales[c.codigo] = 1; });
    var hist = (estado.estudio && estado.estudio.minutosSemana) || {};
    var semanas = semanasEstudio();
    var meta = Number(estado.estudio.metaSemanal) || 0;
    /* La meta del gráfico es la suma de las metas semanales de los ramos; si
       todavía no hay ninguna, se conserva la meta global como respaldo. */
    var metaRamo = cursos.reduce(function (a, c) {
      return a + Math.max(0, Number(estado.estudio.metasRamo[c.codigo]) || 0);
    }, 0);
    var metaGrafico = metaRamo || meta;
    if ($("#est-meta")) $("#est-meta").value = meta;
    /* Con metas de ramo, el campo global sobra: la meta se edita en la tabla. */
    if ($("#est-meta-campo")) $("#est-meta-campo").hidden = metaRamo > 0;
    var sel = $("#est-ramo");
    if (sel) {
      var val = sel.value;
      sel.innerHTML = '<option value="">' + esc(L("Sin ramo", "No course", "无课程")) + '</option>' + cursos.map(function (c) {
        return '<option value="' + esc(c.codigo) + '">' + esc(c.codigo) + " — " + esc(c.nombre) + "</option>";
      }).join("");
      if (val && (val === "" || actuales[val])) sel.value = val;
    }
    var ses = sesionesActuales(estado.sesiones), totalMin = 0, totalRamo = {}, porSemana = {};
    ses.forEach(function (s) {
      totalMin += s.minutos;
      if (s.ramo) totalRamo[s.ramo] = (totalRamo[s.ramo] || 0) + s.minutos;
    });
    semanas.forEach(function (w) { porSemana[w.desde] = 0; });
    ses.forEach(function (s) {
      semanas.forEach(function (w) {
        if (s.fecha >= w.desde && s.fecha <= w.hasta) porSemana[w.desde] += s.minutos;
      });
    });
    var sesSemCurso = {};
    ses.forEach(function (s) {
      semanas.forEach(function (w) {
        if (s.fecha >= w.desde && s.fecha <= w.hasta) {
          var k = s.ramo || "_";
          sesSemCurso[w.desde + "|" + k] = (sesSemCurso[w.desde + "|" + k] || 0) + s.minutos;
        }
      });
    });
    var histMin = 0;
    Object.keys(hist).forEach(function (w) {
      if (porSemana[w] === undefined) return;
      Object.keys(hist[w] || {}).forEach(function (cod) {
        var k = !cod || cod === "OTROS" ? "_" : cod;
        if (k !== "_" && !actuales[k]) return;
        var m = Math.max(0, (Number(hist[w][cod]) || 0) - (sesSemCurso[w + "|" + k] || 0));
        if (!m) return;
        histMin += m; totalMin += m; porSemana[w] += m;
        totalRamo[k] = (totalRamo[k] || 0) + m;
      });
    });
    var sobre = metaGrafico > 0 ? semanas.filter(function (w) {
      return porSemana[w.desde] > metaGrafico * 60;
    }).length : 0;
    var conDatos = semanas.filter(function (w) { return porSemana[w.desde] > 0; });
    var prom = conDatos.length ? conDatos.reduce(function (a, w) { return a + porSemana[w.desde]; }, 0) / conDatos.length : 0;
    if ($("#est-k-horas")) $("#est-k-horas").textContent = fmtHoras(totalMin);
    if ($("#est-k-sesiones")) $("#est-k-sesiones").textContent = String(ses.length);
    if ($("#est-k-semanas")) $("#est-k-semanas").textContent = String(sobre);
    if ($("#est-k-promedio")) $("#est-k-promedio").textContent = fmtHoras(prom);
    if ($("#est-periodo")) $("#est-periodo").textContent = periodoActivoObj()
      ? L("Periodo ", "Term ", "学期 ") + periodoActivoObj().nombre + " · " + semanas.length + " " + L("semanas", "weeks", "周")
      : L("Últimas ", "Last ", "最近 ") + semanas.length + " " + L("semanas", "weeks", "周");
    if ($("#est-resumen")) $("#est-resumen").textContent = ses.length || histMin
      ? ses.length + " " + L("sesiones", "sessions", "会话") + " · " + fmtHoras(totalMin) + " " + L("registradas", "logged", "已记录") + (histMin ? " · " + L("incluye histórico semanal", "includes weekly history", "含每周历史记录") : "") + " · " + L("meta ", "goal ", "目标 ") + fmtHoras(metaGrafico * 60) + " " + L("por semana.", "per week.", "每周。")
      : L("Sin sesiones todavía. Registra una o usa el cronómetro de Tiempo.", "No sessions yet. Log one or use the Time stopwatch.", "还没有会话。记录一次，或使用时间的秒表。");
    /* El techo sale de la semana actual: su total manda si supera la meta; las
       semanas anteriores no arrastran el máximo. Si la semana actual no tiene
       horas, la meta sigue siendo el techo. */
    var hoyIso = isoDeFecha(new Date());
    var semanaActual = semanas.filter(function (w) {
      return hoyIso >= w.desde && hoyIso <= w.hasta;
    })[0] || semanas[semanas.length - 1];
    var maxSemana = semanaActual ? porSemana[semanaActual.desde] : 0;
    var max = Math.max(metaGrafico * 60, maxSemana, 1);
    var porCursoActual = null;
    var cols = semanas.map(function (w) {
      var total = porSemana[w.desde], pct = Math.min(100, total / max * 100);
      var segs = Object.keys(totalRamo).length ? "" : "";
      var porCurso = {};
      ses.forEach(function (s) {
        if (s.fecha >= w.desde && s.fecha <= w.hasta) {
          var k = s.ramo || "_";
          porCurso[k] = (porCurso[k] || 0) + s.minutos;
        }
      });
      Object.keys(hist[w.desde] || {}).forEach(function (cod) {
        var k = !cod || cod === "OTROS" ? "_" : cod;
        if (k !== "_" && !actuales[k]) return;
        var m = Math.max(0, (Number(hist[w.desde][cod]) || 0) - (sesSemCurso[w.desde + "|" + k] || 0));
        if (!m) return;
        porCurso[k] = (porCurso[k] || 0) + m;
      });
      if (w === semanaActual) porCursoActual = porCurso;
      var barras = Object.keys(porCurso).map(function (k) {
        return '<i style="flex:' + porCurso[k] + ';background:' + colorEstudio(k) + '" title="' +
          esc(k === "_" ? L("Sin ramo", "No course", "无课程") : k) + ": " + fmtHoras(porCurso[k]) + '"></i>';
      }).join("");
      return '<div class="est-col" style="--alto:' + pct + '%" title="' + esc(w.etiqueta) + " · " + fmtHoras(total) + '">' +
        '<span class="est-total">' + (total ? fmtHoras(total) : "") + "</span>" +
        '<div class="est-pila">' + barras + "</div>" +
        '<span class="est-etq">' + esc(w.etiqueta) + "</span></div>";
    }).join("");
    $("#est-grafico").innerHTML = totalMin || metaGrafico
      ? '<div class="est-plot"><div class="est-cols"><div class="est-meta-line" style="bottom:' + Math.min(98, metaGrafico * 60 / max * 100) + '%"><span>' + esc(L("meta ", "goal ", "目标 ")) +
        fmtHoras(metaGrafico * 60) + '</span></div>' + cols + "</div></div>"
      : '<p class="empty">' + esc(L("Sin horas todavía. Registra una sesión para ver el gráfico.", "No hours yet. Log a session to see the chart.", "还没有小时记录。记录一次会话即可查看图表。")) + '</p>';
    var leyenda = cursos.filter(function (c) { return totalRamo[c.codigo]; }).map(function (c) {
      return '<span>' + marcaRamo(c) + esc(c.codigo) + " " + fmtHoras(totalRamo[c.codigo]) + "</span>";
    });
    if (totalRamo._) leyenda.push('<span><i style="background:var(--muted)"></i>' + esc(L("Sin ramo ", "No course ", "无课程 ")) + fmtHoras(totalRamo._) + "</span>");
    $("#est-leyenda").innerHTML = leyenda.join("");
    if ($("#est-meta-ramo")) {
      $("#est-meta-ramo").innerHTML = esc(L("Meta semanal", "Weekly goal", "每周目标")) + ' <b>' + fmtHoras(metaGrafico * 60) + "</b>";
    }
    var filas = cursos.map(function (c) {
      /* La tabla también es semanal: horas de la semana actual y avance contra
         la meta semanal del ramo, sin multiplicar por las semanas del período. */
      var h = (porCursoActual && porCursoActual[c.codigo]) || 0;
      var m = Number(estado.estudio.metasRamo[c.codigo]) || 0;
      var pct = m ? Math.min(100, Math.round(h / (m * 60) * 100)) : 0;
      return '<tr><td><span class="est-ramo">' + iconoRamoHTML(c) + esc(c.codigo) + " — " + esc(c.nombre) + "</span></td>" +
        '<td class="num">' + fmtHoras(h) + "</td>" +
        '<td class="num"><input class="entrada est-num" type="number" min="0" max="40" step="0.5" data-est-meta-ramo="' + esc(c.codigo) + '" value="' + m + '"> h</td>' +
        '<td><div class="est-barra"><i style="width:' + pct + '%"></i></div><small>' + (m ? pct + " % " + L("de ", "of ", "共 ") + fmtHoras(m * 60) : L("sin meta", "no goal", "无目标")) + "</small></td></tr>";
    }).join("");
    if (porCursoActual && porCursoActual._) filas += '<tr><td><i class="est-punto" style="background:var(--muted)"></i>' + esc(L("Sin ramo", "No course", "无课程")) + '</td><td class="num">' +
      fmtHoras(porCursoActual._) + '</td><td class="num">—</td><td class="muted">' + esc(L("Asigna un ramo para medirlo", "Assign a course to measure it", "分配课程以便统计")) + '</td></tr>';
    $("#est-tabla").innerHTML = filas || '<tr><td colspan="4" class="muted">' + esc(L("Sin ramos. Crea uno en Malla.", "No courses. Create one in the plan.", "没有课程。请在课程规划中创建。")) + '</td></tr>';
    var recientes = ses.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) { return a.s.fecha < b.s.fecha ? 1 : -1; }).slice(0, 12);
    var grupos = agruparPorRamo(recientes.map(function (x) { return x.s; }));
    $("#est-sesiones").innerHTML = grupos.length ? grupos.map(function (g) {
      var items = g.items.map(function (s) {
        return '<div class="est-sesion" data-sesion="' + esc(s.id) + '" title="' + esc(L("Clic derecho: editar o borrar", "Right-click: edit or delete", "右键：编辑或删除")) + '">' +
          '<span><b>' + esc(fechaCorta(s.fecha)) + "</b></span><small>" + esc(fmtDuracion(s.minutos)) + "</small>" +
          '<button class="calif-x" type="button" data-editar-estudio="' + esc(s.id) + '" title="' + esc(L("Editar sesión", "Edit session", "编辑会话")) + '" aria-label="' + esc(L("Editar sesión", "Edit session", "编辑会话")) + '">✎</button>' +
          '<button class="calif-x" type="button" data-borrar-estudio="' + esc(s.id) + '" title="' + esc(L("Borrar sesión", "Delete session", "删除会话")) + '" aria-label="' + esc(L("Borrar sesión", "Delete session", "删除会话")) + '">×</button></div>';
      }).join("");
      return MimoPlegable.html({
        id: "estudio:sesion:" + (g.ramo || "_"),
        titulo: tituloDeRamo(g.ramo),
        icono: g.ramo ? iconoRamoHTML(ramoPorCodigo(g.ramo)) : "",
        cuenta: g.items.length + " " + L("sesiones", "sessions", "会话") + " · " + fmtHoras(g.minutos),
        cuerpo: items
      });
    }).join("") : '<p class="muted">' + esc(L("Sin sesiones todavía.", "No sessions yet.", "还没有会话。")) + '</p>';
    if (pantalla === "estudio") pintarPanel();
  }
  function normalizarNotas() {
    if (window.MimoBloqueNotas) MimoBloqueNotas.normalizarEstado(estado);
  }
  function notaActual() {
    return window.MimoBloqueNotas ? MimoBloqueNotas.actual() : null;
  }
  function pintarNotas() {
    if (window.MimoBloqueNotas) MimoBloqueNotas.pintar();
  }

  function nombreModo(id) {
    var h = (window.MimoTiempoHijos || []).filter(function (x) { return x.id === id; })[0];
    return h ? L(h.nombre[0], h.nombre[1], h.nombre[2]) : id;
  }
  function duracionPomo() {
    var p = estado.pomo || {};
    var v = p[estado.pomo.fase] !== undefined ? p[estado.pomo.fase] : p.trabajo;
    return Math.max(0.1, Number(v) || 25);
  }
  function pintaReloj() {
    var modo = estado.tiempoModo || "crono";
    var reloj = $("#reloj");
    if (!reloj) return;
    if (modo === "alarmas") {
      var d = new Date();
      reloj.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (x) { return String(x).padStart(2, "0"); }).join(":");
      return;
    }
    var seg = modo === "crono" ? tiempoSeg : modo === "temporizador" ? tempSeg : pomoSeg;
    var h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = Math.floor(seg % 60);
    if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("rlj")) return;
    reloj.innerHTML = [["h", h], ["m", m], ["s", s]].map(function (p) {
      return '<input class="rlj" type="text" inputmode="numeric" maxlength="2" data-parte="' + p[0] +
        '" value="' + String(p[1]).padStart(2, "0") + '" aria-label="' + (p[0] === "h" ? L("Horas", "Hours", "小时") : p[0] === "m" ? L("Minutos", "Minutes", "分钟") : L("Segundos", "Seconds", "秒")) + '">';
    }).join(":");
    reloj.classList.toggle("corriendo", !!tiempoInt);
    $$("#reloj .rlj").forEach(function (inp) {
      inp.addEventListener("change", ajustarRelojDesdeInputs);
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); inp.blur(); } });
      inp.addEventListener("focus", function () { inp.select(); });
    });
  }
  function ajustarRelojDesdeInputs() {
    var vals = $$("#reloj .rlj").map(function (inp) {
      var n = parseInt(inp.value, 10);
      if (isNaN(n) || n < 0) n = 0;
      var max = inp.getAttribute("data-parte") === "h" ? 99 : 59;
      return Math.min(max, n);
    });
    var seg = vals[0] * 3600 + vals[1] * 60 + vals[2];
    if (tiempoInt) { clearInterval(tiempoInt); tiempoInt = null; }
    relojBase = 0; relojInicio = 0;
    if (estado.tiempoModo === "crono") tiempoSeg = seg;
    else if (estado.tiempoModo === "temporizador") { tempSeg = seg; tempInicial = seg; }
    else if (estado.tiempoModo === "pomodoro") { pomoSeg = seg; pomoInicial = seg; }
    $$("#reloj .rlj").forEach(function (inp, i) { inp.value = String(vals[i]).padStart(2, "0"); });
    $("#reloj").classList.remove("corriendo");
    $("#btn-empezar").disabled = estado.tiempoModo === "alarmas";
    $("#btn-pausar").disabled = true;
    $("#btn-parar").disabled = true;
    guardar(); pintarEstadoTiempo();
    aviso(L("Reloj ajustado a ", "Clock set to ", "时钟已设为 ") + [vals[0], vals[1], vals[2]].map(function (x) { return String(x).padStart(2, "0"); }).join(":") + ".");
  }
  function pintarEstadoTiempo() {
    var modo = estado.tiempoModo || "crono", txt;
    if (modo === "alarmas") {
      var act = (estado.alarmas || []).filter(function (a) { return a.activa; }).length;
      txt = L("Alarmas", "Alarms", "闹钟") + " · " + act + " " + L(act === 1 ? "activa" : "activas", "active", "启用");
    } else if (modo === "pomodoro") {
      var fase = estado.pomo.fase === "trabajo" ? L("trabajo", "work", "工作") : estado.pomo.fase === "corto" ? L("pausa corta", "short break", "短休息") : L("pausa larga", "long break", "长休息");
      txt = L("Pomodoro", "Pomodoro", "番茄钟") + " · " + fase + (tiempoInt ? L(" · corriendo", " · running", " · 运行中") : L(" · parado", " · stopped", " · 已停止"));
    } else {
      txt = nombreModo(modo) + (tiempoInt ? L(" · corriendo", " · running", " · 运行中") : modo === "temporizador" && tempSeg ? L(" · listo", " · ready", " · 就绪") : L(" · parado", " · stopped", " · 已停止"));
    }
    if (estado.tiempoRamo && modo !== "alarmas") txt += " · " + estado.tiempoRamo;
    if (estado.tiempoVinculo && modo !== "alarmas") txt += " · " + L("tarea", "task", "任务");
    $("#tiempo-estado").textContent = txt;
    var nombre = $("#tiempo-modo-nombre");
    if (nombre) nombre.textContent = nombreModo(modo);
    var badge = $("#tiempo-badge");
    if (badge) {
      badge.textContent = modo === "alarmas" ? L("en vivo", "live", "实时")
        : tiempoInt ? L("corriendo", "running", "运行中")
        : modo === "temporizador" && tempSeg ? L("listo", "ready", "就绪")
        : L("parado", "stopped", "已停止");
      badge.classList.toggle("tiempo-badge--on", !!tiempoInt || modo === "alarmas");
    }
  }
  /* ---- Tiempo: semana, día y lista de sesiones ---- */
  function semanasTiempo() {
    var p = periodoActivoObj();
    if (!p || !Array.isArray(p.semanas) || !p.semanas.length) return [];
    return p.semanas.map(function (w) {
      return { desde: w.desde, hasta: w.hasta, n: w.n, tipo: w.tipo || "clases" };
    });
  }
  function semanaDeFechaTiempo(iso) {
    if (!iso) return null;
    return semanasTiempo().filter(function (w) { return iso >= w.desde && iso <= w.hasta; })[0] || null;
  }
  function etiquetaSemanaTiempo(w) {
    if (!w) return L("Fuera del periodo", "Outside the term", "学期外");
    var tipo = w.tipo === "receso" ? L("receso", "break", "假期")
      : w.tipo === "examenes" ? L("exámenes", "exams", "考试") : "";
    return L("Semana ", "Week ", "第 ") + w.n + (tipo ? " · " + tipo : "") + (idioma() === "zh" ? " 周" : "");
  }
  function etiquetaDiaTiempo(iso) {
    var d = new Date((iso || hoyISO()) + "T12:00:00");
    if (isNaN(d.getTime())) return iso || "";
    var base = d.toLocaleDateString(localeActual(), { weekday: "long", day: "numeric", month: "short" });
    return iso === hoyISO() ? L("Hoy", "Today", "今天") + " · " + base : base;
  }
  function tipoSesionTiempo(tipo) {
    return {
      crono: L("Cronómetro", "Stopwatch", "秒表"),
      temporizador: L("Temporizador", "Timer", "计时器"),
      pomodoro: L("Pomodoro", "Pomodoro", "番茄钟"),
      importado: L("Importada", "Imported", "已导入")
    }[tipo] || L("Sesión", "Session", "会话");
  }
  function actualizarDestinoTiempo() {
    var destino = $("#tiempo-destino");
    if (!destino) return;
    var modo = estado.tiempoModo || "crono";
    if (modo === "alarmas") {
      destino.textContent = L("Las alarmas no generan sesiones.", "Alarms do not create sessions.", "闹钟不会生成会话。");
      return;
    }
    var d = /^\d{4}-\d{2}-\d{2}$/.test(estado.tiempoDia || "") ? estado.tiempoDia : hoyISO();
    var w = semanaDeFechaTiempo(d);
    var partes = [];
    if (w) partes.push(etiquetaSemanaTiempo(w));
    else if (semanasTiempo().length) partes.push(L("Fuera del periodo", "Outside the term", "学期外"));
    partes.push(etiquetaDiaTiempo(d));
    partes.push(estado.tiempoRamo ? estado.tiempoRamo : L("Sin ramo", "No course", "无课程"));
    var t = estado.tiempoVinculo ? tareaPorId(estado.tiempoVinculo) : null;
    partes.push(t ? t.titulo : L("Sin tarea", "No task", "无任务"));
    destino.textContent = L("Se guardará en ", "Will be saved in ", "将保存到 ") + partes.join(" · ");
  }
  function pintarMetaTiempo() {
    var modo = estado.tiempoModo || "crono";
    var semanas = semanasTiempo();
    var campo = $("#campo-tiempo-semana"), sel = $("#tiempo-semana"), dia = $("#tiempo-dia");
    var d = /^\d{4}-\d{2}-\d{2}$/.test(estado.tiempoDia || "") ? estado.tiempoDia : hoyISO();
    var w = semanaDeFechaTiempo(d);
    if (semanas.length) {
      if (campo) campo.hidden = false;
      if (!estado.tiempoSemana || !semanas.some(function (x) { return x.desde === estado.tiempoSemana; })) {
        estado.tiempoSemana = w ? w.desde : "";
      }
      if (sel) {
        sel.innerHTML = '<option value="">' + esc(L("Fuera del periodo", "Outside the term", "学期外")) + "</option>" +
          semanas.map(function (x) {
            return '<option value="' + esc(x.desde) + '">' + esc(etiquetaSemanaTiempo(x)) + " · " +
              esc(new Date(x.desde + "T12:00:00").toLocaleDateString(localeActual(), { day: "2-digit", month: "short" })) + "</option>";
          }).join("");
        sel.value = estado.tiempoSemana || "";
        sel.onchange = function () {
          estado.tiempoSemana = sel.value || "";
          var sw = estado.tiempoSemana ? semanaDeFechaTiempo(estado.tiempoSemana) : null;
          if (sw && (estado.tiempoDia < sw.desde || estado.tiempoDia > sw.hasta)) {
            estado.tiempoDia = (hoyISO() >= sw.desde && hoyISO() <= sw.hasta) ? hoyISO() : sw.desde;
          }
          guardar(); pintarTiempo();
        };
      }
    } else {
      if (campo) campo.hidden = true;
      estado.tiempoSemana = "";
      if (sel) { sel.innerHTML = ""; sel.onchange = null; }
    }
    if (!w && estado.tiempoSemana) {
      var forzada = semanaDeFechaTiempo(estado.tiempoSemana);
      if (forzada) { d = forzada.desde; estado.tiempoDia = d; }
    }
    if (dia) {
      dia.value = d;
      dia.onchange = function () {
        estado.tiempoDia = dia.value || hoyISO();
        var sw = semanaDeFechaTiempo(estado.tiempoDia);
        estado.tiempoSemana = sw ? sw.desde : "";
        guardar(); pintarTiempo();
      };
    }
    var campos = $("#tiempo-meta-campos"), nota = $("#tiempo-meta-nota");
    if (campos) campos.hidden = modo === "alarmas";
    if (nota) nota.hidden = modo !== "alarmas";
    actualizarDestinoTiempo();
  }
  function pintarSesionesTiempo(ses) {
    var lista = $("#tiempo-lista-sesiones");
    if (!lista) return;
    var semana = semanaDeFechaTiempo(hoyISO());
    var chip = $("#tiempo-semana-actual");
    if (chip) {
      chip.textContent = semana ? etiquetaSemanaTiempo(semana) : "";
      chip.hidden = !semana;
    }
    var ordenadas = (ses || []).slice().sort(function (a, b) {
      if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
      return String(b.hora || "").localeCompare(String(a.hora || ""));
    });
    if (!ordenadas.length) {
      lista.innerHTML = '<p class="muted">' + esc(L("Sin sesiones todavía.", "No sessions yet.", "还没有会话。")) + "</p>";
      return;
    }
    var grupos = [];
    ordenadas.forEach(function (x) {
      var g = grupos[grupos.length - 1];
      if (!g || g.fecha !== x.fecha) { g = { fecha: x.fecha, minutos: 0, items: [] }; grupos.push(g); }
      g.minutos += Number(x.minutos || 0); g.items.push(x);
    });
    var lunes = lunesDe(new Date()), domingo = new Date(lunes.getTime());
    domingo.setDate(domingo.getDate() + 6);
    var lunesIso = isoFecha(lunes), domingoIso = isoFecha(domingo);
    var actuales = grupos.filter(function (g) { return g.fecha >= lunesIso && g.fecha <= domingoIso; });
    var anteriores = grupos.filter(function (g) { return g.fecha < lunesIso; });
    var total = function (gs) { return gs.reduce(function (a, g) { return a + g.minutos; }, 0); };
    var fila = function (x) {
      var r = x.ramo ? ramoPorCodigo(x.ramo) : null;
      var t = x.vinculo ? tareaPorId(x.vinculo) : null;
      var icono = r ? iconoRamoHTML(r) : '<span class="sesion-sin-ramo" aria-hidden="true">·</span>';
      return '<div class="sesion-item" data-sesion="' + esc(x.id) + '" title="' + esc(L("Clic derecho: editar o borrar", "Right-click: edit or delete", "右键：编辑或删除")) + '">' +
        '<span class="sesion-hora">' + esc(x.hora || "—") + "</span>" +
        '<span class="sesion-icono">' + icono + "</span>" +
        '<span class="sesion-texto"><b>' + esc(r ? r.codigo : L("Sin ramo", "No course", "无课程")) + "</b><small>" +
          esc(t ? t.titulo : tipoSesionTiempo(x.tipo)) + "</small></span>" +
        '<span class="sesion-min">' + esc(fmtDuracion(x.minutos)) + "</span>" +
        '<span class="sesion-acciones"><button class="sesion-x" type="button" data-editar-sesion="' + esc(x.id) + '" title="' +
          esc(L("Editar sesión", "Edit session", "编辑会话")) + '" aria-label="' + esc(L("Editar sesión", "Edit session", "编辑会话")) + '">✎</button>' +
          '<button class="sesion-x" type="button" data-borrar-sesion="' + esc(x.id) + '" title="' +
          esc(L("Borrar sesión", "Delete session", "删除会话")) + '" aria-label="' + esc(L("Borrar sesión", "Delete session", "删除会话")) + '">×</button></span></div>';
    };
    var grupo = function (g, abierto) {
      return MimoPlegable.html({
        id: "tiempo:dia:" + g.fecha,
        titulo: (g.fecha === hoyISO() ? L("Hoy", "Today", "今天") + " · " : "") + fechaLarga(g.fecha),
        cuenta: fmtDuracion(g.minutos),
        abierto: abierto,
        cuerpo: g.items.map(fila).join("")
      });
    };
    var html = "";
    if (actuales.length) {
      html += '<div class="sesiones-grupo-tit"><span>' + esc(L("Esta semana", "This week", "本周")) + "</span><b>" +
        esc(fmtDuracion(total(actuales))) + "</b></div>" + actuales.map(function (g) { return grupo(g, true); }).join("");
    } else {
      html += '<p class="muted">' + esc(L("Sin sesiones esta semana.", "No sessions this week.", "本周没有会话。")) + "</p>";
    }
    if (anteriores.length) {
      html += '<div class="sesiones-grupo-tit"><span>' + esc(L("Semanas anteriores", "Previous weeks", "之前的周")) + "</span><b>" +
        esc(fmtDuracion(total(anteriores))) + "</b></div>" + anteriores.map(function (g) { return grupo(g, false); }).join("");
    }
    lista.innerHTML = html;
    $$("#tiempo-lista-sesiones [data-borrar-sesion]").forEach(function (b) {
      b.addEventListener("click", function (ev) { ev.stopPropagation(); borrarSesion(b.getAttribute("data-borrar-sesion")); });
    });
    $$("#tiempo-lista-sesiones [data-editar-sesion]").forEach(function (b) {
      b.addEventListener("click", function (ev) { ev.stopPropagation(); abrirSesionModal(b.getAttribute("data-editar-sesion")); });
    });
  }
  function pintarTiempo() {
    var c = $("#estanteria-tiempo");
    if (!c) return;
    if (estado.tiempoHijos.indexOf(estado.tiempoModo) === -1) estado.tiempoModo = estado.tiempoHijos[0] || "crono";
    var html = estado.tiempoHijos.map(function (id) {
      return '<button class="estante' + (id === estado.tiempoModo ? " on" : "") + '" type="button" data-hijo="' + id + '"><span>' +
        esc(nombreModo(id)) + '</span><span class="quitar" data-quitar-hijo="' + id + '" role="button" tabindex="0" title="' + esc(L("Quitar de Tiempo", "Remove from Time", "从时间中移除")) + '">×</span></button>';
    }).join("");
    html += '<button class="estante estante-add" type="button" id="btn-add-hijo">+</button>';
    html += '<button class="btn" type="button" id="btn-editar-tiempo">' + esc(L("Editar", "Edit", "编辑")) + '</button>';
    c.innerHTML = html;
    $$("#estanteria-tiempo [data-hijo]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        if (ev.target.getAttribute("data-quitar-hijo")) return;
        cambiarModoTiempo(b.getAttribute("data-hijo"));
      });
    });
    $$("#estanteria-tiempo [data-quitar-hijo]").forEach(function (x) {
      x.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var id = x.getAttribute("data-quitar-hijo");
        estado.tiempoHijos = estado.tiempoHijos.filter(function (h) { return h !== id; });
        if (estado.tiempoModo === id) cambiarModoTiempo(estado.tiempoHijos[0] || "crono");
        else { guardar(); pintarTiempo(); }
        aviso(L("Bloque quitado de Tiempo. El padre y sus datos siguen.", "Block removed from Time. The parent and its data remain.", "已从时间中移除模块。父级和数据仍然保留。"));
      });
    });
    $("#btn-editar-tiempo").addEventListener("click", function () {
      document.body.classList.toggle("edit-tiempo");
      aviso(document.body.classList.contains("edit-tiempo") ? L("Editar Tiempo: quita un bloque con ×.", "Edit Time: remove a block with ×.", "编辑时间：用 × 移除模块。") : L("Edición cerrada.", "Editing closed.", "编辑已关闭。"));
    });
    $("#btn-add-hijo").addEventListener("click", function () {
      var falta = HIJOS.filter(function (h) { return estado.tiempoHijos.indexOf(h[0]) === -1; })[0];
      if (!falta) { aviso(L("Los 4 bloques de Tiempo ya están dentro.", "All 4 Time blocks are already inside.", "4 个时间模块都已在内。")); return; }
      estado.tiempoHijos.push(falta[0]); guardar(); pintarTiempo(); aviso(nombreModo(falta[0]) + L(" agregado a Tiempo.", " added to Time.", " 已添加到时间。"));
    });
    var cfg = $("#tiempo-config");
    if (cfg) cfg.innerHTML = "";
    if (estado.tiempoModo === "temporizador" && !tiempoInt && tempSeg === 0) tempSeg = Math.round(Math.max(0.1, Number(estado.tempMin) || 25) * 60);
    if (estado.tiempoModo === "pomodoro" && !tiempoInt && pomoSeg === 0) pomoSeg = Math.round(duracionPomo() * 60);
    if (cfg && estado.tiempoModo === "temporizador") {
      cfg.innerHTML = '<div class="tiempo-config-fila"><label class="campo">' + esc(L("Minutos", "Minutes", "分钟")) + ' <input class="entrada tiempo-num" id="temp-min" type="number" min="0.1" max="180" step="0.1" value="' +
        (Number(estado.tempMin) || 25) + '"></label><span class="muted">' + esc(L("Cuenta atrás; al llegar a cero registra la sesión.", "Countdown; at zero it logs the session.", "倒计时；归零时记录会话。")) + '</span></div>';
      $("#temp-min").addEventListener("change", function (e) {
        estado.tempMin = Math.max(0.1, Number(e.target.value) || 25);
        if (!tiempoInt) { tempSeg = Math.round(estado.tempMin * 60); tempInicial = tempSeg; pintaReloj(); }
        guardar(); pintarEstadoTiempo();
      });
    } else if (cfg && estado.tiempoModo === "pomodoro") {
      cfg.innerHTML = '<div class="tiempo-config-fila"><label class="campo">' + esc(L("Trabajo", "Work", "工作")) + ' <input class="entrada tiempo-num" id="pomo-trabajo" type="number" min="0.1" max="180" step="0.1" value="' + estado.pomo.trabajo + '"></label>' +
        '<label class="campo">' + esc(L("Corto", "Short", "短")) + ' <input class="entrada tiempo-num" id="pomo-corto" type="number" min="0.1" max="60" step="0.1" value="' + estado.pomo.corto + '"></label>' +
        '<label class="campo">' + esc(L("Largo", "Long", "长")) + ' <input class="entrada tiempo-num" id="pomo-largo" type="number" min="0.1" max="120" step="0.1" value="' + estado.pomo.largo + '"></label>' +
        '<label class="campo">' + esc(L("Cada", "Every", "每")) + ' <input class="entrada tiempo-num" id="pomo-cada" type="number" min="1" max="12" step="1" value="' + estado.pomo.cada + '"></label></div>' +
        '<p class="muted">' + esc(L("Fase actual: ", "Current phase: ", "当前阶段：")) + "<b>" + esc(estado.pomo.fase === "trabajo" ? L("trabajo", "work", "工作") : estado.pomo.fase === "corto" ? L("pausa corta", "short break", "短休息") : L("pausa larga", "long break", "长休息")) + "</b> · " + (estado.pomo.trabajos || 0) + esc(L(" trabajo(s) completados. Al terminar una fase se detiene para que decidas seguir.", " work session(s) completed. At the end of a phase it stops so you decide whether to continue.", " 个工作阶段已完成。阶段结束时会暂停，由你决定是否继续。")) + "</p>";
      ["trabajo", "corto", "largo"].forEach(function (k) {
        $("#pomo-" + k).addEventListener("change", function (e) {
          estado.pomo[k] = Math.max(0.1, Number(e.target.value) || 1);
          if (!tiempoInt) { pomoSeg = Math.round(duracionPomo() * 60); pintaReloj(); }
          guardar(); pintarTiempo();
        });
      });
      $("#pomo-cada").addEventListener("change", function (e) { estado.pomo.cada = Math.max(1, Number(e.target.value) || 4); guardar(); });
    } else if (cfg && estado.tiempoModo === "alarmas") {
      cfg.innerHTML = '<div class="alarma-acciones"><button class="btn btn--chico btn-primario" id="btn-nueva-alarma" type="button">' + esc(L("+ Alarma", "+ Alarm", "+ 闹钟")) + '</button></div>' +
        '<div class="alarma-lista" id="alarma-lista"></div>';
      $("#btn-nueva-alarma").addEventListener("click", function () { abrirAlarma(null); });
      $("#alarma-lista").innerHTML = (estado.alarmas || []).length ? estado.alarmas.map(function (a) {
        return '<div class="alarma-item' + (a.activa ? "" : " off") + '"><b>' + esc(a.hora) + "</b><span>" + esc(a.texto) + "</span>" +
          '<button class="btn btn--chico" type="button" data-alarma-toggle="' + esc(a.id) + '">' + esc(a.activa ? L("Activa", "Active", "启用") : L("Apagada", "Off", "关闭")) + "</button>" +
          '<button class="calif-x" type="button" data-alarma-editar="' + esc(a.id) + '" title="' + esc(L("Editar alarma", "Edit alarm", "编辑闹钟")) + '" aria-label="' + esc(L("Editar alarma", "Edit alarm", "编辑闹钟")) + '">✎</button>' +
          '<button class="calif-x" type="button" data-alarma-borrar="' + esc(a.id) + '" title="' + esc(L("Quitar alarma", "Remove alarm", "移除闹钟")) + '" aria-label="' + esc(L("Quitar alarma", "Remove alarm", "移除闹钟")) + '">×</button></div>';
      }).join("") : '<p class="muted">' + esc(L("Sin alarmas.", "No alarms.", "没有闹钟。")) + '</p>';
      $$("#alarma-lista [data-alarma-editar]").forEach(function (b) {
        b.addEventListener("click", function () {
          abrirAlarma(estado.alarmas.filter(function (x) { return x.id === b.getAttribute("data-alarma-editar"); })[0] || null);
        });
      });
      $$("#alarma-lista [data-alarma-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          var a = estado.alarmas.filter(function (x) { return x.id === b.getAttribute("data-alarma-toggle"); })[0];
          if (!a) return; a.activa = !a.activa; if (a.activa) a.ultima = ""; guardar(); pintarTiempo();
        });
      });
      $$("#alarma-lista [data-alarma-borrar]").forEach(function (b) {
        b.addEventListener("click", function () {
          estado.alarmas = estado.alarmas.filter(function (x) { return x.id !== b.getAttribute("data-alarma-borrar"); });
          guardar(); pintarTiempo(); aviso(L("Alarma quitada.", "Alarm removed.", "闹钟已移除。"));
        });
      });
    } else if (cfg && estado.tiempoModo === "crono") {
      cfg.innerHTML = '<p class="muted">' + esc(L("Cuenta hacia arriba. Al parar, la sesión se guarda con el ramo y la tarea elegidos.", "Counts up. When you stop, the session is saved with the chosen course and task.", "向上计时。停止时会用所选课程和任务保存会话。")) + '</p>';
    }
    var v = $("#tiempo-vinculo");
    if (v) {
      var ops = ['<option value="">' + esc(L("Sin vínculo", "No link", "无关联")) + '</option>'];
      estado.tareas.forEach(function (t) { ops.push('<option value="' + t.id + '">' + esc(t.titulo) + "</option>"); });
      v.innerHTML = ops.join(""); v.value = estado.tiempoVinculo || "";
      v.onchange = function () { estado.tiempoVinculo = v.value; guardar(); actualizarDestinoTiempo(); };
    }
    var r = $("#tiempo-ramo");
    if (r) {
      var actuales = cursosEnCurso();
      if (estado.tiempoRamo && !actuales.some(function (c) { return c.codigo === estado.tiempoRamo; })) estado.tiempoRamo = "";
      var opsR = ['<option value="">' + esc(L("Sin ramo", "No course", "无课程")) + '</option>'];
      actuales.forEach(function (c) { opsR.push('<option value="' + esc(c.codigo) + '">' + esc(c.codigo) + " — " + esc(c.nombre) + "</option>"); });
      r.innerHTML = opsR.join(""); r.value = estado.tiempoRamo || "";
      r.onchange = function () { estado.tiempoRamo = r.value; guardar(); actualizarDestinoTiempo(); };
    }
    var ses = sesionesActuales(estado.sesiones), min = 0;
    ses.forEach(function (x) { min += Number(x.minutos || 0); });
    if ($("#tiempo-sesiones")) $("#tiempo-sesiones").textContent = String(ses.length);
    if ($("#tiempo-horas")) $("#tiempo-horas").textContent = fmtHoras(min);
    pintarMetaTiempo();
    pintarSesionesTiempo(ses);
    var fila = document.querySelector(".tiempo-caja .fila");
    if (fila) fila.hidden = estado.tiempoModo === "alarmas";
    $("#btn-empezar").disabled = estado.tiempoModo === "alarmas" || !!tiempoInt;
    $("#btn-pausar").disabled = !tiempoInt;
    $("#btn-parar").disabled = !tiempoInt;
    pintaReloj(); pintarEstadoTiempo();
  }
  function registrarSesion(minutos, tipo) {
    minutos = Math.max(0.01, Math.round((Number(minutos) || 0) * 100) / 100);
    if (!minutos) return;
    estado.sesiones = estado.sesiones || [];
    var d = new Date();
    var fecha = /^\d{4}-\d{2}-\d{2}$/.test(estado.tiempoDia || "") ? estado.tiempoDia : hoyISO();
    var datos = {
      fecha: fecha, hora: String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"),
      minutos: minutos, vinculo: estado.tiempoVinculo || "", ramo: estado.tiempoRamo || "", tipo: tipo || "crono"
    };
    estado.sesiones.push(window.MimoDominioSesiones ? MimoDominioSesiones.crear(datos) : datos);
    guardar(); pintarTiempo(); refrescarEstudio();
  }
  function pitido() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var ac = new AC(), o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 880; o.type = "sine"; g.gain.value = 0.08;
      o.connect(g); g.connect(ac.destination); o.start();
      setTimeout(function () { o.stop(); ac.close(); }, 700);
    } catch (e) {}
  }
  function segundosReloj() {
    var modo = estado.tiempoModo || "crono";
    if (modo === "crono") return Math.max(0, tiempoSeg);
    if (modo === "temporizador") return Math.max(0, tempInicial - tempSeg);
    if (modo === "pomodoro") return Math.max(0, pomoInicial - pomoSeg);
    return 0;
  }
  /* Lleva el reloj al instante actual. Devuelve true si la cuenta llegó a cero
     (y ya registró la sesión), false si sigue corriendo. */
  function actualizarReloj() {
    if (!tiempoInt) return false;
    var modo = estado.tiempoModo || "crono";
    var total = relojBase + Math.max(0, (Date.now() - relojInicio) / 1000);
    if (modo === "crono") {
      tiempoSeg = total;
      return false;
    }
    if (modo === "temporizador") {
      tempSeg = Math.max(0, tempInicial - total);
      if (tempSeg > 0) return false;
      tempSeg = 0; clearInterval(tiempoInt); tiempoInt = null;
      var hecho = tempInicial;
      tempInicial = 0;
      registrarSesion(hecho / 60, "temporizador");
      aviso(L("Temporizador terminado. Sesión registrada.", "Timer finished. Session logged.", "计时结束。会话已记录。"));
      pitido(); pintarTiempo();
      return true;
    }
    if (modo === "pomodoro") {
      pomoSeg = Math.max(0, pomoInicial - total);
      if (pomoSeg > 0) return false;
      pomoSeg = 0; clearInterval(tiempoInt); tiempoInt = null;
      var trabajo = pomoInicial;
      pomoInicial = 0;
      if (estado.pomo.fase === "trabajo") {
        registrarSesion(trabajo / 60, "pomodoro");
        estado.pomo.trabajos = (estado.pomo.trabajos || 0) + 1;
        estado.pomo.fase = estado.pomo.trabajos % (estado.pomo.cada || 4) === 0 ? "largo" : "corto";
        aviso(L("Pomodoro completado. Descansa: ", "Pomodoro complete. Rest: ", "番茄钟完成。休息：") + (estado.pomo.fase === "corto" ? L("pausa corta", "short break", "短休息") : L("pausa larga", "long break", "长休息")) + ".");
      } else {
        estado.pomo.fase = "trabajo";
        aviso(L("Pausa terminada. Vuelve al trabajo.", "Break over. Back to work.", "休息结束。回到工作。"));
      }
      guardar(); pitido(); pintarTiempo();
      return true;
    }
    return false;
  }
  function tickTiempo() {
    if (actualizarReloj()) return;
    pintaReloj(); pintarEstadoTiempo();
  }
  function empezarTiempo() {
    if (tiempoInt || estado.tiempoModo === "alarmas") return;
    if (estado.tiempoModo === "temporizador" && tempSeg <= 0) {
      tempSeg = Math.round(Math.max(0.1, Number(estado.tempMin) || 25) * 60);
      tempInicial = tempSeg;
    }
    if (estado.tiempoModo === "pomodoro" && pomoSeg <= 0) {
      pomoSeg = Math.round(duracionPomo() * 60);
      pomoInicial = pomoSeg;
    }
    /* Se reanuda desde lo ya medido, sin reemplazar el total de la fase. */
    relojBase = segundosReloj();
    relojInicio = Date.now();
    tiempoInt = setInterval(tickTiempo, 1000);
    $("#btn-empezar").disabled = true; $("#btn-pausar").disabled = false; $("#btn-parar").disabled = false;
    tickTiempo();
    pintarEstadoTiempo();
  }
  function pausarTiempo() {
    if (tiempoInt) {
      var completo = actualizarReloj();
      if (tiempoInt) { clearInterval(tiempoInt); tiempoInt = null; }
      if (completo) return;
      relojBase = segundosReloj();
    }
    $("#btn-empezar").disabled = false; $("#btn-pausar").disabled = true;
    pintaReloj(); pintarEstadoTiempo();
  }
  function pararTiempo() {
    var modo = estado.tiempoModo || "crono";
    if (tiempoInt) {
      actualizarReloj();
      if (tiempoInt) { clearInterval(tiempoInt); tiempoInt = null; }
    }
    var seg = segundosReloj();
    if (seg > 0) {
      if (modo === "crono") registrarSesion(seg / 60, "crono");
      else if (modo === "temporizador") registrarSesion(seg / 60, "temporizador");
      else if (modo === "pomodoro" && estado.pomo.fase === "trabajo") registrarSesion(seg / 60, "pomodoro");
    }
    tiempoSeg = 0; tempSeg = 0; pomoSeg = 0; tempInicial = 0; pomoInicial = 0;
    relojBase = 0; relojInicio = 0;
    $("#btn-empezar").disabled = estado.tiempoModo === "alarmas"; $("#btn-pausar").disabled = true; $("#btn-parar").disabled = true;
    pintaReloj(); pintarEstadoTiempo();
  }
  function reiniciarTiempo() {
    if (tiempoInt) { clearInterval(tiempoInt); tiempoInt = null; }
    tiempoSeg = 0; tempSeg = 0; pomoSeg = 0; tempInicial = 0; pomoInicial = 0;
    relojBase = 0; relojInicio = 0;
    $("#btn-empezar").disabled = estado.tiempoModo === "alarmas"; $("#btn-pausar").disabled = true; $("#btn-parar").disabled = true;
    pintarTiempo();
  }
  /* La alarma se crea y se corrige en la ventana única: la sección solo lleva la
     lista y un botón. Antes el formulario vivía dentro de la tarjeta de Tiempo y
     se repintaba con cada cambio. */
  function abrirAlarma(a) {
    MimoModal.abrir({
      id: "alarma",
      titulo: a ? L("Editar alarma", "Edit alarm", "编辑闹钟") : L("Nueva alarma", "New alarm", "新建闹钟"),
      sub: a ? L("Cambia la hora o para qué es; se aplica al guardar.", "Change the time or what it is for; it applies when you save.", "修改时间或用途，保存后生效。")
             : L("A la hora indicada, Mimo avisa aunque estés en otra sección.", "At that time Mimo warns you even from another section.", "到点后即使在其他分区也会提醒。"),
      campos: [
        { id: "alarma-hora", etiqueta: L("Hora", "Time", "时间"), tipo: "time", valor: a ? a.hora : "" },
        { id: "alarma-texto", etiqueta: L("Para qué es", "What it is for", "用途"), valor: a ? a.texto : "", ph: L("Para qué es", "What it is for", "用途") }
      ],
      guardar: a ? L("Guardar", "Save", "保存") : L("Crear alarma", "Create alarm", "创建闹钟"),
      onGuardar: function () { return guardarAlarmaDesdeVentana(a); }
    });
  }
  function guardarAlarmaDesdeVentana(a) {
    var hora = $("#alarma-hora").value;
    if (!hora) { aviso(L("Elige una hora para la alarma.", "Choose a time for the alarm.", "请选择闹钟时间。")); return false; }
    var texto = $("#alarma-texto").value.trim() || L("Alarma", "Alarm", "闹钟");
    if (a) {
      a.hora = hora; a.texto = texto; a.ultima = "";
      guardar(); pintarTiempo(); aviso(L("Alarma corregida a las ", "Alarm updated to ", "闹钟已改为 ") + hora + ".");
    } else {
      estado.alarmas.push({ id: "a" + Date.now(), hora: hora, texto: texto, activa: true, ultima: "" });
      guardar(); pintarTiempo(); aviso(L("Alarma a las ", "Alarm at ", "闹钟设为 ") + hora + ".");
    }
    return true;
  }

  function cambiarModoTiempo(id) {
    if (estado.tiempoHijos.indexOf(id) === -1) return;
    /* Cambiar de modo con la cuenta corriendo no puede borrar lo medido: se
       registra la sesión como si se hubiera pulsado Parar. */
    if (tiempoInt) pararTiempo();
    estado.tiempoModo = id;
    if (id === "temporizador") { tempSeg = Math.round(Math.max(0.1, Number(estado.tempMin) || 25) * 60); tempInicial = tempSeg; }
    if (id === "pomodoro") { pomoSeg = Math.round(duracionPomo() * 60); pomoInicial = pomoSeg; }
    guardar(); pintarTiempo();
  }
  function comprobarAlarmas() {
    var d = new Date(), hh = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    var hoy = hoyISO();
    (estado.alarmas || []).forEach(function (a) {
      if (!a.activa || a.hora !== hh || a.ultima === hoy) return;
      a.ultima = hoy; guardar(); aviso(L("Alarma: ", "Alarm: ", "闹钟：") + a.texto); pitido();
      try {
        if (estado.prefs.notificaciones !== false && typeof Notification !== "undefined") {
          if (Notification.permission === "granted") {
            new Notification("Mimo · " + L("alarma", "alarm", "闹钟"), { body: a.texto, tag: "mimo-" + a.id });
          } else if (Notification.permission === "default") {
            Notification.requestPermission();
          }
        }
      } catch (e) {}
    });
  }
  function tarjetaPanel(id) {
    var b = BLOQUES[id] || { nombre: nombre(id), desc: "Sección base." };
    return '<div class="panel__bloque"><span>' + esc(nombre(id)) + "</span><small>" +
      (BASE.indexOf(id) !== -1 ? L("base", "base", "基础") : L("instalado", "installed", "已安装")) + "</small></div>";
  }
  function panelTab() { return estado.panel[pantalla] || "contexto"; }
  function notasEnlazadasA(tipo, id) {
    return (estado.notas || []).filter(function (n) {
      var e = n.enlaces && n.enlaces[0];
      return e && e.tipo === tipo && String(e.id) === String(id);
    });
  }
  function bloqueNotasEnlazadas(tipo, id) {
    var ns = notasEnlazadasA(tipo, id);
    if (!ns.length) return "";
    return '<div class="panel__bloque"><span>' + esc(t("panel.notasEnlazadas")) + '</span><small>' + ns.map(function (n) {
      return '<button class="btn btn--chico" type="button" data-abrir-enlace="nota:' + esc(n.id) + '">' + esc(n.titulo || t("panel.sinTitulo")) + "</button>";
    }).join(" ") + "</small></div>";
  }
  function pintarPanelEn(id) {
    var prev = pantalla;
    pantalla = id;
    pintarPanel();
    pantalla = prev;
  }
  function pintarPanel() {
    var tab = panelTab();
    $$(".panel__tab").forEach(function (b) {
      var on = b.getAttribute("data-ptab") === tab;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    var html = "";
    if (tab === "detalle") {
      var tareaP = tareaPorId(estado.tareaSel);
      var n = notaActual();
      var ev = eventoPorId(estado.eventoSel);
      var ramo = ramoPorCodigo(estado.ramoSel);
      if (pantalla === "calificaciones" && ramo) {
        var qc = califDe(ramo.codigo), estC = estadoCalifDe(qc, ramo);
        html = "<h2>" + esc(L("Calificaciones", "Grades", "成绩")) + "</h2><h3>" + esc(ramo.codigo) + " — " + esc(ramo.nombre) + "</h3>" +
          '<div class="panel__bloque"><span>' + esc(L("Presentación", "Presentation", "平时成绩")) + '</span><small>' + fmtNota(presentacionDe(qc)) + "</small></div>" +
          '<div class="panel__bloque"><span>' + esc(L("Final", "Final", "最终")) + '</span><small>' + fmtNota(notaFinalDe(qc)) + "</small></div>" +
          '<div class="panel__bloque"><span>' + esc(L("Estado", "Status", "状态")) + '</span><small>' + esc(estC.texto) + "</small></div>" +
          '<div class="panel__bloque"><span>' + esc(L("Componentes", "Components", "评分项")) + '</span><small>' + qc.componentes.length + " · " + qc.categorias.length + " " + esc(L("categorías", "categories", "分类")) + "</small></div>" +
          '<div class="fila" style="margin-top:10px"><button class="btn btn--chico" type="button" data-abrir-calif="' + esc(ramo.codigo) + '">' + esc(L("Abrir", "Open", "打开")) + '</button></div>';
      } else if (pantalla === "malla" && ramo) {
        var estR = estadoDeRamo(ramo), faltanR = faltantesDe(ramo), reqR = requisitosTexto(ramo);
        html = "<h2>" + esc(L("Ramo", "Course", "课程")) + "</h2><h3>" + iconoRamoHTML(ramo) + esc(ramo.codigo) + " — " + esc(ramo.nombre) + "</h3>" +
          '<div class="panel__bloque"><span>' + esc(L("Estado", "Status", "状态")) + '</span><small>' + esc(etiquetaEstado(estR)) + "</small></div>" +
          '<div class="panel__bloque"><span>' + esc(L("Créditos", "Credits", "学分")) + '</span><small>' + creditosDe(ramo) + "</small></div>" +
          '<div class="panel__bloque"><span>' + esc(L("Nivel", "Level", "层级")) + '</span><small>' + esc(etiquetaNivel(ramo.nivel)) + "</small></div>" +
          (reqR ? '<div class="panel__bloque"><span>' + esc(L("Requiere", "Requires", "需要")) + '</span><small>' + esc(reqR) + "</small></div>" : "") +
          (faltanR.length ? '<h2>' + esc(L("Falta", "Missing", "缺少")) + '</h2><p class="panel__nota">' + esc(faltanR.join(", ")) + "</p>" : "") +
          '<div class="fila" style="margin-top:10px">' +
          (instalado("calificaciones") ? '<button class="btn btn--chico" type="button" data-abrir-calif="' + esc(ramo.codigo) + '">' + esc(L("Calificaciones", "Grades", "成绩")) + '</button>' : "") +
          '<button class="btn btn--chico" type="button" data-editar-ramo="' + esc(ramo.codigo) + '">' + esc(L("Editar", "Edit", "编辑")) + '</button>' +
          '<button class="btn btn--chico" type="button" data-identidad-ramo="' + esc(ramo.codigo) + '">' + esc(t("ident.abrir")) + '</button>' +
          '<button class="btn btn--chico" type="button" data-toggle-ramo="' + esc(ramo.codigo) + '">' + (ramo.cerrado ? L("Reabrir", "Reopen", "重新打开") : L("Cerrar curso", "Close course", "关闭课程")) + "</button>" +
          (pantalla === "malla"
            ? '<button class="btn btn--chico btn-peligro" type="button" data-quitar-ramo-panel="' + esc(ramo.codigo) + '">' + esc(L("Quitar de la malla", "Remove from plan", "从规划中移除")) + '</button>'
            : '<button class="btn btn--chico btn-peligro" type="button" data-borrar-ramo="' + esc(ramo.codigo) + '">' + esc(L("Borrar", "Delete", "删除")) + '</button>') + '</div>';
      } else if (pantalla === "calendario" && ev) {
        var accionesEvento = ev.origen === "calificaciones"
          ? '<p class="panel__nota">' + esc(L("Viene de Calificaciones. Se edita allí.", "It comes from Grades. Edit it there.", "来自成绩。请在成绩中编辑。")) + '</p>' +
            '<div class="fila" style="margin-top:10px"><button class="btn btn--chico" type="button" data-abrir-calif="' + esc(ev.codigo || "") + '">' + esc(L("Abrir Calificaciones", "Open Grades", "打开成绩")) + "</button></div>"
          : '<div class="fila" style="margin-top:10px"><button class="btn btn--chico" type="button" data-editar-evento="' + ev.id + '">' + esc(t("acc.editar")) + '</button>' +
            '<button class="btn btn--chico btn-peligro" type="button" data-borrar-evento="' + ev.id + '">' + esc(t("acc.borrar")) + "</button></div>";
        var tipoEv = tipoEvento(ev.tipo);
        html = "<h2>" + esc(t("panel.evento")) + "</h2><h3>" + esc(ev.titulo) + "</h3>" +
          '<div class="panel__bloque"><span>' + esc(t("panel.fecha")) + '</span><small>' + esc(ev.fecha) + "</small></div>" +
          (ev.hora ? '<div class="panel__bloque"><span>' + esc(t("panel.hora")) + '</span><small>' + esc(ev.hora) + "</small></div>" : "") +
          (tipoEv ? '<div class="panel__bloque"><span>' + esc(t("cal.categoria")) + '</span><small><span class="cal-agenda__tag" style="--tag:' + colorTipoEvento(tipoEv.id) + '">' + esc(tipoEv.nombre) + "</span></small></div>" : "") +
          (ev.contexto ? '<div class="panel__bloque"><span>' + esc(t("panel.contexto")) + '</span><small>' + esc(ev.contexto) + "</small></div>" : "") +
          (ev.nota ? '<h2>' + esc(L("Descripción", "Description", "描述")) + '</h2><div class="panel__nota panel__nota--md">' +
            (window.MimoEditorMD ? MimoEditorMD.renderMarkdown(ev.nota) : esc(ev.nota)) + "</div>" : "") +
          bloqueNotasEnlazadas("evento", ev.id) + accionesEvento;
      } else if (pantalla === "tareas" && tareaP) {
        var p = progreso(tareaP), hijos = hijosDe(tareaP.id), padre = tareaP.padre_id ? tareaPorId(tareaP.padre_id) : null;
        var pt = progresoDeTarea(tareaP.id);
        var tareaRec = esRecurrente(tareaP), pend = tareaRec ? primeraPendienteDe(tareaP) : "";
        var hoyOcurre = tareaRec && MimoRecurrencia.ocurre(tareaP.recurrencia, hoyISO());
        var hechaHoy = tareaRec && !!(tareaP.recurrencia.hechas && tareaP.recurrencia.hechas[hoyISO()]);
        var atrasadaP = !!(tareaRec && pend && pend < hoyISO());
        var sitP = situacionDe(tareaP, tareaRec ? pend : tareaP.fecha, tareaRec ? false : tareaP.hecha);
        var estadoTxt = tareaRec ? L("Se repite", "Repeats", "重复") : t(tareaP.hecha ? "panel.hecha" : "panel.abierta");
        var toggleTxt = tareaRec
          ? (atrasadaP ? L("Completar la atrasada", "Complete overdue", "完成逾期")
            : (hoyOcurre ? (hechaHoy ? L("Reabrir hoy", "Reopen today", "重新打开今天") : L("Completar hoy", "Complete today", "完成今天")) : L("Completar la próxima", "Complete next", "完成下一次")))
          : t(tareaP.hecha ? "panel.reabrir" : "panel.marcarHecha");
        html = "<h2>" + esc(t(tareaP.tipo === "proyecto" ? "panel.proyecto" : "panel.tarea")) + "</h2><h3>" + esc(tareaP.titulo) + "</h3>" +
          '<div class="panel__bloque"><span>' + esc(t("panel.estado")) + '</span><small>' + esc(estadoTxt) + "</small></div>" +
          (!tareaP.hecha && sitP !== "hecha" ? '<div class="panel__bloque"><span>' + esc(L("Situación", "Situation", "情况")) + '</span><small><span class="tarea-situacion tarea-situacion--' + sitP + '">' + esc(etiquetaSituacion(sitP)) + "</span></small></div>" : "") +
          '<div class="panel__bloque"><span>' + esc(tareaRec ? L("Desde", "Since", "开始") : t("panel.fecha")) + '</span><small>' + esc(fechaCorta(tareaP.fecha)) + "</small></div>" +
          (tareaRec ? '<div class="panel__bloque"><span>' + esc(L("Repetición", "Repeat", "重复")) + '</span><small>' + esc(resumenRecurrencia(tareaP.recurrencia)) + "</small></div>" +
            '<div class="panel__bloque"><span>' + esc(L("Próxima", "Next", "下次")) + '</span><small>' + esc(pend ? fechaLarga(pend) : L("sin próxima", "none", "无")) + "</small></div>" +
            '<div class="panel__bloque"><span>' + esc(L("Cumplidas", "Completed", "已完成")) + '</span><small>' + MimoRecurrencia.cumplidas(tareaP.recurrencia) + "</small></div>" : "") +
          '<div class="panel__bloque"><span>' + esc(t("panel.prioridad")) + '</span><small>' + esc(etiquetaPrioridad(tareaP.prioridad)) + "</small></div>" +
          (tareaP.contexto ? '<div class="panel__bloque"><span>' + esc(t("panel.contexto")) + '</span><small>' + esc(tareaP.contexto) + "</small></div>" : "") +
          (padre ? '<div class="panel__bloque"><span>' + esc(t("panel.dentroDe")) + '</span><small>' + esc(padre.titulo) + "</small></div>" : "") +
          (tareaP.tipo === "proyecto" ? '<h2>' + esc(t("panel.progreso")) + '</h2><div class="tarea-progreso" style="width:100%"><i style="width:' + p.pct + '%"></i></div><p class="panel__nota">' + p.pct + " % · " + esc(tf("panel.progresoTareas", { hechas: p.hechas, total: p.total })) + "</p>" +
            '<h2>' + esc(t("panel.subtareas")) + '</h2>' + (hijos.length ? hijos.map(function (h) { return '<div class="panel__bloque"><span>' + esc(h.titulo) + "</span><small>" + esc(t(h.hecha ? "panel.hecha" : "panel.abierta")) + "</small></div>"; }).join("") : '<p class="panel__nota">' + esc(t("panel.sinSubtareas")) + '</p>') : "") +
          (tareaP.nota ? '<h2>' + esc(L("Descripción", "Description", "描述")) + '</h2><div class="panel__nota panel__nota--md">' + (window.MimoEditorMD ? MimoEditorMD.renderMarkdown(tareaP.nota) : esc(tareaP.nota)) + "</div>" : "") +
          (pt ? '<h2>' + esc(L("Progreso", "Progress", "进度")) + '</h2>' +
            '<div class="panel__bloque"><span>' + esc(pt.meta.nombre) + '</span><small>' +
            (pt.proyecto.valor === null ? "—" : Number(pt.proyecto.valor).toLocaleString(localeActual(), { maximumFractionDigits: pt.meta.decimales || 0 })) + " / " +
            Number(pt.meta.objetivo).toLocaleString(localeActual(), { maximumFractionDigits: pt.meta.decimales || 0 }) + (pt.meta.unidad ? " " + esc(pt.meta.unidad) : "") + "</small></div>" +
            '<div class="tarea-progreso" style="width:100%"><i style="width:' + (pt.proyecto.avancePct === null ? 0 : pt.proyecto.avancePct) + '%"></i></div>' +
            '<div class="fila" style="margin-top:6px"><button class="btn btn--chico" type="button" data-progreso-reg="' + esc(pt.meta.id) + '">' + esc(L("Registrar", "Log", "记录")) + '</button></div>' : "") +
          bloqueNotasEnlazadas("tarea", tareaP.id) +
          '<div class="fila" style="margin-top:10px"><button class="btn btn--chico" type="button" data-editar-tarea="' + tareaP.id + '">' + esc(t("acc.editar")) + '</button>' +
          (tareaRec && !pend ? "" : '<button class="btn btn--chico" type="button" data-toggle-tarea="' + tareaP.id + '" data-fecha="' + esc(tareaRec ? pend : "") + '">' + esc(toggleTxt) + "</button>") +
          '<button class="btn btn--chico btn-peligro" type="button" data-borrar-tarea="' + tareaP.id + '">' + esc(t("acc.borrar")) + "</button></div>";

      } else if (pantalla === "notas" && n) {
        html = "<h2>" + esc(L("Detalle de la nota", "Note details", "笔记详情")) + "</h2><h3>" + (n.fijada ? "★ " : "") + esc(!n.titulo || n.titulo === "Sin título" ? L("Sin título", "Untitled", "无标题") : n.titulo) +
          '</h3><p class="panel__nota">' + esc((n.cuerpo || "").slice(0, 240) || L("Vacía", "Empty", "空白")) + "</p>" +
          (n.contexto ? '<div class="panel__bloque"><span>' + esc(L("Contexto", "Context", "情境")) + '</span><small>' + esc(n.contexto) + "</small></div>" : "") +
          (n.etiquetas.length ? '<div class="panel__bloque"><span>' + esc(L("Etiquetas", "Tags", "标签")) + '</span><small>' + esc(n.etiquetas.join(", ")) + "</small></div>" : "") +
          (n.enlaces.length ? '<div class="panel__bloque"><span>' + esc(L("Enlazada a", "Linked to", "链接到")) + '</span><small><button class="btn btn--chico" type="button" data-abrir-enlace="' + esc(n.enlaces[0].tipo) + ':' + esc(n.enlaces[0].id) + '">' + esc(n.enlaces[0].titulo) + "</button></small></div>" : "") +
          '<div class="fila" style="margin-top:10px"><button class="btn btn--chico" type="button" data-abrir-nota="' + n.id + '">' + esc(L("Abrir", "Open", "打开")) + '</button>' +
          '<button class="btn btn--chico btn-peligro" type="button" data-borrar-nota="' + n.id + '">' + esc(L("Borrar", "Delete", "删除")) + '</button></div>';
      } else if (pantalla === "progreso" && window.MimoBloqueProgreso && MimoBloqueProgreso.panel) {
        html = MimoBloqueProgreso.panel() || ('<h2>' + esc(t("panel.detalle")) + '</h2><p class="panel__nota">' + esc(t("panel.detalleVacio")) + '</p>');
      } else {
        html = '<h2>' + esc(t("panel.detalle")) + '</h2><p class="panel__nota">' + esc(t("panel.detalleVacio")) + '</p>';
      }
    } else if (tab === "notas") {
      var nn = notaActual();
      html = '<h2>' + esc(L("Nota abierta", "Open note", "打开的笔记")) + '</h2>' + (nn
        ? "<h3>" + esc(!nn.titulo || nn.titulo === "Sin título" ? L("Sin título", "Untitled", "无标题") : nn.titulo) + '</h3><p class="panel__nota">' + esc((nn.cuerpo || "").slice(0, 240) || L("Vacía", "Empty", "空白")) + "</p>"
        : '<p class="panel__nota">' + esc(L("Sin nota abierta. Crea una en Notas.", "No note open. Create one in Notes.", "没有打开的笔记。请在笔记中创建。")) + '</p>');
    } else if (tab === "bloques") {
      html = '<h2>' + esc(L("Base fija", "Fixed base", "固定基础")) + '</h2>' + ["calendario", "tareas", "notas", "ajustes"].map(tarjetaPanel).join("") +
        '<h2>' + esc(L("Instalados", "Installed", "已安装")) + '</h2>' + (estado.instalados.length ? estado.instalados.map(tarjetaPanel).join("")
          : '<p class="panel__nota">' + esc(L("Ninguno. La app funciona solo con la base.", "None. The app works with the base alone.", "没有。应用仅靠基础模块也能运行。")) + '</p>') +
        '<button class="btn panel__anadir" type="button" data-abrir-modal>' + esc(L("+ Agregar bloque o kit", "+ Add block or kit", "+ 添加模块或套件")) + '</button>';
    } else {
      var cuentas = {
        calendario: [eventosTodos().length + " " + t(eventosTodos().length === 1 ? "cal.evento" : "cal.eventos"), eventosTodos().length ? t("panel.proximoEvento") : t("panel.sinEventos")],
        tareas: [estado.tareas.length + " " + L("tareas", "tasks", "任务"), estado.tareas.filter(function (x) { return !x.hecha; }).length + " " + L("abiertas", "open", "未完成")],
        notas: [estado.notas.length + " " + L("notas", "notes", "笔记"), L("Lista y editor en la misma sección.", "List and editor in the same section.", "列表和编辑器在同一分区。")],
        malla: [(estado.cursos || []).length + " " + L("ramos", "courses", "门课程"), L("Cursos, niveles, prerrequisitos y créditos.", "Courses, levels, prerequisites and credits.", "课程、层级、先修要求和学分。")],
        calificaciones: [(estado.cursos || []).length + " " + L("ramos", "courses", "门课程"), L("Notas por categoría, examen y eximición.", "Grades by category, exam and exemption.", "按分类、考试和免考计算成绩。")],
        estudio: [sesionesActuales(estado.sesiones).length + " " + L("sesiones", "sessions", "会话"), L("Horas por ramo y meta semanal.", "Hours per course and weekly goal.", "按课程小时和每周目标。")],
        progreso: [(function () { var n = estado.progreso && estado.progreso.metas ? estado.progreso.metas.filter(function (m) { return !m.archivada; }).length : 0; return n + " " + (n === 1 ? L("meta", "goal", "目标") : L("metas", "goals", "目标")); })(), L("Metas, registros y gráficos.", "Goals, entries and charts.", "目标、记录和图表。")],
        tiempo: [estado.tiempoHijos.length + " " + L("bloques dentro", "blocks inside", "个模块"), L("Cronómetro, temporizador, pomodoro y alarmas.", "Stopwatch, timer, pomodoro and alarms.", "秒表、计时器、番茄钟和闹钟。")],
        ajustes: [TEMAS.length + " " + L("temas", "themes", "主题"), L("Apariencia, idioma, datos y colaboración.", "Appearance, language, data and collaboration.", "外观、语言、数据和参与。")]
      }[pantalla] || [t("panel.sinContexto"), t("panel.estaSeccion")];
      html = "<h2>" + esc(nombre(pantalla)) + '</h2><p class="panel__nota">' + esc(cuentas[1]) +
        '</p><div class="panel__bloque"><span>' + esc(t("panel.ahora")) + '</span><small>' + esc(cuentas[0]) + "</small></div>";
    }
    $("#panel-cuerpo").innerHTML = html;
    $$("#panel-cuerpo [data-abrir-modal]").forEach(function (b) { b.addEventListener("click", abrirModal); });
    $$("#panel-cuerpo [data-editar-tarea]").forEach(function (b) {
      b.addEventListener("click", function () { abrirFormulario(tareaPorId(b.getAttribute("data-editar-tarea"))); });
    });
    $$("#panel-cuerpo [data-toggle-tarea]").forEach(function (b) {
      b.addEventListener("click", function () { alternarTarea(b.getAttribute("data-toggle-tarea"), b.getAttribute("data-fecha") || ""); });
    });
    $$("#panel-cuerpo [data-borrar-tarea]").forEach(function (b) {
      b.addEventListener("click", function () { borrarTarea(b.getAttribute("data-borrar-tarea")); });
    });
    $$("#panel-cuerpo [data-editar-evento]").forEach(function (b) {
      b.addEventListener("click", function () { abrirEvento(eventoPorId(b.getAttribute("data-editar-evento"))); });
    });
    $$("#panel-cuerpo [data-borrar-evento]").forEach(function (b) {
      b.addEventListener("click", function () { borrarEvento(b.getAttribute("data-borrar-evento")); });
    });
    $$("#panel-cuerpo [data-abrir-nota]").forEach(function (b) {
      b.addEventListener("click", function () { abrirNota(b.getAttribute("data-abrir-nota")); });
    });
    $$("#panel-cuerpo [data-abrir-enlace]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = String(b.getAttribute("data-abrir-enlace")).split(":");
        if (p[0] === "nota") abrirNota(p[1]);
        else if (p[0] === "tarea") abrirTarea(p[1]);
        else if (p[0] === "evento") abrirEventoDetalle(p[1]);
      });
    });
    $$("#panel-cuerpo [data-borrar-nota]").forEach(function (b) {
      b.addEventListener("click", function () { borrarNota(b.getAttribute("data-borrar-nota")); });
    });
    $$("#panel-cuerpo [data-progreso-reg]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-progreso-reg");
        ir("progreso");
        if (window.MimoBloqueProgreso) MimoBloqueProgreso.abrirRegistro(id);
      });
    });
    $$("#panel-cuerpo [data-abrir-calif]").forEach(function (b) {
      b.addEventListener("click", function () {
        califSel = b.getAttribute("data-abrir-calif"); estado.califSel = califSel;
        if (!estado.califs[califSel]) estado.califs[califSel] = califPorDefecto();
        guardar(); ir("calificaciones"); pintarCalificaciones();
        abrirPanel();
      });
    });
    $$("#panel-cuerpo [data-editar-ramo]").forEach(function (b) {
      b.addEventListener("click", function () { abrirFormularioRamo(ramoPorCodigo(b.getAttribute("data-editar-ramo"))); });
    });
    $$("#panel-cuerpo [data-identidad-ramo]").forEach(function (b) {
      b.addEventListener("click", function () { abrirIdentidadCalif(b.getAttribute("data-identidad-ramo")); });
    });
    $$("#panel-cuerpo [data-toggle-ramo]").forEach(function (b) {
      b.addEventListener("click", function () { alternarRamo(b.getAttribute("data-toggle-ramo")); });
    });
    $$("#panel-cuerpo [data-borrar-ramo]").forEach(function (b) {
      b.addEventListener("click", function () { borrarRamo(b.getAttribute("data-borrar-ramo")); });
    });
    $$("#panel-cuerpo [data-quitar-ramo-panel]").forEach(function (b) {
      b.addEventListener("click", function () { eliminarRamoMalla(b.getAttribute("data-quitar-ramo-panel")); });
    });
    var pie = $("#pie-centro");
    if (pie) pie.textContent = nombre(pantalla);
  }

  function nombreFuentePersonalizada(v) {
    return limpiarNombreFuente(v).split(",")[0].replace(/^["']|["']$/g, "").replace(/"/g, "").trim();
  }
  function pintarFuenteEstado(id, nombre) {
    var el = $("#fuente-estado"); if (!el) return;
    if (id === "personalizada") {
      el.textContent = nombre
        ? L("Fuente personalizada: ", "Custom font: ", "自定义字体：") + nombre + L(". Si el equipo no la tiene, se usa la clásica.", ". If the device does not have it, Classic is used.", "。如果设备没有该字体，将使用经典字体。")
        : L("Escribe el nombre de una fuente instalada y pulsa Aplicar.", "Type the name of an installed font and press Apply.", "输入已安装字体的名称，然后按应用。");
    } else if (id === "clasica") {
      el.textContent = L("Pila clásica de Mimo. Es la predeterminada.", "Mimo's classic stack. It is the default.", "Mimo 经典字体栈，默认选项。");
    } else if (id === "sistema") {
      el.textContent = L("Usa la fuente nativa del equipo.", "Uses the device's native font.", "使用设备的原生字体。");
    } else if (id === "mono") {
      el.textContent = L("Variante monoespaciada para código y datos.", "Monospaced variant for code and data.", "用于代码和数据的等宽字体。");
    } else {
      el.textContent = L("Familia activa: ", "Active family: ", "当前字体：") + (NOMBRES_FUENTE[id] || id) +
        L(". Si no está instalada, el sistema usa la de respaldo.", ". If it is not installed, the system uses the fallback.", "。如果未安装，系统将使用后备字体。");
    }
  }
  function aplicarFuente() {
    var p = estado.prefs || {};
    var id = normalizarFuente(p.fuente);
    var valor = FUENTES[id] || FUENTES.clasica;
    var nombre = "";
    if (id === "personalizada") {
      nombre = nombreFuentePersonalizada(p.fuenteNombre);
      valor = nombre ? '"' + nombre + '",var(--fuente-clasica)' : FUENTES.clasica;
    }
    document.documentElement.style.setProperty("--fuente", valor);
    if (document.body) document.body.setAttribute("data-fuente", id);
    var sel = $("#pref-fuente");
    if (sel) sel.value = id;
    var fila = $("#fila-fuente-nombre"), campo = $("#pref-fuente-nombre");
    if (fila) fila.hidden = id !== "personalizada";
    if (campo && document.activeElement !== campo) campo.value = p.fuenteNombre || "";
    pintarFuenteEstado(id, nombre);
    return id;
  }
  function aplicarFuenteEscrita() {
    var campo = $("#pref-fuente-nombre"); if (!campo) return;
    var nombre = limpiarNombreFuente(campo.value);
    if (!nombre) {
      aviso(L("Escribe el nombre de una fuente instalada.", "Type the name of an installed font.", "请输入已安装字体的名称。"));
      campo.focus();
      return;
    }
    clearTimeout(fuenteTimer);
    estado.prefs.fuente = "personalizada";
    estado.prefs.fuenteNombre = nombre;
    guardar(); aplicarFuente();
    aviso(L("Fuente aplicada: ", "Font applied: ", "字体已应用：") + nombre + ".");
  }
  function aplicarPrefs() {
    var p = estado.prefs || {};
    var escala = Number(p.escala) || 100;
    document.documentElement.style.fontSize = escala + "%";
    aplicarFuente();
    // Los huecos no siguen al font-size de la raíz: se escalan aparte, o la letra
    // crece y las cajas se quedan igual (era el defecto de beta.5).
    document.documentElement.style.setProperty("--esc", String(escala / 100));
    document.documentElement.style.setProperty("--ancho-panel", anchoPanelValido(p.panelAncho) + "px");
    document.body.classList.toggle("nav-izq", p.navPos === "izquierda");
    document.body.classList.toggle("nav-plegada", !!p.navPlegada);
    document.body.classList.toggle("nav-oculta", !!p.navOculta);
    pintarPlegado(); pintarSecciones();
    pintarAsaPanel();
    var fi = $("#pref-inicio"), fh = $("#pref-hora");
    if (fi) fi.value = p.inicioSemana || "lunes";
    if (fh) fh.value = p.hora || "24";
    if ($("#pref-nav")) $("#pref-nav").value = p.navPos || "arriba";
    if ($("#pref-idioma")) $("#pref-idioma").value = p.idioma || "es";
    if ($("#pref-escala")) $("#pref-escala").value = String(Number(p.escala) || 100);
    pintarBandera();
    if ($("#pref-notif")) $("#pref-notif").checked = p.notificaciones !== false;
    aplicarApariencia();
    pintarBotonSplit();
  }
  function pintarBandera() {
    var c = $("#idioma-bandera"); if (!c) return;
    var i = idioma();
    if (i === "zh") c.innerHTML = '<span class="idioma-emoji" aria-hidden="true">🇨🇳</span>';
    else if (i === "en") c.innerHTML = '<span class="idioma-emoji" aria-hidden="true">🇬🇧</span>';
    else c.innerHTML = '<img src="img/bandera-sudamerica.webp" alt="">';
  }
  function aplicarIdioma() {
    var i = idioma();
    document.documentElement.lang = i === "zh" ? "zh-CN" : i === "es" ? "es-CL" : "en";
    $$("[data-i18n]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n"));
      if (v) el.textContent = v;
    });
    $$("[data-i18n-placeholder]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n-placeholder"));
      if (v) el.setAttribute("placeholder", v);
    });
    $$("[data-i18n-title]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n-title"));
      if (v) el.setAttribute("title", v);
    });
    $$("[data-i18n-aria]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n-aria"));
      if (v) el.setAttribute("aria-label", v);
    });
    var suf = idioma() === "zh" ? "zh" : idioma() === "en" ? "en" : "es";
    $$("[data-l10n-es]").forEach(function (el) {
      var v = el.getAttribute("data-l10n-" + suf) || el.getAttribute("data-l10n-es");
      if (v != null) el.textContent = v;
    });
    $$("[data-l10n-ph-es]").forEach(function (el) {
      var v = el.getAttribute("data-l10n-ph-" + suf) || el.getAttribute("data-l10n-ph-es");
      if (v != null) el.setAttribute("placeholder", v);
    });
    $$("[data-l10n-aria-es]").forEach(function (el) {
      var v = el.getAttribute("data-l10n-aria-" + suf) || el.getAttribute("data-l10n-aria-es");
      if (v != null) el.setAttribute("aria-label", v);
    });
    $$("[data-l10n-title-es]").forEach(function (el) {
      var v = el.getAttribute("data-l10n-title-" + suf) || el.getAttribute("data-l10n-title-es");
      if (v != null) el.setAttribute("title", v);
    });
    pintarBandera();
    pintarTabs();
  }
  function repintarIdioma() {
    aplicarIdioma();
    pintarTemaIcono();
    pintarTemas();
    pintarPeriodo();
    pintarCalendario();
    pintarTareas();
    pintarNotas();
    pintarMalla();
    pintarCalificaciones();
    pintarEstudio();
    pintarTiempo();
    if (window.MimoBloqueProgreso) MimoBloqueProgreso.pintar();
    pintarPanel();
    pintarSplit();
    pintarAjustes();
    pintarPie();
    if (window.MimoSync && typeof MimoSync.pintar === "function") { try { MimoSync.pintar(); } catch (e) {} }
    if ($("#modal").classList.contains("on")) pintarCatalogo();
    // La ventana de edición toma sus botones del idioma vigente (los campos y el
    // título llegan ya traducidos desde cada editor).
    if (window.MimoModal) {
      MimoModal.configurar({
        guardar: L("Guardar", "Save", "保存"),
        cancelar: L("Cancelar", "Cancel", "取消"),
        cerrar: L("Cerrar", "Close", "关闭"),
        borrar: L("Borrar", "Delete", "删除")
      });
    }
  }
  /* ---- Google: permiso de la cuenta (solo lectura) -------------------------
     El OAuth vive en `js/google/auth.js`; aquí solo se pinta el estado y se
     refleja en `prefs.google`, que es lo único que viaja en el respaldo. Los
     tokens no tocan el estado: se quedan en el llavero o en la sesión. */
  function googlePrefs() {
    if (!estado.prefs) estado.prefs = {};
    if (!estado.prefs.google || typeof estado.prefs.google !== "object") estado.prefs.google = {};
    return estado.prefs.google;
  }
  function sincronizarPrefsGoogle(g) {
    var p = googlePrefs();
    var conectado = !!g.conectado, cuenta = String(g.cuenta || "");
    if (p.conectado === conectado && String(p.cuenta || "") === cuenta) return;
    p.conectado = conectado;
    p.cuenta = cuenta;
    p.modo = "lectura";
    if (conectado) { if (!p.desde) p.desde = g.desde || new Date().toISOString(); }
    else delete p.desde;
    guardar();
  }
  function pintarGoogle() {
    var caja = $("#google-card");
    if (!caja || !window.MimoGoogleAuth) return;
    var g = window.MimoGoogleAuth.estado();
    var texto = $("#google-estado"), conectar = $("#google-conectar"), soltar = $("#google-desconectar");
    if (texto) {
      if (!g.configurado) {
        texto.textContent = L("Falta el identificador de cliente de Google en app/js/clientes.js.",
                              "The Google client id is missing in app/js/clientes.js.",
                              "app/js/clientes.js 中缺少 Google 客户端 ID。");
      } else if (g.conectado) {
        texto.textContent = L("Conectado", "Connected", "已连接") + (g.cuenta ? " · " + g.cuenta : "") +
          ". " + L("Se leen el calendario y las tareas; nada se escribe en Google.",
                   "Calendar and tasks are read; nothing is written to Google.",
                   "仅读取日历和任务，不向 Google 写入任何内容。");
      } else {
        texto.textContent = L("Sin conectar. Mimo leerá tu calendario y tus tareas.",
                              "Not connected. Mimo will read your calendar and tasks.",
                              "未连接。Mimo 将读取你的日历和任务。");
      }
    }
    if (conectar) {
      conectar.hidden = !!g.conectado;
      conectar.disabled = !g.configurado;
    }
    if (soltar) soltar.hidden = !g.conectado;
    sincronizarPrefsGoogle(g);
  }
  async function conectarGoogle() {
    var boton = $("#google-conectar"), pista = $("#google-pista"), manual = $("#google-manual"), url = $("#google-url");
    if (pista) pista.textContent = L("Esperando a Google…", "Waiting for Google…", "正在等待 Google…");
    if (boton) boton.disabled = true;
    try {
      var r = await window.MimoGoogleAuth.conectar();
      if (r && r.manual) {
        if (manual) manual.hidden = false;
        if (r.url && url) { url.href = r.url; url.textContent = L("Abrir la página de Google", "Open the Google page", "打开 Google 页面"); url.hidden = false; }
        if (pista) pista.textContent = L("Autoriza en la pestaña y pega la dirección de vuelta.",
                                         "Authorize in the tab and paste the return address.",
                                         "在标签页中授权，然后粘贴返回地址。");
      } else {
        if (manual) manual.hidden = true;
        if (pista) pista.textContent = "";
        aviso(L("Conectado con Google.", "Connected to Google.", "已连接 Google。"));
      }
    } catch (e) {
      if (pista) pista.textContent = (e && e.message) ? e.message : String(e);
    }
    pintarGoogle();
  }
  async function usarDireccionGoogle() {
    var campo = $("#google-callback"), pista = $("#google-pista");
    if (pista) pista.textContent = L("Comprobando…", "Checking…", "正在检查…");
    try {
      var r = await window.MimoGoogleAuth.completar(campo ? campo.value : "");
      if (campo) campo.value = "";
      if ($("#google-manual")) $("#google-manual").hidden = true;
      if (pista) pista.textContent = "";
      aviso(L("Conectado con Google.", "Connected to Google.", "已连接 Google。") +
            (r && r.cuenta ? " · " + r.cuenta : ""));
    } catch (e) {
      if (pista) pista.textContent = (e && e.message) ? e.message : String(e);
    }
    pintarGoogle();
  }
  async function desconectarGoogle() {
    var ok = window.confirm(L("¿Desconectar Google? Lo ya importado se queda en Mimo.",
                              "Disconnect Google? What was already imported stays in Mimo.",
                              "断开 Google？已导入的内容保留在 Mimo 中。"));
    if (!ok) return;
    await window.MimoGoogleAuth.desconectar();
    pintarGoogle();
    aviso(L("Google desconectado. Lo importado se queda.", "Google disconnected. Imported items stay.", "已断开 Google。导入的内容保留。"));
  }

  function pintarAjustes() {
    var p = estado.prefs || {};
    var b = $("#ajustes-bloques"); if (b) b.textContent = estado.instalados.length + " " + L("bloques instalados.", "blocks installed.", "个模块已安装。");
    var r = $("#ajustes-resumen");
    if (r) r.textContent = estado.tareas.length + " " + L("tareas", "tasks", "任务") + " · " + estado.eventos.length + " " + L("eventos", "events", "事件") + " · " + estado.notas.length + " " + L("notas", "notes", "笔记") + " · " + (estado.cursos || []).length + " " + L("ramos", "courses", "门课程") + " · " + (estado.periodos || []).length + " " + L("periodos", "terms", "学期") + ".";
    var d = $("#ajustes-datos");
    if (d) d.textContent = L("Datos en este equipo: ", "Data on this device: ", "此设备上的数据：") + estado.tareas.length + " " + L("tareas", "tasks", "任务") + ", " + estado.eventos.length + " " + L("eventos", "events", "事件") + ", " + estado.notas.length + " " + L("notas", "notes", "笔记") + ", " + (estado.cursos || []).length + " " + L("ramos", "courses", "门课程") + ". " + L("Nada sale de aquí.", "Nothing leaves this device.", "不会离开此设备。");
    pintarGoogle();
    var pl = $("#ajustes-periodos");
    if ($("#ajustes-idioma")) {
      var nombres = { es: "Español (Latinoamérica)", en: "English", zh: "中文（简体）" };
      var estadoIdioma = {
        es: "Idioma activo: " + (nombres[p.idioma] || nombres.es) + ". Navegación y secciones cambian al instante.",
        en: "Active language: " + (nombres[p.idioma] || nombres.es) + ". Navigation and sections change instantly.",
        zh: "当前语言：" + (nombres[p.idioma] || nombres.es) + "。导航和分区即时切换。"
      };
      $("#ajustes-idioma").textContent = estadoIdioma[p.idioma] || estadoIdioma.es;
    }
    if (pl) {
      pl.innerHTML = (estado.periodos || []).length ? estado.periodos.map(function (x) {
        return '<div class="periodo-item' + (x.id === estado.periodoActivo ? " on" : "") + '" data-periodo-item="' + x.id + '"><span><b>' + esc(x.nombre) + '</b><br><small class="muted">' + x.semanas.length + ' semanas</small></span>' +
          '<span class="fila"><button class="btn btn--chico" type="button" data-periodo-aj="' + x.id + '">' + esc(L("Usar", "Use", "使用")) + '</button>' +
          '<button class="btn btn--chico" type="button" data-editar-periodo="' + x.id + '">' + esc(L("Editar", "Edit", "编辑")) + '</button>' +
          '<button class="btn btn--chico btn-peligro" type="button" data-borrar-periodo="' + x.id + '">' + esc(L("Borrar", "Delete", "删除")) + '</button></span></div>';
      }).join("") : '<p class="muted">' + esc(L("Sin periodos. Crea el primero.", "No terms. Create the first one.", "没有学期。创建第一个。")) + '</p>';
      $$("#ajustes-periodos [data-periodo-aj]").forEach(function (x) {
        x.addEventListener("click", function () { estado.periodoActivo = x.getAttribute("data-periodo-aj"); guardar(); pintarPeriodo(); pintarAjustes(); });
      });
      $$("#ajustes-periodos [data-editar-periodo]").forEach(function (x) {
        x.addEventListener("click", function () { abrirPeriodo(x.getAttribute("data-editar-periodo")); });
      });
      $$("#ajustes-periodos [data-borrar-periodo]").forEach(function (x) {
        x.addEventListener("click", function () { borrarPeriodo(x.getAttribute("data-borrar-periodo")); });
      });
    }
    aplicarPrefs();
  }
  function horaTexto(h) {
    if (!h) return "";
    if ((estado.prefs || {}).hora === "12") {
      var p = h.split(":"); var n = parseInt(p[0], 10); var suf = n >= 12 ? "pm" : "am"; n = n % 12 || 12;
      return n + ":" + p[1] + " " + suf;
    }
    return h;
  }
  function periodoActivoObj() {
    return (estado.periodos || []).filter(function (p) { return p.id === estado.periodoActivo; })[0] || null;
  }
  function pintarPeriodo() {
    var p = periodoActivoObj();
    var b = $("#btn-periodo");
    if (b) b.textContent = p ? p.nombre : t("periodo.sin");
    pintarAjustes();
    var lista = $("#periodos-lista");
    if (lista) {
      lista.innerHTML = (estado.periodos || []).length ? estado.periodos.map(function (x) {
        return '<div class="periodo-item' + (x.id === estado.periodoActivo ? " on" : "") + '" data-periodo-item="' + x.id + '"><span><b>' + esc(x.nombre) + '</b><br><small class="muted">' + esc(x.inicio) + " · " + x.semanas.length + " " + L("semanas", "weeks", "周") + '</small></span>' +
          '<span class="fila"><button class="btn btn--chico" type="button" data-periodo="' + x.id + '">' + esc(L("Usar", "Use", "使用")) + '</button>' +
          '<button class="btn btn--chico" type="button" data-editar-periodo="' + x.id + '">' + esc(L("Editar", "Edit", "编辑")) + '</button>' +
          '<button class="btn btn--chico btn-peligro" type="button" data-borrar-periodo="' + x.id + '">' + esc(L("Borrar", "Delete", "删除")) + '</button></span></div>';
      }).join("") : '<p class="muted">' + esc(L("Todavía no hay periodos.", "No terms yet.", "还没有学期。")) + '</p>';
      $$("#periodos-lista [data-periodo]").forEach(function (x) {
        x.addEventListener("click", function () { estado.periodoActivo = x.getAttribute("data-periodo"); guardar(); pintarPeriodo(); aviso(L("Periodo activo.", "Term set active.", "学期已设为当前。")); });
      });
      $$("#periodos-lista [data-editar-periodo]").forEach(function (x) {
        x.addEventListener("click", function () { abrirPeriodo(x.getAttribute("data-editar-periodo")); });
      });
      $$("#periodos-lista [data-borrar-periodo]").forEach(function (x) {
        x.addEventListener("click", function () { borrarPeriodo(x.getAttribute("data-borrar-periodo")); });
      });
    }
    pintarCalendario();
  }
  function tipoSemanaTexto(t) {
    return t === "receso" ? L("Receso", "Break", "假期") : t === "examenes" ? L("Exámenes", "Exams", "考试") : L("Clases", "Classes", "课程");
  }
  function siguienteTipoSemana(t) {
    return t === "clases" ? "receso" : t === "receso" ? "examenes" : "clases";
  }
  function regenerarMapaPeriodo() {
    var total = Math.max(1, parseInt($("#periodo-semanas").value, 10) || 18);
    var receso = Math.max(0, parseInt($("#periodo-receso").value, 10) || 0);
    var exam = Math.max(0, parseInt($("#periodo-examenes").value, 10) || 0);
    var clases = Math.max(0, total - receso - exam);
    mapaPeriodo = [];
    for (var i = 0; i < total; i++) {
      mapaPeriodo.push({ tipo: i < clases ? "clases" : i < clases + receso ? "receso" : "examenes" });
    }
    pintarMapaPeriodo();
  }
  function pintarMapaPeriodo() {
    var c = $("#periodo-mapa"); if (!c) return;
    if (!mapaPeriodo) regenerarMapaPeriodo();
    var inicio = $("#periodo-inicio").value || hoyISO();
    var base = new Date(inicio + "T12:00:00");
    c.innerHTML = mapaPeriodo.map(function (w, i) {
      var d = new Date(base.getTime()); d.setDate(d.getDate() + i * 7);
      var etiqueta = d.getDate() + "/" + (d.getMonth() + 1);
      return '<button class="semana-chip tipo-' + w.tipo + '" type="button" data-mapa-semana="' + i + '" title="' + esc(L("Clic para cambiar el tipo", "Click to change the type", "点击更改类型")) + '">' +
        "<b>S" + (i + 1) + "</b><span>" + tipoSemanaTexto(w.tipo) + "</span><small>" + etiqueta + "</small></button>";
    }).join("");
    $$("#periodo-mapa [data-mapa-semana]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = parseInt(b.getAttribute("data-mapa-semana"), 10);
        if (!mapaPeriodo[i]) return;
        mapaPeriodo[i].tipo = siguienteTipoSemana(mapaPeriodo[i].tipo);
        actualizarContadoresMapa();
        pintarMapaPeriodo();
      });
    });
  }
  function actualizarContadoresMapa() {
    if (!mapaPeriodo) return;
    var receso = mapaPeriodo.filter(function (w) { return w.tipo === "receso"; }).length;
    var exam = mapaPeriodo.filter(function (w) { return w.tipo === "examenes"; }).length;
    $("#periodo-receso").value = receso;
    $("#periodo-examenes").value = exam;
  }
  function cambiarTipoSemanaCalendario(desde) {
    var p = periodoActivoObj();
    var w = p && (p.semanas || []).filter(function (x) { return x.desde === desde; })[0];
    if (!w) return;
    w.tipo = siguienteTipoSemana(w.tipo || "clases");
    guardar(); pintarPeriodo();
    aviso(L("Semana marcada como ", "Week marked as ", "已标记为 ") + tipoSemanaTexto(w.tipo).toLowerCase() + ".");
  }
  function abrirPeriodo(id) {
    if (typeof id !== "string") id = null;
    formPeriodoId = id;
    var p = id ? (estado.periodos || []).filter(function (x) { return x.id === id; })[0] : null;
    $("#periodo-tit").textContent = p ? L("Editar periodo", "Edit term", "编辑学期") : L("Nuevo periodo", "New term", "新建学期");
    $("#periodo-form button[type=submit]").textContent = p ? L("Guardar periodo", "Save term", "保存学期") : L("Crear periodo", "Create term", "创建学期");
    $("#periodo-nombre").value = p ? p.nombre : "";
    $("#periodo-inicio").value = p ? (p.inicio || hoyISO()) : hoyISO();
    var semanas = p && Array.isArray(p.semanas) ? p.semanas : [];
    var receso = semanas.filter(function (w) { return w.tipo === "receso"; }).length;
    var exam = semanas.filter(function (w) { return w.tipo === "examenes"; }).length;
    $("#periodo-semanas").value = semanas.length || 18;
    $("#periodo-receso").value = p ? receso : 1;
    $("#periodo-examenes").value = p ? exam : 3;
    mapaPeriodo = p ? semanas.map(function (w) { return { tipo: w.tipo || "clases" }; }) : null;
    if (p) pintarMapaPeriodo(); else regenerarMapaPeriodo();
    $("#modal-periodo").classList.add("on");
    pintarPeriodo();
    $("#periodo-nombre").focus();
    $("#periodo-nombre").select();
  }
  function cerrarPeriodo() {
    $("#modal-periodo").classList.remove("on");
    formPeriodoId = null;
    mapaPeriodo = null;
    $("#periodo-tit").textContent = L("Nuevo periodo", "New term", "新建学期");
    $("#periodo-form button[type=submit]").textContent = L("Crear periodo", "Create term", "创建学期");
  }

  /* ---- U6: buscador global ---- */
  var buscarAcciones = [];
  function resultadosBusqueda(q) {
    var low = String(q || "").toLowerCase().trim(), out = [];
    if (!low) return out;
    function tiene() {
      for (var i = 0; i < arguments.length; i++) {
        if (String(arguments[i] || "").toLowerCase().indexOf(low) !== -1) return true;
      }
      return false;
    }
    (estado.tareas || []).forEach(function (t) {
      if (!tiene(t.titulo, t.contexto, t.nota)) return;
      var proxT = proximaPendienteDe(t);
      out.push({ tipo: L("Tarea", "Task", "任务"), titulo: t.titulo, sub: (t.tipo === "proyecto" ? L("Proyecto", "Project", "项目") : L("Tarea", "Task", "任务")) +
        (esRecurrente(t) ? " · ↻ " + etiquetaCortaRecurrencia(t.recurrencia) + (proxT ? " · " + fechaCorta(proxT) : "") : (t.fecha ? " · " + fechaCorta(t.fecha) : "")) + (t.contexto ? " · " + t.contexto : ""),
        run: function () { abrirTarea(t.id); } });
    });
    (estado.notas || []).forEach(function (n) {
      if (!tiene(n.titulo, n.cuerpo, n.contexto, (n.etiquetas || []).join(" "))) return;
      out.push({ tipo: L("Nota", "Note", "笔记"), titulo: n.titulo || L("Sin título", "Untitled", "无标题"), sub: (n.contexto || L("Sin contexto", "No context", "无情境")) + " · " + ((n.cuerpo || "").slice(0, 45) || L("Vacía", "Empty", "空白")),
        run: function () { abrirNota(n.id); } });
    });
    (estado.eventos || []).forEach(function (ev) {
      if (!tiene(ev.titulo, ev.contexto, ev.nota)) return;
      out.push({ tipo: L("Evento", "Event", "事件"), titulo: ev.titulo, sub: ev.fecha + (ev.hora ? " · " + ev.hora : "") + (ev.contexto ? " · " + ev.contexto : ""),
        run: function () { abrirEventoDetalle(ev.id); } });
    });
    (estado.cursos || []).forEach(function (c) {
      if (!tiene(c.codigo, c.nombre)) return;
      out.push({ tipo: L("Ramo", "Course", "课程"), titulo: c.codigo + " — " + c.nombre, sub: creditosDe(c) + " cr · " + etiquetaEstado(estadoDeRamo(c)),
        run: function () {
          estado.ramoSel = c.codigo; estado.panel.malla = "detalle"; guardar();
          ir("malla", true); pintarMalla(); pintarPanel();
        } });
    });
    if (instalado("progreso") && estado.progreso) {
      (estado.progreso.metas || []).forEach(function (m) {
        if (!tiene(m.nombre, m.unidad)) return;
        out.push({ tipo: L("Meta", "Goal", "目标"), titulo: m.nombre,
          sub: (m.periodo === "unica" ? L("meta única", "one-off", "一次性") : m.periodo) + (m.unidad ? " · " + m.unidad : ""),
          run: function () { ir("progreso"); if (window.MimoBloqueProgreso) MimoBloqueProgreso.abrir(m.id); } });
      });
    }
    (estado.periodos || []).forEach(function (p) {
      if (!tiene(p.nombre)) return;
      out.push({ tipo: L("Periodo", "Term", "学期"), titulo: p.nombre, sub: p.semanas.length + " " + L("semanas", "weeks", "周") + " · " + (p.id === estado.periodoActivo ? L("activo", "active", "当前") : L("guardado", "saved", "已保存")),
        run: function () { estado.periodoActivo = p.id; guardar(); pintarPeriodo(); ir("calendario"); aviso(L("Periodo activo: ", "Active term: ", "当前学期：") + p.nombre); } });
    });
    return out.slice(0, 30);
  }
  function pintarBusqueda() {
    var q = $("#buscar-input") ? $("#buscar-input").value.trim() : "";
    var caja = $("#buscar-resultados"); if (!caja) return;
    var res = resultadosBusqueda(q);
    buscarAcciones = res.map(function (r) { return r.run; });
    if (!q) {
      caja.innerHTML = '<div class="buscar-vacio"><b>' + esc(L("Busca una cosa a la vez", "Search one thing at a time", "一次搜索一件事")) + '</b><p>' + esc(L("Tareas, notas, eventos, ramos y periodos. Escribe al menos una letra.", "Tasks, notes, events, courses and terms. Type at least one letter.", "任务、笔记、事件、课程和学期。至少输入一个字母。")) + '</p>' +
        '<div class="buscar-resumen"><span>' + estado.tareas.length + " " + L("tareas", "tasks", "任务") + '</span><span>' + estado.notas.length + " " + L("notas", "notes", "笔记") + '</span><span>' +
        estado.eventos.length + " " + L("eventos", "events", "事件") + '</span><span>' + (estado.cursos || []).length + " " + L("ramos", "courses", "门课程") + '</span></div></div>';
      if ($("#buscar-sub")) $("#buscar-sub").textContent = L("Tareas, notas, eventos, ramos y periodos.", "Tasks, notes, events, courses and terms.", "任务、笔记、事件、课程和学期。");
      return;
    }
    if ($("#buscar-sub")) $("#buscar-sub").textContent = res.length + " " + L("resultados", "results", "条结果") + ' ' + L("para ", "for ", "：") + '"' + q + '".';
    caja.innerHTML = res.length ? res.map(function (r, i) {
      return '<button class="buscar-res" type="button" data-res="' + i + '" data-tipo="' + esc(r.tipo) + '"><span class="buscar-tipo">' + esc(r.tipo) +
        '</span><span class="buscar-txt"><b>' + esc(r.titulo) + "</b><small>" + esc(r.sub) + "</small></span><span class=\"buscar-flecha\">↵</span></button>";
    }).join("") : '<div class="buscar-vacio"><b>' + esc(L("Sin resultados", "No results", "没有结果")) + '</b><p>' + esc(L("Prueba con el código del ramo, el título de la nota o el nombre de la tarea.", "Try the course code, the note title or the task name.", "试试课程代码、笔记标题或任务名称。")) + '</p></div>';
  }
  function abrirBusqueda() {
    var m = $("#modal-buscar"); if (!m) return;
    m.classList.add("on");
    $("#buscar-input").value = "";
    pintarBusqueda();
    setTimeout(function () { $("#buscar-input").focus(); }, 30);
  }
  function cerrarBusqueda() { var m = $("#modal-buscar"); if (m) m.classList.remove("on"); }
  function ejecutarBusqueda(i) {
    var fn = buscarAcciones[i];
    cerrarBusqueda();
    if (fn) fn();
  }

  function abrirModal() {
    $("#modal").classList.add("on");
    pintarCatalogo();
  }
  function cerrarModal() { $("#modal").classList.remove("on"); }
  function cerrarCapaSuperior() {
    if ($("#modal-bloque") && $("#modal-bloque").classList.contains("on")) { cerrarDetalleBloque(); return true; }
    if ($("#modal-historial").classList.contains("on")) { cerrarHistorial(); return true; }
    if ($("#modal-sync-conflict").classList.contains("on")) { $("#sync-conf-cancelar").click(); return true; }
    if ($("#modal-split").classList.contains("on")) { cerrarSplitModal(); return true; }
    if ($("#modal-periodo").classList.contains("on")) { cerrarPeriodo(); return true; }
    if ($("#modal").classList.contains("on")) { cerrarModal(); return true; }
    if (window.MimoModal && MimoModal.estaAbierto()) { MimoModal.cerrar("cancelar"); return true; }
    if (splitOn) { cerrarSplit(); return true; }
    if (document.body.classList.contains("panel-abierto")) { cerrarPanel(); return true; }
    return false;
  }
  function estaKit(id) {
    var b = window.MimoRegistro ? MimoRegistro.obtener(id) : null;
    if (!b || b.tipo !== "pack") return false;
    return b.instala.every(instalado);
  }
  function origenNombre(id) {
    var o = ORIGENES[id];
    return o ? L(o[0], o[1], o[2]) : id;
  }
  function naturalezaDe(id) {
    var n = NATURALEZAS[id];
    return n ? L(n[0], n[1], n[2]) : id;
  }
  function etiquetaDe(id) {
    var t = TAGS[id];
    return t ? L(t[0], t[1], t[2]) : id;
  }
  function textoPlano(s) {
    s = String(s || "").toLowerCase();
    try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    return s;
  }
  function catalogoItems() {
    var out = [];
    var reg = window.MimoRegistro;
    var lista = reg ? reg.visibles() : [];
    lista.forEach(function (b) {
      if (b.tipo === "hijo") return;
      if (b.tipo === "pack" && b.oculto) return;
      var fija = !!b.fija;
      out.push({
        id: b.id, fija: fija, tipo: fija ? "base" : b.tipo, codigo: b.codigo || "",
        origen: b.origen || (b.tipo === "pack" ? "kit" : "nativo"),
        naturaleza: b.naturaleza || "aporte", tags: b.tags || [],
        nombre: nombre(b.id),
        desc: fija ? descripcionBase(b.id) : descripcionBloque(b.id),
        detalle: b.detalle || null, version: b.version || "1.0.0"
      });
    });
    return out;
  }
  function catalogoFiltrado(items) {
    var p = estado.prefs || {};
    var origen = p.catalogoOrigen || "todos";
    var tag = p.catalogoTag || "";
    var q = textoPlano(catalogoBusqueda);
    return items.filter(function (it) {
      if (origen !== "todos" && it.origen !== origen) return false;
      if (tag && it.tags.indexOf(tag) === -1) return false;
      if (q) {
        var texto = [it.id, it.nombre, it.desc, naturalezaDe(it.naturaleza)]
          .concat(it.tags.map(etiquetaDe)).join(" ");
        if (textoPlano(texto).indexOf(q) === -1) return false;
      }
      return true;
    });
  }
  function tarjetaCatalogo(it) {
    var p = estado.prefs || {};
    var esta = it.fija ? true : (it.tipo === "pack" ? estaKit(it.id) : instalado(it.id));
    var esKit = it.tipo === "pack";
    var accion;
    if (it.fija) {
      accion = '<span class="pill">' + esc(L("fija", "fixed", "固定")) + "</span>";
    } else {
      var texto = esKit
        ? (esta ? L("Quitar kit", "Remove kit", "移除套件") : L("Instalar kit", "Install kit", "安装套件"))
        : (esta ? L("Quitar", "Remove", "移除") : L("Instalar", "Install", "安装"));
      var clase = "btn btn--chico " + (esta ? "btn-peligro" : (esKit ? "btn-primario" : ""));
      accion = '<button class="' + clase + '" type="button" data-' + (esta ? "quitar" : "instalar") +
        '="' + it.id + '">' + texto + "</button>";
    }
    var pills = '<span class="pill">' + esc(origenNombre(it.origen)) + "</span>";
    if (it.naturaleza && it.naturaleza !== it.origen) {
      pills += ' <span class="pill">' + esc(naturalezaDe(it.naturaleza)) + "</span>";
    }
    var tags = it.tags.map(function (t) {
      return '<button class="etiqueta" type="button" data-tag="' + esc(t) + '" aria-pressed="' +
        (p.catalogoTag === t) + '">' + esc(etiquetaDe(t)) + "</button>";
    }).join("");
    var pie = '<span>' + esc(it.fija ? L("base fija", "fixed base", "固定基础") : "v1.0") + "</span>" + accion;
    return '<article class="bcard" data-bloque="' + esc(it.id) + '" data-origen="' + esc(it.origen) +
      '" data-naturaleza="' + esc(it.naturaleza) + '" data-abrir-bloque="' + esc(it.id) +
      '" role="button" tabindex="0" aria-label="' + esc(it.nombre) + '">' +
      '<div class="bcard__nom">' + (it.codigo ? '<span class="cod" aria-hidden="true">' + esc(it.codigo) + "</span> " : "") + esc(it.nombre) + " " + pills + "</div>" +
      '<div class="bcard__desc">' + esc(it.desc) + "</div>" +
      '<div class="bcard__tags">' + tags + "</div>" +
      '<div class="bcard__pie">' + pie + "</div></article>";
  }
  function pintarTarjetas(items) {
    var visibles = catalogoFiltrado(items);
    $("#catalogo").innerHTML = visibles.map(tarjetaCatalogo).join("");
    var vacio = $("#catalogo-vacio");
    vacio.hidden = visibles.length !== 0;
    if (!visibles.length) {
      vacio.innerHTML = '<p>' + esc(L("No hay bloques con estos filtros.", "No blocks match these filters.", "没有符合这些筛选的模块。")) +
        '</p><button class="btn" type="button" id="catalogo-limpiar">' + esc(L("Limpiar filtros", "Clear filters", "清除筛选")) + "</button>";
      $("#catalogo-limpiar").addEventListener("click", function () {
        estado.prefs.catalogoOrigen = "todos"; estado.prefs.catalogoTag = ""; catalogoBusqueda = "";
        guardar(); pintarCatalogo();
      });
    } else {
      vacio.innerHTML = "";
    }
    $$("#catalogo [data-instalar]").forEach(function (x) {
      x.addEventListener("click", function () { instalar(x.getAttribute("data-instalar")); });
    });
    $$("#catalogo [data-quitar]").forEach(function (x) {
      x.addEventListener("click", function () { quitar(x.getAttribute("data-quitar")); });
    });
    $$("#catalogo [data-tag]").forEach(function (x) {
      x.addEventListener("click", function (e) {
        e.stopPropagation();
        var t = x.getAttribute("data-tag");
        estado.prefs.catalogoTag = estado.prefs.catalogoTag === t ? "" : t;
        guardar(); pintarCatalogo();
        var foco = $("#catalogo-filtros [data-quitar-tag]") || $("#catalogo-filtros [data-origen]");
        if (foco) foco.focus();
      });
    });
    $$("#catalogo [data-abrir-bloque]").forEach(function (card) {
      function abrir(e) {
        if (e.target.closest("[data-instalar], [data-quitar], [data-tag]")) return;
        abrirDetalleBloque(card.getAttribute("data-abrir-bloque"), card);
      }
      card.addEventListener("click", abrir);
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(e); }
      });
    });
  }
  var focoBloque = null;
  function trio(v) {
    return Array.isArray(v) ? L(v[0] || "", v[1] || v[0] || "", v[2] || v[0] || "") : String(v || "");
  }
  function listaDetalle(v) {
    return "<ul>" + (v || []).map(function (x) {
      return "<li>" + esc(trio(x)) + "</li>";
    }).join("") + "</ul>";
  }
  function abrirDetalleBloque(id, origen) {
    var b = window.MimoRegistro && MimoRegistro.obtener(id);
    if (!b) return;
    focoBloque = origen || null;
    var it = catalogoItems().filter(function (x) { return x.id === id; })[0] || {};
    var d = b.detalle || {};
    $("#modal-bloque-tit").textContent = it.nombre || b.nombre;
    $("#modal-bloque-sub").textContent = origenNombre(b.origen) + " · " + naturalezaDe(b.naturaleza) + " · v" + (b.version || "1.0.0");
    $("#modal-bloque-resumen").textContent = trio(d.resumen || it.desc || "");
    var cuerpo = "";
    if (d.queHace && d.queHace.length) cuerpo += "<h3>" + esc(L("Qué hace", "What it does", "功能")) + "</h3>" + listaDetalle(d.queHace);
    if (d.datos && d.datos.length) cuerpo += "<h3>" + esc(L("Qué datos toca", "What data it touches", "涉及的数据")) + "</h3><p class=\"muted\">" +
      esc(d.datos.map(function (x) { return String(x); }).join(" · ")) + "</p>";
    if (d.notas) cuerpo += "<p class=\"muted\">" + esc(trio(d.notas)) + "</p>";
    var accion = "";
    if (b.fija) accion = '<span class="pill">' + esc(L("base fija", "fixed base", "固定基础")) + "</span>";
    else {
      var esta = b.tipo === "pack" ? estaKit(id) : instalado(id);
      accion = '<button class="btn ' + (esta ? "btn-peligro" : "btn-primario") + '" type="button" data-mb-accion="' +
        (esta ? "quitar" : "instalar") + '" data-mb-id="' + esc(id) + '">' +
        esc(esta ? L("Quitar", "Remove", "移除") : L("Instalar", "Install", "安装")) + "</button>";
    }
    $("#modal-bloque-cuerpo").innerHTML = cuerpo;
    $("#modal-bloque-acciones").innerHTML = accion;
    $$("#modal-bloque-acciones [data-mb-accion]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var accion = btn.getAttribute("data-mb-accion"), bid = btn.getAttribute("data-mb-id");
        cerrarDetalleBloque();
        if (accion === "instalar") instalar(bid); else quitar(bid);
      });
    });
    $("#modal-bloque").classList.add("on");
    var cerrar = $("#modal-bloque-x"); if (cerrar) cerrar.focus();
  }
  function cerrarDetalleBloque() {
    var m = $("#modal-bloque");
    if (m) m.classList.remove("on");
    var f = focoBloque; focoBloque = null;
    if (f && f.focus) f.focus();
  }
  function pintarCatalogo() {
    var items = catalogoItems();
    var p = estado.prefs || (estado.prefs = {});
    var origenes = ["todos"];
    items.forEach(function (it) { if (origenes.indexOf(it.origen) === -1) origenes.push(it.origen); });
    if (origenes.indexOf(p.catalogoOrigen || "todos") === -1) p.catalogoOrigen = "todos";
    if (p.catalogoTag && items.every(function (it) { return it.tags.indexOf(p.catalogoTag) === -1; })) {
      p.catalogoTag = "";
    }
    var activo = p.catalogoTag || "";
    var total = items.length;
    var chips = origenes.map(function (o) {
      var n = o === "todos" ? total : items.filter(function (it) { return it.origen === o; }).length;
      return '<button class="cchip" type="button" data-origen="' + esc(o) + '" aria-pressed="' +
        ((p.catalogoOrigen || "todos") === o) + '">' +
        esc(o === "todos" ? L("Todos", "All", "全部") : origenNombre(o)) + " <b>" + n + "</b></button>";
    }).join("");
    var tagChip = activo
      ? '<button class="cchip cchip--activo" type="button" data-quitar-tag="1" title="' +
        esc(L("Quitar filtro de etiqueta", "Clear tag filter", "清除标签筛选")) + '">' +
        esc(L("Etiqueta: ", "Tag: ", "标签：")) + esc(etiquetaDe(activo)) + " <b>×</b></button>"
      : "";
    var buscar = L("Buscar por nombre o etiqueta…", "Search by name or tag…", "按名称或标签搜索…");
    $("#catalogo-filtros").innerHTML = '<div class="catalogo-filtros">' +
      '<div class="catalogo-filtros__chips" role="toolbar" aria-label="' +
      esc(L("Filtrar bloques por origen", "Filter blocks by origin", "按来源筛选模块")) + '">' + chips + "</div>" +
      tagChip +
      '<label class="catalogo-buscar"><input class="catalogo-buscar__campo" id="catalogo-buscar" type="search" autocomplete="off" placeholder="' +
      esc(buscar) + '" aria-label="' + esc(buscar) + '"></label></div>';
    $("#modal-sub").textContent = estado.instalados.length + " " + L("bloques instalados", "blocks installed", "个模块已安装") +
      " · " + total + " " + L("en el catálogo", "in the catalog", "个在目录中");
    var campo = $("#catalogo-buscar");
    campo.value = catalogoBusqueda;
    campo.addEventListener("input", function () { catalogoBusqueda = campo.value; pintarTarjetas(items); });
    $$("#catalogo-filtros [data-origen]").forEach(function (x) {
      x.addEventListener("click", function () {
        var o = x.getAttribute("data-origen");
        estado.prefs.catalogoOrigen = o;
        guardar(); pintarCatalogo();
        var foco = $('#catalogo-filtros [data-origen="' + o + '"]');
        if (foco) foco.focus();
      });
    });
    var quitar = $("#catalogo-filtros [data-quitar-tag]");
    if (quitar) {
      quitar.addEventListener("click", function () {
        estado.prefs.catalogoTag = "";
        guardar(); pintarCatalogo();
        var foco = $("#catalogo-filtros [data-origen]");
        if (foco) foco.focus();
      });
    }
    pintarTarjetas(items);
  }
  function agregarInstalable(id, nuevos) {
    var b = window.MimoRegistro && MimoRegistro.obtener(id);
    if (!b || b.tipo === "hijo") return;
    (b.requiere || []).forEach(function (r) { agregarInstalable(r, nuevos); });
    if (b.fija) return;
    if (!instalado(id)) {
      estado.instalados.push(id);
      nuevos.push(id);
    }
  }
  function instalar(id) {
    var b = window.MimoRegistro ? MimoRegistro.obtener(id) : null;
    if (!b) return;
    var nuevos = [];
    if (b.tipo === "pack") {
      b.instala.forEach(function (h) { agregarInstalable(h, nuevos); });
      if (nuevos.length) estado.kits[id] = (estado.kits[id] || []).concat(nuevos);
    } else {
      agregarInstalable(id, nuevos);
    }
    nuevos.forEach(montarHost);
    guardar(); pintarTabs(); pintarCatalogo(); pintarPanel();
    if (secciones().indexOf(pantalla) !== -1) pintarSeccion(pantalla);
    if (b.tipo === "seccion" && instalado(id)) ir(id);
    aviso(nuevos.length
      ? nombre(id) + ": " + nuevos.length + " " + L("bloque(s) agregado(s).", "block(s) added.", "个模块已添加。")
      : nombre(id) + " " + L("ya estaba completo.", "was already complete.", "已经完整。"));
  }
  function quitar(id) {
    var m = window.MimoRegistro && MimoRegistro.obtener(id);
    if (!m) return;
    if (m.fija) {
      aviso(L("Ese bloque es base fija y no se quita.", "That block is fixed base and cannot be removed.", "该模块是固定基础，不能移除。"));
      return;
    }
    var fuera = m.tipo === "pack" ? (estado.kits[id] || []).slice() : [id];
    var permiso = MimoRegistro.puedeQuitar(id, estado.instalados);
    if (permiso.dependientes && permiso.dependientes.length) {
      if (!window.confirm(L("Estos bloques dependen de " + nombre(id) + ": " + permiso.dependientes.join(", ") + ". ¿Quitarlos también?", "These blocks depend on " + nombre(id) + ": " + permiso.dependientes.join(", ") + ". Remove them too?", "这些模块依赖 " + nombre(id) + "：" + permiso.dependientes.join(", ") + "。也要移除吗？"))) return;
      permiso.dependientes.forEach(function (d) { fuera.push(d); });
    }
    estado.instalados = estado.instalados.filter(function (x) { return fuera.indexOf(x) === -1; });
    if (m.tipo === "pack") delete estado.kits[id];
    fuera.forEach(function (x) {
      MimoRegistro.desmontar(x);
      delete montajes[x];
      var sec = seccionEl(x);
      if (sec && sec.getAttribute("data-dinamica")) {
        var link = document.querySelector('link[data-bloque-css]');
        sec.parentNode.removeChild(sec);
        if (link && link.getAttribute("data-bloque-css").indexOf("/" + x + ".css") !== -1) link.parentNode.removeChild(link);
      }
    });
    guardar(); pintarTabs(); pintarCatalogo(); pintarPanel();
    if (secciones().indexOf(pantalla) !== -1) pintarSeccion(pantalla);
    if (fuera.indexOf(pantalla) !== -1) ir("calendario");
    aviso(nombre(id) + " " + L("quitado. Tus datos se conservan.", "removed. Your data is preserved.", "已移除。你的数据保留。"));
  }

  function pintarAsaPanel() {
    var asa = $("#panel-asa"); if (!asa) return;
    asa.setAttribute("aria-valuenow", String(anchoPanelValido((estado.prefs || {}).panelAncho)));
  }
  function fijarAnchoPanel(w, persistir) {
    w = anchoPanelValido(w);
    document.documentElement.style.setProperty("--ancho-panel", w + "px");
    if (persistir) {
      estado.prefs.panelAncho = String(w);
      guardar();
    }
    pintarAsaPanel();
    return w;
  }
  function iniciarArrastrePanel(e) {
    if (e.button !== 0 || window.innerWidth <= 1255) return;
    if (document.body.classList.contains("panel-oculto") ||
        document.body.classList.contains("panel-redimensionando")) return;
    var asa = e.currentTarget, panel = $("#panel");
    if (!asa || !panel) return;
    e.preventDefault();
    var x0 = e.clientX, w0 = panel.getBoundingClientRect().width, ultimo = w0, activo = true;
    document.body.classList.add("panel-redimensionando");
    try { asa.setPointerCapture(e.pointerId); } catch (_) {}
    function mover(ev) {
      if (!activo) return;
      ultimo = Math.round(w0 + (x0 - ev.clientX));
      ultimo = Math.min(ANCHO_PANEL_MAX, Math.max(ANCHO_PANEL_MIN, ultimo));
      document.documentElement.style.setProperty("--ancho-panel", ultimo + "px");
      asa.setAttribute("aria-valuenow", String(ultimo));
    }
    function soltar() {
      if (!activo) return;
      activo = false;
      document.body.classList.remove("panel-redimensionando");
      try { asa.releasePointerCapture(e.pointerId); } catch (_) {}
      document.removeEventListener("pointermove", mover);
      document.removeEventListener("pointerup", soltar);
      document.removeEventListener("pointercancel", soltar);
      if (Math.abs(ultimo - w0) >= 1) fijarAnchoPanel(ultimo, true);
      else pintarAsaPanel();
    }
    document.addEventListener("pointermove", mover);
    document.addEventListener("pointerup", soltar);
    document.addEventListener("pointercancel", soltar);
  }
  function teclaAsaPanel(e) {
    var actual = anchoPanelValido((estado.prefs || {}).panelAncho);
    var paso = e.shiftKey ? 40 : 10;
    if (e.key === "ArrowLeft") fijarAnchoPanel(actual + paso, true);
    else if (e.key === "ArrowRight") fijarAnchoPanel(actual - paso, true);
    else if (e.key === "Home" || e.key === "0") fijarAnchoPanel(ANCHO_PANEL_DEFECTO, true);
    else return;
    e.preventDefault();
  }
  function reiniciarAnchoPanel(e) {
    e.preventDefault();
    fijarAnchoPanel(ANCHO_PANEL_DEFECTO, true);
  }

  function abrirPanel() {
    document.body.classList.remove("panel-oculto");
    document.body.classList.add("panel-abierto");
    pintarBotonPanel();
    pintarAsaPanel();
  }
  function cerrarPanel() {
    document.body.classList.remove("panel-abierto");
    if (window.innerWidth > 1255) document.body.classList.add("panel-oculto");
    pintarBotonPanel();
  }
  function alternarPanel() {
    if (window.innerWidth > 1255) {
      if (document.body.classList.contains("panel-oculto")) abrirPanel(); else cerrarPanel();
      return;
    }
    if (document.body.classList.contains("panel-abierto")) cerrarPanel(); else abrirPanel();
  }
  function opcionesSplit() {
    return secciones();
  }
  function seccionEl(id) {
    return document.querySelector('.seccion[data-pantalla="' + id + '"]');
  }
  function devolverSeccionSplit() {
    var esc = $("#split-escena"); if (!esc) return;
    var s = esc.querySelector(".seccion[data-pantalla]");
    if (s) {
      s.hidden = true;
      s.classList.remove("en-split");
      $("#contenido").appendChild(s);
    }
  }
  function moverSeccionSplit(id) {
    var esc = $("#split-escena"); if (!esc) return;
    var ids = opcionesSplit();
    if (!id || ids.indexOf(id) === -1 || id === pantalla) {
      id = ids.filter(function (x) { return x !== pantalla; })[0] || "tareas";
    }
    var actual = esc.querySelector(".seccion[data-pantalla]");
    if (actual && actual.getAttribute("data-pantalla") === id) {
      actual.hidden = false;
      return;
    }
    if (actual) {
      actual.hidden = true;
      actual.classList.remove("en-split");
      $("#contenido").appendChild(actual);
    }
    var s = seccionEl(id); if (!s) return;
    estado.splitSeccion = id;
    s.hidden = false;
    s.classList.add("en-split");
    esc.appendChild(s);
  }
  function pintarBotonSplit() {
    var boton = $("#btn-split");
    if (!boton) return;
    boton.setAttribute("aria-pressed", splitOn ? "true" : "false");
    boton.setAttribute("aria-label", L("Vista dividida", "Split view", "分屏视图"));
  }
  function pintarSplit() {
    pintarBotonSplit();
    var sel = $("#split-seccion");
    if (!sel) return;
    var ids = opcionesSplit();
    sel.innerHTML = ids.map(function (id) { return '<option value="' + id + '">' + esc(nombre(id)) + "</option>"; }).join("");
    if (ids.indexOf(estado.splitSeccion) === -1) estado.splitSeccion = ids.filter(function (x) { return x !== pantalla; })[0] || "tareas";
    if (estado.splitSeccion === pantalla) estado.splitSeccion = ids.filter(function (x) { return x !== pantalla; })[0] || "tareas";
    sel.value = estado.splitSeccion;
    if ($("#split-titulo")) $("#split-titulo").textContent = L("Ventana derecha", "Right window", "右侧窗口");
    if (splitOn) moverSeccionSplit(estado.splitSeccion);
  }
  function abrirSplit() {
    if (window.innerWidth <= 1255) { aviso(L("La vista dividida necesita al menos 1256 px.", "Split view needs at least 1256 px.", "分屏视图至少需要 1256 px。")); return; }
    splitOn = true;
    document.body.classList.add("split");
    $("#contenido-b").hidden = false;
    pintarSplit();
    mostrarPaneles();
  }
  function cerrarSplit() {
    devolverSeccionSplit();
    splitOn = false;
    document.body.classList.remove("split");
    $("#contenido-b").hidden = true;
    pintarSplit();
    mostrarPaneles();
  }
  function alternarSplit() {
    if (splitOn) cerrarSplit(); else abrirSplitModal();
  }
  function abrirSplitModal() {
    if (window.innerWidth <= 1255) { aviso(L("La vista dividida necesita al menos 1256 px.", "Split view needs at least 1256 px.", "分屏视图至少需要 1256 px。")); return; }
    var izq = $("#split-izq"), der = $("#split-der");
    if (!izq || !der) return;
    var opciones = secciones().map(function (id) {
      return '<option value="' + id + '">' + esc(nombre(id)) + "</option>";
    }).join("");
    izq.innerHTML = opciones; der.innerHTML = opciones;
    izq.value = pantalla;
    var derecha = estado.splitSeccion;
    if (!derecha || derecha === pantalla) derecha = secciones().filter(function (id) { return id !== pantalla; })[0] || "tareas";
    der.value = derecha;
    $("#split-aviso").hidden = true;
    $("#modal-split").classList.add("on");
    izq.focus();
  }
  function cerrarSplitModal() {
    $("#modal-split").classList.remove("on");
  }
  function aplicarSplitModal() {
    var izq = $("#split-izq").value, der = $("#split-der").value;
    if (izq === der) {
      $("#split-aviso").hidden = false;
      $("#split-aviso").textContent = L("Elige dos secciones distintas para verlas al mismo tiempo.", "Choose two different sections to see them at the same time.", "选择两个不同的分区以便同时查看。");
      return;
    }
    estado.splitSeccion = der;
    guardar(); cerrarSplitModal();
    ir(izq); abrirSplit();
  }

  function quitarCarga() {
    document.body.classList.remove("cargando");
    var c = $("#carga");
    if (c) {
      c.setAttribute("aria-hidden", "true");
      setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 350);
    }
  }
  function bindMalla() {
    $("#btn-nuevo-ramo").addEventListener("click", function () { abrirFormularioRamo(null); });
    $("#malla-crear").addEventListener("click", function () { abrirFormularioRamo(null); });
    $("#btn-editar-malla").addEventListener("click", toggleEdicionMalla);
    $("#malla-deshacer").addEventListener("click", deshacer);
    $("#malla-rehacer").addEventListener("click", rehacer);
    $("#malla-unir").addEventListener("click", unirSeleccionMalla);
    $("#malla-reset").addEventListener("click", resetMallaOriginal);
    $("#malla-eliminar-todo").addEventListener("click", eliminarMallaCompleta);
    $("#btn-catalogo-malla").addEventListener("click", abrirCatalogoMalla);
    $("#malla-catalogo-vacio").addEventListener("click", abrirCatalogoMalla);
    $("#btn-importar-malla").addEventListener("click", function () { $("#archivo-malla").click(); });
    $("#malla-importar-vacio").addEventListener("click", function () { $("#archivo-malla").click(); });
    $("#btn-exportar-malla").addEventListener("click", exportarMalla);
    $("#btn-editar-carrera").addEventListener("click", abrirCarrera);
    $("#archivo-malla").addEventListener("change", function (e) {
      var f = e.target.files[0]; if (!f) return;
      importarMalla(f); e.target.value = "";
    });
    $("#malla-buscar").addEventListener("input", function (e) { mallaBusqueda = e.target.value; pintarMalla(); });
    $("#malla-filtro").addEventListener("change", function (e) { mallaFiltro = e.target.value; pintarMalla(); });
    $("#malla-rapido").addEventListener("change", function (e) { mallaRapido = e.target.checked; });
    $("#malla-quitar-sel").addEventListener("click", limpiarSeleccionMalla);

  }
  function guardarRamoDesdeVentana() {
    var cod = $("#ramo-codigo").value.trim().toUpperCase();
    var nombre = $("#ramo-nombre").value.trim();
    if (!cod || !nombre) { aviso(L("Código y nombre son obligatorios.", "Code and name are required.", "代码和名称为必填项。")); return false; }
    normalizarCursos();
    var original = formRamoId ? ramoPorCodigo(formRamoId) : null;
    var choque = ramoPorCodigo(cod);
    if (choque && (!original || choque.codigo !== original.codigo)) { aviso(L("Ese código ya existe.", "That code already exists.", "该代码已存在。")); return false; }
    var reqs = $("#ramo-requisitos").value.split(/[,;]+/).map(function (r) {
      return r.trim().toUpperCase();
    }).filter(function (r) { return r && r !== cod; });
    reqs = reqs.filter(function (r, i) { return reqs.indexOf(r) === i; });
    if (original && original.codigo !== cod) {
      var viejo = original.codigo;
      estado.cursos.forEach(function (x) {
        x.requisitos = x.requisitos.map(function (r) { return r === viejo ? cod : r; });
        x.requisitos_o = (x.requisitos_o || []).map(function (g) {
          return g.map(function (r) { return r === viejo ? cod : r; });
        });
      });
      if (estado.ramoSel === viejo) estado.ramoSel = cod;
      if (estado.califSel === viejo) estado.califSel = cod;
      if (estado.califs && estado.califs[viejo]) { estado.califs[cod] = estado.califs[viejo]; delete estado.califs[viejo]; }
      renombrarCursoEnEstado(viejo, cod);
      original.codigo = cod;
    }
    var c = original || { codigo: cod };
    c.nombre = nombre;
    c.creditos = Math.max(0, parseInt($("#ramo-creditos").value, 10) || 0);
    c.nivel = Math.max(1, Math.min(99, parseInt($("#ramo-nivel").value, 10) || 1));
    c.requisitos = reqs;
    c.requisitos_o = c.requisitos_o || [];
    c.color = hexColor($("#ramo-color").value) || "";
    var aprobado = $("#ramo-aprobado").checked;
    var enCurso = $("#ramo-curso").checked && !aprobado;
    var cerrado = aprobado || (!!original && original.cerrado && !original.aprobado && !enCurso);
    c.cerrado = cerrado;
    c.aprobado = cerrado && aprobado;
    c.resultado = cerrado ? (c.aprobado ? "aprobado" : "reprobado") : "";
    c.notaCierre = cerrado ? (original ? original.notaCierre : null) : null;
    c.cerradoEn = cerrado ? (original && original.cerradoEn ? original.cerradoEn : selloLocal()) : "";
    c.enCurso = enCurso;
    if (!original) estado.cursos.push(c);
    notificarCurso(c);
    estado.ramoSel = c.codigo; estado.panel.malla = "detalle";
    guardar(); pintarMalla(); pintarCalificaciones(); pintarPanel(); abrirPanel();
    aviso(original ? L("Ramo guardado.", "Course saved.", "课程已保存。") : L("Ramo creado.", "Course created.", "课程已创建。"));
    return true;
  }

  /* Curso creado desde Calificaciones cuando Malla no está instalada: mismo
     formulario de antes (código y nombre), ahora en la ventana única. */
  function abrirCursoCalif() {
    MimoModal.abrir({
      id: "curso",
      titulo: L("Nuevo curso", "New course", "新建课程"),
      sub: L("Se crea en curso; después puedes calificarlo aquí mismo.", "It is created in progress; you can grade it right here afterwards.", "创建后即为进行中，之后可在这里评分。"),
      campos: [
        { id: "calif-curso-codigo", etiqueta: L("Código", "Code", "代码"), valor: "", ph: L("Código (MA1001)", "Code (MA1001)", "代码（MA1001）") },
        { id: "calif-curso-nombre", etiqueta: L("Nombre", "Name", "名称"), valor: "", ph: L("Nombre del curso", "Course name", "课程名称") }
      ],
      guardar: L("Crear curso", "Create course", "创建课程"),
      onGuardar: guardarCursoCalifDesdeVentana
    });
  }
  function guardarCursoCalifDesdeVentana() {
    var cod = String($("#calif-curso-codigo").value || "").trim().toUpperCase();
    var nombre = String($("#calif-curso-nombre").value || "").trim();
    if (!cod || !nombre) { aviso(L("Código y nombre son obligatorios.", "Code and name are required.", "代码和名称为必填项。")); return false; }
    normalizarCursos();
    if (ramoPorCodigo(cod)) { aviso(L("Ese código ya existe.", "That code already exists.", "该代码已存在。")); return false; }
    var nuevo = window.MimoDominioCursos ? MimoDominioCursos.crear({ codigo: cod, nombre: nombre }) : { codigo: cod, nombre: nombre, creditos: 0, nivel: 1 };
    if (!nuevo) { aviso(L("No se pudo crear el curso.", "Could not create the course.", "无法创建课程。")); return false; }
    nuevo.enCurso = true;
    estado.cursos.push(nuevo);
    califSel = nuevo.codigo; estado.califSel = califSel; estado.ramoSel = califSel;
    estado.panel.calificaciones = "detalle";
    califDe(califSel);
    guardar(); pintarCalificaciones(); pintarPanel();
    aviso(L("Curso creado. Ya puedes cargar sus notas.", "Course created. You can now enter its grades.", "课程已创建。现在可以录入成绩。"));
    return true;
  }

  function abrirCarrera() {
    var c = estado.carrera || {};
    MimoModal.abrir({
      id: "carrera",
      titulo: L("Datos de la carrera", "Degree details", "学位信息"),
      sub: L("Se ven en la cabecera de la Malla.", "They show in the plan header.", "显示在规划顶部。"),
      campos: [
        { id: "carrera-titulo", etiqueta: L("Carrera", "Degree", "学位"), valor: c.titulo || "", ph: L("Nombre de la carrera", "Degree name", "学位名称") },
        { id: "carrera-universidad", etiqueta: L("Universidad", "University", "大学"), valor: c.universidad || "", ph: L("Universidad", "University", "大学") },
        { id: "carrera-pais", etiqueta: L("País", "Country", "国家"), valor: c.pais || "", ph: L("País", "Country", "国家") }
      ],
      guardar: L("Guardar", "Save", "保存"),
      onGuardar: function () {
        estado.carrera = {
          titulo: $("#carrera-titulo").value.trim(),
          universidad: $("#carrera-universidad").value.trim(),
          pais: $("#carrera-pais").value.trim()
        };
        guardar(); pintarMalla();
        aviso(L("Datos de la carrera guardados.", "Degree details saved.", "学位信息已保存。"));
      }
    });
  }

  function bindCalificaciones() {
    $("#btn-calif-malla").addEventListener("click", function () { ir("malla"); });
    $("#calif-crear-ramo").addEventListener("click", function () { ir("malla"); abrirFormularioRamo(null); });
    $("#btn-calif-curso").addEventListener("click", abrirCursoCalif);
    $("#calif-lista").addEventListener("click", function (e) {
      var b = e.target.closest("[data-calif]"); if (!b) return;
      califSel = b.getAttribute("data-calif"); estado.califSel = califSel;
      estado.ramoSel = califSel; estado.panel.calificaciones = "detalle";
      guardar(); pintarCalificaciones(); pintarPanel();
      abrirPanel();
    });
    $("#calif-detalle").addEventListener("change", cambioCalif);
    /* Mismo trato que el reloj de Tiempo: el texto se edita en el sitio, Enter
       confirma y Escape devuelve lo que había. */
    $("#calif-detalle").addEventListener("focusin", function (e) {
      var inp = e.target.closest("[data-nota-final]");
      if (inp) inp.select();
    });
    $("#calif-detalle").addEventListener("keydown", function (e) {
      var inp = e.target.closest("[data-nota-final]"); if (!inp) return;
      if (e.key === "Enter") { e.preventDefault(); inp.blur(); }
      else if (e.key === "Escape") { inp.value = inp.defaultValue; inp.blur(); }
    });
    $("#calif-detalle").addEventListener("click", accionCalif);
    $("#calif-filtro").addEventListener("click", function (e) {
      var b = e.target.closest("[data-calif-filtro]"); if (!b) return;
      califFiltro = b.getAttribute("data-calif-filtro");
      califSel = null; estado.califSel = null;
      pintarCalificaciones(); pintarPanel();
    });
    $("#calif-anadir").addEventListener("click", abrirAgregarCalif);
  }
  /* Registrar una sesión suelta: el mismo formulario de antes (ramo, fecha y
     duración), ahora en la ventana única en vez de en una tarjeta de la sección. */
  function abrirRegistrarSesion() {
    normalizarCursos(); normalizarEstudio();
    var opciones = [{ v: "", t: L("Sin ramo", "No course", "无课程") }];
    cursosEnCurso().forEach(function (c) { opciones.push({ v: c.codigo, t: c.codigo + " — " + c.nombre }); });
    MimoModal.abrir({
      id: "sesion-nueva",
      titulo: L("Registrar estudio", "Log study", "记录学习"),
      sub: L("Una sesión suelta para lo que no pasó por el cronómetro.", "A one-off session for what did not go through the stopwatch.", "用于记录未经过秒表的学习时段。"),
      campos: [
        { id: "est-ramo", etiqueta: L("Ramo", "Course", "课程"), tipo: "select", valor: "", opciones: opciones },
        { id: "est-fecha", etiqueta: L("Fecha", "Date", "日期"), tipo: "date", valor: hoyISO() },
        { id: "est-minutos", etiqueta: L("Duración", "Duration", "时长"), valor: "1:00:00", ph: "2:30:21", inputmode: "decimal", ayuda: L("Acepta 90 (minutos), 1:30 (h:m) o 2:30:21 (h:m:s).", "Accepts 90 (minutes), 1:30 (h:m) or 2:30:21 (h:m:s).", "接受 90（分钟）、1:30（时:分）或 2:30:21（时:分:秒）。") }
      ],
      guardar: L("Registrar", "Log", "记录"),
      onGuardar: function () { return guardarSesionEstudio(); }
    });
  }
  function guardarSesionEstudio() {
    normalizarEstudio();
    var fecha = $("#est-fecha").value || hoyISO();
    var minutos = Math.min(1440, parseDuracion($("#est-minutos").value));
    if (!minutos) { aviso(L("Escribe una duración: 90, 1:30 o 2:30:21.", "Enter a duration: 90, 1:30 or 2:30:21.", "输入时长：90、1:30 或 2:30:21。")); return false; }
    var sesion = { fecha: fecha, hora: "", minutos: minutos, ramo: $("#est-ramo").value || "", vinculo: "", tipo: "manual" };
    estado.sesiones.push(window.MimoDominioSesiones ? MimoDominioSesiones.crear(sesion) : sesion);
    guardar(); pintarEstudio(); pintarTiempo();
    aviso(L("Sesión de ", "Session of ", "会话 ") + fmtDuracion(minutos) + L(" registrada.", " logged.", " 已记录。"));
    return true;
  }

  function bindEstudio() {
    $("#btn-estudio-malla").addEventListener("click", function () { ir("malla"); });
    $("#btn-registrar-sesion").addEventListener("click", abrirRegistrarSesion);
    $("#est-meta").addEventListener("change", function (e) {
      normalizarEstudio(); estado.estudio.metaSemanal = Math.max(0, Number(e.target.value) || 0);
      guardar(); pintarEstudio();
    });
    $("#est-tabla").addEventListener("change", function (e) {
      var el = e.target.closest("[data-est-meta-ramo]"); if (!el) return;
      normalizarEstudio();
      estado.estudio.metasRamo[el.getAttribute("data-est-meta-ramo")] = Math.max(0, Number(el.value) || 0);
      guardar(); pintarEstudio();
    });
    $("#est-sesiones").addEventListener("click", function (e) {
      var be = e.target.closest("[data-editar-estudio]");
      if (be) { abrirSesionModal(be.getAttribute("data-editar-estudio")); return; }
      var b = e.target.closest("[data-borrar-estudio]"); if (!b) return;
      borrarSesion(b.getAttribute("data-borrar-estudio"));
    });
  }
  function bindTiempo() {
    $("#btn-empezar").addEventListener("click", empezarTiempo);
    $("#btn-pausar").addEventListener("click", pausarTiempo);
    $("#btn-parar").addEventListener("click", pararTiempo);
    $("#btn-reiniciar").addEventListener("click", reiniciarTiempo);
  }

  async function init() {
    registrarFuenteCalendario("calificaciones", fuenteCalificaciones);
    registrarFuenteCalendario("tareas", fuenteTareasCalendario);
    // El plegable guarda su estado en el mismo estado de la app: sobrevive a
    // cambiar de sección y a recargar (y viaja en el respaldo como un campo más).
    if (window.MimoPlegable) {
      MimoPlegable.configurar({
        leer: function () { return estado.plegables || {}; },
        guardar: function (m) { estado.plegables = m; guardar(); }
      });
    }
    // Si localStorage desapareció o está corrupto, el espejo nativo es la recuperación.
    if (arranqueLimpio && !RESET && window.MimoAlmacen && MimoAlmacen.esTauri()) {
      try {
        var espejo = await MimoAlmacen.leer();
        if (espejo && espejo.texto) {
          var recuperado = JSON.parse(espejo.texto);
          if (recuperado && typeof recuperado === "object") {
            estado = recuperado;
            arranqueLimpio = false;
            setTimeout(function () { aviso(L("Datos recuperados de la copia nativa.", "Data recovered from the native copy.", "已从本机副本恢复数据。")); }, 600);
          }
        }
      } catch (e) {}
    }
    // La app nativa trae tutorial.json junto al frontend. Solo se carga cuando no hay
    // estado guardado (primer arranque o Restablecer de fábrica). En file:// se omite:
    // los gates abren el HTML directo y no deben depender de fetch.
    if (arranqueLimpio && location.protocol !== "file:" && window.MimoEsquema) {
      try {
        var respuesta = await fetch("tutorial.json", { cache: "no-store" });
        if (respuesta.ok) {
          var documento = await respuesta.json();
          var importado = MimoEsquema.importar(documento, estado);
          if (importado) {
            estado = importado.estado;
            pantalla = "notas";
            try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) {}
          }
        }
      } catch (e) {}
    }
    // Monta el host de cada bloque antes de enlazar eventos. El HTML de un bloque
    // vive en su carpeta y se inyecta aquí; las secciones siguen pintándose al entrar.
    secciones().forEach(montarHost);
    aplicarTema(estado.tema || "clasico");
    aplicarPrefs(); aplicarIdioma(); pintarTabs(); pintarTemaIcono(); pintarPeriodo(); pintarSplit();
    // El panel arranca cerrado siempre: se abre cuando el usuario lo pide o
    // cuando un motor lo llama directamente.
    cerrarPanel();
    if (window.MimoIconosPack) {
      MimoIconosPack.configurar({
        L: L,
        leer: function () { return estado.iconos; },
        guardar: function (datos) { estado.iconos = datos; guardar(); }
      });
    }
    $$("#vista-tareas button").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-vista") === vistaTareas); });
    pintarTemas();
    historial = [JSON.stringify(estado)]; historialPos = 0; pintarHistorial();
    // Montaje perezoso: solo se pinta la sección activa. Las demás se pintan al
    // entrar con `ir()`, no en el arranque.
    ir(pantalla);

    $("#btn-tema").addEventListener("click", function () {
      var otro = temaModo(estado.tema) === "oscuro" ? estado.prefs.temaClaro : estado.prefs.temaOscuro;
      aplicarTema(otro || (temaModo(estado.tema) === "oscuro" ? "clasico" : "deepsea"));
    });
    $("#btn-ajustes").addEventListener("click", function () { ir("ajustes"); });
    $("#btn-historial").addEventListener("click", abrirHistorial);
    $("#hist-x").addEventListener("click", cerrarHistorial);
    $("#modal-historial").addEventListener("click", function (e) {
      if (e.target === $("#modal-historial")) cerrarHistorial();
    });
    $("#hist-deshacer").addEventListener("click", deshacer);
    $("#hist-rehacer").addEventListener("click", rehacer);
    $("#hist-guardar").addEventListener("click", guardarAhora);
    $("#hist-refrescar").addEventListener("click", refrescarVista);
    $("#btn-split").addEventListener("click", alternarSplit);
    $("#btn-panel").addEventListener("click", alternarPanel);
    $("#panel-asa").addEventListener("pointerdown", iniciarArrastrePanel);
    $("#panel-asa").addEventListener("keydown", teclaAsaPanel);
    $("#panel-asa").addEventListener("dblclick", reiniciarAnchoPanel);
    $("#btn-panel-cerrar").addEventListener("click", cerrarPanel);
    $("#velo").addEventListener("click", cerrarPanel);
    $("#btn-cerrar-split").addEventListener("click", cerrarSplit);
    $("#split-x").addEventListener("click", cerrarSplitModal);
    $("#split-cancelar").addEventListener("click", cerrarSplitModal);
    $("#split-abrir").addEventListener("click", aplicarSplitModal);
    $("#modal-split").addEventListener("click", function (e) { if (e.target === $("#modal-split")) cerrarSplitModal(); });
    $("#contenido-b").addEventListener("click", function () { splitNavHasta = Date.now() + 350; }, true);
    $("#contenido-b").addEventListener("change", function () { splitNavHasta = Date.now() + 350; }, true);
    [["#contenido", "izq"], ["#contenido-b", "der"]].forEach(function (par) {
      var zona = $(par[0]); if (!zona) return;
      zona.addEventListener("dragover", function (e) {
        if (!tabArrastrada) return;
        e.preventDefault();
        zona.classList.add("pane-soltar");
      });
      zona.addEventListener("dragleave", function (e) {
        if (!zona.contains(e.relatedTarget)) zona.classList.remove("pane-soltar");
      });
      zona.addEventListener("drop", function (e) {
        e.preventDefault(); zona.classList.remove("pane-soltar");
        if (!tabArrastrada) return;
        if (par[1] === "izq") ir(tabArrastrada);
        else {
          estado.splitSeccion = tabArrastrada; guardar();
          if (!splitOn) abrirSplit(); else pintarSplit();
        }
      });
    });
    $("#btn-add").addEventListener("click", abrirModal);
    $("#btn-plegar").addEventListener("click", function () {
      estado.prefs.navPlegada = !estado.prefs.navPlegada;
      guardar(); aplicarPrefs();
    });
    $("#btn-secciones").addEventListener("click", function () {
      estado.prefs.navOculta = !estado.prefs.navOculta;
      guardar(); aplicarPrefs();
    });
    $("#btn-catalogo-ajustes").addEventListener("click", abrirModal);
    $("#btn-periodo-ajustes").addEventListener("click", abrirPeriodo);
    ["#periodo-semanas", "#periodo-receso", "#periodo-examenes"].forEach(function (sel) {
      var el = $(sel); if (!el) return;
      el.addEventListener("input", function () { mapaPeriodo = null; regenerarMapaPeriodo(); });
    });
    $("#periodo-inicio").addEventListener("change", function () { if (mapaPeriodo) pintarMapaPeriodo(); });
    $("#pref-inicio").addEventListener("change", function (e) { estado.prefs.inicioSemana = e.target.value; guardar(); aplicarPrefs(); pintarCalendario(); });
    $("#pref-hora").addEventListener("change", function (e) { estado.prefs.hora = e.target.value; guardar(); aplicarPrefs(); pintarCalendario(); });
    $("#pref-nav").addEventListener("change", function (e) { estado.prefs.navPos = e.target.value; guardar(); aplicarPrefs(); });
    $("#pref-idioma").addEventListener("change", function (e) { estado.prefs.idioma = e.target.value; guardar(); repintarIdioma(); });
    $("#pref-escala").addEventListener("change", function (e) {
      estado.prefs.escala = e.target.value; guardar(); aplicarPrefs();
    });
    $("#pref-fuente").addEventListener("change", function (e) {
      estado.prefs.fuente = normalizarFuente(e.target.value);
      guardar(); aplicarFuente();
      if (estado.prefs.fuente === "personalizada") {
        var campo = $("#pref-fuente-nombre");
        if (campo) setTimeout(function () { campo.focus(); campo.select(); }, 0);
      }
    });
    $("#pref-fuente-nombre").addEventListener("input", function (e) {
      estado.prefs.fuente = "personalizada";
      estado.prefs.fuenteNombre = limpiarNombreFuente(e.target.value);
      aplicarFuente();
      clearTimeout(fuenteTimer);
      fuenteTimer = setTimeout(function () { fuenteTimer = null; guardar(); }, 350);
    });
    $("#pref-fuente-nombre").addEventListener("change", function (e) {
      clearTimeout(fuenteTimer);
      estado.prefs.fuente = "personalizada";
      estado.prefs.fuenteNombre = limpiarNombreFuente(e.target.value);
      guardar(); aplicarFuente();
    });
    $("#pref-fuente-nombre").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); aplicarFuenteEscrita(); }
    });
    $("#btn-fuente-aplicar").addEventListener("click", aplicarFuenteEscrita);
    $("#pref-tema-claro").addEventListener("change", function (e) {
      estado.prefs.temaClaro = temaValido(e.target.value, "clasico");
      if (temaModo(estado.tema) === "claro") aplicarTema(estado.prefs.temaClaro, true);
      else { guardar(); pintarTemaIcono(); }
    });
    $("#pref-tema-oscuro").addEventListener("change", function (e) {
      estado.prefs.temaOscuro = temaValido(e.target.value, "deepsea");
      if (temaModo(estado.tema) === "oscuro") aplicarTema(estado.prefs.temaOscuro, true);
      else { guardar(); pintarTemaIcono(); }
    });
    $$("#pref-fondo .fondo-op").forEach(function (b) {
      b.addEventListener("click", function () { cambiarFondo(b.getAttribute("data-fondo")); });
    });
    var listaTemas = $("#temas");
    if (listaTemas) {
      listaTemas.addEventListener("wheel", ruedaTemas, { passive: false });
      listaTemas.addEventListener("keydown", teclasTemas);
      listaTemas.addEventListener("scroll", marcarMasTemas);
      // La lista nace oculta (Ajustes está en `hidden`): el observador vuelve a
      // medir cuando la sección se muestra y cuando cambia el tamaño de letra.
      if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(function () { marcarMasTemas(); }).observe(listaTemas);
      }
    }
    if (window.MimoGoogleAuth) {
      window.MimoGoogleAuth.configurar({ alCambiar: function () { pintarGoogle(); } });
      pintarGoogle();
    }
    if ($("#google-conectar")) $("#google-conectar").addEventListener("click", conectarGoogle);
    if ($("#google-desconectar")) $("#google-desconectar").addEventListener("click", desconectarGoogle);
    if ($("#google-usar")) $("#google-usar").addEventListener("click", usarDireccionGoogle);
    if ($("#pref-simple")) $("#pref-simple").addEventListener("change", function (e) { cambiarSimple(e.target.checked); });
    $("#pref-notif").addEventListener("change", function (e) {
      estado.prefs.notificaciones = e.target.checked; guardar();
      if (e.target.checked && typeof Notification !== "undefined" && Notification.permission === "default") {
        try { Notification.requestPermission(); } catch (_) {}
      }
    });
    function descargarJSON(obj, nombre) {
      var texto = JSON.stringify(obj, null, 2);
      var t = window.__TAURI_INTERNALS__ || (window.__TAURI__ && window.__TAURI__.core);
      if (t && t.invoke) {
        return t.invoke("guardar_json", { nombre: nombre, contenido: texto }).catch(function (e) {
          aviso(L("No se pudo guardar: ", "Could not save: ", "无法保存：") + (e && e.message ? e.message : e));
          return null;
        });
      }
      var blob = new Blob([texto], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      return Promise.resolve(true);
    }
    $("#btn-exportar-entorno").addEventListener("click", function () {
      if (!window.MimoEsquema) { aviso("Falta el esquema de datos."); return; }
      descargarJSON(MimoEsquema.exportarEntorno(estado), "mimo-entorno.json").then(function (r) {
        if (r) aviso(L("Entorno exportado. Llévalo junto a la malla.", "Environment exported. Carry it with the degree plan.", "环境已导出。请与课程规划一起携带。"));
      });
    });
    $("#btn-exportar-malla-aj").addEventListener("click", function () {
      if (!window.MimoEsquema) { aviso("Falta el esquema de datos."); return; }
      descargarJSON(MimoEsquema.exportarMalla(estado), "mimo-malla.json").then(function (r) {
        if (r) aviso(L("Malla exportada.", "Degree plan exported.", "课程规划已导出。"));
      });
    });
    $("#btn-exportar-todo").addEventListener("click", function () {
      if (!window.MimoEsquema) { aviso("Falta el esquema de datos."); return; }
      descargarJSON(MimoEsquema.exportarBackup(estado), "mimo-backup.json").then(function (r) {
        if (r) aviso(L("Respaldo completo exportado: entorno y malla.", "Full backup exported: environment and degree plan.", "完整备份已导出：环境和课程规划。"));
      });
    });
    $("#btn-reset-fabrica").addEventListener("click", function () {
      var texto = L("Se borrarán los datos y la configuración de este equipo: notas, tareas, malla, temas y sync. No se puede deshacer. ¿Continuar?",
        "This device's data and settings will be erased: notes, tasks, degree plan, themes and sync. This cannot be undone. Continue?",
        "将清除此设备的数据和设置：笔记、任务、课程规划、主题和同步。无法撤销。继续？");
      if (!window.confirm(texto)) return;
      try {
        Object.keys(localStorage).forEach(function (k) {
          if (k === "mimo.shell.v1" || k.indexOf("mimo.sync.") === 0) localStorage.removeItem(k);
        });
      } catch (e) {}
      location.reload();
    });
    $("#btn-importar").addEventListener("click", function () { $("#archivo-importar").click(); });
    $("#archivo-importar").addEventListener("change", function (e) {
      var f = e.target.files[0]; if (!f) return;
      var lector = new FileReader();
      lector.onload = async function () {
        try {
          var x = JSON.parse(lector.result);
          var r = window.MimoEsquema ? MimoEsquema.importar(x, estado) : null;
          if (!r) { aviso((window.MimoEsquema && MimoEsquema.error && MimoEsquema.error()) || L("Ese archivo no es un respaldo de MIMO.", "That file is not a MIMO backup.", "该文件不是 MIMO 备份。")); return; }
          if (!window.confirm(L("Se reemplazarán los datos actuales por los de " + r.tipo + ". ¿Continuar?", "Current data will be replaced by " + r.tipo + ". Continue?", "当前数据将被 " + r.tipo + " 替换。继续？"))) return;
          if (!(await respaldarAntesDeImportar())) return;
          reemplazarEstado(r.estado);
          var q = r.resumen || {};
          aviso(L("Importados ", "Imported ", "已导入 ") + (q.cursos || 0) + L(" ramos, ", " courses, ", " 门课程、") + (q.tareas || 0) + L(" tareas, ", " tasks, ", " 个任务、") + (q.eventos || 0) + L(" eventos y ", " events and ", " 个事件和 ") + (q.sesiones || 0) + L(" sesiones.", " sessions.", " 个会话。"));
        } catch (err) { aviso(L("No se pudo importar el archivo.", "The file could not be imported.", "无法导入文件。")); }
      };
      lector.readAsText(f); e.target.value = "";
    });
    $("#pie-panel").addEventListener("click", alternarPanel);
    $("#pie-sync").addEventListener("click", abrirEnSync);
    document.addEventListener("mimo:sync", pintarPie);
    setInterval(pintarPie, 30000);
    /* Alarmas muestra la hora real: sin este latido se quedaba congelada al abrir. */
    setInterval(function () {
      if (pantalla === "tiempo" && (estado.tiempoModo || "crono") === "alarmas") pintaReloj();
    }, 1000);
    $("#pie-ayuda").addEventListener("click", function () { aviso(L("Clic derecho en una nota, tarea, evento, periodo o sesión para abrir sus acciones y borrar. También Shift+F10.", "Right-click a note, task, event, term or session to open its actions and delete. Shift+F10 also works.", "右键点击笔记、任务、事件、学期或会话可打开操作并删除。也可按 Shift+F10。")); });
    $("#modal-x").addEventListener("click", cerrarModal);
    $("#modal").addEventListener("click", function (e) { if (e.target === $("#modal")) cerrarModal(); });
    $("#modal-bloque-x").addEventListener("click", cerrarDetalleBloque);
    $("#modal-bloque").addEventListener("click", function (e) { if (e.target === $("#modal-bloque")) cerrarDetalleBloque(); });

    $("#menu-ctx").addEventListener("click", function (e) {
      var b = e.target.closest("[data-accion]");
      if (!b) return;
      e.stopPropagation();
      var fn = menuAcciones[b.getAttribute("data-accion")];
      cerrarMenu();
      if (fn) fn();
    });
    $("#menu-ctx").addEventListener("contextmenu", function (e) { e.preventDefault(); });
    $("#menu-ctx").addEventListener("keydown", function (e) {
      var bs = $$("#menu-ctx button");
      if (!bs.length) return;
      var i = bs.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
      else if (e.key === "Home") { e.preventDefault(); bs[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); bs[bs.length - 1].focus(); }
    });
    document.addEventListener("contextmenu", function (e) {
      if (e.target.closest("input, textarea, select, [contenteditable='true']")) return;
      var ctx = menuDeContexto(e.target);
      if (!ctx) return;
      e.preventDefault();
      abrirMenu(e.clientX, e.clientY, ctx.titulo, ctx.items);
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest("#menu-ctx")) cerrarMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
      if (e.target.closest("input, textarea, select, [contenteditable='true']")) return;
      var el = e.target.closest("[data-nota],[data-evento],[data-tarea],[data-periodo-item],[data-sesion],[data-cal-dia],[data-ctx-zona]");
      if (!el) return;
      e.preventDefault();
      menuPorTeclado(el);
    });
    window.addEventListener("scroll", function () {
      // El clic derecho puede desplazar la sección antes de abrir el menú; no lo
      // cerramos por ese desplazamiento inmediato.
      if (Date.now() - menuAbiertoEn > 150) cerrarMenu();
    }, true);
    window.addEventListener("resize", cerrarMenu);
    $$(".panel__tab").forEach(function (b) {
      b.addEventListener("click", function () {
        estado.panel[pantalla] = b.getAttribute("data-ptab");
        guardar(); pintarPanel();
      });
    });
    $$("#vista-tareas button").forEach(function (b) {
      b.addEventListener("click", function () {
        vistaTareas = b.getAttribute("data-vista");
        estado.vistaTareas = vistaTareas;
        guardar(); pintarTareas();
      });
    });
    $$("#tareas-filtros [data-filtro]").forEach(function (b) {
      b.addEventListener("click", function () {
        filtroTareas = b.getAttribute("data-filtro");
        estado.filtroTareas = filtroTareas;
        guardar(); pintarTareas();
      });
    });
    $("#btn-nueva-tarea").addEventListener("click", function () { abrirFormulario(null); });
    $("#tareas-crear").addEventListener("click", function () { abrirFormulario(null); });
    $("#btn-hoy").addEventListener("click", _calIrHoy);
    if ($("#cal-corte")) $("#cal-corte").addEventListener("click", _calAlternarCorte);
    $("#btn-periodo").addEventListener("click", abrirPeriodo);
    $("#periodo-x").addEventListener("click", cerrarPeriodo);
    $("#periodo-cancelar").addEventListener("click", cerrarPeriodo);
    $("#modal-periodo").addEventListener("click", function (e) { if (e.target === $("#modal-periodo")) cerrarPeriodo(); });
    $("#periodo-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var nombre = $("#periodo-nombre").value.trim(); if (!nombre) return;
      var inicio = $("#periodo-inicio").value || hoyISO();
      var total = Math.max(1, parseInt($("#periodo-semanas").value, 10) || 18);
      if (!mapaPeriodo || mapaPeriodo.length !== total) regenerarMapaPeriodo();
      var semanas = [], base = new Date(inicio + "T12:00:00"), clases = 0, receso = 0, exam = 0;
      for (var i = 0; i < total; i++) {
        var d = new Date(base.getTime()); d.setDate(d.getDate() + i * 7);
        var fin = new Date(d.getTime()); fin.setDate(fin.getDate() + 6);
        var tipo = (mapaPeriodo[i] && mapaPeriodo[i].tipo) || "clases";
        if (tipo === "receso") receso++; else if (tipo === "examenes") exam++; else { tipo = "clases"; clases++; }
        semanas.push({ n: i + 1, desde: isoDeFecha(d), hasta: isoDeFecha(fin), tipo: tipo });
      }
      var existente = formPeriodoId ? (estado.periodos || []).filter(function (x) { return x.id === formPeriodoId; })[0] : null;
      var p = existente || { id: "p" + Date.now(), nombre: nombre, inicio: inicio, semanas: semanas };
      p.nombre = nombre; p.inicio = inicio; p.semanas = semanas;
      if (existente) {
        guardar(); pintarPeriodo(); cerrarPeriodo();
        aviso(L("Periodo guardado: ", "Term saved: ", "学期已保存：") + clases + L(" clases, ", " classes, ", " 节课程、") + receso + L(" receso, ", " break, ", " 周假期、") + exam + L(" exámenes.", " exams.", " 周考试。"));
      } else {
        estado.periodos = estado.periodos || []; estado.periodos.push(p); estado.periodoActivo = p.id;
        guardar(); pintarPeriodo(); cerrarPeriodo(); $("#periodo-nombre").value = "";
        aviso(L("Periodo creado: ", "Term created: ", "学期已创建：") + clases + L(" clases, ", " classes, ", " 节课程、") + receso + L(" receso, ", " break, ", " 周假期、") + exam + L(" exámenes.", " exams.", " 周考试。"));
      }
    });
    $("#split-seccion").addEventListener("change", function (e) {
      if (e.target.value === pantalla) {
        aviso(L("Esa sección ya está en la ventana izquierda.", "That section is already in the left window.", "该分区已在左侧窗口。"));
        e.target.value = estado.splitSeccion;
        return;
      }
      estado.splitSeccion = e.target.value; guardar(); pintarSplit();
    });
    $("#btn-buscar").addEventListener("click", abrirBusqueda);
    $("#buscar-x").addEventListener("click", cerrarBusqueda);
    $("#modal-buscar").addEventListener("click", function (e) { if (e.target === $("#modal-buscar")) cerrarBusqueda(); });
    $("#buscar-input").addEventListener("input", pintarBusqueda);
    $("#buscar-resultados").addEventListener("click", function (e) {
      var b = e.target.closest("[data-res]"); if (!b) return;
      ejecutarBusqueda(parseInt(b.getAttribute("data-res"), 10));
    });
    $("#buscar-input").addEventListener("keydown", function (e) {
      var bs = $$("#buscar-resultados [data-res]");
      if (e.key === "Escape") { e.preventDefault(); cerrarBusqueda(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (!bs.length) return;
        var i = bs.indexOf(document.activeElement);
        if (e.key === "ArrowDown") bs[(i + 1) % bs.length].focus();
        else bs[(i - 1 + bs.length) % bs.length].focus();
      } else if (e.key === "Enter" && bs.length) {
        e.preventDefault(); ejecutarBusqueda(parseInt(bs[0].getAttribute("data-res"), 10));
      }
    });
    $("#btn-nuevo").addEventListener("click", abrirPeriodo);
    $("#btn-nuevo-evento").addEventListener("click", function () { abrirEvento(null); });
    if ($("#btn-nueva-categoria")) $("#btn-nueva-categoria").addEventListener("click", abrirCategoriaEvento);
    $$("#vista-calendario button").forEach(function (b) {
      b.addEventListener("click", function () {
        vistaCalendario = b.getAttribute("data-cal-vista");
        estado.vistaCalendario = vistaCalendario;
        guardar(); pintarCalendario();
      });
    });
    $("#cal-ant").addEventListener("click", function () { _calMover(-1); });
    $("#cal-sig").addEventListener("click", function () { _calMover(1); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "F5") { e.preventDefault(); refrescarVista(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        var k = String(e.key || "").toLowerCase();
        if (k === "z" || k === "y") {
          /* No secuestrar el deshacer nativo mientras se escribe. */
          if (enCampoTexto(e.target)) return;
          e.preventDefault();
          if (k === "y" || e.shiftKey) rehacer(); else deshacer();
          return;
        }
        if (k === "s") { e.preventDefault(); guardarAhora(); return; }
        if (k === "r") { e.preventDefault(); refrescarVista(); return; }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault(); abrirBusqueda();
      }
      if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
        var orden = secciones(), indice = parseInt(e.key, 10) - 1;
        if (orden[indice]) { e.preventDefault(); ir(orden[indice]); }
        return;
      }
      if (e.key === "Escape") {
        if ($("#modal-buscar").classList.contains("on")) { e.preventDefault(); cerrarBusqueda(); return; }
        if (!$("#menu-ctx").hidden) { e.preventDefault(); cerrarMenu(); return; }
        if (cerrarCapaSuperior()) { e.preventDefault(); return; }
        cerrarModal(); cerrarPanel();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 1255) document.body.classList.remove("panel-abierto");
      else document.body.classList.remove("panel-oculto");
      if (window.innerWidth <= 1255 && splitOn) {
        splitOn = false;
        document.body.classList.remove("split");
        $("#contenido-b").hidden = true;
        $("#btn-split").setAttribute("aria-pressed", "false");
      }
      if (pantalla === "malla") setTimeout(dibujarLineasMalla, 60);
    });
    var bacc = $("#banner-almacen-accion");
    if (bacc) bacc.addEventListener("click", function () { var b = $("#btn-exportar-todo"); if (b) b.click(); });
    var bx = $("#banner-almacen-x");
    if (bx) bx.addEventListener("click", cerrarBannerAlmacen);
    var br = $("#banner-almacen-restaurar");
    if (br) br.addEventListener("click", function () {
      if (!copiaNativa || !window.confirm(L("Se reemplazarán los datos actuales por la copia nativa. ¿Continuar?", "Current data will be replaced by the native copy. Continue?", "当前数据将被本机副本替换。继续？"))) return;
      try {
        var nuevo = JSON.parse(copiaNativa.texto);
        reemplazarEstado(nuevo);
        copiaNativa = null;
        cerrarBannerAlmacen();
        aviso(L("Copia nativa restaurada.", "Native copy restored.", "本机副本已恢复。"));
      } catch (e) { aviso(L("La copia nativa no se pudo leer.", "The native copy could not be read.", "无法读取本机副本。")); }
    });
    document.addEventListener("mimo:almacen-error", function (ev) {
      mostrarBannerAlmacen(L("No se pudo guardar la copia nativa: ", "Could not save the native copy: ", "无法保存本机副本：") + ((ev.detail && ev.detail.mensaje) || "") + L(". Exporta un respaldo.", ". Export a backup.", "。请导出备份。"), !!copiaNativa);
    });
    if (window.MimoAlmacen && MimoAlmacen.esTauri() && !RESET) {
      MimoAlmacen.leer().then(function (info) {
        if (!info) return;
        var local = null;
        try { local = localStorage.getItem(CLAVE); } catch (e) {}
        if (!local || arranqueLimpio) {
          copiaNativa = info;
          mostrarBannerAlmacen(L("Hay una copia nativa de tus datos. Puedes restaurarla.", "There is a native copy of your data. You can restore it.", "有你的数据的本机副本。你可以恢复它。"), true);
        }
      }).catch(function () {});
    }
    guardar();
    /* El guardado de arranque no es un cambio del usuario: la señal del pie no
       debe encenderse al abrir. Se toma el estado ya normalizado como línea base. */
    textoGuardado = JSON.stringify(estado);
    ultimoGuardado = 0;
    pintarPie();
    setTimeout(quitarCarga, 30);
  }

  window.MimoI18n = { L: L, idioma: idioma, t: t };

  window.MimoHost = {
    snapshot: function () { return JSON.parse(JSON.stringify(estado)); },
    reemplazar: reemplazarEstado,
    resumen: function () { return resumenEstado(estado); },
    tieneDatos: function () { return estadoTieneDatos(estado); },
    aviso: aviso,
    ir: ir,
    guardar: guardar
  };

  setTimeout(function () {
    if (document.body.classList.contains("cargando")) quitarCarga();
  }, 5000);
  function arrancar() {
    init().catch(function (e) {
      if (window.console && console.error) console.error(e);
      quitarCarga();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar); else arrancar();
})();
