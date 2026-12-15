import mysql from 'mysql2';
import { getConnection } from '@services/dbConnection.service.js';
import { CustomError } from '@services/responses.service.js';

const TIME_ZONE = 'America/Cancun';

//* Adaptador local para mantener la sintaxis Squery.format()
export const Squery = {
  format: (sql, values) => mysql.format(sql, values)
};

//* Manejador de conexión (contrato del boilerplate: { error, message, data })
export const createPool = async (key, extraOptions = {}) => {
  try {
    const pool = getConnection(key, extraOptions);

    // Cada conexión nueva del pool queda con la zona horaria correcta
    pool.pool.on('connection', (connection) => {
      connection.query(`SET time_zone = '${TIME_ZONE}'`, (error) => {
        if (error) console.error(`No se pudo ajustar la zona horaria (${key})`, error);
      });
    });

    return { error: false, message: 'Pool creado', data: pool };
  } catch (error) {
    return {
      error: true,
      message: `No se pudo crear el pool de la conexión ${key}`,
      data: error.toString()
    };
  }
};

//* Manejadores de resultado según el tipo de consulta
const buildWriteHandler = (defaults) => (rows, messages) => {
  if (rows?.affectedRows !== 1) {
    return {
      error: true,
      status: 404,
      message: messages.notFound ?? defaults.notFound,
      data: [],
      hasData: false,
      hasChanged: false
    };
  }
  const hasChanged = rows.changedRows === 1;
  return {
    error: false,
    message: hasChanged
      ? (messages.success ?? defaults.success)
      : (messages.noChanged ?? defaults.noChanged),
    data: [],
    hasData: true,
    hasChanged
  };
};

const selectArray = (rows, messages) => {
  if (!rows?.length) {
    return {
      error: false,
      message: messages.notFound ?? 'No se encontraron datos',
      data: [],
      hasData: false
    };
  }
  return {
    error: false,
    message: messages.success ?? 'Consulta exitosa',
    data: rows,
    hasData: true
  };
};

const selectObject = (rows, messages) => {
  if (!rows?.length) {
    return {
      error: false,
      message: messages.notFound ?? 'No se encontraron datos',
      data: {},
      hasData: false
    };
  }
  return {
    error: false,
    message: messages.success ?? 'Consulta exitosa',
    data: rows[0],
    hasData: true
  };
};

const HANDLERS = {
  raw: (rows, messages) => ({
    error: false,
    message: messages.success ?? 'Consulta exitosa',
    data: rows
  }),

  array: selectArray,
  select: selectArray,
  object: selectObject,
  selectOne: selectObject,

  insert: (rows, messages, options) => {
    if (rows?.affectedRows === 1) {
      return {
        error: false,
        message: messages.success ?? 'Se insertó con éxito',
        data: { [options.insertId ?? 'insertId']: rows.insertId },
        hasData: true
      };
    }
    return {
      error: true,
      status: 500,
      message: messages.notInserted ?? 'No se pudo insertar',
      data: rows,
      hasData: false
    };
  },

  update: buildWriteHandler({
    success: 'Se actualizó con éxito',
    noChanged: 'No había nada que actualizar',
    notFound: 'No se encontró nada para actualizar'
  }),

  // Eliminación lógica: es un UPDATE que cambia el estatus
  delete: buildWriteHandler({
    success: 'Se eliminó con éxito',
    noChanged: 'El registro ya estaba eliminado',
    notFound: 'No se encontró nada para eliminar'
  })
};

//* Ejecutor de consultas. `pool` puede ser un pool o una conexión (transacciones)
export const handleQuery = async (pool, sql, config = {}) => {
  const {
    handler = 'raw',
    onFail = 'return', // 'return' | 'throwError'
    messages = {},
    options = {}
  } = config;

  if (!HANDLERS[handler]) {
    throw new CustomError({ status: 500, message: `Handler de consulta no válido: ${handler}` });
  }

  try {
    const [rows] = await pool.query(sql);
    return HANDLERS[handler](rows, messages, options);
  } catch (error) {
    console.error(sql);
    console.error(error);

    const { code, errno, sqlMessage } = error;
    const data = sqlMessage ? { code, errno, sqlMessage } : error.toString();
    const message = messages.fail
      ? `Ocurrió un error en la función ${messages.fail}`
      : 'Error en la consulta';

    if (onFail === 'throwError') throw new CustomError({ status: 500, message, data });
    return { error: true, status: 500, message, data };
  }
};