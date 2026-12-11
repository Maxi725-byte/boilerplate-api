import { integer } from '@rules';

/**
 * Validación para la consulta de catálogo de desarrollos
 */
export const getObtenerCatDesarrollosSchema = {
  fkIdCiudad: {
    in: ['query'],
    optional: true,
    ...integer
  }
};