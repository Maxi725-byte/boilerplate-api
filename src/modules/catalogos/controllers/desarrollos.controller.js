import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

const DB = 'ADMIN';

/**
 * Consulta el catálogo de desarrollos activos para dropdown.
 */
const selectCatDesarrollos = async ({ pool, fkIdCiudad }) => {
  let whereClauses = ['d.eliminado = 0'];
  let params = [];

  if (fkIdCiudad) {
    whereClauses.push('d.fk_id_ciudad = ?');
    params.push(fkIdCiudad);
  }

  const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

  const sql = SqlString.format(
    `
SELECT 
  d.idcat_desarrollos AS idCatDesarrollo,
  d.descripcion AS desarrollo,
  d.fk_id_ciudad AS fkIdCiudad,
  c.desc_ciudad AS ciudad
FROM admon_db.cat_desarrollos d
LEFT JOIN admon_db.cat_ciudades c 
  ON c.id_ciudad = d.fk_id_ciudad AND c.eliminado = 0
${whereSql}
ORDER BY d.descripcion ASC
    `,
    params
  );

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Catálogo de desarrollos obtenido correctamente',
        notFound: 'No se encontraron desarrollos disponibles',
        fail: 'selectCatDesarrollos'
      }
    },
    3,
    'selectCatDesarrollos'
  );
};

// ==========================================
// CONTROLADOR HTTP
// ==========================================

export const getObtenerCatDesarrollos = async (req, res) => {
  let pool;
  try {
    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerCatDesarrollos'
      });
    }
    pool = createdPool.data;

    const { fkIdCiudad } = req.query;

    const desarrollos = await selectCatDesarrollos({ pool, fkIdCiudad });
    return response(res, desarrollos);

  } catch (error) {
    return handleError(res, error, 'getObtenerCatDesarrollos');
  } finally {
    if (pool) { pool.end(); }
  }
};