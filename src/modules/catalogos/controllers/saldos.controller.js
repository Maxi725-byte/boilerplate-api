// ============================================================================
// Catálogo de Saldos
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

// Nombre del pool de conexiones configurado en el sistema
const DB = 'ADMIN';
const TECHO_PRESUPUESTAL_SEMANAL = 160000;

const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');
// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

/**
 * Consulta la lista de saldos aplicando filtros dinámicos.
 */
const selectSaldos = async ({ pool, wheres }) => {
  const conditions = [];

  if (wheres.fkIdMaqintPeriodo) {
    conditions.push(SqlString.format('ms.fk_id_maqint_periodo = ?', [wheres.fkIdMaqintPeriodo]));
  }
  if (wheres.fkCatDesarrollo) {
    conditions.push(SqlString.format('ms.fk_cat_desarrollo = ?', [wheres.fkCatDesarrollo]));
  }
  if (wheres.fkCatTipoCombustible) {
    conditions.push(SqlString.format('ms.fk_cat_tipo_combustible = ?', [wheres.fkCatTipoCombustible]));
  }
  if (wheres.fkIdMaqintSolicitud) {
    conditions.push(SqlString.format('ms.fk_id_maqint_solicitud = ?', [wheres.fkIdMaqintSolicitud]));
  }
  if (wheres.bloqueado !== undefined && wheres.bloqueado !== null) {
    conditions.push(SqlString.format('ms.bloqueado = ?', [wheres.bloqueado]));
  }

  const wheresClause = conditions.join(' AND ');

  const sql = `
SELECT
  ms.id_maqint_saldo AS idMaqintSaldo,
  ms.fk_id_maqint_periodo AS fkIdMaqintPeriodo,
  ms.fk_cat_desarrollo AS fkCatDesarrollo,
  d.descripcion AS desarrollo,
  d.fk_id_ciudad AS fkIdCiudad,
  c.desc_ciudad AS ciudad,
  ms.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  ms.fk_id_maqint_solicitud AS fkIdMaqintSolicitud,
  ms.monto_asignado AS montoAsignado,
  ms.monto_ampliado AS montoAmpliado,
  ms.monto_consumido AS montoConsumido,
  ms.saldo_disponible AS saldoDisponible,
  ms.bloqueado
FROM logistica.maqint_saldos ms
INNER JOIN admon_db.cat_desarrollos d
  ON d.idcat_desarrollos = ms.fk_cat_desarrollo AND d.eliminado = 0
INNER JOIN admon_db.cat_ciudades c
  ON c.id_ciudad = d.fk_id_ciudad AND c.id_ciudad IN (8, 34, 47)
WHERE 
  ms.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
ORDER BY ms.id_maqint_saldo DESC
  `;

  return handleQuery(
    pool, 
    sql, 
    {
      onFail: 'throwError',
      messages: {
        success: 'Saldos obtenidos correctamente',
        notFound: 'No se encontraron saldos',
        fail: 'selectSaldos'
      }
    }, 
    3, 
    'selectSaldos'
  );
};

/**
 * Consulta un saldo por su ID.
 */
const selectSaldoPorId = async ({ pool, wheres }) => {
  const sql = SqlString.format(
    `
SELECT
  ms.id_maqint_saldo AS idMaqintSaldo,
  ms.fk_id_maqint_periodo AS fkIdMaqintPeriodo,
  ms.fk_cat_desarrollo AS fkCatDesarrollo,
  ms.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  ms.fk_id_maqint_solicitud AS fkIdMaqintSolicitud,
  ms.monto_asignado AS montoAsignado,
  ms.monto_ampliado AS montoAmpliado,
  ms.monto_consumido AS montoConsumido,
  ms.saldo_disponible AS saldoDisponible,
  ms.bloqueado
FROM logistica.maqint_saldos ms
WHERE 
  ms.id_maqint_saldo = ? AND ms.eliminado = 0
LIMIT 1
    `,
    [wheres.idMaqintSaldo]
  );

  return handleQuery(
    pool, 
    sql, 
    {
      onFail: 'throwError',
      messages: {
        success: 'Saldo obtenido correctamente',
        notFound: 'No se encontró el saldo',
        fail: 'selectSaldoPorId'
      }
    }, 
    3, 
    'selectSaldoPorId'
  );
};

/**
 * Valida que el total asignado en un período no exceda el techo semanal de $160,000
 * y que no exista una bolsa duplicada para la misma combinación (período + desarrollo + combustible).
 */
const validarTechoSemanalYDuplicado = async ({
  pool,
  fkIdMaqintPeriodo,
  fkCatDesarrollo,
  fkCatTipoCombustible,
  montoAsignadoNuevo
}) => {
  const sqlResumen = SqlString.format(
    `
SELECT
  IFNULL(SUM(monto_asignado), 0) AS totalAsignadoPeriodo,
  SUM(
    CASE
      WHEN fk_cat_desarrollo = ? AND fk_cat_tipo_combustible = ? THEN 1
      ELSE 0
    END
  ) AS existeBolsa
FROM logistica.maqint_saldos
WHERE fk_id_maqint_periodo = ?
  AND eliminado = 0
    `,
    [fkCatDesarrollo, fkCatTipoCombustible, fkIdMaqintPeriodo]
  );

  const resResumen = await handleQuery(
    pool,
    sqlResumen,
    {
      onFail: 'throwError',
      messages: {
        success: 'Validación de techo presupuestal realizada',
        notFound: 'Sin bolsas previas en el período',
        fail: 'validarTechoSemanalYDuplicado'
      }
    },
    3,
    'validarTechoSemanalYDuplicado'
  );

  const fila = resResumen?.data?.entidad?.[0] || resResumen?.data?.[0] || {};
  const existeBolsa = Number(fila.existeBolsa || 0) > 0;

  if (existeBolsa) {
    throw new CustomError({
      status: 400,
      message: 'Ya existe una bolsa para este período, desarrollo y combustible. Utiliza la ampliación (PUT) para incrementar su saldo.'
    });
  }

  const totalAsignadoActual = Number(fila.totalAsignadoPeriodo || 0);
  const montoNuevo = Number(montoAsignadoNuevo || 0);
  const disponibleTecho = Math.max(0, TECHO_PRESUPUESTAL_SEMANAL - totalAsignadoActual);

  if (totalAsignadoActual + montoNuevo > TECHO_PRESUPUESTAL_SEMANAL) {
    throw new CustomError({
      status: 400,
      message: disponibleTecho === 0
        ? `Ya se alcanzó el techo semanal asignado de $${TECHO_PRESUPUESTAL_SEMANAL.toLocaleString('es-MX')}. Amplía una bolsa existente para agregar presupuesto extra.`
        : `El monto excede el techo presupuestal semanal de $${TECHO_PRESUPUESTAL_SEMANAL.toLocaleString('es-MX')}. Solo quedan $${disponibleTecho.toLocaleString('es-MX')} disponibles por asignar.`
    });
  }
};

/**
 * Inserta un nuevo registro de saldo en la base de datos.
 */
const insertSaldo = async ({ pool, values }) => {
  await validarTechoSemanalYDuplicado({
    pool,
    fkIdMaqintPeriodo: values.fkIdMaqintPeriodo,
    fkCatDesarrollo: values.fkCatDesarrollo,
    fkCatTipoCombustible: values.fkCatTipoCombustible,
    montoAsignadoNuevo: values.montoAsignado ?? 0
  });

  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_saldos
  (
    fk_id_maqint_periodo,
    fk_cat_desarrollo,
    fk_cat_tipo_combustible,
    fk_id_maqint_solicitud,
    monto_asignado,
    monto_ampliado,
    monto_consumido,
    bloqueado,
    creado_por
  )
VALUES
  (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      values.fkIdMaqintPeriodo,
      values.fkCatDesarrollo,
      values.fkCatTipoCombustible,
      values.fkIdMaqintSolicitud ?? null,
      values.montoAsignado ?? 0,
      values.montoAmpliado ?? 0,
      values.montoConsumido ?? 0,
      values.bloqueado ?? 0,
      values.creadoPor
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert',
    onFail: 'throwError',
    messages: {
      success: 'Se insertó correctamente el saldo',
      notInserted: 'No se insertó el saldo',
      fail: 'insertSaldo'
    },
    options: { insertId: 'idMaqintSaldo' }
  });
};

/**
 * Actualiza la información de un saldo existente.
 * Los montos y 'bloqueado' son obligatorios en el PUT (los exige el archivo de rules),
 * para no sobrescribir valores guardados con un valor por defecto.
 */
const updateSaldo = async ({ pool, values, wheres }) => {
  const disponibleResultante =
    Number(values.montoAsignado || 0) +
    Number(values.montoAmpliado || 0) -
    Number(values.montoConsumido || 0);

  // Solo se bloquea automáticamente cuando no queda saldo disponible (<= 0);
  // si queda saldo (> 0), respeta el bloqueo manual enviado (0 o 1).
  const bloqueadoFinal = disponibleResultante <= 0 ? 1 : Number(values.bloqueado ?? 0);

  const sql = SqlString.format(
    `
UPDATE logistica.maqint_saldos
SET
  fk_id_maqint_periodo = ?,
  fk_cat_desarrollo = ?,
  fk_cat_tipo_combustible = ?,
  fk_id_maqint_solicitud = ?,
  monto_asignado = ?,
  monto_ampliado = ?,
  monto_consumido = ?,
  bloqueado = ?,
  editado_por = ?
WHERE id_maqint_saldo = ? AND eliminado = 0
    `,
    [
      values.fkIdMaqintPeriodo,
      values.fkCatDesarrollo,
      values.fkCatTipoCombustible,
      values.fkIdMaqintSolicitud ?? null,
      values.montoAsignado,
      values.montoAmpliado,
      values.montoConsumido,
      bloqueadoFinal,
      values.editadoPor,
      wheres.idMaqintSaldo
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se actualizó correctamente el saldo',
      noChanged: 'No había cambios que actualizar',
      notFound: 'No se encontró el saldo o ya fue eliminado',
      fail: 'updateSaldo'
    }
  });
};

/**
 * Realiza un Soft Delete (eliminado lógico) cambiando el estado de eliminado a 1.
 */
const deleteSaldo = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_saldos
SET
  eliminado = 1,
  editado_por = ?
WHERE id_maqint_saldo = ? AND eliminado = 0
    `,
    [
      values.editadoPor,
      wheres.idMaqintSaldo
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update', // Se usa 'update' porque no se borra la fila físicamente
    onFail: 'throwError',
    messages: {
      success: 'Se eliminó el saldo correctamente',
      notFound: 'No se encontró el registro o ya fue eliminado',
      fail: 'deleteSaldo'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

/**
 * Endpoint GET: Obtiene la lista de saldos.
 */
export const getObtenerSaldos = async (req, res) => {
  let pool;
  try {
    const { 
      query: { fkIdMaqintPeriodo, fkCatDesarrollo, fkCatTipoCombustible, fkIdMaqintSolicitud, bloqueado } 
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: getObtenerSaldos' 
      });
    }
    pool = createdPool.data;

    const saldos = await selectSaldos({ 
      pool, 
      wheres: { fkIdMaqintPeriodo, fkCatDesarrollo, fkCatTipoCombustible, fkIdMaqintSolicitud, bloqueado } 
    });
    return response(res, saldos);

  } catch (error) {
    return handleError(res, error, 'getObtenerSaldos');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * Endpoint GET: Obtiene un saldo por su ID.
 */
export const getObtenerSaldoPorId = async (req, res) => {
  let pool;
  try {
    const { params: { id } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: getObtenerSaldoPorId' 
      });
    }
    pool = createdPool.data;

    const saldo = await selectSaldoPorId({ pool, wheres: { idMaqintSaldo: id } });
    return response(res, saldo);

  } catch (error) {
    return handleError(res, error, 'getObtenerSaldoPorId');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * Endpoint POST: Crea un nuevo saldo.
 */
export const postCrearSaldo = async (req, res) => {
  let pool;
  try {
    const {
      body: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        fkIdMaqintSolicitud,
        montoAsignado,
        montoAmpliado,
        montoConsumido,
        bloqueado
      },
      // Extrae el ID del usuario desencriptado del JWT por tokenMiddleware
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: postCrearSaldo' 
      });
    }
    pool = createdPool.data;

    const insertedSaldo = await insertSaldo({
      pool,
      values: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        fkIdMaqintSolicitud,
        montoAsignado,
        montoAmpliado,
        montoConsumido,
        bloqueado,
        creadoPor: idUsuario
      }
    });

    return response(res, insertedSaldo);

  } catch (error) {
    return handleError(res, error, 'postCrearSaldo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * Endpoint PUT: Actualiza un saldo existente por su ID.
 */
export const putActualizarSaldo = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        fkIdMaqintSolicitud,
        montoAsignado,
        montoAmpliado,
        montoConsumido,
        bloqueado
      },
      // Extrae el ID del usuario desencriptado del JWT por tokenMiddleware
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: putActualizarSaldo' 
      });
    }
    pool = createdPool.data;

    const updatedSaldo = await updateSaldo({
      pool,
      values: {
        fkIdMaqintPeriodo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        fkIdMaqintSolicitud,
        montoAsignado,
        montoAmpliado,
        montoConsumido,
        bloqueado,
        editadoPor: idUsuario
      },
      wheres: { idMaqintSaldo: id }
    });

    return response(res, updatedSaldo);

  } catch (error) {
    return handleError(res, error, 'putActualizarSaldo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * Endpoint DELETE: Marca un registro como eliminado (Soft Delete) por su ID.
 */
export const deleteEliminarSaldo = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      // Extrae el ID del usuario desencriptado del JWT por tokenMiddleware
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: deleteEliminarSaldo' 
      });
    }
    pool = createdPool.data;

    const deletedSaldo = await deleteSaldo({
      pool,
      values: { editadoPor: idUsuario },
      wheres: { idMaqintSaldo: id }
    });

    return response(res, deletedSaldo);

  } catch (error) {
    return handleError(res, error, 'deleteEliminarSaldo');
  } finally {
    if (pool) { pool.end(); }
  }
};