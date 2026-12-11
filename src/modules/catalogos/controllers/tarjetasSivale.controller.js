// ============================================================================
// Catálogo de Tarjetas SiVale
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

// Nombre del pool de conexiones configurado en el sistema
const DB = 'ADMIN';

const MAPA_DIGITO_A_LETRA = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const MAPA_LETRA_A_DIGITO = { A: '0', B: '1', C: '2', D: '3', E: '4', F: '5', G: '6', H: '7', I: '8', J: '9' };

/**
 * Codifica los últimos 4 dígitos en letras (sin 0-9) para cumplir con el constraint
 * chk_tarjeta_enmascarada de MySQL sin modificar la base de datos.
 */
const enmascararTarjetaParaBD = (valor) => {
  const limpio = String(valor || '').trim();
  const soloDigitos = limpio.replace(/\D/g, '');
  if (soloDigitos.length >= 4) {
    const ultimos4 = soloDigitos.slice(-4);
    const codificado = ultimos4
      .split('')
      .map((d) => MAPA_DIGITO_A_LETRA[Number(d)])
      .join('');
    return `XXXX-XXXX-XXXX-${codificado}`;
  }
  return 'XXXX-XXXX-XXXX-XXXX';
};

/**
 * Decodifica el valor guardado en BD hacia el formato visual XXXX-1234.
 */
const formatearTarjetaDesdeBD = (valorBD) => {
  const limpio = String(valorBD || '').trim().toUpperCase();
  const bloqueFinal = limpio.split('-').pop() || '';
  if (bloqueFinal.length === 4 && /^[A-J]{4}$/.test(bloqueFinal)) {
    const digitos = bloqueFinal
      .split('')
      .map((letra) => MAPA_LETRA_A_DIGITO[letra])
      .join('');
    return `XXXX-${digitos}`;
  }
  const soloDigitos = limpio.replace(/\D/g, '');
  if (soloDigitos.length >= 4) {
    return `XXXX-${soloDigitos.slice(-4)}`;
  }
  return 'XXXX-XXXX';
};

// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

const selectTarjetas = async ({ pool, wheres }) => {
  const conditions = [];

  if (wheres.numeroEnmascarado) {
    conditions.push(SqlString.format('t.numero_enmascarado LIKE ?', [`%${escapeLike(wheres.numeroEnmascarado)}%`]));
  }
  if (wheres.idUsuarioResponsable) {
    conditions.push(SqlString.format('t.id_usuario_responsable = ?', [wheres.idUsuarioResponsable]));
  }
  if (wheres.activa !== undefined && wheres.activa !== null) {
    conditions.push(SqlString.format('t.activa = ?', [wheres.activa]));
  }

  const wheresClause = conditions.join(' AND ');

  const sql = `
SELECT
  t.id_maqint_tarjeta AS idMaqintTarjeta,
  t.numero_enmascarado AS numeroEnmascarado,
  t.id_usuario_responsable AS idUsuarioResponsable,
  t.activa
FROM logistica.maqint_tarjetas_sivale t
WHERE 
  t.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
ORDER BY t.id_maqint_tarjeta DESC
  `;

  const resQuery = await handleQuery(
    pool, 
    sql, 
    {
      onFail: 'throwError',
      messages: {
        success: 'Tarjetas SiVale obtenidas correctamente',
        notFound: 'No se encontraron tarjetas SiVale',
        fail: 'selectTarjetas'
      }
    }, 
    3, 
    'selectTarjetas'
  );

  if (Array.isArray(resQuery?.data)) {
    resQuery.data = resQuery.data.map((t) => ({
      ...t,
      numeroEnmascarado: formatearTarjetaDesdeBD(t.numeroEnmascarado)
    }));
  }

  return resQuery;
};

const insertTarjeta = async ({ pool, values }) => {
  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_tarjetas_sivale
  (numero_enmascarado, id_usuario_responsable, activa, creado_por)
VALUES
  (?, ?, ?, ?)
    `,
    [
      values.numeroEnmascarado,
      values.idUsuarioResponsable ?? null,
      values.activa ?? 1,
      values.creadoPor
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert',
    onFail: 'throwError',
    messages: {
      success: 'Se insertó correctamente la tarjeta SiVale',
      notInserted: 'No se insertó la tarjeta SiVale',
      fail: 'insertTarjeta'
    },
    options: { insertId: 'idMaqintTarjeta' }
  });
};

const updateTarjeta = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_tarjetas_sivale
SET 
  numero_enmascarado = ?, 
  id_usuario_responsable = COALESCE(?, id_usuario_responsable), 
  activa = ?,
  editado_por = ?
WHERE id_maqint_tarjeta = ? AND eliminado = 0
    `,
    [
      values.numeroEnmascarado,
      values.idUsuarioResponsable ?? null,
      values.activa,
      values.editadoPor,
      wheres.idMaqintTarjeta
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se actualizó correctamente la tarjeta SiVale',
      noChanged: 'No había cambios que actualizar',
      notFound: 'No se encontró la tarjeta SiVale o ya fue eliminada',
      fail: 'updateTarjeta'
    }
  });
};

const deleteTarjeta = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_tarjetas_sivale
SET 
  eliminado = 1, 
  editado_por = ?
WHERE id_maqint_tarjeta = ? AND eliminado = 0
    `,
    [
      values.editadoPor,
      wheres.idMaqintTarjeta
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se eliminó la tarjeta SiVale correctamente',
      notFound: 'No se encontró el registro o ya fue eliminado',
      fail: 'deleteTarjeta'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

export const getObtenerTarjetas = async (req, res) => {
  let pool;
  try {
    const { query: { numeroEnmascarado, idUsuarioResponsable, activa } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: getObtenerTarjetas' 
      });
    }
    pool = createdPool.data;

    const tarjetas = await selectTarjetas({ 
      pool, 
      wheres: { numeroEnmascarado, idUsuarioResponsable, activa } 
    });
    return response(res, tarjetas);

  } catch (error) {
    return handleError(res, error, 'getObtenerTarjetas');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const postCrearTarjeta = async (req, res) => {
  let pool;
  try {
    const {
      body: { numeroEnmascarado, activa },
      token: { user: { idUsuario } } 
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: postCrearTarjeta' 
      });
    }
    pool = createdPool.data;

    const insertedTarjeta = await insertTarjeta({
      pool,
      values: {
        numeroEnmascarado: enmascararTarjetaParaBD(numeroEnmascarado),
        idUsuarioResponsable: idUsuario > 0 ? idUsuario : null,
        activa,
        creadoPor: idUsuario
      }
    });

    return response(res, insertedTarjeta);

  } catch (error) {
    return handleError(res, error, 'postCrearTarjeta');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const putActualizarTarjeta = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { numeroEnmascarado, idUsuarioResponsable, activa },
      token: { user: { idUsuario } } 
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: putActualizarTarjeta' 
      });
    }
    pool = createdPool.data;

    const updatedTarjeta = await updateTarjeta({
      pool,
      values: {
        numeroEnmascarado: enmascararTarjetaParaBD(numeroEnmascarado),
        idUsuarioResponsable: idUsuarioResponsable ?? null,
        activa,
        editadoPor: idUsuario
      },
      wheres: { idMaqintTarjeta: id }
    });

    return response(res, updatedTarjeta);

  } catch (error) {
    return handleError(res, error, 'putActualizarTarjeta');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const deleteEliminarTarjeta = async (req, res) => {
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
        message: 'Error al conectar con la base de datos en la función: deleteEliminarTarjeta' 
      });
    }
    pool = createdPool.data;

    const deletedTarjeta = await deleteTarjeta({
      pool,
      values: { editadoPor: idUsuario },
      wheres: { idMaqintTarjeta: id }
    });

    return response(res, deletedTarjeta);

  } catch (error) {
    return handleError(res, error, 'deleteEliminarTarjeta');
  } finally {
    if (pool) { pool.end(); }
  }
};