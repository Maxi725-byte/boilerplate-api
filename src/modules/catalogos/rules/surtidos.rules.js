import { id, string, integer, float } from '@rules';

export const getObtenerSurtidosSchema = {
  idPeriodo: { ...integer, optional: true },
  fkCatDesarrollo: { ...integer, optional: true },
  canal: { ...string, optional: true },
  estatus: { ...string, optional: true },
  fecha: { ...string, optional: true }
};

export const postCrearSurtidoSchema = {
  canal: { in: ['body'], ...string },
  idPeriodo: { in: ['body'], ...integer },
  idSaldo: {
    in: ['body'],
    ...integer,
    optional: { options: { nullable: true } }
  },
  fkIdmaqintCatActivo: { in: ['body'], ...integer },
  fkCatDesarrollo: { in: ['body'], ...integer },
  fkCatTipoCombustible: { in: ['body'], ...integer },
  fkIdTarjetaSivale: {
    in: ['body'],
    ...integer,
    optional: { options: { nullable: true } }
  },
  folioVale: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  },
  fechaCarga: { in: ['body'], isISO8601: true },
  litros: { in: ['body'], ...float },
  precioLitro: { in: ['body'], ...float },
  lecturaAnterior: {
    in: ['body'],
    ...float,
    optional: { options: { nullable: true } }
  },
  lecturaMedidor: { in: ['body'], ...float },
  operadorNombre: { in: ['body'], ...string },
  observaciones: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  }
};

export const putCancelarSurtidoSchema = {
  ...id,
  motivoCancelacion: { in: ['body'], ...string }
};