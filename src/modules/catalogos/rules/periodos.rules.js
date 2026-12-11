import { id, string } from '@rules'

// los parametos que serian resibido por la peticion 
// ya se tiene un esquema definido para la 
// validación de los parámetros de la petición
export const getObtenerPeriodosSchema = {
  anio: { optional: true },
  semana: { optional: true },
  estatus: { ...string, optional: true },
  fechaInicio: { ...string, optional: true },
  fechaFin: { ...string, optional: true }
};

// GET /I/periodos/activo
export const getObtenerPeriodoActivoSchema = {};

// POST /I/periodos
export const postCrearPeriodoSchema = {
  anio: { in: ['body'] },
  semana: { in: ['body'] },
  fechaInicio: { in: ['body'], ...string },
  fechaFin: { in: ['body'], ...string }
};

// PUT /I/periodos/:id
export const putActualizarPeriodoSchema = {
  ...id,
  anio: { in: ['body'] },
  semana: { in: ['body'] },
  fechaInicio: { in: ['body'], ...string },
  fechaFin: { in: ['body'], ...string }
};

// PUT /I/periodos/cerrar/:id
export const putCerrarPeriodoSchema = {
  ...id
};

// DELETE /I/periodos/:id
export const deleteEliminarPeriodoSchema = {
  ...id
};