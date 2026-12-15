

import mysql from 'mysql2/promise'
import { DATABASES } from '@environment'
import { Parser } from 'node-sql-parser';

const SAFE_MAP = new Map([
  // MySQL / mysql2 comunes
  ["ER_BAD_FIELD_ERROR", { message: "Consulta inválida.", category: "database", action: "revisar_campos" }],
  ["ER_PARSE_ERROR", { message: "Error en la sintaxis de la consulta.", category: "database", action: "revisar_consulta" }],
  ["ER_DUP_ENTRY", { message: "Registro duplicado.", category: "database", action: "verificar_unicidad" }],
  ["ER_BAD_DB_ERROR", { message: "Base de datos no encontrada.", category: "database", action: "verificar_entorno" }],
  ["ER_ACCESS_DENIED_ERROR", { message: "Acceso denegado a la base de datos.", category: "database", action: "verificar_credenciales" }],
  ["ER_NO_SUCH_TABLE", { message: "Recurso no encontrado.", category: "database", action: "verificar_esquema" }],
  ["ER_CON_COUNT_ERROR", { message: "Límite de conexiones alcanzado.", category: "database", action: "reintentar_más_tarde" }],
  ["ER_LOCK_WAIT_TIMEOUT", { message: "Tiempo de espera en la base de datos.", category: "database", action: "reintentar" }],
  ["ER_LOCK_DEADLOCK", { message: "Conflicto entre transacciones.", category: "database", action: "reintentar" }],
  ["ER_DATA_TOO_LONG", { message: "Dato demasiado largo para el campo.", category: "database", action: "recortar_dato" }],
  ["ER_TRUNCATED_WRONG_VALUE", { message: "Valor inválido para el tipo de dato.", category: "database", action: "validar_tipos" }],
  ["ER_BAD_NULL_ERROR", { message: "Falta un valor obligatorio.", category: "database", action: "proveer_valor" }],
  ["ER_NO_REFERENCED_ROW_2", { message: "Referencia a recurso inexistente.", category: "database", action: "verificar_fk" }],
  ["ER_ROW_IS_REFERENCED_2", { message: "Operación impedida por dependencia.", category: "database", action: "verificar_dependencias" }],
  ["ER_DB_CREATE_EXISTS", { message: "La base de datos ya existe.", category: "database", action: "verificar_entorno" }],
  ["ER_CANT_DROP_FIELD_OR_KEY", { message: "Operación no permitida sobre columna/índice.", category: "database", action: "verificar_esquema" }],
  ["ER_BAD_DEFAULT_ERROR", { message: "Valor por defecto inválido.", category: "database", action: "revisar_defecto" }],
  ["ER_WARN_DATA_TRUNCATED", { message: "Advertencia: parte de los datos fueron truncados.", category: "database", action: "validar_datos" }],

  // Conexión / network / driver
  ["PROTOCOL_CONNECTION_LOST", { message: "Conexión con la base de datos perdida.", category: "network", action: "reintentar_más_tarde" }],
  ["ECONNREFUSED", { message: "No fue posible conectar con la base de datos.", category: "network", action: "reintentar_más_tarde" }],
  ["ETIMEDOUT", { message: "Tiempo de conexión agotado.", category: "network", action: "reintentar" }],
  ["EHOSTUNREACH", { message: "Host de la base de datos inaccesible.", category: "network", action: "verificar_red" }],
  ["EPIPE", { message: "Error de comunicación con el servidor.", category: "network", action: "reintentar" }],

  // Errores JS / librerías comunes
  ["TypeError", { message: "Error interno de la aplicación.", category: "application", action: "reportar" }],
  ["ReferenceError", { message: "Error interno de la aplicación.", category: "application", action: "reportar" }],
  ["SyntaxError", { message: "Error de sintaxis en la operación.", category: "application", action: "corregir" }],
  ["ValidationError", { message: "Datos inválidos.", category: "client", action: "validar_datos" }],
  ["AxiosError", { message: "Fallo en la comunicación externa.", category: "network", action: "reintentar" }],
  ["STRING_ERROR", { message: "Error en la aplicación.", category: "application", action: "reportar" }],

  // Fallbacks
  ["UNKNOWN_DB", { message: "Referencia llave foránea de datos desconocida.", category: "database", action: "verificar_fk" }],
  ["UNKNOWN", { message: "Ocurrió un error. Intente de nuevo.", category: "unknown", action: "contactar_soporte" }]
]);

//* Manejadores de conexión
export const createPool = async (key = null, extraOptions = {}) => {
  try {
    const isValidConnection = Object.prototype.hasOwnProperty.call(DATABASES.MYSQL, key);
    if (!isValidConnection) throw new Error(`La conexión ${key} no existe en el archivo de configuración`);
    const { [key]: { HOST, USER, PASSWORD, DATABASE } } = DATABASES.MYSQL;
    return {
      error: false,
      message: `Pool de conexiones creado para ${key}`,
      data: await mysql.createPool({ ...extraOptions, host: HOST, user: USER, password: PASSWORD, database: DATABASE 

   ,connectTimeout: 60000,    // 60 segundos para establecer la conexión inicial
  acquireTimeout: 60000,    // 60 segundos para obtener una conexión libre del pool
  enableKeepAlive: true,    // Mantiene viva la conexión TCP enviando paquetes "ping"
  keepAliveInitialDelay: 10000 // Inicia el keep-alive tras 10 segundos de inactividad
// borrar cuando se mande a produccion// 
      })
    };
  } catch (error) {
    return {
      error: true,
      message: `Error al crear el pool de conexiones para ${key}: ${error.message}`,
      data: null
    };
  }
};
// --- Handlers de resultados ---
const handlerResult = (rowsHandler) => {
  return async (rows, messages = {}, options = {}) => {
    const {
      formatter = null,
    } = options;

    const {
      notFound = 'No se encontraron resultados',
      success = 'Se encontraron resultados'
    } = messages;

    const resultData = rowsHandler(rows ?? []);
    const formattedData = formatter ? await formatter(resultData) : resultData;

    if (!rows || rows.length === 0) {
      return {
        error: false,
        message: notFound,
        data: formattedData,
        hasData: false,
      };
    }

    return {
      error: false,
      message: success,
      data: formattedData,
      hasData: true,
    };
  };
};

export const asArray = handlerResult(rows => rows);
export const asObject = handlerResult(rows => rows[0] || {});

// --- Handlers de error ---

const handlerError = (connectionHandler) => {
  return async (connection, error, messages = {}) => {
    const {
      fail = 'Error en la consulta'
    } = messages;

    await connectionHandler(connection);

    let code;
    if (error && (error.code || error.errno)) {
      code = String(error.code || error.errno);
    } else if (error && error.name) {
      code = String(error.name);
    } else if (typeof error === "string") {
      code = "STRING_ERROR";
    } else {
      code = "UNKNOWN";
    }

    if (!SAFE_MAP.has(code) && error && typeof error.sqlMessage === "string") {
      code = "UNKNOWN_DB";
    }

    const info = SAFE_MAP.has(code) ? SAFE_MAP.get(code) : SAFE_MAP.get("UNKNOWN");

    return {
      error: true,
      message: `${fail}, ${info.message}`,
      data: {
        code,
        category: info.category,
        action: info.action
      }
    };

  };
};

export const destroy = handlerError(async (connection) => await connection.destroy());
export const release = handlerError(async (connection) => await connection.release());
export const rollback = handlerError(async (connection) => {
  await connection.rollback();
  await connection.destroy();
});

export class CustomError extends Error {
  constructor(data) {
    super(data.message ?? 'Ocurrió un error'); // Mensaje del error;
    this.name = this.constructor.name;  // Nombre del error
    this.data = {
      message: 'Ocurrió un error inesperado',
      ...data,
      error: true,
    }   // Agregar detalles del error (objeto de error original)
  }
};

export const handleError = (res, error, functionName = '') => {
  console.error(error);
  if (error instanceof CustomError) {
    const { data: { code = 200, ...errorData } } = error;
    return res.status(code).json(errorData);
  }
  return res.status(200).json({
    error: true,
    message: `Ocurrió un error inesperado${functionName ? ` en la función: ${functionName}` : ''}`,
    data: error?.message ?? String(error)
  });
};

export const throwError = async (connection, error, messages = {}, options) => {
  const {
    fail = 'Error en la consulta'
  } = messages;

  await connection.release();

  let code;
  if (error && (error.code || error.errno)) {
    code = String(error.code || error.errno);
  } else if (error && error.name) {
    code = String(error.name);
  } else if (typeof error === "string") {
    code = "STRING_ERROR";
  } else {
    code = "UNKNOWN";
  }

  if (!SAFE_MAP.has(code) && error && typeof error.sqlMessage === "string") {
    code = "UNKNOWN_DB";
  }

  const info = SAFE_MAP.has(code) ? SAFE_MAP.get(code) : SAFE_MAP.get("UNKNOWN");

  throw new CustomError({
    error: true,
    message: `${fail}, ${info.message}`,
    data: {
      code,
      category: info.category,
      action: info.action
    }
  });

};

// --- Handlers por tipo de consulta ---

const handleUpdate = async (rows, messages = {}, options = {}) => {
  const {
    success = 'Actualización exitosa',
    notChanged = 'No se realizaron cambios',
    notFound = 'No se encontraron filas'
  } = messages;
  const { data: _data = {} } = options;

  const { affectedRows, changedRows } = rows;
  const data = (_data && typeof _data === 'object' && !Array.isArray(_data) && Object.keys(_data).length)
    ? { ..._data, affectedRows, changedRows }
    : { affectedRows, changedRows };

  if (affectedRows === 0) {
    return {
      error: false,
      message: notFound,
      data,
      hasData: false,
      hasChanged: false
    };
  }

  if (changedRows === 0) {
    return {
      error: false,
      message: notChanged,
      data,
      hasData: true,
      hasChanged: false
    };
  }

  return {
    error: false,
    message: success,
    data,
    hasData: true,
    hasChanged: true
  };
};

export const update = handleUpdate;

export const softDelete = (rows, messages = {}, options = {}) => {
  return handleUpdate(rows, {
    success: 'Eliminación exitosa',
    notChanged: 'Nada que eliminar',
    notFound: 'No se encontraron filas para eliminar',
    ...messages
  }, options);
};

export const insert = async (rows, messages = {}, options = {}) => {
  const {
    success = 'Inserción exitosa',
    notInserted = 'No se insertó nada'
  } = messages;
  const {
    insertId = 'insertId',
    data: _data = {}
  } = options;


  const { affectedRows, insertId: _insertId } = rows;

  const data = (_data && typeof _data === 'object' && !Array.isArray(_data) && Object.keys(_data).length)
    ? { ..._data, affectedRows, [insertId]: _insertId }
    : { affectedRows, [insertId]: _insertId };

  if (affectedRows === 0) {
    return {
      error: false,
      message: notInserted,
      data,
      hasData: false
    };
  }

  return {
    error: false,
    message: success,
    data,
    hasData: true
  };
};
// --- Mapas de handlers ---

const handlersData = new Map([
  ['asArray', asArray],
  ['asObject', asObject],
  ['update', update],
  ['softDelete', softDelete],
  ['insert', insert]
]);

const handlersError = new Map([
  ['destroy', destroy],
  ['release', release],
  ['rollback', rollback],
  ['throwError', throwError]
]);

const isPoolConnection = (obj) => {
  if (obj === null || obj === undefined) return false;
  if (!obj || typeof obj !== 'object') return false;

  const hasPoolMethods =
    (typeof obj.getConnection === 'function' || typeof obj.acquire === 'function') &&
    typeof obj.end === 'function' &&
    typeof obj.query === 'function'; // pool también suele exponer query/execute

  const looksLikePooledConnection = typeof obj.release === 'function';

  return hasPoolMethods && !looksLikePooledConnection;
}

const isPooledConnection = (obj) => {
  return !!obj && typeof obj.release === 'function' && typeof obj.query === 'function';
}


// --- Ejecutor principal ---
export const handleQuery = async (pool, sql, _options, verbose = 0, name = 'handleQuery') => {

  if (_options.mock) {
    return await handleQuerySafe(pool, sql, _options);
  }

  const {
    handler = 'asArray',
    onFail = 'destroy',
    messages = {},
    options: userOptions = {},
    values = [],
    isPool = isPoolConnection(pool),
  } = _options;

  const options = {
    executeTimeZone: true,
    ...userOptions,
  };

  if (verbose > 0) {
    console.log(`--- [${name}] ---`);
  }

  const onFailFunction = typeof onFail === 'function' ? onFail : handlersError.get(onFail) || handlersError.get('destroy');

  let connection;
  try {
    connection = isPool ? await pool.getConnection() : pool;
  } catch (error) {
    console.error(error);
    return {
      error: true,
      message: `Error al obtener la conexión: ${error.message} en la función: ${name}`,
      data: null
    };
  }

  try {
    const handlerFunction = (typeof handler === 'function') ? handler : handlersData.get(handler);

    if (!handlerFunction) {
      throw new Error(`Handler de datos "${handler}" no encontrado`);
    }
    if (!onFailFunction) {
      throw new Error(`Handler de error "${onFail}" no encontrado`);
    }

    if (onFail === 'rollback' && isPool) {
      throw new Error('No se puede hacer rollback si se usa un nuevo pool de conexiones');
    }

    if (options.executeTimeZone) { await connection.execute("set TIME_ZONE = 'America/Cancun'"); }
    const [rows] = values.length
      ? await connection.execute(sql, values)
      : await connection.query(sql);
    if (verbose >= 2) {
      console.log(sql);
    };
    if (verbose >= 1) {
      const result = await handlerFunction(rows, messages, options);
      console.log(result);
      if (isPool) await connection.release();
      return result;
    }
    if (isPool) await connection.release();
    return await handlerFunction(rows, messages, options);
  } catch (error) {
    console.error(error);
    console.error(sql);
    if (verbose >= 1) {
      const result = await onFailFunction(connection, error, messages, options);
      console.log(result);
      return result;
    }
    return await onFailFunction(connection, error, messages, options);
  }
};
// Función para loguear, toma todos los parámetros y simula la acción de handleQuery
export const handleQuerySafe = async (_connection, sql, _options) => {
  try {
    const {
      handler = 'asArray',
      onFail = 'destroy',
      messages = {},
      options: userOptions = {},
      values = [],
      mock = {},
      isPool = isPoolConnection(_connection)
    } = _options;

    const handlerName = typeof handler === 'function' ? handler.name : handler;
    const onFailName = typeof onFail === 'function' ? onFail.name : onFail;

    const options = {
      executeTimeZone: true,
      ...userOptions
    };

    const {
      formatter = null,
      insertId: _insertId = 'insertId',
      data: extraData = {}
    } = options;

    const {
      error = false,
      asArray: mockArray = [],
      asObject: mockObject = {},
      affectedRows = 0,
      changedRows = 0,
      insertId = Math.floor(Math.random() * 1000),
      name = 'handleQuerySafe',
      verboseLevel = 3,
      show
    } = mock;

    const {
      fail = 'Error en la consulta',
      notFound = 'No se encontraron resultados',
      success = 'Se encontraron resultados',
      notChanged = 'No se realizaron cambios',
      notInserted = 'No se insertó nada'
    } = messages;

    try {
      if (typeof sql !== 'string') {
        throw new Error('El parámetro "sql" debe ser una cadena de texto');
      }
      if (!Array.isArray(values)) {
        throw new Error('El parámetro "values" debe ser un arreglo');
      }
      if (typeof handler !== 'string' && typeof handler !== 'function') {
        throw new Error('El parámetro "handler" debe ser una cadena o una función');
      }
      if (typeof onFail !== 'string' && typeof onFail !== 'function') {
        throw new Error('El parámetro "onFail" debe ser una cadena o una función');
      }
      if (typeof messages !== 'object' || Array.isArray(messages)) {
        throw new Error('El parámetro "messages" debe ser un objeto');
      }
      if (typeof options !== 'object' || Array.isArray(options)) {
        throw new Error('El parámetro "options" debe ser un objeto');
      }
      if (typeof formatter !== 'function' && formatter !== null) {
        throw new Error('El parámetro "formatter" debe ser una función o null');
      }
      if (typeof _insertId !== 'string') {
        throw new Error('El parámetro "insertId" debe ser una cadena de texto');
      }
      if (typeof name !== 'string') {
        throw new Error('El parámetro "name" debe ser una cadena de texto');
      }
      if (typeof verboseLevel !== 'number' || verboseLevel < 0 || verboseLevel > 3) {
        throw new Error('El parámetro "verboseLevel" debe ser un número entre 0 y 3');
      }
      if (typeof error !== 'boolean') {
        throw new Error('El parámetro "error" debe ser un booleano');
      }
      if (typeof mockArray !== 'object' || !Array.isArray(mockArray)) {
        throw new Error('El parámetro "mockArray" debe ser un arreglo');
      }
      if (typeof mockObject !== 'object' || Array.isArray(mockObject)) {
        throw new Error('El parámetro "mockObject" debe ser un objeto');
      }
      if (typeof affectedRows !== 'number' || affectedRows < 0) {
        throw new Error('El parámetro "affectedRows" debe ser un número no negativo');
      }
      if (typeof changedRows !== 'number' || changedRows < 0) {
        throw new Error('El parámetro "changedRows" debe ser un número no negativo');
      }
      if (typeof insertId !== 'number' || insertId < 0) {
        throw new Error('El parámetro "insertId" debe ser un número no negativo');
      }
      if (typeof isPool !== 'boolean') {
        throw new Error('El parámetro "isPool" debe ser un booleano');
      }

      try {
        const parser = new Parser();
        parser.astify(sql, { database: 'MySQL' });
        // Buscar ? porque no deben existir variables en la consulta
        if (sql.includes('?')) {
          throw new Error('La consulta SQL no debe contener variables, usa el parámetro "values" para pasar los valores');
        }
      } catch (err) {
        console.log(sql);
        throw new Error(`Error de sintaxis SQL: ${err.message}`);
      }

    } catch (err) {
      console.error('[handleQuerySafe][ERROR]:', err.message);
      return {
        error: true,
        message: 'Revisión de parámetros fallida',
        data: { message: err.message },
        hasData: false
      };
    }

    if (verboseLevel >= 1) console.log(`--- [${name}] ---`);
    if (verboseLevel >= 3) {
      // Simulación de SQL y diagnóstico
      console.log('SQL:', sql);
      console.log('Valores:', values);
      console.log('Handler:', handlerName);
      console.log('onFail:', onFailName);
      console.log('Opciones:', options);
      console.log('isPool:', isPool);
      // console.log('Mock:', mock);
      if (show !== null && show !== undefined) {
        console.log('show:', JSON.stringify(show, null, 2));
      }
      console.log('--------------------------');
    }

    // ⚠️ Simular rollback inválido
    if (onFail === 'rollback' && isPool === true) {
      throw new Error('[SAFE] Rollback no permitido: no estás en un pool de conexiones (simulado)');
    }

    // Función para aplicar formateo async
    const applyFormatter = async (data) => {
      return formatter ? await formatter(data) : data;
    };

    // Simular error si se indica
    if (error) {
      const errorObj = new Error(fail);
      errorObj.code = 'MOCK_ERROR';
      errorObj.errno = 9999;
      errorObj.sqlMessage = 'Simulated error from mock';

      // Simulación lógica del handler de error
      if (typeof onFail === 'function') {
        if (verboseLevel >= 1) console.log(`[SAFE] Ejecutando onFail (función)...`);
        await onFail({}, errorObj, messages, options); // pasamos un objeto vacío como conexión
      } else {
        if (verboseLevel >= 1) console.log(`[SAFE] onFail simulado: ${onFail}`);
      }

      return {
        error: true,
        message: fail,
        data: {
          code: errorObj.code,
          errno: errorObj.errno,
          sqlMessage: errorObj.sqlMessage
        },
        hasData: false
      };
    }

    let result;
    const handlerType = typeof handler === 'function' ? 'function' : handler;

    switch (handlerType) {
      case 'asArray': {
        const data = await applyFormatter(mockArray);
        const hasData = mockArray.length > 0;

        if (verboseLevel >= 1) console.log(`[SAFE] Simular ${handlerName}`);

        result = {
          error: false,
          message: hasData ? success : notFound,
          data,
          hasData
        };
        break;
      }

      case 'asObject': {
        const data = await applyFormatter(mockObject);
        const hasData = Object.keys(mockObject).length > 0;

        if (verboseLevel >= 1) console.log(`[SAFE] Simular ${handlerName}`);

        result = {
          error: false,
          message: hasData ? success : notFound,
          data,
          hasData
        };
        break;
      }

      case 'update':
      case 'softDelete': {

        if (verboseLevel >= 1) console.log(`[SAFE] Simular ${handlerType}`);

        if (affectedRows === 0) {
          result = {
            error: false,
            message: notFound,
            data: { ...extraData, affectedRows, changedRows },
            hasData: false,
            hasChanged: false
          };
        } else if (changedRows === 0) {
          result = {
            error: false,
            message: handlerType === 'update' ? notChanged : 'Nada que eliminar',
            data: { ...extraData, affectedRows, changedRows },
            hasData: true,
            hasChanged: false
          };
        } else {
          result = {
            error: false,
            message: handlerType === 'update' ? success : 'Eliminación exitosa',
            data: { ...extraData, affectedRows, changedRows },
            hasData: true,
            hasChanged: true
          };
        }
        break;
      }

      case 'insert': {
        if (verboseLevel >= 1) console.log(`[SAFE] Simular ${handlerType}`);

        if (affectedRows === 0) {
          result = {
            error: false,
            message: notInserted,
            data: { ...extraData, affectedRows, [insertId]: null },
            hasData: false
          };
        } else {
          result = {
            error: false,
            message: success,
            data: {
              ...extraData,
              [_insertId]: insertId,
              affectedRows
            },
            hasData: true
          };
        }
        break;
      }

      case 'function': {
        if (verboseLevel >= 1) console.log(`[SAFE] Ejecutando handler personalizado (función), ${handlerName}`);
        const customResult = await handler({}, mockArray, messages, options); // conexión vacía
        result = {
          ...customResult,
          data: await applyFormatter(customResult.data)
        };
        break;
      }

      default:
        throw new Error(`[SAFE] Handler "${handler}" no soportado`);
    }

    if (verboseLevel >= 2) console.log('Resultado simulado:', result);
    return result;

  } catch (err) {
    console.error('[handleQuerySafe][ERROR]:', err.message);

    return {
      error: true,
      message: 'Error en ejecución segura',
      data: { message: err.message },
      hasData: false
    };
  }
};
