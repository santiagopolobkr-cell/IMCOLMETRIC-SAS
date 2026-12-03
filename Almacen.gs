// ============================================================
// MÓDULO DE ALMACÉN · CS-PR-001 Procedimiento Gestión de Almacenamiento Temporal de Equipos en Servicio
// Archivo independiente del SGC: todo lo de este archivo empieza por "alm" / "ALM_"
// para no cruzarse con Calidad (Code.gs), Compras ni Ventas.
//
// Ciclo (5.1 En el laboratorio):
//   Recepción (OT + orden de servicio o contrato obligatorios, constancia de entrega, verificación física según la magnitud,
//   desviaciones y consulta al cliente, limpieza/desinfección, código interno y etiqueta por color)
//   → Almacenamiento temporal (ubicación) → Salida al área técnica → Retorno a recepción técnica
//   → Despacho con Acta de entrega CS-FO-003 (guía de la transportadora y comunicación al cliente).
// 5.2 En sitio: los equipos se registran con modalidad "En sitio"; si se retiran, siguen el ciclo del laboratorio.
//
// Registros: CS-FO-001 Recepción y salida de equipos en almacenamiento temporal · CS-FO-003 Acta de entrega
//            MT-FO-014 Control interno de equipos bajo calibración · GCV-FO-002 Orden de trabajo (la asigna Ventas)
// ============================================================

// Hoja de cálculo donde se guardan los datos del Almacén (la misma del portal)
const ALM_ID_HOJA = "1_njMVA5z2CEZojysjuIJSZWq_6HaFmY5aEx9JOb2cLQ";
const ALM_CARPETA = "IMCOLMETRIC - Almacén (Soportes)";
const ALM_MAX_MB = 10;

// Magnitudes (hoja "Categorías" del CS-FO-001) con la sigla del código interno (MT-FO-014 / numeral 5.1.1 G)
// y el color del sticker según la magnitud. "grupo" = tabla de verificación del numeral 5.1.1 E.
// Se copian a la hoja ALM_Magnitudes la primera vez; desde allí (o desde Configuración) se pueden ajustar.
const ALM_MAGNITUDES_INICIALES = [
  ["PRESIÓN", "P-", "Azul", "presion"],
  ["MASA", "M-", "Amarillo", "ipfna"],
  ["TEMPERATURA DE CONTACTO", "TC-", "Verde claro", "tc"],
  ["TEMPERATURA Y HUMEDAD RELATIVA", "CC-", "Verde oscuro", "th"],
  ["TEMPERATURA", "TC-", "Verde claro", "tc"],
  ["MONITOR SIGNOS VITALES", "MG-", "Rojo", "biomedico"],
  ["DESFIBRILADOR", "MG-", "Rojo", "biomedico"],
  ["BOMBA DE INFUSIÓN", "MG-", "Rojo", "biomedico"],
  ["VENTILACIÓN", "MG-", "Rojo", "biomedico"],
  ["MÁQUINA DE ANESTESIA", "MG-", "Rojo", "biomedico"],
  ["FLUJO", "MG-", "Rojo", "biomedico"],
  ["LUXÓMETRO", "MG-", "Rojo", "biomedico"],
  ["RADIACIÓN IONIZANTE", "MG-", "Rojo", "biomedico"],
  ["LONGITUD", "MG-", "Rojo", "biomedico"],
  ["INCUBADORA", "MG-", "Rojo", "biomedico"],
  ["CENTRIFUGA", "MG-", "Rojo", "biomedico"],
  ["SEGURIDAD ELÉCTRICA", "MG-", "Rojo", "biomedico"],
  ["RADIACIÓN FOTOCURADO", "MG-", "Rojo", "biomedico"],
  ["RADIÓMETRO", "MG-", "Rojo", "biomedico"],
  ["DOPPLERS", "MG-", "Rojo", "biomedico"],
  ["VALIDACIÓN DE AUTOCLAVE", "MG-", "Rojo", "biomedico"],
  ["CALIFICACIÓN DE NEVERA", "MG-", "Rojo", "biomedico"],
  ["ELECTROBISTURÍ", "MG-", "Rojo", "biomedico"],
  ["OTRAS MAGNITUDES", "MG-", "Rojo", "biomedico"]
];

// Colores del sticker (numeral 5.1.1 G · ii)
const ALM_COLORES = {
  "Rojo": "#dc2626", "Verde claro": "#86efac", "Verde oscuro": "#166534", "Amarillo": "#facc15", "Azul": "#2563eb"
};

// Verificación física según la magnitud (tabla del numeral 5.1.1 E)
const ALM_VERIFICACION = {
  biomedico: { t: "Equipos biomédicos y/u otros", pasos: [
    "Verificación física e inspección de daños externos",
    "Si tiene batería: encendido y revisión de daños en display o leds",
    "Si no tiene batería: conexión a la corriente para garantizar su encendido",
    "Estado de los accesorios y, si es posible, su funcionamiento"] },
  tc: { t: "Temperatura de contacto", pasos: [
    "Pilas en buen estado o con carga", "Display en buenas condiciones",
    "Sonda en buen estado y tomando datos del ambiente", "Respuesta a un cambio de temperatura (si aplica)"] },
  th: { t: "Temperatura y humedad", pasos: [
    "Pilas en buen estado o con carga", "Display en buenas condiciones",
    "Sonda en buen estado y tomando datos del ambiente", "Respuesta a un cambio de temperatura (si aplica)"] },
  ipfna: { t: "IPFNA (Instrumento de pesaje de funcionamiento no automático)", pasos: [
    "Baterías en buen estado y con carga / encendido con cargador", "Display en buen estado y con lectura (digital)",
    "Responde al poner una carga (cambio de peso)", "Análogo: la aguja marca correctamente el cero y el visor está en buen estado"] },
  presion: { t: "Presión", pasos: [
    "Digital: pilas en buen estado o con carga y display en buenas condiciones", "Digital: verificación del encendido",
    "Análogo: la aguja marca correctamente el cero y el visor está en buen estado", "Inspección física del resto del equipo"] }
};

const ALM_ESTADOS_FISICOS = ["BUENO", "CON OBSERVACIONES", "INOPERANTE"];
// Solo calibración (el mantenimiento no se presta). La descripción de la actividad es la magnitud.
const ALM_ACTIVIDADES = { "CALIBRACIÓN": [] };
// Medio por el cual llegan los equipos al laboratorio (5.1.1 A y C) y su soporte
const ALM_MEDIOS = ["Cliente", "Transportadora", "Personal del laboratorio"];
const ALM_SOPORTE_MEDIO = { "Cliente": "Recepción registrada en el sistema", "Transportadora": "Guía de transporte", "Personal del laboratorio": "Sin soporte (lo trae personal de IMCOLMETRIC)" };
const ALM_SITUACIONES = ["En almacén", "En área técnica", "En tercero", "Listo para despacho", "Despachado", "En sitio"];
// Soporte del servicio que acompaña a la OT: orden de servicio y/o contrato del cliente.
// (La orden de compra no aplica: es solo para lo que el laboratorio adquiere, en el módulo de Compras)
const ALM_SOPORTES = ["Orden de trabajo", "Contrato"];

const ALM_HOJAS = {
  rec: { nombre: "ALM_Recepciones", cols: [
    ["id", "ID"], ["fecha", "FECHA RECEPCIÓN"], ["hora", "HORA RECEPCIÓN"], ["modalidad", "MODALIDAD"], ["ot", "ORDEN DE TRABAJO"],
    ["oc", "N° OT / CONTRATO", ["N° ORDEN DE SERVICIO / CONTRATO", "ORDEN DE COMPRA"]], ["soporte", "TIPO SOPORTE", ["TIPO SOPORTE COMERCIAL"]], ["cliente", "CLIENTE"], ["nit", "NIT CLIENTE"], ["idVentas", "SOLICITUD VENTAS"], ["lugar", "LUGAR (EN SITIO)"],
    ["entregaTipo", "MEDIO DE LLEGADA", ["ENTREGADO POR"]], ["entregaNombre", "NOMBRE DEL CLIENTE QUE ENTREGA", ["NOMBRE DE QUIEN ENTREGA"]], ["transportadora", "TRANSPORTADORA"],
    ["recibeLab", "RECIBE EN EL LABORATORIO"], ["colaborador", "COLABORADOR IMCOLMETRIC"], ["constanciaTipo", "CONSTANCIA DE ENTREGA"],
    ["constanciaNum", "N° CONSTANCIA / GUÍA"], ["constanciaArchivo", "ARCHIVO CONSTANCIA"], ["condAmbientales", "CONDICIONES AMBIENTALES"],
    ["observaciones", "OBSERVACIONES"], ["registradoPor", "REGISTRADO POR"], ["fRegistro", "FECHA REGISTRO"]] },
  eq: { nombre: "ALM_Equipos", cols: [
    ["item", "ITEM"], ["recepcion", "ID RECEPCIÓN"], ["cliente", "CLIENTE"], ["nit", "NIT CLIENTE"], ["equipo", "EQUIPO"],
    ["marca", "MARCA"], ["modelo", "MODELO"], ["serie", "NÚMERO DE SERIE"], ["inventario", "CÓDIGO DE INVENTARIO"],
    ["identificacion", "IDENTIFICACIÓN IMC"], ["ot", "ORDEN DE TRABAJO"], ["oc", "N° OT / CONTRATO", ["N° ORDEN DE SERVICIO / CONTRATO", "ORDEN DE COMPRA"]], ["soporte", "TIPO SOPORTE", ["TIPO SOPORTE COMERCIAL"]], ["fechaRecepcion", "FECHA RECEPCIÓN"],
    ["horaRecepcion", "HORA RECEPCIÓN"], ["modalidad", "MODALIDAD"], ["magnitud", "MAGNITUD"], ["codigoInterno", "CÓDIGO INTERNO"],
    ["color", "COLOR ETIQUETA"], ["actividad", "ACTIVIDAD EN EL LABORATORIO"], ["descripcionActividad", "DESCRIPCIÓN ACTIVIDAD"],
    ["estadoFisico", "ESTADO FÍSICO / FUNCIONAMIENTO"], ["verificacion", "VERIFICACIÓN"], ["accesorios", "ACCESORIOS"],
    ["desviaciones", "DESVIACIONES / OBSERVACIONES DE RECEPCIÓN"], ["consultaCliente", "CONSULTA AL CLIENTE"],
    ["instruccionCliente", "INSTRUCCIÓN DEL CLIENTE"], ["aceptaDesviacion", "CLIENTE ACEPTA DESVIACIÓN"], ["limpieza", "LIMPIEZA / DESINFECCIÓN"],
    ["fotos", "FOTOS / EVIDENCIA"], ["ubicacion", "UBICACIÓN DE ALMACENAMIENTO"], ["situacion", "SITUACIÓN"],
    ["fechaActividad", "FECHA ACTIVIDAD"], ["responsable", "RESPONSABLE"], ["fechaDevolucion", "FECHA DEVOLUCIÓN ALMACENAMIENTO"],
    // MT-FO-014: hora de ingreso y de salida del laboratorio (el N° de certificado se asigna por equipo al ingresar)
    ["horaActividad", "HORA INGRESO LABORATORIO"], ["horaDevolucion", "HORA SALIDA LABORATORIO"],
    ["etiquetasRetiradas", "ETIQUETAS INTERNAS RETIRADAS"], ["accesoriosCompletos", "ACCESORIOS COMPLETOS"], ["estadoRetorno", "ESTADO AL RETORNO"],
    ["certificado", "N° CERTIFICADO"], ["fechaSalida", "FECHA ENTREGA / SALIDA"], ["horaSalida", "HORA"], ["quienRecoge", "QUIEN RECOGE"],
    ["guiaActa", "NÚMERO DE GUÍA O ACTA DE ENTREGA"], ["acta", "ID ACTA"], ["observaciones", "OBSERVACIONES"],
    ["actualizadoPor", "ACTUALIZADO POR"], ["fActualizacion", "FECHA ACTUALIZACIÓN"],
    // Servicio tercerizado en el laboratorio del proveedor (GCV-PR-001 5.8.1): orden de compra, envío y retorno
    ["ocTercero", "OC TERCERO"], ["proveedorTercero", "PROVEEDOR TERCERO"], ["fechaEnvioTercero", "FECHA ENVÍO AL TERCERO"],
    ["guiaTercero", "GUÍA / MEDIO ENVÍO AL TERCERO"], ["fechaRetornoTercero", "FECHA RETORNO DEL TERCERO"], ["certificadoTercero", "CERTIFICADO DEL PROVEEDOR"]] },
  acta: { nombre: "ALM_ActasEntrega", cols: [
    ["id", "N° ACTA"], ["fecha", "FECHA"], ["cliente", "CLIENTE"], ["nit", "NIT"], ["items", "ELEMENTOS"], ["observaciones", "OBSERVACIONES"],
    ["medio", "MEDIO DE ENTREGA"], ["transportadora", "TRANSPORTADORA"], ["guia", "N° GUÍA"], ["guiaArchivo", "ARCHIVO GUÍA"],
    ["quienRecoge", "QUIEN RECOGE"], ["hora", "HORA"], ["entregaNombre", "ENTREGA NOMBRE"], ["entregaCedula", "ENTREGA CÉDULA"],
    ["entregaCargo", "ENTREGA CARGO"], ["recibeNombre", "RECIBE NOMBRE"], ["recibeCedula", "RECIBE CÉDULA"], ["recibeCargo", "RECIBE CARGO"],
    ["actaFirmada", "ACTA FIRMADA"], ["comunicado", "COMUNICADO AL CLIENTE"], ["fComunicado", "FECHA COMUNICACIÓN"],
    ["medioComunicado", "MEDIO COMUNICACIÓN"], ["estado", "ESTADO"], ["motivoAnulacion", "MOTIVO ANULACIÓN"],
    ["registradoPor", "REGISTRADO POR"], ["fRegistro", "FECHA REGISTRO"]] },
  mov: { nombre: "ALM_Movimientos", cols: [
    ["fecha", "FECHA"], ["item", "ITEM"], ["ref", "REFERENCIA"], ["evento", "EVENTO"], ["detalle", "DETALLE"], ["usuario", "USUARIO"]] },
  mag: { nombre: "ALM_Magnitudes", cols: [
    ["magnitud", "MAGNITUD"], ["sigla", "SIGLA CÓDIGO INTERNO"], ["color", "COLOR ETIQUETA"], ["grupo", "GRUPO VERIFICACIÓN"]] }
};
const ALM_JSON = ["verificacion", "items"];
const ALM_NUM = ["item"];

// ---------- Utilidades ----------
function almRespuesta(ok, data, error) { seguridadRPC_(); return JSON.stringify({ ok: ok, data: data, error: error }); }
function almNorm(v) { seguridadRPC_();
  return String(v === null || v === undefined ? "" : v).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}
function almTxt(v) { seguridadRPC_(); return String(v === null || v === undefined ? "" : v).trim(); }
function almZona() { seguridadRPC_(); return Session.getScriptTimeZone() || "America/Bogota"; }
function almHoy() { seguridadRPC_(); return Utilities.formatDate(new Date(), almZona(), "yyyy-MM-dd"); }
function almHora() { seguridadRPC_(); return Utilities.formatDate(new Date(), almZona(), "HH:mm"); }
function almAhora() { seguridadRPC_(); return Utilities.formatDate(new Date(), almZona(), "yyyy-MM-dd HH:mm"); }
function almExigir(cond, mensaje) { seguridadRPC_(); if (!cond) throw new Error(mensaje); }

function almHoja(ss, clave) { seguridadRPC_();
  const def = ALM_HOJAS[clave];
  let h = ss.getSheetByName(def.nombre);
  if (!h) {
    h = ss.insertSheet(def.nombre);
    h.getRange(1, 1, 1, def.cols.length).setValues([def.cols.map(c => c[1])]).setFontWeight("bold");
    h.setFrozenRows(1);
    if (clave === "mag") h.getRange(2, 1, ALM_MAGNITUDES_INICIALES.length, 4).setValues(ALM_MAGNITUDES_INICIALES);
  }
  return h;
}

// Posición de una columna por su encabezado actual o por los nombres que tuvo antes (c[2])
function almColumna(enc, c) { seguridadRPC_();
  let i = enc.indexOf(almNorm(c[1]));
  (c[2] || []).forEach(n => { if (i === -1) i = enc.indexOf(almNorm(n)); });
  return i;
}

function almLeer(ss, clave) { seguridadRPC_();
  const def = ALM_HOJAS[clave], h = almHoja(ss, clave);
  const datos = h.getDataRange().getValues();
  if (datos.length < 2) return [];
  const enc = datos[0].map(almNorm);
  const pos = def.cols.map(c => almColumna(enc, c));
  const lista = [];
  for (let f = 1; f < datos.length; f++) {
    const fila = datos[f];
    if (fila.every(x => x === "" || x === null)) continue;
    const o = { _fila: f + 1 };
    def.cols.forEach((c, j) => {
      let v = pos[j] === -1 ? "" : fila[pos[j]];
      if (v instanceof Date) {
        v = /^hora/i.test(c[0]) ? Utilities.formatDate(v, almZona(), "HH:mm")
          : Utilities.formatDate(v, almZona(), (c[0] === "fecha" && clave === "mov") || c[0] === "fRegistro" || c[0] === "fActualizacion" ? "yyyy-MM-dd HH:mm" : "yyyy-MM-dd");
      }
      if (ALM_JSON.indexOf(c[0]) !== -1) {
        try { v = v === "" ? null : JSON.parse(v); } catch (e) { v = null; }
      } else if (ALM_NUM.indexOf(c[0]) !== -1) {
        v = v === "" ? 0 : Number(v) || 0;
      } else v = almTxt(v).replace(/^'/, "");
      o[c[0]] = v;
    });
    lista.push(o);
  }
  return lista;
}

function almEscribir(ss, clave, o) { seguridadRPC_();
  const def = ALM_HOJAS[clave], h = almHoja(ss, clave);
  const ultima = h.getLastColumn();
  const enc = ultima ? h.getRange(1, 1, 1, ultima).getValues()[0].map(almNorm) : [];
  // Hojas creadas con una versión anterior: las columnas nuevas se agregan al final (nunca se sobrescribe otra)
  def.cols.forEach(c => {
    if (almColumna(enc, c) === -1) { h.getRange(1, enc.length + 1).setValue(c[1]).setFontWeight("bold"); enc.push(almNorm(c[1])); }
  });
  const ancho = enc.length;
  const fila = o._fila ? h.getRange(o._fila, 1, 1, ancho).getValues()[0] : new Array(ancho).fill("");
  def.cols.forEach(c => {
    const i = almColumna(enc, c);
    let v = o[c[0]];
    if (ALM_JSON.indexOf(c[0]) !== -1) v = v === null || v === undefined || v === "" ? "" : JSON.stringify(v);
    if (v === undefined || v === null) v = "";
    // Los textos que parecen número, fecha u hora se guardan como texto para que la hoja no los cambie
    if (typeof v === "string" && /^[0-9+\-=]/.test(v) && ALM_NUM.indexOf(c[0]) === -1) v = "'" + v;
    fila[i] = v;
  });
  if (o._fila) h.getRange(o._fila, 1, 1, ancho).setValues([fila]);
  else { h.appendRow(fila); o._fila = h.getLastRow(); }
}

function almMov(ss, item, ref, evento, actor, detalle) { seguridadRPC_();
  almEscribir(ss, "mov", { fecha: almAhora(), item: item || "", ref: ref || "", evento: evento, detalle: almTxt(detalle), usuario: actor ? actor.nombre : "" });
}

function almConBloqueo(fn) { seguridadRPC_();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    return fn();
  } catch (e) {
    Logger.log("ERROR Almacén: " + e.toString() + (e.stack ? "\n" + e.stack : ""));
    return almRespuesta(false, null, String(e && e.message ? e.message : e));
  } finally {
    lock.releaseLock();
  }
}

// ---------- Usuarios ----------
function almUsuarios() { seguridadRPC_();
  const h = SpreadsheetApp.openById(ALM_ID_HOJA).getSheetByName("Usuarios");
  if (!h) return [];
  const datos = h.getDataRange().getValues();
  const enc = datos[0].map(almNorm);
  const col = (nombres, def) => { const i = enc.findIndex(e => nombres.indexOf(e) !== -1); return i !== -1 ? i : def; };
  const cU = col(["usuario"], 1), cC = col(["correo", "email", "correo electronico"], 2), cCa = col(["cargo"], 4),
    cN = col(["nombre completo", "nombre"], 5), cE = col(["estado"], 6);
  return datos.slice(1).filter(f => almNorm(f[cE]) === "activo" && almTxt(f[cU])).map(f => ({
    usuario: almTxt(f[cU]), nombre: almTxt(f[cN]) || almTxt(f[cU]), cargo: almTxt(f[cCa]), correo: almTxt(f[cC])
  }));
}

// Pueden eliminar registros y ajustar la configuración: Administrador, Gerente, Director de laboratorio y Coordinador de Calidad
function almEsGestor(u) { seguridadRPC_();
  const c = almNorm(u.cargo);
  return almNorm(u.usuario) === "admin" || /^administrador|^gerente|^director|^coordinador(a)? de (gestion de )?(la )?calidad/.test(c);
}

function almActor(usuario, usuarios) { seguridadRPC_();
  usuarios = usuarios || almUsuarios();
  const u = usuarios.find(x => almNorm(x.usuario) === almNorm(usuario));
  if (!u) throw new Error("Tu usuario no está activo. Vuelve a ingresar al sistema.");
  // Permisos del portal (hoja PERMISOS de Calidad). Sin Code.gs se usa la regla por cargo del almacén.
  const conMatriz = typeof permisoUsuario === "function";
  const p = conMatriz
    ? { crear: permisoUsuario(usuario, "alm", "crear"), editar: permisoUsuario(usuario, "alm", "editar"), eliminar: permisoUsuario(usuario, "alm", "eliminar") }
    : { crear: true, editar: true, eliminar: almEsGestor(u) };
  return Object.assign({}, u, { gestor: p.eliminar, puede: p });
}

function almPermiso(yo, accion) { seguridadRPC_();
  const t = { crear: "registrar recepciones, movimientos o despachos", editar: "modificar registros", eliminar: "eliminar o anular registros" };
  almExigir(yo.puede[accion], "No tienes permiso para " + t[accion] + " en el Almacén. Solicítalo al Administrador del sistema.");
}

// ---------- Magnitudes ----------
function almMagnitudes(ss) { seguridadRPC_();
  return almLeer(ss, "mag").filter(m => m.magnitud).map(m => ({
    magnitud: m.magnitud, sigla: (m.sigla || "MG-").toUpperCase().replace(/-?$/, "-"), color: m.color || "Rojo",
    hex: ALM_COLORES[m.color] || "#94a3b8", grupo: ALM_VERIFICACION[m.grupo] ? m.grupo : "biomedico", _fila: m._fila
  }));
}

function almMagnitud(mags, nombre) { seguridadRPC_();
  return mags.find(m => almNorm(m.magnitud) === almNorm(nombre)) ||
    mags.find(m => almNorm(m.magnitud) === "otras magnitudes") || { magnitud: nombre, sigla: "MG-", color: "Rojo", hex: ALM_COLORES.Rojo, grupo: "biomedico" };
}

// Código interno: sigla de la magnitud + consecutivo desde 1 (ej. CC-10)
function almSiguienteCodigo(equipos, sigla) { seguridadRPC_();
  const max = equipos.reduce((m, e) => {
    const c = almTxt(e.codigoInterno).toUpperCase();
    if (c.indexOf(sigla) !== 0) return m;
    const n = parseInt(c.slice(sigla.length), 10);
    return isNaN(n) ? m : Math.max(m, n);
  }, 0);
  return sigla + (max + 1);
}

// Número de serie que asigna el laboratorio a los equipos que no traen serie (ej. IMC-00001).
// Es consecutivo y tiene memoria: toma el mayor entre los ya registrados y el último entregado
// (propiedad del script ALM_ULTIMO_IMC), así nunca se repite aunque se borre un equipo.
function almUltimoIMC(equipos) { seguridadRPC_();
  let max = equipos.reduce((m, e) => {
    [e.identificacion, e.serie].forEach(v => { const x = /^IMC-(\d+)$/i.exec(almTxt(v)); if (x) m = Math.max(m, parseInt(x[1], 10)); });
    return m;
  }, 0);
  try { max = Math.max(max, Number(PropertiesService.getScriptProperties().getProperty("ALM_ULTIMO_IMC")) || 0); } catch (e) {}
  return max;
}
function almSiguienteIMC(equipos) { seguridadRPC_();
  const n = almUltimoIMC(equipos) + 1;
  try { PropertiesService.getScriptProperties().setProperty("ALM_ULTIMO_IMC", String(n)); } catch (e) {}
  return "IMC-" + ("0000" + n).slice(-5);
}
// Código de inventario «real»: no vacío, no 0, ni N/R, N/A, S/N, NO, NINGUNO... (debe parecer un código)
function almInventarioValido(v) { seguridadRPC_();
  const t = almTxt(v).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]/g, "");
  if (t.length < 2 || /^0+$/.test(t)) return false;
  return ["NR", "NA", "SN", "NO", "SI", "NINGUNO", "NINGUNA", "SIN", "SINCODIGO", "SININVENTARIO", "NOTIENE", "NOAPLICA", "NOREGISTRA", "XX", "XXX", "NULL", "NONE"].indexOf(t) === -1;
}
// N° de certificado comparable (para que no se repita entre equipos)
function almClaveCert(c) { seguridadRPC_(); const t = almTxt(c).toUpperCase().replace(/[^A-Z0-9]/g, ""); return /^(NA|NR|NOAPLICA)$/.test(t) ? "" : t; }

// OT comparables: "OT-050-26", "OT050-26" y "ot 050-26" son la misma
function almClaveOT(ot) { seguridadRPC_(); return almNorm(ot).replace(/[^a-z0-9]/g, ""); }

function almSiguienteId(lista, prefijo) { seguridadRPC_();
  const base = prefijo + "-" + Utilities.formatDate(new Date(), almZona(), "yyyy") + "-";
  const max = lista.reduce((m, r) => {
    const id = String(r.id || "");
    return id.indexOf(base) === 0 ? Math.max(m, parseInt(id.slice(base.length), 10) || 0) : m;
  }, 0);
  return base + ("00" + (max + 1)).slice(-3);
}

// ---------- Órdenes de trabajo del módulo de Ventas (GCV-FO-002) ----------
// Solo lectura: el almacén no cambia nada en Ventas.
// Tipo de soporte según cómo aceptó el cliente en Ventas
function almSoporteVentas(tipoAceptacion) { seguridadRPC_();
  const t = almNorm(tipoAceptacion);
  return t.indexOf("contrato") !== -1 ? "Contrato" : "Orden de trabajo";
}

function almOrdenesVentas() { seguridadRPC_();
  try {
    if (typeof ventasLeer_ !== "function" || typeof VENTAS_HOJAS === "undefined" || typeof ventasSS_ !== "function") return [];
    const ss = ventasSS_();
    if (!ss.getSheetByName(VENTAS_HOJAS.SOLICITUDES.nombre)) return [];
    const equipos = ss.getSheetByName(VENTAS_HOJAS.EQUIPOS.nombre) ? ventasLeer_("EQUIPOS") : [];
    return ventasLeer_("SOLICITUDES").filter(s => almTxt(s.NUM_OT)).map(s => ({
      ot: almTxt(s.NUM_OT), oc: almTxt(s.NUM_CONTRATO), soporte: almSoporteVentas(s.TIPO_ACEPTACION), tipoAceptacion: almTxt(s.TIPO_ACEPTACION),
      sinCotizacion: /^NO APLICA/i.test(almTxt(s.ACT_FO003)), cliente: almTxt(s.CLIENTE), nit: almTxt(s.CLIENTE_NIT),
      idVentas: almTxt(s.ID), lugar: almTxt(s.LUGAR_SERVICIO), estado: almTxt(s.ESTADO), comercial: almTxt(s.COMERCIAL),
      tercerizado: almTxt(s.TERCERIZADO).toUpperCase() === "SI", modalidadTercero: almTxt(s.MODALIDAD_TERCERO), ocTercero: almTxt(s.NUM_OC_TERCERO), proveedorTercero: almTxt(s.PROVEEDOR_TERCERO),
      equipos: equipos.filter(e => almTxt(e.ID_SOLICITUD) === almTxt(s.ID)).map(e => ({
        magnitud: almTxt(e.MAGNITUD), equipo: almTxt(e.EQUIPO), marca: almTxt(e.MARCA), modelo: almTxt(e.MODELO),
        serie: almTxt(e.SERIE), inventario: almTxt(e.CODIGO_INVENTARIO), servicio: almTxt(e.TIPO_SERVICIO), cantidad: Number(e.CANTIDAD) || 1
      }))
    }));
  } catch (e) {
    Logger.log("Almacén: no se pudieron leer las OT de Ventas: " + e);
    return [];
  }
}

// Valida la OT de una recepción. Devuelve la OT de Ventas (o null si el módulo de Ventas no está en el proyecto).
function almValidarOT(ss, ot, nit, cliente) { seguridadRPC_();
  ot = almTxt(ot).toUpperCase();
  const ventasActivo = typeof ventasLeer_ === "function" && typeof VENTAS_HOJAS !== "undefined";
  let ov = null;
  if (ventasActivo) {
    ov = almOrdenesVentas().find(o => almClaveOT(o.ot) === almClaveOT(ot)) || null;
    almExigir(ov, "La OT " + ot + " no existe en Ventas. La orden de trabajo la asigna el área comercial en consecutivo: elígela de la lista o solicítala al asesor comercial.");
    if (ov.nit && nit) almExigir(almNorm(ov.nit) === almNorm(nit),
      "La OT " + ov.ot + " pertenece a " + ov.cliente + " (NIT " + ov.nit + "), no a este cliente. Una OT no se puede usar para otro cliente.");
    nit = nit || ov.nit; cliente = cliente || ov.cliente;
  }
  // En el almacén, una misma OT tampoco puede quedar registrada para dos clientes distintos
  const otraRec = almLeer(ss, "rec").find(r => almClaveOT(r.ot) === almClaveOT(ot) &&
    ((r.nit && nit && almNorm(r.nit) !== almNorm(nit)) || (!r.nit || !nit) && almNorm(r.cliente) !== almNorm(cliente)));
  almExigir(!otraRec, "La OT " + ot + " ya está registrada en el almacén para " + (otraRec ? otraRec.cliente : "") + " (" + (otraRec ? otraRec.id : "") + "). Las OT no se repiten entre clientes.");
  return ov;
}

// Ruta del servicio de la OT según Ventas (propio o tercerizado) y orden de compra vigente en Compras
function almRutaOT(ot) { seguridadRPC_();
  if (typeof ventasRutaOT_ !== "function") return null;
  try { return ventasRutaOT_(ot); } catch (e) { Logger.log("Almacén: no se pudo leer la ruta de la OT: " + e); return null; }
}
function almAvisarVentas(ot, evento, datos) { seguridadRPC_();
  if (typeof ventasEventoAlmacen_ !== "function") return;
  try { ventasEventoAlmacen_(ot, evento, datos || {}); } catch (e) { Logger.log("Almacén → Ventas (" + evento + "): " + e); }
}

// ---------- Vista (AlmacenVista.gs) ----------
function almVista() { seguridadRPC_();
  if (typeof ALM_VISTA === "string" && ALM_VISTA) return ALM_VISTA;
  throw new Error("Falta el archivo AlmacenVista.gs en el proyecto de Apps Script");
}

// ---------- Carga de datos ----------
function almDatos(usuario) { seguridadRPC_();
  try {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const usuarios = almUsuarios();
    const yo = almActor(usuario, usuarios);
    const movs = almLeer(ss, "mov");
    return almRespuesta(true, {
      yo: yo,
      equipos: almLeer(ss, "eq"),
      recepciones: almLeer(ss, "rec"),
      actas: almLeer(ss, "acta"),
      movimientos: movs.slice(-3000),
      ordenes: almOrdenesVentas(),
      magnitudes: almMagnitudes(ss),
      personal: usuarios.map(u => ({ nombre: u.nombre, cargo: u.cargo })),
      hoy: almHoy(), hora: almHora(), ultimoIMC: almUltimoIMC(almLeer(ss, "eq")),
      config: {
        colores: ALM_COLORES, verificacion: ALM_VERIFICACION, estados: ALM_ESTADOS_FISICOS, actividades: ALM_ACTIVIDADES,
        medios: ALM_MEDIOS, soportesMedio: ALM_SOPORTE_MEDIO, situaciones: ALM_SITUACIONES, soportes: ALM_SOPORTES
      }
    });
  } catch (e) {
    Logger.log("ERROR almDatos: " + e.toString());
    return almRespuesta(false, null, String(e && e.message ? e.message : e));
  }
}

// ---------- Archivos ----------
function almCarpeta_() {
  let raiz = null;
  if (typeof carpetaRaizSGC === "function") raiz = carpetaRaizSGC();
  if (!raiz) {
    const padres = DriveApp.getFileById(ALM_ID_HOJA).getParents();
    raiz = padres.hasNext() ? padres.next() : DriveApp.getRootFolder();
  }
  const it = raiz.getFoldersByName(ALM_CARPETA);
  return it.hasNext() ? it.next() : raiz.createFolder(ALM_CARPETA);
}

function almSubirArchivo(nombre, tipo, base64) { seguridadRPC_();
  try {
    if (!base64 || typeof base64 !== "string") return almRespuesta(false, null, "No se recibió el contenido del archivo. Vuelve a seleccionarlo.");
    const bytes = Utilities.base64Decode(base64);
    if (!bytes || !bytes.length) return almRespuesta(false, null, "El archivo está vacío o no se pudo leer.");
    if (bytes.length > ALM_MAX_MB * 1024 * 1024) return almRespuesta(false, null, "El archivo supera " + ALM_MAX_MB + " MB");
    const archivo = almCarpeta_().createFile(Utilities.newBlob(bytes, tipo || "application/octet-stream", nombre));
    try { archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { Logger.log("Sin compartir: " + e); }
    return almRespuesta(true, { url: archivo.getUrl(), nombre: archivo.getName() });
  } catch (e) {
    return almRespuesta(false, null, "Error subiendo el archivo: " + e.toString());
  }
}

// ============================================================
// 5.1.1 / 5.2.1 RECEPCIÓN DE EQUIPOS (CS-FO-001 + MT-FO-014)
// datos: { fecha, hora, modalidad, ot, oc, cliente, nit, idVentas, lugar, entregaTipo, entregaNombre,
//          constanciaTipo, constanciaNum, constanciaArchivo, condAmbientales, observaciones,
//          equipos: [{ equipo, marca, modelo, serie, inventario, magnitud, actividad, descripcionActividad,
//                      estadoFisico, verificacion:{pasos:[bool], notas}, accesorios, desviaciones, consultaCliente,
//                      instruccionCliente, aceptaDesviacion, limpieza, fotos, ubicacion }] }
// ============================================================
function almGuardarRecepcion(usuario, datos) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "crear");
    const t = k => almTxt(datos[k]);
    const enSitio = t("modalidad") === "En sitio";
    // Condiciones generales: sin OT (y, si aplica, contrato) asignados por el área comercial el equipo no se recibe.
    // Soporte del servicio: "Orden de trabajo" (la misma OT) o "Contrato" (con su número).
    const soporte = ALM_SOPORTES.indexOf(t("soporte")) !== -1 ? t("soporte") : "Orden de trabajo";
    almExigir(t("ot"), "Indica la orden de trabajo (OT). Sin OT asignada por el área comercial el equipo no se recibe.");
    if (soporte === "Contrato") almExigir(t("oc"), "Indica el número del contrato. Sin contrato el equipo no se recibe: comunícate con el cliente o con el asesor comercial.");
    // La OT la asigna el área comercial en Ventas, en consecutivo, y no se repite:
    // el almacén solo acepta OT que existan en Ventas y que pertenezcan al mismo cliente.
    const ov = almValidarOT(ss, t("ot"), t("nit"), t("cliente"));
    if (ov) { datos.ot = ov.ot; if (!t("nit")) datos.nit = ov.nit; if (!t("cliente")) datos.cliente = ov.cliente; }
    // Servicio tercerizado: en sitio no pasa por el almacén; en el laboratorio del proveedor se recibe solo con la orden de compra emitida
    const ruta = almRutaOT(t("ot"));
    if (ruta && ruta.tercerizado) {
      almExigir(ruta.modalidad !== "Sitio", "La " + t("ot").toUpperCase() + " es un servicio TERCERIZADO EN SITIO: el proveedor atiende al cliente en sus instalaciones y los equipos no pasan por el almacén.");
      almExigir(ruta.oc, "La " + t("ot").toUpperCase() + " es un servicio tercerizado: el almacén la recibe cuando Compras haya emitido la orden de compra al tercero" +
        (ruta.solicitudCompra ? " (solicitud de compra " + ruta.solicitudCompra + " aún sin orden)." : ". Ventas debe solicitarla a Compras."));
      almExigir(!enSitio, "Un servicio tercerizado en el laboratorio del proveedor se recibe en el laboratorio de IMCOLMETRIC, no en sitio.");
    }
    almExigir(t("cliente"), "Indica el cliente");
    almExigir(t("fecha"), "Indica la fecha de recepción");
    if (soporte === "Orden de trabajo") datos.oc = datos.ot;
    if (!enSitio) {
      // Medio por el cual llegan los equipos al laboratorio y lo que exige cada uno
      const medio = t("entregaTipo");
      almExigir(ALM_MEDIOS.indexOf(medio) !== -1, "Indica el medio por el cual llegan los equipos (cliente, transportadora o personal del laboratorio)");
      almExigir(t("entregaNombre"), "Indica el nombre del cliente");
      if (medio === "Cliente") {
        almExigir(t("recibeLab"), "Indica quién recibe el equipo en el laboratorio");
        // El formato de recepción es opcional: la recepción se registra aquí mismo (si se adjunta, queda como soporte)
      } else if (medio === "Transportadora") {
        almExigir(t("transportadora"), "Indica el nombre de la transportadora");
        almExigir(t("constanciaNum"), "Indica el número de guía");
        almExigir(t("constanciaArchivo"), "Adjunta la guía de la transportadora");
      } else {
        almExigir(t("colaborador"), "Indica el colaborador de IMCOLMETRIC que trae el equipo");
        datos.constanciaArchivo = ""; datos.constanciaNum = "";
      }
      datos.constanciaTipo = ALM_SOPORTE_MEDIO[medio];
      if (medio !== "Cliente") datos.recibeLab = "";
      if (medio !== "Transportadora") datos.transportadora = "";
      if (medio !== "Personal del laboratorio") datos.colaborador = "";
    }
    const lista = (datos.equipos || []).filter(e => almTxt(e.equipo));
    almExigir(lista.length, "Agrega al menos un equipo");
    lista.forEach((e, i) => {
      const n = "Equipo " + (i + 1) + ": ";
      almExigir(almTxt(e.traeSerie) === "SI" || almTxt(e.traeSerie) === "NO", n + "indica si el equipo trae número de serie");
      // Con código de inventario válido el número de serie no es obligatorio (el equipo ya está identificado)
      if (almTxt(e.traeSerie) === "SI") almExigir(almTxt(e.serie) || almInventarioValido(e.inventario), n + "escribe el número de serie (o el código de inventario)");
      almExigir(almTxt(e.magnitud), n + "indica la magnitud");
      e.actividad = "CALIBRACIÓN";
      almExigir(almTxt(e.estadoFisico), n + "indica el estado físico / funcionamiento");
      if (almTxt(e.estadoFisico) !== "BUENO") almExigir(almTxt(e.desviaciones), n + "describe las observaciones o desviaciones encontradas");
      if (!enSitio) almExigir(almTxt(e.ubicacion), n + "indica la ubicación en el almacén");
    });

    const recepciones = almLeer(ss, "rec");
    const equipos = almLeer(ss, "eq");
    const mags = almMagnitudes(ss);
    const id = almSiguienteId(recepciones, "REC");
    const rec = {
      id: id, fecha: t("fecha"), hora: t("hora") || almHora(), modalidad: enSitio ? "En sitio" : "Laboratorio",
      ot: t("ot").toUpperCase(), oc: t("oc"), soporte: soporte, cliente: t("cliente"), nit: t("nit"), idVentas: t("idVentas"), lugar: t("lugar"),
      entregaTipo: t("entregaTipo"), entregaNombre: t("entregaNombre"), transportadora: t("transportadora"), recibeLab: t("recibeLab"),
      colaborador: t("colaborador"), constanciaTipo: t("constanciaTipo"), constanciaNum: t("constanciaNum"),
      constanciaArchivo: t("constanciaArchivo"), condAmbientales: t("condAmbientales"), observaciones: t("observaciones"),
      registradoPor: yo.nombre, fRegistro: almAhora()
    };
    almEscribir(ss, "rec", rec);

    let item = equipos.reduce((m, e) => Math.max(m, Number(e.item) || 0), 0);
    const creados = [];
    lista.forEach(e => {
      const m = almMagnitud(mags, e.magnitud);
      // Sin número de serie del fabricante: el sistema le asigna uno consecutivo (IMC-00001) que no se repite
      // Sin serie y sin código de inventario válido: el sistema le asigna uno consecutivo (IMC-00001)
      const imc = almTxt(e.traeSerie) === "NO" && !almInventarioValido(e.inventario) ? almSiguienteIMC(equipos) : "";
      const o = {
        item: ++item, recepcion: id, cliente: rec.cliente, nit: rec.nit,
        equipo: almTxt(e.equipo), marca: almTxt(e.marca), modelo: almTxt(e.modelo), serie: imc || almTxt(e.serie), inventario: almTxt(e.inventario),
        identificacion: imc, ot: rec.ot, oc: rec.oc, soporte: rec.soporte, fechaRecepcion: rec.fecha, horaRecepcion: rec.hora,
        modalidad: rec.modalidad, magnitud: m.magnitud, codigoInterno: almSiguienteCodigo(equipos, m.sigla), color: m.color,
        actividad: almTxt(e.actividad) || "CALIBRACIÓN", descripcionActividad: almTxt(e.descripcionActividad) || m.magnitud, estadoFisico: almTxt(e.estadoFisico),
        verificacion: e.verificacion || null, accesorios: almTxt(e.accesorios), desviaciones: almTxt(e.desviaciones),
        consultaCliente: almTxt(e.consultaCliente), instruccionCliente: almTxt(e.instruccionCliente), aceptaDesviacion: almTxt(e.aceptaDesviacion),
        limpieza: almTxt(e.limpieza), fotos: almTxt(e.fotos), ubicacion: almTxt(e.ubicacion),
        situacion: enSitio ? "En sitio" : "En almacén", observaciones: almTxt(e.observaciones),
        actualizadoPor: yo.nombre, fActualizacion: almAhora(),
        ocTercero: ruta && ruta.tercerizado ? ruta.oc : "", proveedorTercero: ruta && ruta.tercerizado ? ruta.proveedor : ""
      };
      equipos.push(o);
      almEscribir(ss, "eq", o);
      almMov(ss, o.item, id, enSitio ? "Registro en sitio" : "Recepción en almacén", yo,
        o.codigoInterno + " · " + o.equipo + " · OT " + o.ot + " · Estado " + o.estadoFisico + (o.ubicacion ? " · Ubicación " + o.ubicacion : ""));
      creados.push({ item: o.item, codigoInterno: o.codigoInterno, identificacion: o.identificacion });
    });
    almAvisarVentas(rec.ot, "recepcion", { fecha: rec.fecha, detalle: id + " · " + creados.length + " equipo(s)" + (ruta && ruta.tercerizado ? " · tercerizado (OC " + ruta.oc + ")" : "") });
    return almRespuesta(true, { id: id, equipos: creados });
  });
}

// Apoyo opcional: lee con IA el formato de recepción (CS-FO-001 en papel, foto o PDF) y devuelve los equipos
// para diligenciar el formulario. No guarda nada: el usuario revisa y registra la recepción como siempre.
function almLeerRecepcionArchivo(usuario, base64, mime, nombre) { seguridadRPC_();
  try {
    almActor(usuario);
    if (typeof ventasGeminiLeer_ !== "function") throw new Error("La lectura con IA usa el módulo de Ventas (Ventas.gs) y la propiedad GEMINI_API_KEY.");
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const mags = almMagnitudes(ss).map(m => m.magnitud);
    const prompt = "Eres un asistente del almacén del laboratorio de metrología IMCOLMETRIC S.A.S. El documento es un formato de recepción de equipos " +
      "(CS-FO-001 'Recepción y salida de equipos en almacenamiento temporal' u otro acta/listado de recepción), escrito a mano o digital. " +
      'Devuelve SOLO un JSON con la forma {"fecha":"","hora":"","ot":"","cliente":"","nit":"","entregaNombre":"","observaciones":"",' +
      '"equipos":[{"equipo":"","marca":"","modelo":"","serie":"","inventario":"","magnitud":"","accesorios":"","estadoFisico":"","desviaciones":"","ubicacion":""}]}. ' +
      "Reglas: fecha en formato AAAA-MM-DD y hora HH:MM; ot es la orden de trabajo (p. ej. OT056-26); entregaNombre es quien entrega el equipo; " +
      "magnitud debe ser una de: " + mags.join(", ") + " (o vacío si no se sabe); estadoFisico es BUENO, CON OBSERVACIONES o INOPERANTE; " +
      "serie e inventario tal como aparecen (si dice N/R, N/A o está vacío, deja vacío); una fila por equipo; deja vacío lo que no aparezca, no inventes datos.";
    const d = ventasGeminiLeer_(base64, mime, prompt, nombre) || {};
    const limpio = v => { const x = almTxt(v).replace(/[\t\r\n]+/g, " "); return /^(n\s*\/?\s*[ar]|-+)$/i.test(x) ? "" : x; };
    const equipos = (d.equipos || []).map(e => {
      const mg = mags.find(m => almNorm(m) === almNorm(e.magnitud)) || mags.find(m => almNorm(e.magnitud) && almNorm(m).indexOf(almNorm(e.magnitud)) === 0) || "";
      const est = ALM_ESTADOS_FISICOS.find(x => almNorm(x) === almNorm(e.estadoFisico)) || "";
      return { equipo: limpio(e.equipo), marca: limpio(e.marca), modelo: limpio(e.modelo), serie: limpio(e.serie), inventario: limpio(e.inventario),
        magnitud: mg, accesorios: limpio(e.accesorios), estadoFisico: est, desviaciones: limpio(e.desviaciones), ubicacion: limpio(e.ubicacion) };
    }).filter(e => e.equipo || e.serie);
    return almRespuesta(true, { fecha: limpio(d.fecha), hora: limpio(d.hora), ot: limpio(d.ot).toUpperCase(), cliente: limpio(d.cliente), nit: limpio(d.nit),
      entregaNombre: limpio(d.entregaNombre), observaciones: limpio(d.observaciones), equipos: equipos, archivo: nombre || "" });
  } catch (e) {
    return almRespuesta(false, null, String(e && e.message ? e.message : e));
  }
}

// Corrección de los datos de un equipo (no cambia códigos ni la situación)
function almEditarEquipo(usuario, item, datos) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "editar");
    const todosEq = almLeer(ss, "eq");
    const e = todosEq.find(x => Number(x.item) === Number(item));
    almExigir(e, "No se encontró el equipo");
    if (datos.certificado !== undefined && almClaveCert(datos.certificado)) {
      const otro = todosEq.find(x => Number(x.item) !== Number(item) && almClaveCert(x.certificado) === almClaveCert(datos.certificado));
      almExigir(!otro, "El N° de certificado " + almTxt(datos.certificado) + " ya está asignado al equipo " + (otro ? otro.codigoInterno + " (ítem " + otro.item + ")" : ""));
    }
    ["equipo", "marca", "modelo", "serie", "inventario", "actividad", "descripcionActividad", "estadoFisico", "accesorios", "desviaciones",
     "consultaCliente", "instruccionCliente", "aceptaDesviacion", "limpieza", "fotos", "ubicacion", "observaciones", "certificado"]
      .forEach(k => { if (datos[k] !== undefined) e[k] = almTxt(datos[k]); });
    if (datos.verificacion !== undefined) e.verificacion = datos.verificacion;
    almExigir(e.equipo, "Indica el nombre del equipo");
    if (e.estadoFisico && e.estadoFisico !== "BUENO") almExigir(e.desviaciones, "Describe las observaciones o desviaciones encontradas");
    e.actualizadoPor = yo.nombre; e.fActualizacion = almAhora();
    almEscribir(ss, "eq", e);
    almMov(ss, e.item, e.recepcion, "Datos actualizados", yo, almTxt(datos.motivo));
    return almRespuesta(true, { item: e.item });
  });
}

// ============================================================
// 5.1.2 RETIRO Y RETORNO DE EQUIPOS PARA ACTIVIDADES EN EL LABORATORIO
// tipo: "salida"  → datos { fecha, responsable }                       (sale del almacén al área técnica)
//       "retorno" → datos { fecha, etiquetasRetiradas, accesoriosCompletos, estadoRetorno, certificado, ubicacion, observaciones }
//       "ubicacion" → datos { ubicacion }
//       "retiroSitio" → datos { fecha, ubicacion } (5.2.2: el equipo en sitio se trae al laboratorio)
// items: uno o varios números de ítem
// ============================================================
function almMovimiento(usuario, items, tipo, datos) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "crear");
    const t = k => almTxt(datos[k]);
    const todos = almLeer(ss, "eq");
    const lista = todos.filter(e => [].concat(items).map(Number).indexOf(Number(e.item)) !== -1);
    almExigir(lista.length, "Selecciona al menos un equipo");
    // MT-FO-014: el N° de certificado es de cada equipo (datos.certificados = { item: certificado }); no se repite
    const certs = datos.certificados || {};
    const certDe = e => almTxt(certs[e.item] !== undefined ? certs[e.item] : (lista.length === 1 ? datos.certificado : "")) || almTxt(e.certificado);
    if (tipo === "salida" || tipo === "retorno") {
      almExigir(datos.certificados || lista.length === 1 || lista.every(e => almTxt(e.certificado)), "El N° de certificado es de cada equipo: asígnalo equipo por equipo (MT-FO-014).");
      const vistos = {};
      lista.forEach(e => {
        const k = almClaveCert(certDe(e));
        if (!k) return;
        almExigir(!vistos[k], "El N° de certificado " + certDe(e) + " está repetido en los equipos seleccionados.");
        vistos[k] = true;
        const otro = todos.find(x => Number(x.item) !== Number(e.item) && almClaveCert(x.certificado) === k);
        almExigir(!otro, "El N° de certificado " + certDe(e) + " ya está asignado al equipo " + (otro ? otro.codigoInterno + " (ítem " + otro.item + ", " + otro.ot + ")" : "") + ".");
      });
    }
    const rutas = {};
    const rutaDe = ot => (ot in rutas) ? rutas[ot] : (rutas[ot] = almRutaOT(ot));
    lista.forEach(e => {
      const n = e.codigoInterno + " (" + e.equipo + ")";
      if (tipo === "envioTercero") {
        // Tercerizado en el laboratorio del proveedor: almacén → tercero
        const r = rutaDe(e.ot);
        almExigir(r ? r.tercerizado && r.modalidad === "Laboratorio" : !!e.ocTercero, n + ": la " + e.ot + " no es un servicio tercerizado en el laboratorio del proveedor. Lo calibra el laboratorio de IMCOLMETRIC.");
        almExigir(!r || r.oc, n + ": la orden de compra al tercero está anulada o no existe en Compras.");
        almExigir(e.situacion === "En almacén", n + " no está en el almacén (" + e.situacion + ")");
        almExigir(t("fecha"), "Indica la fecha de envío al tercero");
        almExigir(t("responsable"), "Indica quién entrega los equipos al tercero");
        e.situacion = "En tercero"; e.fechaEnvioTercero = t("fecha"); e.guiaTercero = t("guia");
        e.proveedorTercero = t("proveedor") || (r && r.proveedor) || e.proveedorTercero; e.ocTercero = (r && r.oc) || e.ocTercero; e.responsable = t("responsable");
        almMov(ss, e.item, e.ocTercero, "Envío al tercero", yo, e.proveedorTercero + " · OC " + e.ocTercero + (e.guiaTercero ? " · " + e.guiaTercero : "") + " · Entrega: " + e.responsable);
      } else if (tipo === "retornoTercero") {
        almExigir(e.situacion === "En tercero", n + " no está en el tercero (" + e.situacion + ")");
        almExigir(t("fecha"), "Indica la fecha en que regresó del tercero");
        almExigir(t("accesoriosCompletos"), "Indica si el equipo regresó con los accesorios completos");
        almExigir(t("estadoRetorno"), "Indica el estado del equipo al retorno");
        e.situacion = "Listo para despacho"; e.fechaRetornoTercero = t("fecha"); e.accesoriosCompletos = t("accesoriosCompletos"); e.estadoRetorno = t("estadoRetorno");
        if (t("certificado")) { e.certificadoTercero = t("certificado"); e.certificado = t("certificado"); }
        if (t("ubicacion")) e.ubicacion = t("ubicacion");
        if (t("observaciones")) e.observaciones = [e.observaciones, t("observaciones")].filter(Boolean).join(" | ");
        almMov(ss, e.item, e.ocTercero, "Retorno del tercero", yo, (e.proveedorTercero || "Proveedor") + " · Estado: " + e.estadoRetorno + (e.certificado ? " · Certificado " + e.certificado : "") +
          ". El laboratorio verifica el certificado antes de liberar al cliente (5.8.1).");
      } else if (tipo === "salida") {
        almExigir(e.situacion === "En almacén", n + " no está en el almacén (" + e.situacion + ")");
        almExigir(t("fecha"), "Indica la fecha de salida hacia el área técnica");
        almExigir(t("responsable"), "Indica el responsable o técnico solicitante");
        almExigir(certDe(e), n + ": asigna el N° de certificado (MT-FO-014)");
        e.situacion = "En área técnica"; e.fechaActividad = t("fecha"); e.horaActividad = t("hora") || almHora(); e.responsable = t("responsable");
        e.certificado = certDe(e);
        almMov(ss, e.item, e.recepcion, "Ingreso al laboratorio", yo, "Responsable: " + e.responsable + " · Certificado " + e.certificado);
      } else if (tipo === "retorno") {
        almExigir(e.situacion === "En área técnica", n + " no está en el área técnica (" + e.situacion + ")");
        almExigir(t("fecha"), "Indica la fecha de devolución al almacenamiento");
        almExigir(t("estadoRetorno"), "Indica el estado del equipo al retorno");
        almExigir(certDe(e), n + ": indica el N° de certificado");
        e.situacion = "Listo para despacho"; e.fechaDevolucion = t("fecha"); e.horaDevolucion = t("hora") || almHora(); e.etiquetasRetiradas = t("etiquetasRetiradas") || "N.A.";
        e.accesoriosCompletos = t("accesoriosCompletos") || "N.A."; e.estadoRetorno = t("estadoRetorno");
        e.certificado = certDe(e);
        if (t("ubicacion")) e.ubicacion = t("ubicacion");
        if (t("observaciones")) e.observaciones = [e.observaciones, t("observaciones")].filter(Boolean).join(" | ");
        almMov(ss, e.item, e.recepcion, "Retorno a recepción técnica", yo,
          "Estado: " + e.estadoRetorno + " · Accesorios completos: " + e.accesoriosCompletos + (e.certificado ? " · Certificado " + e.certificado : ""));
      } else if (tipo === "ubicacion") {
        almExigir(t("ubicacion"), "Indica la nueva ubicación");
        almExigir(e.situacion !== "Despachado", n + " ya fue despachado");
        const antes = e.ubicacion;
        e.ubicacion = t("ubicacion");
        almMov(ss, e.item, e.recepcion, "Cambio de ubicación", yo, (antes || "—") + " → " + e.ubicacion);
      } else if (tipo === "retiroSitio") {
        almExigir(e.situacion === "En sitio", n + " no está registrado en sitio");
        almExigir(t("ubicacion"), "Indica la ubicación en el almacén");
        e.situacion = "En almacén"; e.ubicacion = t("ubicacion"); e.modalidad = "En sitio → Laboratorio";
        almMov(ss, e.item, e.recepcion, "Retirado del sitio al laboratorio", yo, "Ubicación " + e.ubicacion);
      } else if (tipo === "finSitio") {
        almExigir(e.situacion === "En sitio", n + " no está registrado en sitio");
        e.situacion = "Despachado"; e.fechaSalida = t("fecha") || almHoy(); e.quienRecoge = "Calibrado en sitio (permanece con el cliente)";
        if (t("certificado")) e.certificado = t("certificado");
        almMov(ss, e.item, e.recepcion, "Servicio en sitio finalizado", yo, e.certificado ? "Certificado " + e.certificado : "");
      } else {
        throw new Error("Movimiento no válido");
      }
      e.actualizadoPor = yo.nombre; e.fActualizacion = almAhora();
      almEscribir(ss, "eq", e);
    });
    // Trazabilidad en Ventas (una vez por OT)
    if (["envioTercero", "retornoTercero", "salida", "retorno", "finSitio"].indexOf(tipo) !== -1) {
      const porOT = {};
      lista.forEach(e => { (porOT[e.ot] = porOT[e.ot] || []).push(e.codigoInterno + (e.certificado && (tipo === "salida" || tipo === "retorno") ? " (" + e.certificado + ")" : "")); });
      Object.keys(porOT).forEach(ot => almAvisarVentas(ot, tipo, { fecha: t("fecha"), proveedor: t("proveedor") || (rutas[ot] && rutas[ot].proveedor) || "",
        certificado: tipo === "salida" || tipo === "retorno" ? "" : t("certificado"), detalle: porOT[ot].join(", ") + (t("proveedor") ? " · " + t("proveedor") : "") }));
    }
    return almRespuesta(true, { items: lista.map(e => e.item) });
  });
}

// ============================================================
// 5.1.3 DESPACHO DE EQUIPOS · CS-FO-003 Acta de entrega
// datos: { items:[n], fecha, hora, medio, transportadora, guia, guiaArchivo, quienRecoge, observaciones,
//          entregaNombre, entregaCedula, entregaCargo, recibeNombre, recibeCedula, recibeCargo,
//          comunicado, fComunicado, medioComunicado, detalle:{ item: { producto, cantidad, accesorios, certificado } } }
// ============================================================
function almDespachar(usuario, datos) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "crear");
    const t = k => almTxt(datos[k]);
    const sel = (datos.items || []).map(Number);
    const lista = almLeer(ss, "eq").filter(e => sel.indexOf(Number(e.item)) !== -1);
    almExigir(lista.length, "Selecciona los equipos a despachar");
    lista.forEach(e => almExigir(e.situacion === "Listo para despacho" || e.situacion === "En almacén",
      e.codigoInterno + " no se puede despachar (" + e.situacion + ")"));
    lista.forEach(e => almExigir(!(e.ocTercero && e.situacion === "En almacén"),
      e.codigoInterno + " es de un servicio tercerizado (" + e.ot + ") y aún no se ha enviado al tercero: primero «Enviar al tercero» y registrar su retorno."));
    // GCV-PR-001 5.8.1: el laboratorio verifica el certificado del proveedor antes de liberar el equipo al cliente
    lista.filter(e => e.ocTercero).map(e => e.ot).filter((v, i, a) => a.indexOf(v) === i).forEach(ot => {
      const r = almRutaOT(ot);
      almExigir(!r || r.certVerificado, "La " + ot + " es un servicio tercerizado: antes de despachar, el laboratorio debe verificar el certificado del proveedor (Ventas → detalle → Tercerizados).");
    });
    const nits = lista.map(e => almNorm(e.nit || e.cliente)).filter((v, i, a) => a.indexOf(v) === i);
    almExigir(nits.length === 1, "Un acta de entrega es para un solo cliente: selecciona equipos del mismo cliente");
    almExigir(t("fecha"), "Indica la fecha de entrega / salida");
    almExigir(t("medio"), "Indica cómo se entrega (cliente, transportadora o personal de IMCOLMETRIC)");
    almExigir(t("quienRecoge"), "Indica quién recoge el equipo");
    if (/transportadora/i.test(t("medio"))) almExigir(t("guia"), "Con transportadora se debe dejar la constancia de la guía de envío (N° de guía)");
    almExigir(t("entregaNombre"), "Indica quién entrega por parte de IMCOLMETRIC");

    const actas = almLeer(ss, "acta");
    const id = almSiguienteId(actas, "AE");
    const det = datos.detalle || {};
    const acta = {
      id: id, fecha: t("fecha"), cliente: lista[0].cliente, nit: lista[0].nit,
      items: lista.map(e => {
        const d = det[e.item] || {};
        return { item: e.item, producto: almTxt(d.producto) || e.equipo, marca: e.marca, modelo: e.modelo, cantidad: Number(d.cantidad) || 1,
          serie: e.serie || e.identificacion, inventario: e.inventario, certificado: almTxt(d.certificado) || e.certificado,
          accesorios: almTxt(d.accesorios) || e.accesorios, codigoInterno: e.codigoInterno, ot: e.ot };
      }),
      observaciones: t("observaciones"), medio: t("medio"), transportadora: t("transportadora"), guia: t("guia"), guiaArchivo: t("guiaArchivo"),
      quienRecoge: t("quienRecoge"), hora: t("hora") || almHora(), entregaNombre: t("entregaNombre"), entregaCedula: t("entregaCedula"),
      entregaCargo: t("entregaCargo"), recibeNombre: t("recibeNombre"), recibeCedula: t("recibeCedula"), recibeCargo: t("recibeCargo"),
      comunicado: t("comunicado") === "SI" ? "SI" : "NO", fComunicado: t("fComunicado"), medioComunicado: t("medioComunicado"),
      estado: "Entregada", registradoPor: yo.nombre, fRegistro: almAhora()
    };
    almEscribir(ss, "acta", acta);
    lista.forEach(e => {
      const d = det[e.item] || {};
      e.situacion = "Despachado"; e.fechaSalida = acta.fecha; e.horaSalida = acta.hora; e.quienRecoge = acta.quienRecoge;
      e.guiaActa = acta.guia ? "Guía " + acta.guia + " · Acta " + id : "Acta " + id; e.acta = id;
      if (almTxt(d.certificado)) e.certificado = almTxt(d.certificado);
      e.actualizadoPor = yo.nombre; e.fActualizacion = almAhora();
      almEscribir(ss, "eq", e);
      almMov(ss, e.item, id, "Despacho / entrega", yo, acta.medio + " · Recoge: " + acta.quienRecoge + (acta.guia ? " · Guía " + acta.guia : ""));
    });
    lista.map(e => e.ot).filter((v, i, a) => v && a.indexOf(v) === i).forEach(ot => almAvisarVentas(ot, "despacho", { fecha: acta.fecha, detalle: "Acta " + id + " · " + acta.medio }));
    return almRespuesta(true, { id: id });
  });
}

// Acta firmada, guía o comunicación al cliente (5.1.3 B) después del despacho
function almActualizarActa(usuario, id, datos) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "editar");
    const a = almLeer(ss, "acta").find(x => x.id === id);
    almExigir(a, "No se encontró el acta " + id);
    almExigir(a.estado !== "Anulada", "El acta está anulada");
    ["actaFirmada", "guiaArchivo", "guia", "recibeNombre", "recibeCedula", "recibeCargo", "fComunicado", "medioComunicado", "observaciones"]
      .forEach(k => { if (datos[k] !== undefined) a[k] = almTxt(datos[k]); });
    if (datos.comunicado !== undefined) a.comunicado = almTxt(datos.comunicado) === "SI" ? "SI" : "NO";
    if (a.comunicado === "SI") almExigir(a.fComunicado, "Indica la fecha en que se comunicó la salida al cliente");
    almEscribir(ss, "acta", a);
    (a.items || []).forEach(i => almMov(ss, i.item, id, "Acta actualizada", yo,
      [datos.actaFirmada ? "Acta firmada cargada" : "", a.comunicado === "SI" ? "Comunicado al cliente " + a.fComunicado : ""].filter(Boolean).join(" · ")));
    return almRespuesta(true, { id: id });
  });
}

// Anular un acta: los equipos vuelven a "Listo para despacho"
function almAnularActa(usuario, id, motivo) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "eliminar");
        almExigir(almTxt(motivo), "Indica el motivo de la anulación");
    const a = almLeer(ss, "acta").find(x => x.id === id);
    almExigir(a && a.estado !== "Anulada", "El acta no existe o ya está anulada");
    a.estado = "Anulada"; a.motivoAnulacion = almTxt(motivo);
    almEscribir(ss, "acta", a);
    const items = (a.items || []).map(i => Number(i.item));
    almLeer(ss, "eq").filter(e => items.indexOf(Number(e.item)) !== -1 && e.acta === id).forEach(e => {
      e.situacion = "Listo para despacho"; e.fechaSalida = ""; e.horaSalida = ""; e.quienRecoge = ""; e.guiaActa = ""; e.acta = "";
      e.actualizadoPor = yo.nombre; e.fActualizacion = almAhora();
      almEscribir(ss, "eq", e);
      almMov(ss, e.item, id, "Acta anulada", yo, almTxt(motivo));
    });
    return almRespuesta(true, { id: id });
  });
}

// Eliminar un equipo registrado por error (solo si aún no se ha despachado)
function almEliminarEquipo(usuario, item, motivo) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "eliminar");
        almExigir(almTxt(motivo), "Indica el motivo");
    const e = almLeer(ss, "eq").find(x => Number(x.item) === Number(item));
    almExigir(e, "No se encontró el equipo");
    almExigir(e.situacion !== "Despachado", "No se puede eliminar un equipo despachado");
    const he = almHoja(ss, "eq");
    if (typeof anotarEliminado_ === "function") anotarEliminado_(he, [he.getRange(e._fila, 1, 1, he.getLastColumn()).getValues()[0]]);
    he.deleteRow(e._fila);
    almMov(ss, e.item, e.recepcion, "Equipo eliminado", yo, e.codigoInterno + " · " + e.equipo + " · Motivo: " + almTxt(motivo));
    return almRespuesta(true, { item: item });
  });
}

// ---------- Configuración de magnitudes (sigla y color) ----------
function almGuardarMagnitudes(usuario, lista) { seguridadRPC_();
  return almConBloqueo(() => {
    const ss = SpreadsheetApp.openById(ALM_ID_HOJA);
    const yo = almActor(usuario);
    almPermiso(yo, "editar");
        const filas = (lista || []).filter(m => almTxt(m.magnitud)).map(m => [
      almTxt(m.magnitud).toUpperCase(), (almTxt(m.sigla) || "MG-").toUpperCase().replace(/-?$/, "-"),
      ALM_COLORES[m.color] ? m.color : "Rojo", ALM_VERIFICACION[m.grupo] ? m.grupo : "biomedico"]);
    almExigir(filas.length, "Agrega al menos una magnitud");
    const h = almHoja(ss, "mag");
    if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, 4).clearContent();
    h.getRange(2, 1, filas.length, 4).setValues(filas);
    almMov(ss, "", "Configuración", "Magnitudes actualizadas", yo, filas.length + " magnitudes");
    return almRespuesta(true, { total: filas.length });
  });
}


