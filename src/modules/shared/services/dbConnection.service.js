import { DateTime } from 'luxon';
import mysql from 'mysql2/promise';
import { DATABASES } from '@environment';
const SERVER_CONFIG = DATABASES.MYSQL;


//* Manejadores de conexion
export const getConnection = (key = null, extraOptions = {}) => {// Obtiene una conexión a la base de datos según la clave proporcionada

  const isValidConnection = Object.prototype.hasOwnProperty.call(SERVER_CONFIG, key);
  if (!isValidConnection) throw new Error(`La conexión ${key} no existe en el archivo de configuración`);

  const { [key]: { HOST, USER, PASSWORD } } = SERVER_CONFIG;

  return mysql.createPool({ host: HOST, user: USER, password: PASSWORD, ...extraOptions });

};
export const getPoolConnection = async (key = null, extraOptions = {}) => {// Obtiene una conexión de un pool a la base de datos según la clave proporcionada
  try {
    const pool = getConnection(key, extraOptions)
    return await pool.getConnection()
  } catch (error) {
    return error
  };
};

//* Manejadores de respuestas
export const onSuccessAsArray = (params = {}) => {// Maneja la respuesta de una consulta y devuelve un array
  const {
    message404 = 'No se encontraron datos',
    destroyIfNoData = false
  } = params;
  return async (connection, rows, message = 'Consulta exitosa') => {
    await connection.release()
    if (rows?.length === 0) {
      if (destroyIfNoData == true) { await connection.destroy() }
      return {
        error: destroyIfNoData,
        message: message404,
        data: [],
        hasData: false
      };
    };
    return {
      error: false,
      message: message,
      data: rows,
      hasData: true
    };
  };
};
export const onSuccessAsObject = (params = {}) => {// Maneja la respuesta de una consulta y devuelve un objeto
  const {
    message404 = 'No se encontraron datos',
    destroyIfNoData = false
  } = params;
  return async (connection, rows, message = 'Consulta exitosa') => {
    await connection.release();
    if (rows.length === 0) {
      if (destroyIfNoData == true) { await connection.destroy() }
      return {
        error: destroyIfNoData,
        message: message404,
        data: {},
        hasData: false
      }
    };
    return {
      error: false,
      message: message,
      data: rows[0],
      hasData: true
    };
  };
};
export const onSuccessUpdate = (messages = {}) => {// Maneja la respuesta de actualización de un único registro y devuelve un objeto con el resultado
  const {
    updateMessage = 'Se actualizó con éxito',
    noChangedMessage = 'No había nada que actualizar',
    notFound = 'No se encontró nada para actualizar'
  } = messages;

  return async (connection, rows, message) => {
    await connection.release();
    const { affectedRows, changedRows } = rows;
    if (affectedRows === 1) {
      if (changedRows === 1) {
        return {
          error: false,
          message: updateMessage ?? message,
          data: [],
          hasData: true, // se enconto
          hasChanged: true,  // se modifico 
        };
      } else {
        return {
          error: false,
          message: noChangedMessage,
          data: [],
          hasData: true,
          hasChanged: false,
        };
      };
    } else {
      return {
        error: true,
        message: notFound,
        data: [],
        hasData: false,
        hasChanged: false,
      };
    };
  };
};
export const onSuccessMultipleUpdate = (messages = {}) => {// Maneja la respuesta de actualización múltiple y devuelve un objeto con el resultado
  const {
    updateMessage = 'Se actualizó con éxito',
    noChangedMessage = 'No había nada que actualizar',
    notFound = 'No se encontró nada para actualizar'
  } = messages;

  return async (connection, rows, message) => {
    await connection.release();
    const { affectedRows, changedRows } = rows;
    if (affectedRows >= 1) {
      if (changedRows >= 1) {
        return {
          error: false,
          message: updateMessage ?? message,
          data: [],
          hasData: true, // se enconto
          hasChanged: true,  // se modifico 
        };
      } else {
        return {
          error: false,
          message: noChangedMessage,
          data: [],
          hasData: true,
          hasChanged: false,
        };
      };
    } else {
      return {
        error: false,
        message: notFound,
        data: [],
        hasData: false,
        hasChanged: false,
      };
    };
  };
};
export const onSuccessDelete = (messages = {}) => {// Maneja la respuesta de eliminación de un único registro y devuelve un objeto con el resultado

  const {
    DeleteMessage = 'Se eliminó con éxito',
    notFound = 'No se encontró nada para eliminar'
  } = messages;

  return async (connection, rows, message = DeleteMessage) => {
    await connection.release();
    const { affectedRows, changedRows } = rows
    if (affectedRows === 1) {
      if (changedRows === 1) {
        return {
          error: false,
          message,
          data: [],
          hasData: true,
        };
      } else {
        return {
          error: false,
          message: notFound,
          data: [],
          hasData: false,
        };
      };
    } else {
      return {
        error: false,
        message: notFound,
        data: [],
        hasData: false,
      };
    };
  };
};
export const onSuccessMultipleDelete = (messages = {}) => {// Maneja la respuesta de eliminación múltiple y devuelve un objeto con el resultado

  const {
    DeleteMessage = 'Se eliminó con éxito',
    notFound = 'No se encontró nada para eliminar'
  } = messages;

  return async (connection, rows, message = DeleteMessage) => {
    await connection.release();
    const { affectedRows, changedRows } = rows
    if (affectedRows) {
      if (changedRows) {
        return {
          error: false,
          message,
          data: [],
          hasData: true,
        };
      } else {
        return {
          error: false,
          message: notFound,
          data: [],
          hasData: false,
        };
      };
    } else {
      return {
        error: false,
        message: notFound,
        data: [],
        hasData: false,
      };
    };
  };
};
export const onSuccessInsert = (params = {}) => {// Maneja la respuesta de una única inserción y devuelve un objeto con el resultado
  const {
    id,
    errorMesage = 'No se pudo insertar',
    successMessage = 'Se insertó con éxito'
  } = params;
  return async (connection, rows, message) => {
    await connection.release()
    if (rows?.affectedRows === 1) {
      return {
        error: false,
        message: successMessage ?? message,
        data: id ? { [id]: rows.insertId } : { insertId: rows.insertId },
        hasData: true
      };
    } else {
      return {
        error: true,
        message: errorMesage,
        data: rows,
        hasData: false
      };
    };
  }

};
export const onSuccessMultipleInsert = (params = {}) => {// Maneja la respuesta de inserción múltiple y devuelve un objeto con el resultado
  const {
    id,
    errorMesage = 'No se pudo insertar',
    successMessage = 'Se insertó con éxito'
  } = params;
  return async (connection, rows, message) => {
    await connection.release()
    if (rows?.affectedRows > 1) {
      return {
        error: false,
        message: successMessage ?? message,
        data: id ? { [id]: rows.insertId } : { insertId: rows.insertId },
        hasData: true
      };
    } else {
      return {
        error: true,
        message: errorMesage,
        data: rows,
        hasData: false
      };
    };
  }

};
export const onSuccessAsMap = ({ message404 = 'No se encontraron datos', key, value, }) => {// Maneja la respuesta de una consulta y devuelve un Map
  return async (connection, rows, message = 'Consulta exitosa') => {
    await connection.release()
    if (rows?.length === 0) {
      return {
        error: false,
        message: message404,
        data: new Map(),
        hasData: false
      };
    };
    const map = new Map()

    if (!Object.prototype.hasOwnProperty.call(rows[0], key)) {
      return {
        error: true,
        message: `La columna ${key} no existe en el resultado de la consulta`,
        data: null,
        hasData: false
      }
    }
    if (!Object.prototype.hasOwnProperty.call(rows[0], value)) {
      return {
        error: true,
        message: `La columna ${value} no existe en el resultado de la consulta`,
        data: null,
        hasData: false
      }
    }

    if (value === key) {
      return {
        error: true,
        message: `La columna ${value} no puede ser igual a la columna ${key}`,
        data: null,
        hasData: false
      }
    }

    if (rows[0][key] === null) {
      return {
        error: true,
        message: `La columna ${key} no puede ser nula`,
        data: null,
        hasData: false
      }
    }

    if (rows[0][value] === null) {
      return {
        error: true,
        message: `La columna ${value} no puede ser nula`,
        data: null,
        hasData: false
      }
    }

    rows.forEach(row => {
      map.set(row[key], row[value])
    })

    return {
      error: false,
      message: message,
      data: map,
      hasData: true
    };
  };
};
export const onFailedContinue = async (connection, error, message = 'Error en la consulta, pero se ha continuado con el proceso') => {// Maneja el error de una consulta pero no destruye la conexión
  await connection.release();
  const { code, errno, sqlMessage } = error
  if (!(code, errno, sqlMessage)) {
    return {
      error: true,
      message,
      data: error.toString()
    }
  } else {
    return {
      error: true,
      message,
      data: {
        code,
        errno,
        sqlMessage,
      }
    }
  };
};

//* Manejadores de transacciones
export const onFailedTransaction = async (connection, error, message = 'Error en la consulta, se ha realizado un rollback') => {// Maneja el error de una transacción y realiza un rollback
  await connection.rollback();
  await connection.release();
  await connection.destroy();
  const { code, errno, sqlMessage } = error
  if (!(code, errno, sqlMessage)) {
    return {
      error: true,
      message,
      data: error.toString()
    }
  } else {
    return {
      error: true,
      message,
      data: {
        code,
        errno,
        sqlMessage,
      }
    }
  };
};
export const onFailedTransactionContinue = async (connection, error, message = 'Error en la consulta, se ha realizado un rollback') => {// Maneja el error de una transacción, realiza un rollback pero no destruye la conexión
  await connection.rollback();
  await connection.release();
  const { code, errno, sqlMessage } = error
  if (!(code, errno, sqlMessage)) {
    return {
      error: true,
      message,
      data: error.toString()
    }
  } else {
    return {
      error: true,
      message,
      data: {
        code,
        errno,
        sqlMessage,
      }
    }
  }
};

//* Ejecutores de consultas
export const executeSafeSQL = async (connection, sqlQuery, options = {}) => {// Ejecutor de consultas SQL con manejo de errores y respuestas personalizadas
  const {
    onSuccess = async (connection, rows, message = 'Consulta exitosa') => {
      await connection.release()
      return {
        error: false,
        message,
        data: rows,
      }
    },
    onFail = async (
      connection,
      error,
      message = 'Error en la consulta'
    ) => {
      await connection.release();
      await connection.destroy();
      const { code, errno, sqlMessage } = error
      if (!(code, errno, sqlMessage)) {
        return {
          error: true,
          message,
          data: error.toString()
        }
      } else {
        return {
          error: true,
          message,
          data: {
            code,
            errno,
            sqlMessage,
          }
        }
      }
    },
    onSuccessMessage = 'Consulta exitosa',
    onFailmessage = 'Error en la consulta',
    params = [],
  } = options
  await connection.execute("set TIME_ZONE = 'America/Cancun'")
  try {
    if (params.length > 0) {
      const [rows] = await connection.execute(sqlQuery, params)
      return await onSuccess(connection, rows, onSuccessMessage)
    } else {
      const [rows] = await connection.execute(sqlQuery)
      return await onSuccess(connection, rows, onSuccessMessage)
    }
  } catch (error) {
    console.error(sqlQuery);
    console.error(error);
    return await onFail(connection, error, onFailmessage)
  }
};

//* Validador de conexiones
export const validateDBConnections = async () => {// Valida de manera dinámica las conexiones a las bases de datos configuradas en el archivo de configuración
  console.info(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}] Validando conexiones a bases de datos...`);
  const keys = Object.keys(SERVER_CONFIG);
  for (const key of keys) {
    const connection = await getPoolConnection(key);
    if (connection instanceof Error) {
      console.error(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}] (${key}) Sin conexión. ` + connection.toString());
      continue;
    };
    console.info(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}] (${key}) Conexión exitosa`);
    await connection.destroy();
  };
  return;
};
