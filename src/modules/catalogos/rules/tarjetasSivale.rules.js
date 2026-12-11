import { id, string } from '@rules';

// GET /I/tarjetas-sivale
export const getObtenerTarjetasSchema = {
  numeroEnmascarado: { optional: true },
  idUsuarioResponsable: { optional: true },
  activa: { optional: true }
};

// POST /I/tarjetas-sivale
export const postCrearTarjetaSchema = {
  numeroEnmascarado: { in: ['body'], ...string },
  //idUsuarioResponsable: { in: ['body'], optional: true },
  activa: { in: ['body'], optional: true }
};

// PUT /I/tarjetas-sivale/:id
export const putActualizarTarjetaSchema = {
  ...id,
  numeroEnmascarado: { in: ['body'], ...string },
  idUsuarioResponsable: { in: ['body'], optional: true },
  activa: { in: ['body'], optional: true }
};

// DELETE /I/tarjetas-sivale/:id
export const deleteEliminarTarjetaSchema = {
  ...id
};