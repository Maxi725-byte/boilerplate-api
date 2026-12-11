// ============================================================================
// Catálogo de Precios de Combustibles
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

const DB = 'ADMIN';

// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

/**
 * Consulta los precios de combustible aplicando filtros dinámicos,
 * resolviendo período por vigencia y obra/desarrollo desde surtidos/catálogo sin alterar BD.
 */
const selectPreciosCombustible = async ({ pool, wheres }) => {
  const conditions = [];

  const idPrecio = wheres.idMaqintCatPreciosCombustible || wheres.id;
  if (idPrecio) {
    conditions.push(SqlString.format('mcpc.id_maqint_cat_precios_combustible = ?', [idPrecio]));
  }

  if (wheres.fkMaqintCatTipoCombustible) {
    conditions.push(SqlString.format('mcpc.fk_maqint_cat_tipo_combustible = ?', [wheres.fkMaqintCatTipoCombustible]));
  }
  if (wheres.fkIdCiudad) {
    conditions.push(SqlString.format('mcpc.fk_id_ciudad = ?', [wheres.fkIdCiudad]));
  }
  if (wheres.vigenteDesde) {
    conditions.push(SqlString.format('mcpc.vigente_desde >= ?', [wheres.vigenteDesde]));
  }

  const wheresClause = conditions.join(' AND ');

  const sql = `
SELECT
  mcpc.id_maqint_cat_precios_combustible AS idMaqintCatPreciosCombustible,
  mcpc.fk_maqint_cat_tipo_combustible AS fkMaqintCatTipoCombustible,
  mctc.nombre AS tipoCombustible,
  mcpc.fk_id_ciudad AS fkIdCiudad,
  cc.desc_ciudad AS ciudad,
  mcpc.precio_litro AS precioLitro,
  mcpc.vigente_desde AS vigenteDesde,
  (
    SELECT CONCAT('Semana ', mp.semana, ', ', mp.anio)
    FROM logistica.maqint_periodos mp
    WHERE DATE(mcpc.vigente_desde) BETWEEN mp.fecha_inicio AND mp.fecha_fin
      AND mp.eliminado = 0
    ORDER BY mp.id_maqint_periodo DESC
    LIMIT 1
  ) AS periodo,
  (
    SELECT cd.descripcion
    FROM logistica.maqint_surtidos s
    INNER JOIN admon_db.cat_desarrollos cd
      ON cd.idcat_desarrollos = s.fk_cat_desarrollo
    WHERE s.fk_cat_tipo_combustible = mcpc.fk_maqint_cat_tipo_combustible
      AND cd.fk_id_ciudad = mcpc.fk_id_ciudad
      AND s.eliminado = 0
    ORDER BY
      ABS(TIMESTAMPDIFF(SECOND, s.fecha_carga, mcpc.vigente_desde)) ASC,
      s.id_surtido DESC
    LIMIT 1
  ) AS desarrollo
FROM logistica.maqint_cat_precios_combustible mcpc
INNER JOIN logistica.maqint_cat_tipo_combustible mctc 
  ON mcpc.fk_maqint_cat_tipo_combustible = mctc.id_maqint_cat_tipo_combustible
INNER JOIN admon_db.cat_ciudades cc 
  ON mcpc.fk_id_ciudad = cc.id_ciudad
WHERE 
  mcpc.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
ORDER BY mcpc.id_maqint_cat_precios_combustible DESC, mcpc.vigente_desde DESC
  `;

  return handleQuery(
    pool, 
    sql, 
    {
      onFail: 'throwError',
      messages: {
        success: 'Precios de combustible obtenidos correctamente',
        notFound: 'No se encontraron precios de combustible',
        fail: 'selectPreciosCombustible'
      }
    }, 
    3, 
    'selectPreciosCombustible'
  );
};

/**
 * Inserta un nuevo precio de combustible.
 */
const insertPrecioCombustible = async ({ pool, values }) => {
  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_cat_precios_combustible
  (fk_maqint_cat_tipo_combustible, fk_id_ciudad, precio_litro, vigente_desde, creado_por)
VALUES
  (?, ?, ?, ?, ?)
    `,
    [
      values.fkMaqintCatTipoCombustible,
      values.fkIdCiudad,
      values.precioLitro,
      values.vigenteDesde,
      values.creadoPor
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert',
    onFail: 'throwError',
    messages: {
      success: 'Se insertó correctamente el precio de combustible',
      notInserted: 'No se insertó el precio de combustible',
      fail: 'insertPrecioCombustible'
    },
    options: { insertId: 'idMaqintCatPreciosCombustible' }
  });
};

/**
 * Actualiza un precio de combustible existente.
 */
const updatePrecioCombustible = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_cat_precios_combustible
SET
  fk_maqint_cat_tipo_combustible = ?,
  fk_id_ciudad = ?,
  precio_litro = ?,
  vigente_desde = ?,
  editado_por = ?
WHERE id_maqint_cat_precios_combustible = ? AND eliminado = 0
    `,
    [
      values.fkMaqintCatTipoCombustible,
      values.fkIdCiudad,
      values.precioLitro,
      values.vigenteDesde,
      values.editadoPor,
      wheres.idMaqintCatPreciosCombustible
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se actualizó correctamente el precio de combustible',
      noChanged: 'No había cambios que actualizar',
      notFound: 'No se encontró el precio o ya fue eliminado',
      fail: 'updatePrecioCombustible'
    }
  });
};

/**
 * Borrado lógico de un precio de combustible.
 */
const deletePrecioCombustible = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_cat_precios_combustible
SET
  eliminado = 1,
  editado_por = ?
WHERE id_maqint_cat_precios_combustible = ? AND eliminado = 0
    `,
    [
      values.editadoPor,
      wheres.idMaqintCatPreciosCombustible
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se eliminó el precio de combustible correctamente',
      notFound: 'No se encontró el registro o ya fue eliminado',
      fail: 'deletePrecioCombustible'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

export const getObtenerPrecios = async (req, res) => {
  let pool;
  try {
    const { query: { fkMaqintCatTipoCombustible, fkIdCiudad, vigenteDesde } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: getObtenerPrecios' 
      });
    }
    pool = createdPool.data;

    const precios = await selectPreciosCombustible({ 
      pool, 
      wheres: { fkMaqintCatTipoCombustible, fkIdCiudad, vigenteDesde } 
    });
    return response(res, precios);

  } catch (error) {
    return handleError(res, error, 'getObtenerPrecios');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const getObtenerPrecioPorId = async (req, res) => {
  let pool;
  try {
    const { params: { id } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: getObtenerPrecioPorId' 
      });
    }
    pool = createdPool.data;

    const precio = await selectPreciosCombustible({ 
      pool, 
      wheres: { idMaqintCatPreciosCombustible: id } 
    });

    return response(res, {
      ...precio,
      data: precio.data?.[0] ?? {}
    });

  } catch (error) {
    return handleError(res, error, 'getObtenerPrecioPorId');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const postCrearPrecio = async (req, res) => {
  let pool;
  try {
    const {
      body: { fkMaqintCatTipoCombustible, fkIdCiudad, precioLitro, vigenteDesde },
      token: { user: { idUsuario  } }   
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: postCrearPrecio' 
      });
    }
    pool = createdPool.data;

    const insertedPrecio = await insertPrecioCombustible({
      pool,
      values: { 
        fkMaqintCatTipoCombustible, 
        fkIdCiudad, 
        precioLitro, 
        vigenteDesde, 
        creadoPor: idUsuario 
      }
    });

    return response(res, insertedPrecio);

  } catch (error) {
    return handleError(res, error, 'postCrearPrecio');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const putActualizarPrecio = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { fkMaqintCatTipoCombustible, fkIdCiudad, precioLitro, vigenteDesde },
      token: { user: { idUsuario  } } 
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: putActualizarPrecio' 
      });
    }
    pool = createdPool.data;

    const updatedPrecio = await updatePrecioCombustible({
      pool,
      values: { 
        fkMaqintCatTipoCombustible, 
        fkIdCiudad, 
        precioLitro, 
        vigenteDesde, 
        editadoPor: idUsuario 
      },
      wheres: { idMaqintCatPreciosCombustible: id }
    });

    return response(res, updatedPrecio);

  } catch (error) {
    return handleError(res, error, 'putActualizarPrecio');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const deleteEliminarPrecio = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      token: { user: { idUsuario  } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: deleteEliminarPrecio' 
      });
    }
    pool = createdPool.data;

    const deletedPrecio = await deletePrecioCombustible({
      pool,
      values: { editadoPor: idUsuario },
      wheres: { idMaqintCatPreciosCombustible: id }
    });

    return response(res, deletedPrecio);
  } catch (error) {
    return handleError(res, error, 'deleteEliminarPrecio');
  } finally {
    if (pool) { pool.end(); }
  }
};
