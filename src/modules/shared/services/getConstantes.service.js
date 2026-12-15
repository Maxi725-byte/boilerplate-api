import {
  getPoolConnection,
  onSuccessAsObject,
  executeQuery
} from '@services/dbConnection.service';
import { DB } from '@environment';

const DB_SERVER = 'SERVER1';

const selectParametrosGenerales = ({ connection, wheres }) => {

  const { parametroVarchar } = wheres;
  const sql = connection.format(
    `
      SELECT 
        parametro_num numValue,
        parametro_descripcion stringValue,
        parametro_json jsonValue,
        parametro_dec decimalValue,
        parametro_boolean booleanValue

      FROM ${DB.ADMIN}.cat_parametros_generales
      WHERE eliminado = 0
      AND parametro_varchar = ?
      AND (grupo = -1 OR grupo IS NULL)
    `, [parametroVarchar]
  );

  return executeQuery(
    connection,
    sql,
    {
      onSuccess: onSuccessAsObject({
        destroyIfNoData: true,
        message404: `No se encontró el parámetro general con el nombre: ${parametroVarchar}`
      }),
      onFailmessage: 'Error al consultar el parámetro general, en la fn: getParametroGeneral'
    }
  );
};

export const getParametroGeneral = async (parametroVarchar, _connection = null) => {

  let connection = null;
  let needDestroy = false;

  if (_connection == null) {

    needDestroy = true;
    connection = await getPoolConnection(DB_SERVER);

    if (connection instanceof Error) {
      return {
        error: true,
        message: `Error en la conexión a la base de datos ${DB} en la fn: getParametroGeneral`,
        data: connection.toString()
      }
    };

  } else {
    connection = _connection;
  };

  const result = await selectParametrosGenerales({
    connection,
    wheres: { parametroVarchar }
  });

  if (result.error) { return result; }

  if (needDestroy) { await connection.destroy() };

  return result;

};
