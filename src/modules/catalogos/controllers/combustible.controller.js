// ============================================================================
// Catálogo de Tipos de Combustibles
// Nota: Por cada tipo de combustible, su precio variará según la ciudad.
// ============================================================================

// Importación de funciones necesarias para manejar conexiones, consultas SQL y respuestas HTTP
import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

// Nombre de la base de datos a la cual nos conectaremos
const DB = 'ADMIN';

// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

/**
 * Escapa los caracteres comodín (% _ \) para búsquedas con LIKE.
 * Sirve para evitar que si el usuario busca algo como "50%", el signo "%" rompa la búsqueda en MySQL.
 */
const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

/**
 * CONSULTA 1: Contar total de registros
 * ¿Por qué existe esta función?
 * Para hacer la paginación, la base de datos necesita decirle al Frontend cuántos registros existen en TOTAL.
 * Con este número, el Frontend calcula cuántas páginas debe dibujar (ejemplo: si hay 25 registros y limit es 10, habrá 3 páginas).
 */
const countTiposCombustible = async ({ pool, wheres }) => {
  // Arreglo donde guardaremos las condiciones SQL dinámicas (los WHERE)
  const conditions = [];

  // Si el usuario envió el filtro 'clave', creamos la condición SQL correspondiente
  if (wheres.clave) {
    conditions.push(SqlString.format('mctc.clave like ?', [`%${escapeLike(wheres.clave)}%`]));
  }
  // Si el usuario envió el filtro 'nombre', creamos su condición SQL
  if (wheres.nombre) {
    conditions.push(SqlString.format('mctc.nombre like ?', [`%${escapeLike(wheres.nombre)}%`]));
  }
  // Si el usuario usó el buscador general ('busqueda'), buscamos si coincide con clave O con nombre
  if (wheres.busqueda) {
    const like = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format('(mctc.clave like ? OR mctc.nombre like ?)', [like, like])
    );
  }

  // Si hay condiciones en el arreglo, las unimos con la palabra 'AND'
  const wheresClause = conditions.join(' AND ');

  // Armamos la consulta SQL de conteo (COUNT(*)) filtrando solo los registros activos (eliminado = 0)
  const sql = `
SELECT COUNT(*) AS total
FROM logistica.maqint_cat_tipo_combustible mctc
WHERE 
  mctc.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
  `;

  // Ejecutamos la consulta en la base de datos utilizando el helper centralizado handleQuery
  return handleQuery(
    pool, 
    sql, 
    {
      onFail: 'throwError', // Si ocurre un error SQL, lanza una excepción
      messages: {
        success: 'Conteo de tipos de combustible obtenido correctamente',
        notFound: 'No se encontraron registros para contar',
        fail: 'countTiposCombustible'
      }
    }, 
    3, 
    'countTiposCombustible'
  );
};

/**
 * CONSULTA 2: Obtener solo la rebanada/página de registros
 * ¿Por qué se modifica respecto a tu código anterior?
 * Antes traías TODOS los registros de la tabla. Ahora agregamos LIMIT y OFFSET para traer ÚNICAMENTE
 * los 10 registros (o los que indique 'limit') correspondientes a la página actual.
 */
const selectTiposCombustible = async ({ pool, wheres, limit, offset }) => {
  const conditions = [];

  if (wheres.clave) {
    conditions.push(SqlString.format('mctc.clave like ?', [`%${escapeLike(wheres.clave)}%`]));
  }
  if (wheres.nombre) {
    conditions.push(SqlString.format('mctc.nombre like ?', [`%${escapeLike(wheres.nombre)}%`]));
  }
  if (wheres.busqueda) {
    const like = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format('(mctc.clave like ? OR mctc.nombre like ?)', [like, like])
    );
  }

  const wheresClause = conditions.join(' AND ');

  // Usamos SqlString.format para inyectar de forma segura LIMIT y OFFSET al final del SELECT
  const sql = SqlString.format(
    `
SELECT
  mctc.id_maqint_cat_tipo_combustible AS idMaqintCatTipoCombustible,
  mctc.clave,
  mctc.nombre
FROM logistica.maqint_cat_tipo_combustible mctc
WHERE 
  mctc.eliminado = 0
  ${wheresClause ? ` AND ${wheresClause}` : ''}
ORDER BY mctc.id_maqint_cat_tipo_combustible DESC
LIMIT ? OFFSET ?
    `,
    [Number(limit), Number(offset)] // Reemplaza los dos signos '?' por el límite y el offset calculados
  );

  return handleQuery(
    pool, 
    sql, 
    {
      onFail: 'throwError',
      messages: {
        success: 'Tipos de combustible obtenidos correctamente',
        notFound: 'No se encontraron tipos de combustible',
        fail: 'selectTiposCombustible'
      }
    }, 
    3, 
    'selectTiposCombustible'
  );
};

/**
 * Obtiene un solo registro especificando su ID primario.
 * Se usa normalmente cuando el usuario hace clic en el botón de Editar para cargar los datos en el modal.
 */
const selectTipoCombustible = async ({ pool, wheres }) => {
  const sql = SqlString.format(
    `
SELECT
  mctc.id_maqint_cat_tipo_combustible AS idMaqintCatTipoCombustible,
  mctc.clave,
  mctc.nombre
FROM logistica.maqint_cat_tipo_combustible mctc
WHERE
  mctc.eliminado = 0
  AND mctc.id_maqint_cat_tipo_combustible = ?
    `,
    [wheres.idMaqintCatTipoCombustible]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Tipo de combustible obtenido correctamente',
        notFound: 'No se encontró el tipo de combustible',
        fail: 'selectTipoCombustible'
      }
    },
    3,
    'selectTipoCombustible'
  );
};

/**
 * Inserta un nuevo registro en la base de datos.
 */
const insertTipoCombustible = async ({ pool, values }) => {
  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_cat_tipo_combustible
  (clave, nombre, creado_por)
VALUES
  (?, ?, ?)
    `,
    [
      values.clave,
      values.nombre,
      values.creadoPor // ID del usuario autenticado que realiza la creación
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert', // Le indica al manejador que devuelva información de inserción
    onFail: 'throwError',
    messages: {
      success: 'Se insertó correctamente el tipo de combustible',
      notInserted: 'No se insertó el tipo de combustible',
      fail: 'insertTipoCombustible'
    },
    options: { insertId: 'idMaqintCatTipoCombustible' } // Clave primaria que devolverá la respuesta
  });
};

/**
 * Actualiza los datos de un registro existente mediante su ID.
 */
const updateTipoCombustible = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_cat_tipo_combustible
SET
  clave = ?,
  nombre = ?,
  editado_por = ?
WHERE id_maqint_cat_tipo_combustible = ? AND eliminado = 0
    `,
    [
      values.clave,
      values.nombre,
      values.editadoPor,
      wheres.idMaqintCatTipoCombustible
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update', // Le indica al manejador que devuelva filas afectadas (affectedRows)
    onFail: 'throwError',
    messages: {
      success: 'Se actualizó correctamente el tipo de combustible',
      noChanged: 'No había cambios que actualizar',
      notFound: 'No se encontró el tipo de combustible o ya fue eliminado',
      fail: 'updateTipoCombustible'
    }
  });
};

/**
 * Borrado lógico (Soft Delete): En lugar de borrar la fila físicamente, cambia 'eliminado = 1'.
 */
const deleteTipoCombustible = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_cat_tipo_combustible
SET
  eliminado = 1,
  editado_por = ?
WHERE id_maqint_cat_tipo_combustible = ? AND eliminado = 0
    `,
    [
      values.editadoPor,
      wheres.idMaqintCatTipoCombustible
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Se eliminó el tipo de combustible correctamente',
      notFound: 'No se encontró el registro o ya fue eliminado',
      fail: 'deleteTipoCombustible'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

/**
 * ENDPOINT GET PRINCIPAL: Obtiene la lista con paginación
 */
export const getObtenerTipos = async (req, res) => {
  let pool;
  try {
    // paso A: Desestructuramos los parámetros que vienen en la URL (?pagina=1&limit=10&busqueda=magna)
    // Si 'pagina' o 'limit' no vienen en la URL, les asignamos un valor por defecto (1 y 10)
    const {
      query: { clave, nombre, busqueda, pagina = 1, limit = 10 }
    } = req;

    // paso B: Validamos que 'pagina' y 'limit' sean números enteros mayores o iguales a 1
    const pageNumber = Math.max(1, parseInt(pagina, 10) || 1);
    const limitNumber = Math.max(1, parseInt(limit, 10) || 10);

    // paso C: Calculamos la fórmula matemática del OFFSET
    // Ejemplo para página 1: (1 - 1) * 10 = 0 (No se salta registros, inicia en la fila 0)
    // Ejemplo para página 2: (2 - 1) * 10 = 10 (Se salta 10 registros e inicia en la fila 10)
    const offset = (pageNumber - 1) * limitNumber;

    // paso D: Abrimos la conexión con la base de datos
    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: getObtenerTipos' 
      });
    }
    pool = createdPool.data;

    // PASO 1 DE PAGINACIÓN: Ejecutamos primero la consulta de conteo para saber cuántos hay en total
    const countResponse = await countTiposCombustible({
      pool,
      wheres: { clave, nombre, busqueda }
    });

    // Extraemos el valor del conteo total retornado por la BD
    const totalRegistros = countResponse?.data?.[0]?.total ?? 0;

    // Si la base de datos devuelve 0 resultados, optimizamos y respondemos de inmediato sin ejecutar la 2da consulta
    if (totalRegistros === 0) {
      return response(res, {
        error: false,
        message: 'No se encontraron tipos de combustible',
        data: {
          paginacion: {
            pagina: pageNumber,
            limit: limitNumber, // <--- Agregado aquí
            total: 0
          },
          entidad: [] // Arreglo vacío de datos
        }
      });
    }

    // PASO 2 DE PAGINACIÓN: Ejecutamos la consulta que trae únicamente el bloque de filas solicitado
    const tiposCombustible = await selectTiposCombustible({
      pool,
      wheres: { clave, nombre, busqueda },
      limit: limitNumber, // Le pasamos cuántas filas leer
      offset             // Le pasamos cuántas filas saltarse
    });

    // PASO 3 DE PAGINACIÓN: Retornamos la respuesta con el formato exacto que te pidieron
    return response(res, {
      error: false,
      message: 'Se obtuvieron los siguientes datos',
      data: {
        paginacion: {
          pagina: pageNumber,   // Página actual en la que está ubicado el usuario
          limit: limitNumber,   // <--- Agregado aquí
          total: totalRegistros // Cantidad total de registros encontrados en la base de datos
        },
        entidad: tiposCombustible.data || [] // Arreglo con los objetos de combustible de la página actual
      }
    });

  } catch (error) {
    // Manejador centralizado de excepciones en caso de que ocurra un fallo en la función
    return handleError(res, error, 'getObtenerTipos');
  } finally {
    // Cerramos/liberamos la conexión del pool para liberar recursos del servidor
    if (pool) { pool.end(); }
  }
};
/**
 * ENDPOINT GET POR ID
 */
export const getObtenerTipo = async (req, res) => {
  let pool;
  try {
    const {
      params: { id }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: getObtenerTipo' 
      });
    }
    pool = createdPool.data;

    const tipoCombustible = await selectTipoCombustible({
      pool,
      wheres: { idMaqintCatTipoCombustible: id }
    });

    // Retorna solo la posición 0 porque el modal del frontend espera un objeto directo, no un arreglo
    return response(res, {
      ...tipoCombustible,
      data: tipoCombustible.data?.[0] ?? {}
    });

  } catch (error) {
    return handleError(res, error, 'getObtenerTipo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT POST: Crear nuevo tipo de combustible
 */
export const postCrearTipo = async (req, res) => {
  let pool;
  try {
    const {
      body: { clave, nombre },
      token: { user: { idUsuario  } } 
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: postCrearTipo' 
      });
    }
    pool = createdPool.data;

    const insertedTipoCombustible = await insertTipoCombustible({
      pool,
      values: { clave, nombre, creadoPor: idUsuario }
    });

    return response(res, insertedTipoCombustible);

  } catch (error) {
    return handleError(res, error, 'postCrearTipo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT PUT: Actualizar registro existente
 */
export const putActualizarTipo = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { clave, nombre },
      token: { user: { idUsuario  } } 
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({ 
        status: 500, 
        message: 'Error al conectar con la base de datos en la función: putActualizarTipo' 
      });
    }
    pool = createdPool.data;

    const updatedTipoCombustible = await updateTipoCombustible({
      pool,
      values: { clave, nombre, editadoPor: idUsuario },
      wheres: { idMaqintCatTipoCombustible: id }
    });

    return response(res, updatedTipoCombustible);

  } catch (error) {
    return handleError(res, error, 'putActualizarTipo');
  } finally {
    if (pool) { pool.end(); }
  }
};

/**
 * ENDPOINT DELETE: Eliminar registro (Soft delete)
 */
export const deleteEliminarTipo = async (req, res) => {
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
        message: 'Error al conectar con la base de datos en la función: deleteEliminarTipo' 
      });
    }
    pool = createdPool.data;

    const deletedTipoCombustible = await deleteTipoCombustible({
      pool,
      values: { editadoPor: idUsuario },
      wheres: { idMaqintCatTipoCombustible: id }
    });

    return response(res, deletedTipoCombustible);
  } catch (error) {
    return handleError(res, error, 'deleteEliminarTipo');
  } finally {
    if (pool) { pool.end(); }
  }
};