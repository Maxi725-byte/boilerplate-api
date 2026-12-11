// ============================================================================
// Catálogo de Activos (Maquinaria / Vehículos) - Solo lectura
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

const DB = 'ADMIN';

const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

const selectCatActivos = async ({ pool, wheres }) => {
  const conditions = ['eliminado = 0'];

  if (wheres.codigoUbicacionFracttal) {
    conditions.push(
      SqlString.format('codigo_ubicacion_fracttal = ?', [wheres.codigoUbicacionFracttal])
    );
  }

  if (wheres.busqueda) {
    const term = `%${escapeLike(wheres.busqueda)}%`;
    conditions.push(
      SqlString.format(
        '(nombre LIKE ? OR codigo_fracttal LIKE ? OR placa LIKE ? OR numero_serie LIKE ?)',
        [term, term, term, term]
      )
    );
  }

  const sql = `
SELECT
  idmaqint_cat_activo AS idMaqintCatActivo,
  codigo_ubicacion_fracttal AS codigoUbicacionFracttal,
  nombre,
  codigo_fracttal AS codigoFracttal,
  fabricante,
  modelo,
  numero_serie AS numeroSerie,
  placa
FROM logistica.maqint_cat_activos
WHERE ${conditions.join(' AND ')}
ORDER BY codigo_fracttal ASC, nombre ASC
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Catálogo de activos obtenido correctamente',
        notFound: 'No se encontraron activos registrados',
        fail: 'selectCatActivos'
      }
    },
    3,
    'selectCatActivos'
  );
};

export const getObtenerCatActivos = async (req, res) => {
  let pool;
  try {
    const { query: { busqueda, codigoUbicacionFracttal } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerCatActivos'
      });
    }
    pool = createdPool.data;

    const activos = await selectCatActivos({
      pool,
      wheres: { busqueda, codigoUbicacionFracttal }
    });
    return response(res, activos);

  } catch (error) {
    return handleError(res, error, 'getObtenerCatActivos');
  } finally {
    if (pool) { pool.end(); }
  }
};