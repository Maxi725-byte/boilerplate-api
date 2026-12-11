import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

const DB = 'ADMIN';

/**
 * Consulta el catálogo de ciudades especificas (Cancún: 8, Playa del Carmen: 34, Tulum: 47).
 */
const selectCatCiudades = async ({ pool }) => {
  const idsCiudadesPermitidas = [8, 34, 47];

  const sql = SqlString.format(
    `
SELECT 
  id_ciudad AS fkIdCiudad,
  desc_ciudad AS ciudad
FROM admon_db.cat_ciudades
WHERE id_ciudad IN (?)
ORDER BY desc_ciudad ASC
    `,
    [idsCiudadesPermitidas]
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: { 
        success: 'Catálogo de ciudades obtenido correctamente',
        notFound: 'No se encontraron ciudades disponibles',
        fail: 'selectCatCiudades'
      }
    },
    3,
    'selectCatCiudades'
  );
};

// ==========================================
// CONTROLADOR HTTP
// ==========================================

export const getObtenerCatCiudades = async (req, res) => {
  let pool;
  try {
    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerCatCiudades'
      });
    }
    pool = createdPool.data;

    const ciudades = await selectCatCiudades({ pool });
    return response(res, ciudades);

  } catch (error) {
    return handleError(res, error, 'getObtenerCatCiudades');
  } finally {
    if (pool) { pool.end(); }
  }
};