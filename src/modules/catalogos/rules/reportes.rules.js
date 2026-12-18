import { string } from '@rules';

const paginacionReporte = {
  pagina: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  limit: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  }
};

export const getReporteSaldosSchema = {
  ...paginacionReporte,
  fkIdMaqintPeriodo: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatDesarrollo: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatTipoCombustible: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  bloqueado: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 0, max: 1 } },
    toInt: true
  },
  busqueda: { ...string, optional: true }
};

export const getReporteSurtidosSchema = {
  ...paginacionReporte,
  idPeriodo: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatDesarrollo: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatTipoCombustible: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  canal: {
    in: ['query'],
    optional: true,
    isIn: { options: [['OBRA', 'SIVALE']] }
  },
  estatus: { ...string, optional: true },
  fechaInicio: { ...string, optional: true },
  fechaFin: { ...string, optional: true },
  busqueda: { ...string, optional: true }
};

export const getReporteSolicitudesSchema = {
  ...paginacionReporte,
  fkIdMaqintPeriodo: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatDesarrollo: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatTipoCombustible: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  estatus: { ...string, optional: true },
  busqueda: { ...string, optional: true }
};

export const getReporteDispersionesSchema = {
  ...paginacionReporte,
  idPeriodo: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  idTarjeta: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  estatus: {
    in: ['query'],
    optional: true,
    isIn: { options: [['PROGRAMADA', 'APLICADA', 'CANCELADA']] }
  },
  fechaInicio: { ...string, optional: true },
  fechaFin: { ...string, optional: true },
  busqueda: { ...string, optional: true }
};

export const getReportePreciosSchema = {
  ...paginacionReporte,
  fkCatTipoCombustible: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkIdCiudad: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fechaInicio: { ...string, optional: true },
  fechaFin: { ...string, optional: true },
  busqueda: { ...string, optional: true }
};