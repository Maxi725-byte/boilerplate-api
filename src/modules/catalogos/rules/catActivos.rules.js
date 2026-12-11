import { string } from '@rules';

export const getObtenerCatActivosSchema = {
  busqueda: { ...string, optional: true },
  codigoUbicacionFracttal: { ...string, optional: true }
};