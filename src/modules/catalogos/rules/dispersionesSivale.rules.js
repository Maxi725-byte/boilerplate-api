import { id, string, integer, float } from '@rules';

export const getObtenerDispersionesSchema = {
  idPeriodo: { ...integer, optional: true },
  idTarjeta: { ...integer, optional: true },
  estatus: { ...string, optional: true },
  referenciaSivale: { ...string, optional: true }
};

export const postCrearDispersionSchema = {
  idPeriodo: { in: ['body'], ...integer },
  idSaldo: { in: ['body'], ...integer },
  idTarjeta: { in: ['body'], ...integer },
  monto: { in: ['body'], ...float },
  fechaDispersion: { in: ['body'], isISO8601: true },
  referenciaSivale: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  },
  estatus: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  },
  idUsuarioAutoriza: {
    in: ['body'],
    ...integer,
    optional: { options: { nullable: true } }
  }
};

export const putActualizarDispersionSchema = {
  ...id,
  monto: { in: ['body'], ...float },
  fechaDispersion: { in: ['body'], isISO8601: true },
  referenciaSivale: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  },
  estatus: { in: ['body'], ...string },
  idUsuarioAutoriza: {
    in: ['body'],
    ...integer,
    optional: { options: { nullable: true } }
  }
};

export const deleteEliminarDispersionSchema = {
  ...id
};