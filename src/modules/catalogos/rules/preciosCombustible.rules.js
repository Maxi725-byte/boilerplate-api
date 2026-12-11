import { checkSchema } from 'express-validator';

/**
 * Validación para la consulta general de precios (Filtros opcionales)
 */
export const getObtenerPreciosSchema = {
  fkMaqintCatTipoCombustible: {
    in: ['query'],
    optional: true,
    isInt: {
      options: { min: 1 },
      errorMessage: 'fkMaqintCatTipoCombustible debe ser un número entero positivo'
    },
    toInt: true
  },
  fkIdCiudad: {
    in: ['query'],
    optional: true,
    isInt: {
      options: { min: 1 },
      errorMessage: 'fkIdCiudad debe ser un número entero positivo'
    },
    toInt: true
  },
  vigenteDesde: {
    in: ['query'],
    optional: true,
    isISO8601: {
      errorMessage: 'vigenteDesde debe ser una fecha válida (YYYY-MM-DD)'
    }
  }
};

/**
 * Validación para obtener un precio por ID (GET /:id)
 */
export const getObtenerPrecioPorIdSchema = {
  id: {
    in: ['params'],
    isInt: {
      options: { min: 1 },
      errorMessage: 'El ID de precio debe ser un entero positivo'
    },
    toInt: true
  }
};

/**
 * Validación para la creación de un nuevo precio (POST)
 */
export const postCrearPrecioSchema = {
  fkMaqintCatTipoCombustible: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'El tipo de combustible es obligatorio'
    },
    isInt: {
      options: { min: 1 },
      errorMessage: 'fkMaqintCatTipoCombustible debe ser un entero positivo'
    },
    toInt: true
  },
  fkIdCiudad: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'La ciudad es obligatoria'
    },
    isInt: {
      options: { min: 1 },
      errorMessage: 'fkIdCiudad debe ser un entero positivo'
    },
    toInt: true
  },
  precioLitro: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'El precio por litro es obligatorio'
    },
    isFloat: {
      options: { gt: 0 },
      errorMessage: 'El precio por litro debe ser un número mayor a 0'
    },
    toFloat: true
  },
  vigenteDesde: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'La fecha de vigencia es obligatoria'
    },
    isISO8601: {
      errorMessage: 'vigenteDesde debe tener un formato de fecha válido (YYYY-MM-DD)'
    }
  }
};

/**
 * Validación para la actualización de un precio existente (PUT /:id)
 */
export const putActualizarPrecioSchema = {
  id: {
    in: ['params'],
    isInt: {
      options: { min: 1 },
      errorMessage: 'El ID de precio debe ser un entero positivo'
    },
    toInt: true
  },
  fkMaqintCatTipoCombustible: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'El tipo de combustible es obligatorio'
    },
    isInt: {
      options: { min: 1 },
      errorMessage: 'fkMaqintCatTipoCombustible debe ser un entero positivo'
    },
    toInt: true
  },
  fkIdCiudad: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'La ciudad es obligatoria'
    },
    isInt: {
      options: { min: 1 },
      errorMessage: 'fkIdCiudad debe ser un entero positivo'
    },
    toInt: true
  },
  precioLitro: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'El precio por litro es obligatorio'
    },
    isFloat: {
      options: { gt: 0 },
      errorMessage: 'El precio por litro debe ser un número mayor a 0'
    },
    toFloat: true
  },
  vigenteDesde: {
    in: ['body'],
    notEmpty: {
      errorMessage: 'La fecha de vigencia es obligatoria'
    },
    isISO8601: {
      errorMessage: 'vigenteDesde debe tener un formato de fecha válido (YYYY-MM-DD)'
    }
  }
};

/**
 * Validación para el borrado lógico de un precio (DELETE /:id)
 */
export const deleteEliminarPrecioSchema = {
  id: {
    in: ['params'],
    isInt: {
      options: { min: 1 },
      errorMessage: 'El ID de precio debe ser un entero positivo'
    },
    toInt: true
  }
};