import { id, integer, string } from '@rules';

// GET /I/solicitudes-semanales
export const getObtenerSolicitudesSchema = {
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
  estatus: {
    in: ['query'],
    ...string,
    optional: true
  },
  pagina: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 } },
    toInt: true
  },
  page: {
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
  },
  needle: {
    in: ['query'],
    optional: true,
    ...string
  }
};

// GET /I/solicitudes-semanales/periodo/:idPeriodo
export const getObtenerSolicitudesPorPeriodoSchema = {
  idPeriodo: {
    in: ['params'],
    isInt: { options: { min: 1 } },
    toInt: true
  }
};

// POST /I/solicitudes-semanales
export const postCrearSolicitudSchema = {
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
  montoSolicitado: {
    in: ['body'],
    isFloat: { options: { min: 0.01 } },
    toFloat: true
  },
  justificacion: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  },
  idUsuarioSolicita: {
    in: ['body'],
    ...integer,
    optional: { options: { nullable: true } }
  }
};

// PUT /I/solicitudes-semanales/:id
export const putActualizarSolicitudSchema = {
  ...id,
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
  montoSolicitado: {
    in: ['body'],
    isFloat: { options: { min: 0.01 } },
    toFloat: true
  },
  justificacion: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  }
};

// PUT /I/solicitudes-semanales/revisar/:id
export const putRevisarSolicitudSchema = {
  ...id,
  estatus: {
    in: ['body'],
    ...string
  },
  montoAutorizado: {
    in: ['body'],
    isFloat: { options: { min: 0 } },
    toFloat: true
  },
  comentarioRevision: {
    in: ['body'],
    ...string,
    optional: { options: { nullable: true } }
  }
};

// DELETE /I/solicitudes-semanales/:id
export const deleteEliminarSolicitudSchema = {
  ...id
};