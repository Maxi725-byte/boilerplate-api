// ============================================================================
// Catálogo de Períodos
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

// Nombre de la base de datos a la cual nos conectaremos
const DB = 'ADMIN';

// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

/**
 * Consulta la lista de períodos aplicando filtros dinámicos.
 */
const selectPeriodos = async ({ pool, wheres }) => {
  const conditions = [];

  if (wheres.anio) {
    conditions.push(SqlString.format('mp.anio = ?', [wheres.anio]));
  }
  if (wheres.semana) {
    conditions.push(SqlString.format('mp.semana = ?', [wheres.semana]));
  }
  if (wheres.estatus) {
    conditions.push(SqlString.format('mp.estatus LIKE ?', [`%${escapeLike(wheres.estatus)}%`]));
  }
  if (wheres.fechaInicio) {
    conditions.push(SqlString.format('mp.fecha_inicio >= ?', [wheres.fechaInicio]));
  }
  if (wheres.fechaFin) {
    conditions.push(SqlString.format('mp.fecha_fin <= ?', [wheres.fechaFin]));
  }

  const wheresClause = conditions.join(' AND ');

  const sql = `
SELECT
  mp.id_maqint_periodo AS idMaqintPeriodo,
  mp.anio,
  mp.semana,
  mp.fecha_inicio AS fechaInicio,
  mp.fecha_fin AS fechaFin,
  mp.estatus,
  mp.fecha_cierre AS fechaCierre,
  mp.id_usuario_cierre AS idUsuarioCierre
FROM logistica.maqint_periodos mp
WHERE 
  mp.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
ORDER BY mp.id_maqint_periodo DESC
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Períodos obtenidos correctamente',
        notFound: 'No se encontraron períodos',
        fail: 'selectPeriodos'
      }
    },
    3,
    'selectPeriodos'
  );
};

/**
 * Consulta el período actualmente abierto ('ABIERTO').
 */
const selectPeriodoActivo = async ({ pool }) => {
  const sql = `
SELECT
  mp.id_maqint_periodo AS idMaqintPeriodo,
  mp.anio,
  mp.semana,
  mp.fecha_inicio AS fechaInicio,
  mp.fecha_fin AS fechaFin,
  mp.estatus
FROM logistica.maqint_periodos mp
WHERE 
  mp.estatus = 'ABIERTO' AND mp.eliminado = 0
LIMIT 1
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Período activo obtenido correctamente',
        notFound: 'No hay ningún período activo actualmente',
        fail: 'selectPeriodoActivo'
      }
    },
    3,
    'selectPeriodoActivo'
  );
};

/**
 * Inserta un nuevo período (se crea por defecto en estatus 'PROGRAMACION').
 */
const insertPeriodo = async ({ pool, values }) => {
  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_periodos
  (anio, semana, fecha_inicio, fecha_fin, creado_por)
VALUES
  (?, ?, ?, ?, ?)
    `,
    [
      values.anio,
      values.semana,
      values.fechaInicio,
      values.fechaFin,
      values.creadoPor
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert',
    onFail: 'throwError',
    messages: {
      success: 'Se insertó correctamente el período',
      notInserted: 'No se insertó el período',
      fail: 'insertPeriodo'
    },
    options: { insertId: 'idMaqintPeriodo' }
  });
};

/**
 * Actualiza los datos de un período existente.
 */
const updatePeriodo = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_periodos
SET
  anio = ?,
  semana = ?,
  fecha_inicio = ?,
  fecha_fin = ?,
  editado_por = ?
WHERE id_maqint_periodo = ? AND eliminado = 0
    `,
    [
      values.anio,
      values.semana,
      values.fechaInicio,
      values.fechaFin,
      values.editadoPor,
      wheres.idMaqintPeriodo
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se actualizó correctamente el período',
      noChanged: 'No había cambios que actualizar',
      notFound: 'No se encontró el período o ya fue eliminado',
      fail: 'updatePeriodo'
    }
  });
};

/**
 * Cierra un período cambiando su estatus a 'CERRADO' y registrando la fecha de cierre.
 */
const updateCerrarPeriodo = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_periodos
SET
  estatus = 'CERRADO',
  fecha_cierre = NOW(),
  id_usuario_cierre = ?,
  editado_por = ?
WHERE id_maqint_periodo = ? AND eliminado = 0
    `,
    [
      values.idUsuarioCierre,
      values.editadoPor,
      wheres.idMaqintPeriodo
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se cerró el período correctamente',
      noChanged: 'El período ya se encontraba cerrado',
      notFound: 'No se encontró el período o ya fue eliminado',
      fail: 'updateCerrarPeriodo'
    }
  });
};

/**
 * Borrado lógico (Soft Delete): En lugar de borrar la fila físicamente, cambia 'eliminado = 1'.
 */
const deletePeriodo = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_periodos
SET
  eliminado = 1,
  editado_por = ?
WHERE id_maqint_periodo = ? AND eliminado = 0
    `,
    [
      values.editadoPor,
      wheres.idMaqintPeriodo
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se eliminó el período correctamente',
      notFound: 'No se encontró el período o ya fue eliminado',
      fail: 'deletePeriodo'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

/**
 * ENDPOINT GET PRINCIPAL: Obtiene la lista de períodos
 */
export const getObtenerPeriodos = async (req, res) => {
  let pool;
  try {
    const { query: { anio, semana, estatus, fechaInicio, fechaFin } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerPeriodos'
      });
    }
    pool = createdPool.data;

    const periodos = await selectPeriodos({
      pool,
      wheres: { anio, semana, estatus, fechaInicio, fechaFin }
    });

    return response(res, periodos);

  } catch (error) {
    return handleError(res, error, 'getObtenerPeriodos');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT GET PERIODO ACTIVO
 */
export const getObtenerPeriodoActivo = async (req, res) => {
  let pool;
  try {
    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerPeriodoActivo'
      });
    }
    pool = createdPool.data;

    const periodoActivo = await selectPeriodoActivo({ pool });
    return response(res, periodoActivo);

  } catch (error) {
    return handleError(res, error, 'getObtenerPeriodoActivo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT POST: Crear nuevo período
 */
export const postCrearPeriodo = async (req, res) => {
  let pool;
  try {
    const {
      body: { anio, semana, fechaInicio, fechaFin },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: postCrearPeriodo'
      });
    }
    pool = createdPool.data;

    const insertedPeriodo = await insertPeriodo({
      pool,
      values: { anio, semana, fechaInicio, fechaFin, creadoPor: idUsuario }
    });

    return response(res, insertedPeriodo);

  } catch (error) {
    return handleError(res, error, 'postCrearPeriodo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT PUT: Actualizar período existente
 */
export const putActualizarPeriodo = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { anio, semana, fechaInicio, fechaFin },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: putActualizarPeriodo'
      });
    }
    pool = createdPool.data;

    const updatedPeriodo = await updatePeriodo({
      pool,
      values: { anio, semana, fechaInicio, fechaFin, editadoPor: idUsuario },
      wheres: { idMaqintPeriodo: id }
    });

    return response(res, updatedPeriodo);

  } catch (error) {
    return handleError(res, error, 'putActualizarPeriodo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT PUT: Cerrar período existente
 */
export const putCerrarPeriodo = async (req, res) => {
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
        message: 'Error al conectar con la base de datos en la función: putCerrarPeriodo'
      });
    }
    pool = createdPool.data;

    const closedPeriodo = await updateCerrarPeriodo({
      pool,
      values: { idUsuarioCierre: idUsuario > 0 ? idUsuario : null, editadoPor: idUsuario },
      wheres: { idMaqintPeriodo: id }
    });

    return response(res, closedPeriodo);

  } catch (error) {
    return handleError(res, error, 'putCerrarPeriodo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT DELETE: Eliminar período (Soft delete)
 */
export const deleteEliminarPeriodo = async (req, res) => {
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
        message: 'Error al conectar con la base de datos en la función: deleteEliminarPeriodo'
      });
    }
    pool = createdPool.data;

    const deletedPeriodo = await deletePeriodo({
      pool,
      values: { editadoPor: idUsuario },
      wheres: { idMaqintPeriodo: id }
    });

    return response(res, deletedPeriodo);

  } catch (error) {
    return handleError(res, error, 'deleteEliminarPeriodo');
  } finally {
    if (pool) { pool.end(); }
  }
};