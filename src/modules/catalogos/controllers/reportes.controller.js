import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

const DB = 'ADMIN';

const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

const parsePaginacion = ({ pagina = 1, limit = 10 }) => {
  const pageNumber = Math.max(1, parseInt(pagina, 10) || 1);
  const limitNumber = Math.max(1, parseInt(limit, 10) || 10);
  const offset = (pageNumber - 1) * limitNumber;
  return { pageNumber, limitNumber, offset };
};

const responderPaginado = (res, { pageNumber, limitNumber, totalRegistros, entidad, mensajeVacio }) => {
  if (totalRegistros === 0) {
    return response(res, {
      error: false,
      message: mensajeVacio,
      data: {
        paginacion: {
          pagina: pageNumber,
          limit: limitNumber,
          total: 0
        },
        entidad: []
      }
    });
  }

  return response(res, {
    error: false,
    message: 'Se obtuvieron los siguientes datos',
    data: {
      paginacion: {
        pagina: pageNumber,
        limit: limitNumber,
        total: totalRegistros
      },
      entidad: entidad || []
    }
  });
};

// ==========================================
// 1. SALDOS Y PRESUPUESTO
// ==========================================
const buildSaldosConditions = (wheres) => {
  const conditions = ['ms.eliminado = 0'];

  if (wheres.fkIdMaqintPeriodo) {
    conditions.push(SqlString.format('ms.fk_id_maqint_periodo = ?', [wheres.fkIdMaqintPeriodo]));
  }
  if (wheres.fkCatDesarrollo) {
    conditions.push(SqlString.format('ms.fk_cat_desarrollo = ?', [wheres.fkCatDesarrollo]));
  }
  if (wheres.fkCatTipoCombustible) {
    conditions.push(SqlString.format('ms.fk_cat_tipo_combustible = ?', [wheres.fkCatTipoCombustible]));
  }
  if (wheres.bloqueado !== undefined && wheres.bloqueado !== null) {
    conditions.push(SqlString.format('ms.bloqueado = ?', [wheres.bloqueado]));
  }
  if (wheres.busqueda) {
    const like = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format('(d.descripcion LIKE ? OR c.desc_ciudad LIKE ? OR tc.nombre LIKE ?)', [
        like,
        like,
        like
      ])
    );
  }

  return conditions.join(' AND ');
};

const countReporteSaldos = async ({ pool, wheres }) => {
  const whereClause = buildSaldosConditions(wheres);
  const sql = `
SELECT COUNT(*) AS total
FROM logistica.maqint_saldos ms
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = ms.fk_id_maqint_periodo AND p.eliminado = 0
INNER JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = ms.fk_cat_desarrollo AND d.eliminado = 0
INNER JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = d.fk_id_ciudad AND c.id_ciudad IN (8, 34, 47)
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = ms.fk_cat_tipo_combustible AND tc.eliminado = 0
WHERE ${whereClause}
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Conteo de reporte de saldos obtenido correctamente',
        notFound: 'No se encontraron registros para contar',
        fail: 'countReporteSaldos'
      }
    },
    3,
    'countReporteSaldos'
  );
};

const selectReporteSaldos = async ({ pool, wheres, limit, offset }) => {
  const whereClause = buildSaldosConditions(wheres);
  const sql = SqlString.format(
    `
SELECT
  ms.id_maqint_saldo AS idMaqintSaldo,
  ms.fk_id_maqint_periodo AS fkIdMaqintPeriodo,
  p.anio,
  p.semana,
  p.estatus AS estatusPeriodo,
  ms.fk_cat_desarrollo AS fkCatDesarrollo,
  d.descripcion AS desarrollo,
  c.desc_ciudad AS ciudad,
  ms.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  tc.clave AS claveCombustible,
  tc.nombre AS tipoCombustible,
  ms.monto_asignado AS montoAsignado,
  ms.monto_ampliado AS montoAmpliado,
  (ms.monto_asignado + ms.monto_ampliado) AS presupuestoTotal,
  ms.monto_consumido AS montoConsumido,
  ms.saldo_disponible AS saldoDisponible,
  CASE
    WHEN (ms.monto_asignado + ms.monto_ampliado) > 0
      THEN ROUND((ms.monto_consumido / (ms.monto_asignado + ms.monto_ampliado)) * 100, 1)
    ELSE 0
  END AS porcentajeConsumido,
  ms.bloqueado
FROM logistica.maqint_saldos ms
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = ms.fk_id_maqint_periodo AND p.eliminado = 0
INNER JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = ms.fk_cat_desarrollo AND d.eliminado = 0
INNER JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = d.fk_id_ciudad AND c.id_ciudad IN (8, 34, 47)
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = ms.fk_cat_tipo_combustible AND tc.eliminado = 0
WHERE ${whereClause}
ORDER BY c.desc_ciudad ASC, d.descripcion ASC, ms.id_maqint_saldo DESC
LIMIT ? OFFSET ?
    `,
    [Number(limit), Number(offset)]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Reporte de saldos obtenido correctamente',
        notFound: 'No se encontraron registros para el reporte de saldos',
        fail: 'selectReporteSaldos'
      }
    },
    3,
    'selectReporteSaldos'
  );
};

// ==========================================
// 2. SURTIDOS Y CONSUMO
// ==========================================
const buildSurtidosConditions = (wheres) => {
  const conditions = ['s.eliminado = 0'];

  if (wheres.idPeriodo) {
    conditions.push(SqlString.format('s.id_periodo = ?', [wheres.idPeriodo]));
  }
  if (wheres.fkCatDesarrollo) {
    conditions.push(SqlString.format('s.fk_cat_desarrollo = ?', [wheres.fkCatDesarrollo]));
  }
  if (wheres.fkCatTipoCombustible) {
    conditions.push(SqlString.format('s.fk_cat_tipo_combustible = ?', [wheres.fkCatTipoCombustible]));
  }
  if (wheres.canal) {
    conditions.push(SqlString.format('s.canal = ?', [wheres.canal]));
  }
  if (wheres.estatus) {
    conditions.push(SqlString.format('s.estatus = ?', [wheres.estatus]));
  }
  if (wheres.fechaInicio) {
    conditions.push(SqlString.format('DATE(s.fecha_carga) >= ?', [wheres.fechaInicio]));
  }
  if (wheres.fechaFin) {
    conditions.push(SqlString.format('DATE(s.fecha_carga) <= ?', [wheres.fechaFin]));
  }
  if (wheres.busqueda) {
    const like = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format(
        '(s.folio_vale LIKE ? OR s.operador_nombre LIKE ? OR d.descripcion LIKE ? OR act.nombre LIKE ?)',
        [like, like, like, like]
      )
    );
  }

  return conditions.join(' AND ');
};

const countReporteSurtidos = async ({ pool, wheres }) => {
  const whereClause = buildSurtidosConditions(wheres);
  const sql = `
SELECT COUNT(*) AS total
FROM logistica.maqint_surtidos s
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = s.id_periodo
INNER JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = s.fk_cat_desarrollo AND d.eliminado = 0
LEFT JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = d.fk_id_ciudad
LEFT JOIN logistica.maqint_cat_activos act
  ON act.idmaqint_cat_activo = s.fk_idmaqint_cat_activo
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = s.fk_cat_tipo_combustible
WHERE ${whereClause}
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Conteo de reporte de surtidos obtenido correctamente',
        notFound: 'No se encontraron surtidos para contar',
        fail: 'countReporteSurtidos'
      }
    },
    3,
    'countReporteSurtidos'
  );
};

const selectReporteSurtidos = async ({ pool, wheres, limit, offset }) => {
  const whereClause = buildSurtidosConditions(wheres);
  const sql = SqlString.format(
    `
SELECT
  s.id_surtido AS idSurtido,
  s.id_periodo AS idPeriodo,
  p.anio,
  p.semana,
  s.fecha_carga AS fechaCarga,
  s.canal,
  s.estatus,
  s.folio_vale AS folioVale,
  s.fk_cat_desarrollo AS fkCatDesarrollo,
  d.descripcion AS desarrollo,
  c.desc_ciudad AS ciudad,
  s.fk_idmaqint_cat_activo AS fkIdActivo,
  act.nombre AS activo,
  act.codigo_fracttal AS codigoFracttal,
  s.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  tc.clave AS claveCombustible,
  tc.nombre AS tipoCombustible,
  s.operador_nombre AS operadorNombre,
  s.litros,
  s.precio_litro AS precioLitro,
  IFNULL(s.importe, ROUND(s.litros * s.precio_litro, 2)) AS importe,
  s.lectura_anterior AS lecturaAnterior,
  s.lectura_medidor AS lecturaMedidor,
  s.uso_medidor AS usoMedidor,
  s.motivo_cancelacion AS motivoCancelacion
FROM logistica.maqint_surtidos s
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = s.id_periodo
INNER JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = s.fk_cat_desarrollo AND d.eliminado = 0
LEFT JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = d.fk_id_ciudad
LEFT JOIN logistica.maqint_cat_activos act
  ON act.idmaqint_cat_activo = s.fk_idmaqint_cat_activo
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = s.fk_cat_tipo_combustible
WHERE ${whereClause}
ORDER BY s.fecha_carga DESC, s.id_surtido DESC
LIMIT ? OFFSET ?
    `,
    [Number(limit), Number(offset)]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Reporte de surtidos obtenido correctamente',
        notFound: 'No se encontraron surtidos con los filtros seleccionados',
        fail: 'selectReporteSurtidos'
      }
    },
    3,
    'selectReporteSurtidos'
  );
};

// ==========================================
// 3. SOLICITUDES SEMANALES
// ==========================================
const buildSolicitudesConditions = (wheres) => {
  const conditions = ['sol.eliminado = 0'];

  if (wheres.fkIdMaqintPeriodo) {
    conditions.push(SqlString.format('sol.fk_id_maqint_periodo = ?', [wheres.fkIdMaqintPeriodo]));
  }
  if (wheres.fkCatDesarrollo) {
    conditions.push(SqlString.format('sol.fk_cat_desarrollo = ?', [wheres.fkCatDesarrollo]));
  }
  if (wheres.fkCatTipoCombustible) {
    conditions.push(SqlString.format('sol.fk_cat_tipo_combustible = ?', [wheres.fkCatTipoCombustible]));
  }
  if (wheres.estatus) {
    conditions.push(SqlString.format('sol.estatus = ?', [wheres.estatus]));
  }
  if (wheres.busqueda) {
    const like = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format('(d.descripcion LIKE ? OR sol.justificacion LIKE ? OR sol.estatus LIKE ?)', [
        like,
        like,
        like
      ])
    );
  }

  return conditions.join(' AND ');
};

const countReporteSolicitudes = async ({ pool, wheres }) => {
  const whereClause = buildSolicitudesConditions(wheres);
  const sql = `
SELECT COUNT(*) AS total
FROM logistica.maqint_solicitudes_semanales sol
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = sol.fk_id_maqint_periodo
INNER JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = sol.fk_cat_desarrollo AND d.eliminado = 0
LEFT JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = d.fk_id_ciudad
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = sol.fk_cat_tipo_combustible
WHERE ${whereClause}
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Conteo de reporte de solicitudes obtenido correctamente',
        notFound: 'No se encontraron solicitudes para contar',
        fail: 'countReporteSolicitudes'
      }
    },
    3,
    'countReporteSolicitudes'
  );
};

const selectReporteSolicitudes = async ({ pool, wheres, limit, offset }) => {
  const whereClause = buildSolicitudesConditions(wheres);
  const sql = SqlString.format(
    `
SELECT
  sol.id_maqint_solicitud AS idMaqintSolicitud,
  sol.fk_id_maqint_periodo AS fkIdMaqintPeriodo,
  p.anio,
  p.semana,
  sol.fk_cat_desarrollo AS fkCatDesarrollo,
  d.descripcion AS desarrollo,
  c.desc_ciudad AS ciudad,
  sol.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  tc.clave AS claveCombustible,
  tc.nombre AS tipoCombustible,
  sol.monto_solicitado AS montoSolicitado,
  IFNULL(sol.monto_autorizado, 0) AS montoAutorizado,
  sol.estatus,
  sol.justificacion,
  sol.fecha_revision AS fechaRevision,
  sol.comentario_revision AS comentarioRevision,
  sol.creado_en AS creadoEn
FROM logistica.maqint_solicitudes_semanales sol
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = sol.fk_id_maqint_periodo
INNER JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = sol.fk_cat_desarrollo AND d.eliminado = 0
LEFT JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = d.fk_id_ciudad
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = sol.fk_cat_tipo_combustible
WHERE ${whereClause}
ORDER BY sol.id_maqint_solicitud DESC
LIMIT ? OFFSET ?
    `,
    [Number(limit), Number(offset)]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Reporte de solicitudes obtenido correctamente',
        notFound: 'No se encontraron solicitudes con los filtros seleccionados',
        fail: 'selectReporteSolicitudes'
      }
    },
    3,
    'selectReporteSolicitudes'
  );
};

// ==========================================
// 4. DISPERSIONES SI VALE
// ==========================================
const buildDispersionesConditions = (wheres) => {
  const conditions = ['disp.eliminado = 0'];

  if (wheres.idPeriodo) {
    conditions.push(SqlString.format('disp.id_periodo = ?', [wheres.idPeriodo]));
  }
  if (wheres.idTarjeta) {
    conditions.push(SqlString.format('disp.id_tarjeta = ?', [wheres.idTarjeta]));
  }
  if (wheres.estatus) {
    conditions.push(SqlString.format('disp.estatus = ?', [wheres.estatus]));
  }
  if (wheres.fechaInicio) {
    conditions.push(SqlString.format('DATE(disp.fecha_dispersion) >= ?', [wheres.fechaInicio]));
  }
  if (wheres.fechaFin) {
    conditions.push(SqlString.format('DATE(disp.fecha_dispersion) <= ?', [wheres.fechaFin]));
  }
  if (wheres.busqueda) {
    const like = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format('(disp.referencia_sivale LIKE ? OR t.numero_enmascarado LIKE ? OR d.descripcion LIKE ?)', [
        like,
        like,
        like
      ])
    );
  }

  return conditions.join(' AND ');
};

const countReporteDispersiones = async ({ pool, wheres }) => {
  const whereClause = buildDispersionesConditions(wheres);
  const sql = `
SELECT COUNT(*) AS total
FROM logistica.maqint_dispersiones_sivale disp
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = disp.id_periodo
LEFT JOIN logistica.maqint_tarjetas_sivale t
  ON t.id_maqint_tarjeta = disp.id_tarjeta
LEFT JOIN logistica.maqint_saldos ms
  ON ms.id_maqint_saldo = disp.id_saldo
LEFT JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = ms.fk_cat_desarrollo AND d.eliminado = 0
WHERE ${whereClause}
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Conteo de reporte de dispersiones obtenido correctamente',
        notFound: 'No se encontraron dispersiones para contar',
        fail: 'countReporteDispersiones'
      }
    },
    3,
    'countReporteDispersiones'
  );
};

const selectReporteDispersiones = async ({ pool, wheres, limit, offset }) => {
  const whereClause = buildDispersionesConditions(wheres);
  const sql = SqlString.format(
    `
SELECT
  disp.id_dispersion AS idDispersion,
  disp.id_periodo AS idPeriodo,
  p.anio,
  p.semana,
  disp.id_saldo AS idSaldo,
  ms.fk_cat_desarrollo AS fkCatDesarrollo,
  d.descripcion AS desarrollo,
  disp.id_tarjeta AS idTarjeta,
  t.numero_enmascarado AS numeroTarjeta,
  t.activa AS tarjetaActiva,
  disp.monto,
  disp.fecha_dispersion AS fechaDispersion,
  disp.referencia_sivale AS referenciaSivale,
  disp.estatus
FROM logistica.maqint_dispersiones_sivale disp
LEFT JOIN logistica.maqint_periodos p
  ON p.id_maqint_periodo = disp.id_periodo
LEFT JOIN logistica.maqint_tarjetas_sivale t
  ON t.id_maqint_tarjeta = disp.id_tarjeta
LEFT JOIN logistica.maqint_saldos ms
  ON ms.id_maqint_saldo = disp.id_saldo
LEFT JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = ms.fk_cat_desarrollo AND d.eliminado = 0
WHERE ${whereClause}
ORDER BY disp.fecha_dispersion DESC, disp.id_dispersion DESC
LIMIT ? OFFSET ?
    `,
    [Number(limit), Number(offset)]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Reporte de dispersiones obtenido correctamente',
        notFound: 'No se encontraron dispersiones con los filtros seleccionados',
        fail: 'selectReporteDispersiones'
      }
    },
    3,
    'selectReporteDispersiones'
  );
};

// ==========================================
// 5. HISTORIAL DE PRECIOS DE COMBUSTIBLE
// ==========================================
const buildPreciosConditions = (wheres) => {
  const conditions = ['pc.eliminado = 0'];

  if (wheres.fkCatTipoCombustible) {
    conditions.push(SqlString.format('pc.fk_maqint_cat_tipo_combustible = ?', [wheres.fkCatTipoCombustible]));
  }
  if (wheres.fkIdCiudad) {
    conditions.push(SqlString.format('pc.fk_id_ciudad = ?', [wheres.fkIdCiudad]));
  }
  if (wheres.fechaInicio) {
    conditions.push(SqlString.format('DATE(pc.vigente_desde) >= ?', [wheres.fechaInicio]));
  }
  if (wheres.fechaFin) {
    conditions.push(SqlString.format('DATE(pc.vigente_desde) <= ?', [wheres.fechaFin]));
  }
  if (wheres.busqueda) {
    const like = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format('(tc.nombre LIKE ? OR tc.clave LIKE ? OR c.desc_ciudad LIKE ?)', [
        like,
        like,
        like
      ])
    );
  }

  return conditions.join(' AND ');
};

const countReportePrecios = async ({ pool, wheres }) => {
  const whereClause = buildPreciosConditions(wheres);
  const sql = `
SELECT COUNT(*) AS total
FROM logistica.maqint_cat_precios_combustible pc
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = pc.fk_maqint_cat_tipo_combustible AND tc.eliminado = 0
LEFT JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = pc.fk_id_ciudad
WHERE ${whereClause}
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Conteo de historial de precios obtenido correctamente',
        notFound: 'No se encontraron precios para contar',
        fail: 'countReportePrecios'
      }
    },
    3,
    'countReportePrecios'
  );
};

const selectReportePrecios = async ({ pool, wheres, limit, offset }) => {
  const whereClause = buildPreciosConditions(wheres);
  const sql = SqlString.format(
    `
SELECT
  pc.id_maqint_cat_precios_combustible AS idPrecioCombustible,
  pc.fk_maqint_cat_tipo_combustible AS fkCatTipoCombustible,
  tc.clave AS claveCombustible,
  tc.nombre AS tipoCombustible,
  pc.fk_id_ciudad AS fkIdCiudad,
  c.desc_ciudad AS ciudad,
  pc.precio_litro AS precioLitro,
  pc.vigente_desde AS vigenteDesde,
  pc.creado_en AS creadoEn
FROM logistica.maqint_cat_precios_combustible pc
LEFT JOIN logistica.maqint_cat_tipo_combustible tc
  ON tc.id_maqint_cat_tipo_combustible = pc.fk_maqint_cat_tipo_combustible AND tc.eliminado = 0
LEFT JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = pc.fk_id_ciudad
WHERE ${whereClause}
ORDER BY pc.vigente_desde DESC, pc.id_maqint_cat_precios_combustible DESC
LIMIT ? OFFSET ?
    `,
    [Number(limit), Number(offset)]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Historial de precios obtenido correctamente',
        notFound: 'No se encontraron registros de precios con los filtros seleccionados',
        fail: 'selectReportePrecios'
      }
    },
    3,
    'selectReportePrecios'
  );
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================
export const getReporteSaldos = async (req, res) => {
  let pool;
  try {
    const {
      query: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        bloqueado,
        busqueda,
        pagina = 1,
        limit = 10
      }
    } = req;

    const { pageNumber, limitNumber, offset } = parsePaginacion({ pagina, limit });

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getReporteSaldos'
      });
    }
    pool = createdPool.data;

    const wheres = {
      fkIdMaqintPeriodo,
      fkCatDesarrollo,
      fkCatTipoCombustible,
      bloqueado,
      busqueda
    };

    const countResponse = await countReporteSaldos({ pool, wheres });
    const totalRegistros = countResponse?.data?.[0]?.total ?? 0;

    if (totalRegistros === 0) {
      return responderPaginado(res, {
        pageNumber,
        limitNumber,
        totalRegistros: 0,
        entidad: [],
        mensajeVacio: 'No se encontraron registros para el reporte de saldos'
      });
    }

    const rows = await selectReporteSaldos({
      pool,
      wheres,
      limit: limitNumber,
      offset
    });

    return responderPaginado(res, {
      pageNumber,
      limitNumber,
      totalRegistros,
      entidad: rows.data || [],
      mensajeVacio: 'No se encontraron registros para el reporte de saldos'
    });
  } catch (error) {
    return handleError(res, error, 'getReporteSaldos');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const getReporteSurtidos = async (req, res) => {
  let pool;
  try {
    const {
      query: {
        idPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        canal,
        estatus,
        fechaInicio,
        fechaFin,
        busqueda,
        pagina = 1,
        limit = 10
      }
    } = req;

    const { pageNumber, limitNumber, offset } = parsePaginacion({ pagina, limit });

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getReporteSurtidos'
      });
    }
    pool = createdPool.data;

    const wheres = {
      idPeriodo,
      fkCatDesarrollo,
      fkCatTipoCombustible,
      canal,
      estatus,
      fechaInicio,
      fechaFin,
      busqueda
    };

    const countResponse = await countReporteSurtidos({ pool, wheres });
    const totalRegistros = countResponse?.data?.[0]?.total ?? 0;

    if (totalRegistros === 0) {
      return responderPaginado(res, {
        pageNumber,
        limitNumber,
        totalRegistros: 0,
        entidad: [],
        mensajeVacio: 'No se encontraron surtidos con los filtros seleccionados'
      });
    }

    const rows = await selectReporteSurtidos({
      pool,
      wheres,
      limit: limitNumber,
      offset
    });

    return responderPaginado(res, {
      pageNumber,
      limitNumber,
      totalRegistros,
      entidad: rows.data || [],
      mensajeVacio: 'No se encontraron surtidos con los filtros seleccionados'
    });
  } catch (error) {
    return handleError(res, error, 'getReporteSurtidos');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const getReporteSolicitudes = async (req, res) => {
  let pool;
  try {
    const {
      query: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        estatus,
        busqueda,
        pagina = 1,
        limit = 10
      }
    } = req;

    const { pageNumber, limitNumber, offset } = parsePaginacion({ pagina, limit });

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getReporteSolicitudes'
      });
    }
    pool = createdPool.data;

    const wheres = {
      fkIdMaqintPeriodo,
      fkCatDesarrollo,
      fkCatTipoCombustible,
      estatus,
      busqueda
    };

    const countResponse = await countReporteSolicitudes({ pool, wheres });
    const totalRegistros = countResponse?.data?.[0]?.total ?? 0;

    if (totalRegistros === 0) {
      return responderPaginado(res, {
        pageNumber,
        limitNumber,
        totalRegistros: 0,
        entidad: [],
        mensajeVacio: 'No se encontraron solicitudes con los filtros seleccionados'
      });
    }

    const rows = await selectReporteSolicitudes({
      pool,
      wheres,
      limit: limitNumber,
      offset
    });

    return responderPaginado(res, {
      pageNumber,
      limitNumber,
      totalRegistros,
      entidad: rows.data || [],
      mensajeVacio: 'No se encontraron solicitudes con los filtros seleccionados'
    });
  } catch (error) {
    return handleError(res, error, 'getReporteSolicitudes');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const getReporteDispersiones = async (req, res) => {
  let pool;
  try {
    const {
      query: {
        idPeriodo,
        idTarjeta,
        estatus,
        fechaInicio,
        fechaFin,
        busqueda,
        pagina = 1,
        limit = 10
      }
    } = req;

    const { pageNumber, limitNumber, offset } = parsePaginacion({ pagina, limit });

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getReporteDispersiones'
      });
    }
    pool = createdPool.data;

    const wheres = {
      idPeriodo,
      idTarjeta,
      estatus,
      fechaInicio,
      fechaFin,
      busqueda
    };

    const countResponse = await countReporteDispersiones({ pool, wheres });
    const totalRegistros = countResponse?.data?.[0]?.total ?? 0;

    if (totalRegistros === 0) {
      return responderPaginado(res, {
        pageNumber,
        limitNumber,
        totalRegistros: 0,
        entidad: [],
        mensajeVacio: 'No se encontraron dispersiones con los filtros seleccionados'
      });
    }

    const rows = await selectReporteDispersiones({
      pool,
      wheres,
      limit: limitNumber,
      offset
    });

    return responderPaginado(res, {
      pageNumber,
      limitNumber,
      totalRegistros,
      entidad: rows.data || [],
      mensajeVacio: 'No se encontraron dispersiones con los filtros seleccionados'
    });
  } catch (error) {
    return handleError(res, error, 'getReporteDispersiones');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const getReportePrecios = async (req, res) => {
  let pool;
  try {
    const {
      query: {
        fkCatTipoCombustible,
        fkIdCiudad,
        fechaInicio,
        fechaFin,
        busqueda,
        pagina = 1,
        limit = 10
      }
    } = req;

    const { pageNumber, limitNumber, offset } = parsePaginacion({ pagina, limit });

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getReportePrecios'
      });
    }
    pool = createdPool.data;

    const wheres = {
      fkCatTipoCombustible,
      fkIdCiudad,
      fechaInicio,
      fechaFin,
      busqueda
    };

    const countResponse = await countReportePrecios({ pool, wheres });
    const totalRegistros = countResponse?.data?.[0]?.total ?? 0;

    if (totalRegistros === 0) {
      return responderPaginado(res, {
        pageNumber,
        limitNumber,
        totalRegistros: 0,
        entidad: [],
        mensajeVacio: 'No se encontraron registros de precios con los filtros seleccionados'
      });
    }

    const rows = await selectReportePrecios({
      pool,
      wheres,
      limit: limitNumber,
      offset
    });

    return responderPaginado(res, {
      pageNumber,
      limitNumber,
      totalRegistros,
      entidad: rows.data || [],
      mensajeVacio: 'No se encontraron registros de precios con los filtros seleccionados'
    });
  } catch (error) {
    return handleError(res, error, 'getReportePrecios');
  } finally {
    if (pool) { pool.end(); }
  }
};