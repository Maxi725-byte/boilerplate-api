// Importamos los helpers que le dan formato estandarizado a las respuestas HTTP de la API (200 OK y 500 Error)
import { response200, response500 } from "@services/responses.service";
// Importamos el cliente de MySQL con soporte nativo para Promesas (async/await)
import mysql from 'mysql2/promise';
// Importamos la configuración centralizada de variables de entorno
import { DATABASES } from '@environment';

// Desestructuramos los datos de acceso a la base de datos desde las variables de entorno
const { HOST, USER, PASSWORD, DATABASE } = DATABASES.MYSQL.ADMIN;

// Creamos un Pool de conexiones para reutilizar enlaces a la BD y optimizar el rendimiento
const pool = mysql.createPool({
  host: HOST,
  user: USER,
  password: PASSWORD,
  database: DATABASE,
  waitForConnections: true, // Si todas las conexiones están ocupadas, pone las peticiones en cola
  connectionLimit: 10,      // Máximo de conexiones simultáneas permitidas
  queueLimit: 0            // Sin límite de cola de espera
});

// ==========================================
// 1. READ: LISTAR TODOS (Solo registros activos)
// ==========================================
export const getHolaMundo = async (req, res) => {
  try {
    // Abre una conexión del pool y garantiza que se libere sola al terminar la función
    await using connection = await pool.getConnection();

    // Consulta SQL: Filtramos para traer únicamente las filas donde activo sea igual a 1
    const [rows] = await connection.query("SELECT id, nombre, activo FROM aplicacion WHERE activo = 1;");

    // Retorna respuesta 200 con el arreglo de registros encontrados
    return response200(res, {
      error: false,
      message: rows.length > 0 ? "Lista de aplicaciones obtenida" : "Sin registros activos",
      data: rows
    }).end();
  } catch (error) {
    // Si la BD falla, atrapa la excepción y retorna un HTTP 500
    return response500(res, { error: true, message: "Error al consultar", data: error.message }).end();
  }
};

// ==========================================
// 2. READ: OBTENER POR ID
// ==========================================
export const getHolaMundoById = async (req, res) => {
  try {
    // Obtenemos el parámetro 'id' que viene directo en la URL (:id)
    const { id } = req.params; 

    // Solicitamos la conexión
    await using connection = await pool.getConnection();

    // Consulta SQL con Parameterized Query (?) para evitar inyecciones SQL
    const [rows] = await connection.query(
      "SELECT id, nombre, activo FROM aplicacion WHERE id = ? AND activo = 1;",
      [id]
    );

    // Si no regresa ninguna fila, le avisamos al cliente que no existe o está desactivado
    if (rows.length === 0) {
      return response500(res, {
        error: true,
        message: "No se encontró el registro o está desactivado",
        data: null
      }).end();
    }

    // Retornamos únicamente el primer objeto encontrado rows[0]
    return response200(res, {
      error: false,
      message: "Registro encontrado",
      data: rows[0] 
    }).end();
  } catch (error) {
    return response500(res, { error: true, message: "Error al buscar por ID", data: error.message }).end();
  }
};

// ==========================================
// 3. CREATE: INSERTAR
// ==========================================
export const postHolaMundo = async (req, res) => { 
  try {
    // Extraemos la propiedad 'nombre' del cuerpo JSON (req.body)
    const { nombre } = req.body || {};

    // Validamos que el nombre no venga vacío antes de ir a la BD
    if (!nombre) {
      return response500(res, { error: true, message: "El campo 'nombre' es requerido" }).end();
    }

    await using connection = await pool.getConnection();
    
    // Instrucción INSERT SQL: forzamos el campo 'activo' en 1 para que nazca como activo
    const [result] = await connection.query(
      "INSERT INTO aplicacion (nombre, activo) VALUES (?, 1);", 
      [nombre]
    );

    // Retornamos la respuesta 200 con el id recién creado en la BD (result.insertId)
    return response200(res, {
      error: false,
      message: "¡Aplicación creada con éxito!",
      data: { id: result.insertId, nombre, activo: 1 }
    }).end();
  } catch (error) {
    return response500(res, { error: true, message: "Error al guardar", data: error.message }).end();
  }
};

// ==========================================
// 4. UPDATE: ACTUALIZAR
// ==========================================
export const putHolaMundo = async (req, res) => {
  try {
    // Obtenemos id y nombre que queremos actualizar desde el body
    const { id, nombre } = req.body || {};

    // Confirmamos que ambos campos vengan en la petición
    if (!id || !nombre) {
      return response500(res, { error: true, message: "Campos 'id' y 'nombre' requeridos" }).end();
    }

    await using connection = await pool.getConnection();
    
    // Actualizamos el nombre en MySQL únicamente si el registro sigue estando activo
    const [result] = await connection.query(
      "UPDATE aplicacion SET nombre = ? WHERE id = ? AND activo = 1;", 
      [nombre, id]
    );

    // result.affectedRows indica cuántas filas fueron modificadas por la consulta
    return response200(res, {
      error: false,
      message: result.affectedRows > 0 ? "Registro actualizado" : "No se pudo actualizar (ID no existe o inactivo)",
      data: { id, nombre }
    }).end();
  } catch (error) {
    return response500(res, { error: true, message: "Error al actualizar", data: error.message }).end();
  }
};

// ==========================================
// 5. DELETE: SOFT DELETE (Borrado Lógico)
// ==========================================
export const deleteHolaMundo = async (req, res) => {
  try {
    // Leemos el ID según los parámetros del query en la URL (?id=X)
    const { id } = req.query || {};

    if (!id) {
      return response500(res, { error: true, message: "El parámetro 'id' es requerido" }).end();
    }

    await using connection = await pool.getConnection();
    
    // SOFT DELETE: Cambiamos 'activo' a 0 para ocultarlo sin eliminar la fila de MySQL
    const [result] = await connection.query(
      "UPDATE aplicacion SET activo = 0 WHERE id = ?;", 
      [id]
    );

    return response200(res, {
      error: false,
      message: result.affectedRows > 0 ? "Registro desactivado correctamente (Soft Delete)" : "No se encontró el ID",
      data: { id, activo: 0 }
    }).end();
  } catch (error) {
    return response500(res, { error: true, message: "Error al realizar el Soft Delete", data: error.message }).end();
  }
};