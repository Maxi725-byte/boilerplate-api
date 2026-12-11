import { id, string } from '@rules';

// GET /I/combustibles/tipos
// Define las reglas para la petición de consulta paginada.
export const getObtenerTiposSchema = {
  // 1. Paginación: Valida que 'pagina' sea un número entero >= 1 y lo convierte a tipo Number (toInt)
  pagina: { 
    in: ['query'], 
    optional: true, 
    isInt: { options: { min: 1 } }, 
    toInt: true 
  },
  
  // 2. Límite: Valida que 'limit' sea un número entero >= 1 y lo convierte a tipo Number (toInt)
  limit: { 
    in: ['query'], 
    optional: true, 
    isInt: { options: { min: 1 } }, 
    toInt: true 
  },
  
  // 3. Filtros en texto: Se usa '...string' para heredar la estructura base de validación de texto
  // (por ejemplo: checks de isString y sanitización trim), y se agrega 'optional: true' 
  // para permitir que la búsqueda se realice aun si el usuario no envía este campo por URL.
  clave: { ...string, optional: true },
  nombre: { ...string, optional: true },
  busqueda: { ...string, optional: true }
};

// GET /I/combustibles/tipos/:id
// Hereda la regla base de 'id' (que valida in: ['params'] y que sea un ID válido)
export const getObtenerTipoSchema = {
  ...id
};

// POST /I/combustibles/tipos
// Valida el cuerpo de la petición (body) asegurando que 'clave' y 'nombre' sean obligatorios.
export const postCrearTipoSchema = {
  clave: { in: ['body'], ...string },
  nombre: { in: ['body'], ...string }
};

// PUT /I/combustibles/tipos/:id
// Requiere el ID en params y la combinación 'clave' y 'nombre' obligatorios en el body.
export const putActualizarTipoSchema = {
  ...id,
  clave: { in: ['body'], ...string },
  nombre: { in: ['body'], ...string }
};

// DELETE /I/combustibles/tipos/:id
// Solo requiere la validación del ID en los parámetros de la URL.
export const deleteEliminarTipoSchema = {
  ...id
};