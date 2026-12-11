// ============================================================================
// Solicitudes Semanales de Combustible
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

// Nombre del pool de conexiones configurado en el sistema
const DB = 'ADMIN';

// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

/**
- Escapa los caracteres comodín (% _ \) para búsquedas con LIKE.
- Previene que el texto ingresado por el usuario distorsione la búsqueda.
 */
const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

/**
- Consulta las solicitudes semanales aplicando filtros dinámicos y paginación.
 */
const selectSolicitudes = async ({ pool, wheres, pagina, page, limit = 10 }) => {
  const conditions = [];

  if (wheres.fkIdMaqintPeriodo) {
    conditions.push(SqlString.format('s.fk_id_maqint_periodo = ?', [wheres.fkIdMaqintPeriodo]));
  }
  if (wheres.fkCatDesarrollo) {
    conditions.push(SqlString.format('s.fk_cat_desarrollo = ?', [wheres.fkCatDesarrollo]));
  }
  if (wheres.fkCatTipoCombustible) {
    conditions.push(SqlString.format('s.fk_cat_tipo_combustible = ?', [wheres.fkCatTipoCombustible]));
  }
  if (wheres.estatus) {
    conditions.push(SqlString.format('s.estatus = ?', [wheres.estatus]));
  }
  if (wheres.needle) {
    const likeNeedle = `%${escapeLike(wheres.needle)}%`;
    conditions.push(
      SqlString.format(
        '(d.descripcion LIKE ? OR tc.nombre LIKE ? OR s.justificacion LIKE ?)',
        [likeNeedle, likeNeedle, likeNeedle]
      )
    );
  }

  const wheresClause = conditions.join(' AND ');
  const hayPaginacion = Boolean(pagina || page);
  const pageNum = Math.max(1, Number(pagina || page) || 1);
  const limitNum = Math.max(1, Number(limit) || 10);
  const offset = (pageNum - 1) * limitNum;

  const sqlCount = `
SELECT COUNT(*) AS total
FROM logistica.maqint_solicitudes_semanales s
LEFT JOIN admon_db.cat_desarrollos d ON s.fk_cat_desarrollo = d.idcat_desarrollos
LEFT JOIN logistica.maqint_cat_tipo_combustible tc ON s.fk_cat_tipo_combustible = tc.id_maqint_cat_tipo_combustible
WHERE 
  s.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
  `;

  const resCount = await handleQuery(
    pool,
    sqlCount,
    {
      onFail: 'throwError',
      messages: { fail: 'selectSolicitudesCount' }
    },
    3,
    'selectSolicitudesCount'
  );
  const total = Number(resCount?.data?.[0]?.total ?? 0);

  const sqlBase = `
SELECT
  s.id_maqint_solicitud AS idMaqintSolicitud,
  s.fk_id_maqint_periodo AS fkIdMaqintPeriodo,
  s.fk_cat_desarrollo AS fkCatDesarrollo,
  d.descripcion AS desarrollo,
  s.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  tc.nombre AS tipoCombustible,
  s.id_usuario_solicita AS idUsuarioSolicita,
  s.monto_solicitado AS litrosSolicitados,
  s.justificacion,
  s.estatus,
  s.monto_autorizado AS litrosAutorizados,
  s.id_usuario_revisa AS idUsuarioRevisa,
  s.fecha_revision AS fechaRevision,
  s.comentario_revision AS comentarioRevision
FROM logistica.maqint_solicitudes_semanales s
LEFT JOIN admon_db.cat_desarrollos d ON s.fk_cat_desarrollo = d.idcat_desarrollos
LEFT JOIN logistica.maqint_cat_tipo_combustible tc ON s.fk_cat_tipo_combustible = tc.id_maqint_cat_tipo_combustible
WHERE 
  s.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
ORDER BY s.id_maqint_solicitud DESC
  `;

  const sql = hayPaginacion
    ? SqlString.format(`${sqlBase}\nLIMIT ? OFFSET ?`, [limitNum, offset])
    : sqlBase;

  const resSolicitudes = await handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Solicitudes obtenidas correctamente',
        notFound: 'No se encontraron solicitudes semanales',
        fail: 'selectSolicitudes'
      }
    },
    3,
    'selectSolicitudes'
  );

  return {
    ...resSolicitudes,
    data: {
      solicitudesSemanales: resSolicitudes?.data || [],
      paginacion: {
        pagina: pageNum,
        limit: hayPaginacion ? limitNum : total || limitNum,
        total
      }
    }
  };
};

/**
- Consulta las solicitudes semanales de un período específico.
 */
const selectSolicitudesPorPeriodo = async ({ pool, wheres }) => {
  const sql = SqlString.format(
    `
SELECT
  s.id_maqint_solicitud AS idMaqintSolicitud,
  s.fk_id_maqint_periodo AS fkIdMaqintPeriodo,
  s.fk_cat_desarrollo AS fkCatDesarrollo,
  s.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  s.id_usuario_solicita AS idUsuarioSolicita,
  s.monto_solicitado AS litrosSolicitados,
  s.justificacion,
  s.estatus,
  s.monto_autorizado AS litrosAutorizados,
  s.id_usuario_revisa AS idUsuarioRevisa,
  s.fecha_revision AS fechaRevision,
  s.comentario_revision AS comentarioRevision
FROM logistica.maqint_solicitudes_semanales s
WHERE 
  s.fk_id_maqint_periodo = ? AND s.eliminado = 0
ORDER BY s.id_maqint_solicitud DESC
    `,
    [wheres.idPeriodo || null]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Solicitudes del período obtenidas correctamente',
        notFound: 'No se encontraron solicitudes para este período',
        fail: 'selectSolicitudesPorPeriodo'
      }
    },
    3,
    'selectSolicitudesPorPeriodo'
  );
};

/**
- Inserta una nueva solicitud semanal en la base de datos.
 */
const insertSolicitud = async ({ pool, values }) => {
  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_solicitudes_semanales
  (fk_id_maqint_periodo, fk_cat_desarrollo, fk_cat_tipo_combustible, id_usuario_solicita, monto_solicitado, justificacion, estatus, creado_por)
VALUES
  (?, ?, ?, ?, ?, ?, 'BORRADOR', ?)
    `,
    [
      values.fkIdMaqintPeriodo ?? null,
      values.fkCatDesarrollo ?? null,
      values.fkCatTipoCombustible ?? null,
      values.idUsuarioSolicita ?? null,
      values.montoSolicitado ?? null,
      values.justificacion ?? null,
      values.creadoPor
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert',
    onFail: 'throwError',
    messages: {
      success: 'Solicitud semanal registrada correctamente',
      notInserted: 'No se insertó la solicitud semanal',
      fail: 'insertSolicitud'
    },
    options: { insertId: 'idMaqintSolicitud' }
  });
};

/**
- Actualiza los datos de una solicitud semanal existente.
 */
const updateSolicitud = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_solicitudes_semanales
SET 
  fk_cat_desarrollo = ?, 
  fk_cat_tipo_combustible = ?, 
  monto_solicitado = ?,
  justificacion = ?,
  editado_por = ?
WHERE id_maqint_solicitud = ? AND eliminado = 0
    `,
    [
      values.fkCatDesarrollo ?? null,
      values.fkCatTipoCombustible ?? null,
      values.montoSolicitado ?? 0,
      values.justificacion ?? null,
      values.editadoPor,
      wheres.idMaqintSolicitud
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Solicitud semanal actualizada correctamente',
      noChanged: 'No había cambios que actualizar',
      notFound: 'No se encontró la solicitud o ya fue eliminada',
      fail: 'updateSolicitud'
    }
  });
};

/**
- Actualiza la revisión (aprobación, aprobación parcial, ajuste o rechazo) de una solicitud semanal.
 */
const updateRevisarSolicitud = async ({ pool, values, wheres }) => {
  let estatusFinal = String(values.estatus || '').trim();
  let montoFinal = null;

  if (
    estatusFinal === 'APROBADA' ||
    estatusFinal === 'APROBADA_PARCIAL' ||
    estatusFinal === 'APROBADA PARCIAL'
  ) {
    montoFinal = Number(values.montoAutorizado ?? 0);
  }

  const sql = SqlString.format(
    `
UPDATE logistica.maqint_solicitudes_semanales
SET 
  estatus = ?, 
  monto_autorizado = ?, 
  id_usuario_revisa = ?, 
  fecha_revision = NOW(), 
  comentario_revision = ?,
  editado_por = ?
WHERE id_maqint_solicitud = ? AND eliminado = 0
    `,
    [
      estatusFinal,
      montoFinal,
      values.idUsuarioRevisa ?? null,
      values.comentarioRevision ?? null,
      values.editadoPor,
      wheres.idMaqintSolicitud
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Revisión de solicitud registrada correctamente',
      noChanged: 'No había cambios que actualizar en la revisión',
      notFound: 'No se encontró la solicitud o ya fue eliminada',
      fail: 'updateRevisarSolicitud'
    }
  });
};

/**
- Realiza un Soft Delete (eliminado lógico) cambiando el estado de eliminado a 1.
 */
const deleteSolicitud = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_solicitudes_semanales
SET 
  eliminado = 1, 
  editado_por = ?
WHERE id_maqint_solicitud = ? AND eliminado = 0
    `,
    [
      values.editadoPor,
      wheres.idMaqintSolicitud
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Solicitud eliminada correctamente',
      notFound: 'No se encontró el registro o ya fue eliminado',
      fail: 'deleteSolicitud'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

/**
- Endpoint GET: Obtiene la lista de solicitudes semanales.
 */
export const getObtenerSolicitudes = async (req, res) => {
  let pool;
  try {
    const {
      query: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        estatus,
        pagina,
        page,
        limit,
        needle
      }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerSolicitudes'
      });
    }
    pool = createdPool.data;

    const solicitudes = await selectSolicitudes({
      pool,
      wheres: { fkIdMaqintPeriodo, fkCatDesarrollo, fkCatTipoCombustible, estatus, needle },
      pagina,
      page,
      limit: limit || 10
    });
    return response(res, solicitudes);
  } catch (error) {
    return handleError(res, error, 'getObtenerSolicitudes');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint GET: Obtiene las solicitudes semanales de un período específico.
 */
export const getObtenerSolicitudesPorPeriodo = async (req, res) => {
  let pool;
  try {
    const { params: { idPeriodo } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerSolicitudesPorPeriodo'
      });
    }
    pool = createdPool.data;

    const solicitudes = await selectSolicitudesPorPeriodo({
      pool,
      wheres: { idPeriodo }
    });
    return response(res, solicitudes);
  } catch (error) {
    return handleError(res, error, 'getObtenerSolicitudesPorPeriodo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint POST: Crea una nueva solicitud semanal.
 */
export const postCrearSolicitud = async (req, res) => {
  let pool;
  try {
    const {
      body: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        montoSolicitado,
        justificacion
      },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: postCrearSolicitud'
      });
    }
    pool = createdPool.data;

    const insertedSolicitud = await insertSolicitud({
      pool,
      values: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        idUsuarioSolicita: idUsuario,
        montoSolicitado,
        justificacion,
        creadoPor: idUsuario
      }
    });

    return response(res, insertedSolicitud);
  } catch (error) {
    return handleError(res, error, 'postCrearSolicitud');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint PUT: Actualiza una solicitud semanal existente por su ID.
 */
export const putActualizarSolicitud = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { fkCatDesarrollo, fkCatTipoCombustible, montoSolicitado, justificacion },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: putActualizarSolicitud'
      });
    }
    pool = createdPool.data;

    const updatedSolicitud = await updateSolicitud({
      pool,
      values: {
        fkCatDesarrollo,
        fkCatTipoCombustible,
        montoSolicitado,
        justificacion,
        editadoPor: idUsuario
      },
      wheres: { idMaqintSolicitud: id }
    });

    return response(res, updatedSolicitud);
  } catch (error) {
    return handleError(res, error, 'putActualizarSolicitud');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint PUT: Registra la revisión de una solicitud semanal por su ID.
 */
export const putRevisarSolicitud = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { estatus, montoAutorizado, comentarioRevision },
      token: { user: { idUsuario } }
    } = req;

    if (!idUsuario) {
      throw new CustomError({
        status: 400,
        message: 'No se identificó el usuario que realiza la revisión'
      });
    }

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: putRevisarSolicitud'
      });
    }
    pool = createdPool.data;

    const reviewedSolicitud = await updateRevisarSolicitud({
      pool,
      values: {
        estatus,
        montoAutorizado,
        idUsuarioRevisa: idUsuario,
        comentarioRevision,
        editadoPor: idUsuario
      },
      wheres: { idMaqintSolicitud: id }
    });

    return response(res, reviewedSolicitud);
  } catch (error) {
    return handleError(res, error, 'putRevisarSolicitud');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint DELETE: Marca un registro como eliminado (Soft Delete) por su ID.
 */
export const deleteEliminarSolicitud = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: deleteEliminarSolicitud'
      });
    }
    pool = createdPool.data;

    const deletedSolicitud = await deleteSolicitud({
      pool,
      values: { editadoPor: idUsuario },
      wheres: { idMaqintSolicitud: id }
    });

    return response(res, deletedSolicitud);
  } catch (error) {
    return handleError(res, error, 'deleteEliminarSolicitud');
  } finally {
    if (pool) { pool.end(); }
  }
};