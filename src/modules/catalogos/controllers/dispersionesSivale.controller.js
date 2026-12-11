// ============================================================================
// Dispersiones SiVale
// Nota: Una dispersión asigna un monto a una tarjeta SiVale dentro de un período y un saldo.
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

// Nombre del pool de conexiones configurado en el sistema
const DB = 'ADMIN';

// ==========================================
// HELPERS INTERNOS
// ==========================================

/**
- Escapa los caracteres comodín (% _ \) para búsquedas con LIKE.
- Previene que el texto ingresado por el usuario distorsione la búsqueda.
 */
const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

/**
- Consulta las dispersiones SiVale aplicando filtros dinámicos.
 */
const selectDispersionesSivale = async ({ pool, wheres }) => {
  const conditions = [];

  if (wheres.idPeriodo) {
    conditions.push(SqlString.format('mds.id_periodo = ?', [wheres.idPeriodo]));
  }
  if (wheres.idTarjeta) {
    conditions.push(SqlString.format('mds.id_tarjeta = ?', [wheres.idTarjeta]));
  }
  if (wheres.estatus) {
    conditions.push(SqlString.format('mds.estatus = ?', [wheres.estatus]));
  }
  if (wheres.referenciaSivale) {
    conditions.push(SqlString.format('mds.referencia_sivale LIKE ?', [`%${escapeLike(wheres.referenciaSivale)}%`]));
  }

  const wheresClause = conditions.join(' AND ');

  const sql = `
SELECT
  mds.id_dispersion AS idDispersion,
  mds.id_periodo AS idPeriodo,
  mds.id_saldo AS idSaldo,
  mds.id_tarjeta AS idTarjeta,
  t.numero_enmascarado AS numeroEnmascarado,
  ms.fk_cat_desarrollo AS fkCatDesarrollo,
  ms.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  mds.monto,
  mds.fecha_dispersion AS fechaDispersion,
  mds.referencia_sivale AS referenciaSivale,
  mds.estatus,
  mds.id_usuario_autoriza AS idUsuarioAutoriza
FROM logistica.maqint_dispersiones_sivale mds
LEFT JOIN logistica.maqint_tarjetas_sivale t
  ON t.id_maqint_tarjeta = mds.id_tarjeta
LEFT JOIN logistica.maqint_saldos ms
  ON ms.id_maqint_saldo = mds.id_saldo
WHERE 
  mds.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
ORDER BY mds.id_dispersion DESC
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Dispersiones SiVale obtenidas correctamente',
        notFound: 'No se encontraron dispersiones SiVale',
        fail: 'selectDispersionesSivale'
      }
    },
    3,
    'selectDispersionesSivale'
  );
};

/**
- Valida que la bolsa de saldo exista, no esté bloqueada, tenga saldo disponible suficiente
- y cuente con una solicitud semanal aprobada en el período.
 */
const validarDisponibilidadSaldo = async ({ pool, idPeriodo, idSaldo, montoRequerido }) => {
  const montoNum = Number(montoRequerido || 0);
  if (montoNum <= 0) {
    throw new CustomError({
      status: 400,
      message: 'El monto a dispersar debe ser mayor a $0.00'
    });
  }

  const sqlSaldo = SqlString.format(
    `SELECT
       id_maqint_saldo AS idMaqintSaldo,
       fk_id_maqint_periodo AS fkIdMaqintPeriodo,
       fk_cat_desarrollo AS fkCatDesarrollo,
       fk_cat_tipo_combustible AS fkCatTipoCombustible,
       saldo_disponible AS saldoDisponible,
       bloqueado
     FROM logistica.maqint_saldos
     WHERE id_maqint_saldo = ? AND eliminado = 0
     LIMIT 1`,
    [idSaldo]
  );

  const resSaldo = await handleQuery(pool, sqlSaldo, { onFail: 'throwError' }, 3, 'validarDisponibilidadSaldo');
  const bolsa = resSaldo?.data?.[0];

  if (!bolsa) {
    throw new CustomError({
      status: 404,
      message: 'No se encontró la bolsa de saldo seleccionada'
    });
  }

  if (idPeriodo && Number(bolsa.fkIdMaqintPeriodo) !== Number(idPeriodo)) {
    throw new CustomError({
      status: 400,
      message: 'La bolsa de saldo seleccionada no pertenece al período activo'
    });
  }

  if (Number(bolsa.bloqueado) === 1) {
    throw new CustomError({
      status: 400,
      message: 'La bolsa de saldo se encuentra bloqueada y no permite dispersiones'
    });
  }

  const saldoDisponible = Number(bolsa.saldoDisponible ?? 0);
  if (saldoDisponible < montoNum) {
    throw new CustomError({
      status: 400,
      message: `Saldo insuficiente en la bolsa ($${saldoDisponible.toFixed(2)} disponibles vs $${montoNum.toFixed(2)} solicitados)`
    });
  }

  const sqlSolicitud = SqlString.format(
    `SELECT COUNT(*) AS aprobadas
     FROM logistica.maqint_solicitudes_semanales
     WHERE fk_id_maqint_periodo = ?
       AND fk_cat_desarrollo = ?
       AND fk_cat_tipo_combustible = ?
       AND estatus IN ('APROBADA', 'APROBADA_PARCIAL', 'APROBADA PARCIAL')
       AND eliminado = 0`,
    [bolsa.fkIdMaqintPeriodo, bolsa.fkCatDesarrollo, bolsa.fkCatTipoCombustible]
  );

  const resSolicitud = await handleQuery(pool, sqlSolicitud, { onFail: 'throwError' }, 3, 'validarSolicitudAprobada');
  const aprobadas = Number(resSolicitud?.data?.[0]?.aprobadas ?? 0);

  if (aprobadas === 0) {
    throw new CustomError({
      status: 400,
      message: 'No existe una solicitud semanal aprobada para este desarrollo y combustible en el período'
    });
  }
};

/**
- Descuenta o revierte monto_consumido en logistica.maqint_saldos y bloquea si llega a 0.
 */
const ajustarConsumoSaldo = async ({ pool, idSaldo, deltaMonto, editadoPor }) => {
  if (!idSaldo || !deltaMonto) return;

  const sql = SqlString.format(
    `
UPDATE logistica.maqint_saldos
SET
  monto_consumido = GREATEST(0, monto_consumido + ?),
  bloqueado = CASE
    WHEN (monto_asignado + monto_ampliado - GREATEST(0, monto_consumido + ?)) <= 0 THEN 1
    ELSE bloqueado
  END,
  editado_por = ?
WHERE id_maqint_saldo = ? AND eliminado = 0
    `,
    [deltaMonto, deltaMonto, editadoPor, idSaldo]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Saldo actualizado con la dispersión',
      noChanged: 'Sin cambios en saldo',
      notFound: 'No se encontró la bolsa de saldo',
      fail: 'ajustarConsumoSaldo'
    }
  });
};

/**
- Inserta una nueva dispersión SiVale.
 */
const insertDispersionSivale = async ({ pool, values }) => {
  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_dispersiones_sivale
  (id_periodo, id_saldo, id_tarjeta, monto, fecha_dispersion, referencia_sivale, id_usuario_autoriza, creado_por)
VALUES
  (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      values.idPeriodo,
      values.idSaldo,
      values.idTarjeta,
      values.monto,
      values.fechaDispersion,
      values.referenciaSivale,
      values.idUsuarioAutoriza,
      values.creadoPor
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert',
    onFail: 'throwError',
    messages: {
      success: 'Se insertó correctamente la dispersión SiVale',
      notInserted: 'No se insertó la dispersión SiVale',
      fail: 'insertDispersionSivale'
    },
    options: { insertId: 'idDispersion' }
  });
};

/**
- Actualiza una dispersión SiVale existente.
 */
const updateDispersionSivale = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_dispersiones_sivale
SET
  monto = ?,
  fecha_dispersion = ?,
  referencia_sivale = ?,
  estatus = ?,
  id_usuario_autoriza = ?,
  editado_por = ?
WHERE id_dispersion = ? AND eliminado = 0
    `,
    [
      values.monto,
      values.fechaDispersion,
      values.referenciaSivale,
      values.estatus,
      values.idUsuarioAutoriza,
      values.editadoPor,
      wheres.idDispersion
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se actualizó correctamente la dispersión SiVale',
      noChanged: 'No había cambios que actualizar',
      notFound: 'No se encontró la dispersión SiVale o ya fue eliminada',
      fail: 'updateDispersionSivale'
    }
  });
};

/**
- Realiza un Soft Delete (eliminado lógico) cambiando el estado de eliminado a 1.
 */
const deleteDispersionSivale = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_dispersiones_sivale
SET
  eliminado = 1,
  editado_por = ?
WHERE id_dispersion = ? AND eliminado = 0
    `,
    [
      values.editadoPor,
      wheres.idDispersion
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se eliminó la dispersión SiVale correctamente',
      notFound: 'No se encontró el registro o ya fue eliminado',
      fail: 'deleteDispersionSivale'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

/**
- Endpoint GET: Obtiene la lista de dispersiones SiVale.
 */
export const getObtenerDispersiones = async (req, res) => {
  let pool;
  try {
    const { query: { idPeriodo, idTarjeta, estatus, referenciaSivale } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerDispersiones'
      });
    }
    pool = createdPool.data;

    const dispersiones = await selectDispersionesSivale({
      pool,
      wheres: { idPeriodo, idTarjeta, estatus, referenciaSivale }
    });
    return response(res, dispersiones);

  } catch (error) {
    return handleError(res, error, 'getObtenerDispersiones');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint POST: Crea una nueva dispersión SiVale.
 */
export const postCrearDispersion = async (req, res) => {
  let pool;
  try {
    const {
      body: { idPeriodo, idSaldo, idTarjeta, monto, fechaDispersion, referenciaSivale, idUsuarioAutoriza },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: postCrearDispersion'
      });
    }
    pool = createdPool.data;

    await validarDisponibilidadSaldo({
      pool,
      idPeriodo,
      idSaldo,
      montoRequerido: monto
    });

    const insertedDispersion = await insertDispersionSivale({
      pool,
      values: {
        idPeriodo,
        idSaldo,
        idTarjeta,
        monto,
        fechaDispersion,
        referenciaSivale,
        idUsuarioAutoriza: idUsuarioAutoriza ?? idUsuario,
        creadoPor: idUsuario
      }
    });

    await ajustarConsumoSaldo({
      pool,
      idSaldo,
      deltaMonto: Number(monto || 0),
      editadoPor: idUsuario
    });

    return response(res, insertedDispersion);

  } catch (error) {
    return handleError(res, error, 'postCrearDispersion');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint PUT: Actualiza una dispersión SiVale existente por su ID.
 */
export const putActualizarDispersion = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { monto, fechaDispersion, referenciaSivale, estatus, idUsuarioAutoriza },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: putActualizarDispersion'
      });
    }
    pool = createdPool.data;

    const sqlPrev = SqlString.format(
      `SELECT id_saldo AS idSaldo, id_periodo AS idPeriodo, monto
       FROM logistica.maqint_dispersiones_sivale
       WHERE id_dispersion = ? AND eliminado = 0
       LIMIT 1`,
      [id]
    );
    const resPrev = await handleQuery(pool, sqlPrev, { onFail: 'throwError' }, 3, 'putActualizarDispersion');
    const prev = resPrev?.data?.[0];

    if (!prev) {
      throw new CustomError({
        status: 404,
        message: 'No se encontró la dispersión SiVale o ya fue eliminada'
      });
    }

    const diferencia = Number(monto || 0) - Number(prev.monto || 0);
    if (diferencia > 0 && prev.idSaldo) {
      await validarDisponibilidadSaldo({
        pool,
        idPeriodo: prev.idPeriodo,
        idSaldo: prev.idSaldo,
        montoRequerido: diferencia
      });
    }

    const updatedDispersion = await updateDispersionSivale({
      pool,
      values: {
        monto,
        fechaDispersion,
        referenciaSivale,
        estatus,
        idUsuarioAutoriza: idUsuarioAutoriza ?? idUsuario,
        editadoPor: idUsuario
      },
      wheres: { idDispersion: id }
    });

    if (prev.idSaldo && diferencia !== 0) {
      await ajustarConsumoSaldo({
        pool,
        idSaldo: prev.idSaldo,
        deltaMonto: diferencia,
        editadoPor: idUsuario
      });
    }

    return response(res, updatedDispersion);

  } catch (error) {
    return handleError(res, error, 'putActualizarDispersion');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
- Endpoint DELETE: Marca un registro como eliminado (Soft Delete) por su ID.
 */
export const deleteEliminarDispersion = async (req, res) => {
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
        message: 'Error al conectar con la base de datos en la función: deleteEliminarDispersion'
      });
    }
    pool = createdPool.data;

    const sqlPrev = SqlString.format(
      `SELECT id_saldo AS idSaldo, monto
       FROM logistica.maqint_dispersiones_sivale
       WHERE id_dispersion = ? AND eliminado = 0
       LIMIT 1`,
      [id]
    );
    const resPrev = await handleQuery(pool, sqlPrev, { onFail: 'throwError' }, 3, 'deleteEliminarDispersion');
    const prev = resPrev?.data?.[0];

    const deletedDispersion = await deleteDispersionSivale({
      pool,
      values: { editadoPor: idUsuario },
      wheres: { idDispersion: id }
    });

    if (prev?.idSaldo) {
      await ajustarConsumoSaldo({
        pool,
        idSaldo: prev.idSaldo,
        deltaMonto: -Number(prev.monto || 0),
        editadoPor: idUsuario
      });
    }

    return response(res, deletedDispersion);

  } catch (error) {
    return handleError(res, error, 'deleteEliminarDispersion');
  } finally {
    if (pool) { pool.end(); }
  }
};