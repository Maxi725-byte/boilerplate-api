import { id } from '@rules';

// GET /I/saldos
export const getObtenerSaldosSchema = {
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
  fkIdMaqintSolicitud: {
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
  }
};

// GET /I/saldos/:id
export const getObtenerSaldoPorIdSchema = {
  ...id
};

// POST /I/saldos
export const postCrearSaldoSchema = {
  fkIdMaqintPeriodo: {
    in: ['body'],
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatDesarrollo: {
    in: ['body'],
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatTipoCombustible: {
    in: ['body'],
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkIdMaqintSolicitud: {
    in: ['body'],
    optional: { options: { nullable: true } },
    isInt: { options: { min: 1 } },
    toInt: true
  },
  montoAsignado: {
    in: ['body'],
    isFloat: { options: { min: 0 } },
    toFloat: true
  },
  montoAmpliado: {
    in: ['body'],
    optional: true,
    isFloat: { options: { min: 0 } },
    toFloat: true
  },
  montoConsumido: {
    in: ['body'],
    optional: true,
    isFloat: { options: { min: 0 } },
    toFloat: true
  },
  bloqueado: {
    in: ['body'],
    optional: true,
    isInt: { options: { min: 0, max: 1 } },
    toInt: true
  }
};

// PUT /I/saldos/:id
export const putActualizarSaldoSchema = {
  ...id,
  fkIdMaqintPeriodo: {
    in: ['body'],
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatDesarrollo: {
    in: ['body'],
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkCatTipoCombustible: {
    in: ['body'],
    isInt: { options: { min: 1 } },
    toInt: true
  },
  fkIdMaqintSolicitud: {
    in: ['body'],
    optional: { options: { nullable: true } },
    isInt: { options: { min: 1 } },
    toInt: true
  },
  montoAsignado: {
    in: ['body'],
    isFloat: { options: { min: 0 } },
    toFloat: true
  },
  montoAmpliado: {
    in: ['body'],
    isFloat: { options: { min: 0 } },
    toFloat: true
  },
  montoConsumido: {
    in: ['body'],
    isFloat: { options: { min: 0 } },
    toFloat: true
  },
  bloqueado: {
    in: ['body'],
    isInt: { options: { min: 0, max: 1 } },
    toInt: true
  }
};

// DELETE /I/saldos/:id
export const deleteEliminarSaldoSchema = {
  ...id
};