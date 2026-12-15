//! Reglas básicas
export const integer = {// Reglas para validar un número entero
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El valor es requerido.',
  },
  isInt: {
    errorMessage: 'Debe ser un número entero.',
  },
  toInt: true,
};
export const float = {// Reglas para validar un número con decimales
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El valor es requerido.',
  },
  isFloat: {
    errorMessage: 'Debe ser un número con decimales.',
  },
  toFloat: true,
};
export const isBool = {// Reglas para validar un booleano
  isBoolean: true,
  toBoolean: true,
  errorMessage: 'Debe ser booleano',
};
export const isObject = {// Reglas para validar un objeto
  isObject: true,
  errorMessage: 'Debe de ser un objeto',
};
export const string = {// Reglas para validar una cadena de texto
  rtrim: { options: [' '] },// Elimina los espacions en blanco sobrantes al FINAL del texto (ej. "Juan  " --> "Juan")
  ltrim: { options: [' '] },// Elimina los espacios en blanco sobrantes al INICIO del texto (ej. "  Juan" --> "Juan")
  escape: true,// SEGURIDAD: Convierte simbolos como < > & en texto seguro para evitar inyeccion de codigo malicioso.
  notEmpty: { // Valida que el campo no llegue vacio
    errorMessage: 'El valor es requerido.',
  },
};
export const unescapedString = {// Reglas para validar una cadena de texto sin escapar caracteres especiales (diagonales)
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  notEmpty: {
    errorMessage: 'El valor es requerido.',
  },
};
export const array = {// Reglas para validar un arreglo
  toArray: true,
  isArray: { errorMessage: 'Debe ser un arreglo' }
};
export const isJson = {// Reglas para validar un objeto JSON

  custom: {
    options: (value) => {
      try {
        // Validar que sea un objeto JSON
        if (typeof value == 'string') {
          const parsedValue = JSON.parse(value);
          if (typeof parsedValue !== 'object' || parsedValue === null) {
            throw new Error('Debe ser un JSON válido');
          }
          return true;
        } else if (typeof value == 'object') {
          return true;
        }
        throw new Error('Debe ser un JSON válido');
      } catch (err) {
        throw new Error('Debe ser un JSON válido');
      }
    },
    errorMessage: 'Debe ser un objeto JSON'
  }
};

//! Reglas de tiempo
export const date = {// Reglas para validar una fecha en formato YYYY-MM-DD
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El valor es requerido.',
  },
  custom: {
    rtrim: { options: [' '] },
    ltrim: { options: [' '] },
    escape: true,
    notEmpty: {
      errorMessage: 'El valor es requerido.',
    },
    options: (value, { req }) => {

      const fechaISORegex = /^(?:(?:1[6-9]|[2-9]\d)?\d{2})(?:(?:(\/|-|\.)(?:0?[13578]|1[02])\1(?:31))|(?:(\/|-|\.)(?:0?[13-9]|1[0-2])\2(?:29|30)))$|^(?:(?:(?:1[6-9]|[2-9]\d)?(?:0[48]|[2468][048]|[13579][26])|(?:(?:16|[2468][048]|[3579][26])00)))(\/|-|\.)0?2\3(?:29)$|^(?:(?:1[6-9]|[2-9]\d)?\d{2})(\/|-|\.)(?:(?:0?[1-9])|(?:1[0-2]))\4(?:0?[1-9]|1\d|2[0-8])$/gm;

      const isValidFechaHora = fechaISORegex.test(value);

      if (isValidFechaHora) {
        return true
      } else {
        throw new Error("El formato de fecha no es válido, debe ser YYYY-MM-DD");
      };
    },
  }
};
export const datetime = {// Reglas para validar una fecha y hora en formato YYYY-MM-DD HH:mm:ss
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El valor es requerido.',
  },
  custom: {
    options: (value, { req }) => {
      const fechaISORegex = /^\d{4}-\d{2}-\d{2}(?:T| )\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z)?$/;
      const isValidHora = fechaISORegex.test(value);
      if (isValidHora) {
        return true
      } else {
        throw new Error("El formato de fecha no es válido, debe ser YYYY-MM-DD HH:mm:ss");
      };
    },
  }
};
export const time = {// Reglas para validar una hora en formato HH:mm[:ss] MAX 99:99:99
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El valor es requerido.',
  },
  custom: {
    options: (value, { req }) => {

      const timeRegex = /\d{2}:\d{2}(?::\d{2})?$/;

      const isValidFechaHora = timeRegex.test(value);

      if (isValidFechaHora) {
        return true
      } else {
        throw new Error("El formato de hora no es válido, debe ser HH:mm[:ss]");
      };
    },
  }
};
export const time24hrs = {// Reglas para validar una hora en formato HH:mm[:ss] MAX 23:59:59
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El valor es requerido.',
  },
  custom: {
    options: (value) => {
      const str = String(value);
      const regex = /^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?$/;
      const isValid = regex.test(str);

      if (!isValid) {
        throw new Error('El valor del tiempo debe estar expresado en hh:mm o hh:mm:ss');
      } else {
        return isValid;
      }
    }
  }
};

//! Reglas para parámetros de consulta
export const inQueryOptionals = {// Reglas para los parámetros opcionales en la query
  in: ['query'],
  optional: true,
};
export const idSchema = {// Reglas para validar un id
  in: ['body', 'params', 'params'],
  notEmpty: {
    errorMessage: 'El valor es requerido'
  },
  isInt: {
  errorMessage: 'El id debe ser un número entero',
  },
};
export const id = {// Reglas para validar un id v2
  id: {
    ...idSchema,
  }
};
export const busqueda = {// Reglas para validar el campo búsqueda
  busqueda: {
    ...inQueryOptionals,
    ...string,
    errorMessage: 'Debe ser una cadena de texto',
  },
};
export const orden = {// Reglas para validar el ordenamiento de los resultados
  orden: {
    ...string,
    ...inQueryOptionals,
    custom: {
      options: (value, { req }) => {
        if (value && !['ASC', 'DESC'].includes(value.toUpperCase())) {
          throw new Error('El orden debe ser ASC o DESC');
        }
        return true;
      },
    },
  },
};
export const dropdown = {// Reglas para los dropdowns
  ...busqueda,
  ...orden,
};
export const paginacion = {// Reglas para la paginación
  ...orden,
  limit: {
    ...inQueryOptionals, // 1. Dice : "Buscalo en la URL"
    ...integer,          // 2. Dice : "Si viene, tiene que ser una numero entero "
    isIn: {              // 3. LA REGLA DE ORO: Filtro estricto 
      options: [[10, 15, 20, 25]],
      errorMessage: 'Debe ser 10, 15, 20 o 25',
    },
    errorMessage: 'Debe ser un número entero',
  },
  pagina: {
    ...inQueryOptionals,
    ...integer,
    errorMessage: 'Debe ser un número entero',
  },
  ...busqueda
};
const fechaInicio = {// Reglas para validar una fecha de inicio
  fechaInicio: {
    ...datetime,
    ...inQueryOptionals,
    custom: {
      options: (value, { req }) => {
        const { body: { fechaFin } } = req;
        if (value && fechaFin) {
          if (new Date(value) > new Date(fechaFin)) {
            throw new Error('La fecha de inicio no puede ser mayor a la fecha de fin');
          }
        }
        return true;
      },
    },
  },
};
const fechaFin = {// Reglas para validar una fecha de fin
  fechaFin: {
    ...datetime,
    ...inQueryOptionals,
    custom: {
      options: (value, { req }) => {
        const { body: { fechaInicio } } = req;
        if (value && fechaInicio) {
          if (new Date(value) < new Date(fechaInicio)) {
            throw new Error('La fecha de fin no puede ser menor a la fecha de inicio');
          }
        }
        return true;
      },
    },
  },
};
export const dateRange = {// Reglas para validar una fecha de inicio y fin
  ...fechaInicio,
  ...fechaFin,
};

//! Reglas en general
export const telefono = {// Reglas para validar un número de teléfono
  ...string,
  isLength: {
    options: {
      min: 10,
      max: 16,
    },
    errorMessage: 'El telefono requiere una longitud entre 10 y 16 numeros',
  },
};
export const email = {// Reglas para validar un correo electrónico
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El correo no puede estar vacio',
  },
  isEmail: {
    errorMessage: 'El correo no es valido',
  },
};
export const longitud = {// Reglas para validar una coordenada de longitud
  custom: {
    options: (value) => {
      const str = String(value);
      const regex = /^[-+]?(?:180(?:(?:\.0{1,6})?)|(?:[0-9]|[1-9][0-9]|1[0-7][0-9])(?:(?:\.[0-9]{1,7})?))$/gm
      const isValid = regex.test(str);
      if (!isValid) {
        throw new Error('El valor debe ser un decimal entre -180 y 180');
      } else {
        return isValid;
      };
    }
  }
};
export const latitud = {// Reglas para validar una coordenada de latitud
  custom: {
    options: (value) => {
      const str = String(value);
      const regex = /^[-+]?(?:180(?:(?:\.0{1,6})?)|(?:[0-9]|[1-9][0-9]|1[0-7][0-9])(?:(?:\.[0-9]{1,7})?))$/
      const isValid = regex.test(str);
      if (!isValid) {
        throw new Error('El valor debe ser un decimal entre -90 y 90');
      } else {
        return isValid;
      };

    }
  }
};
export const porcentaje0a100 = {// Reglas para validar un porcentaje entre -100.00 y 100.00
  ...float,
  custom: {
    options: (value) => {
      const str = String(value);
      const regex = /^-?(100(\.00?)?|(\d{1,2}(\.\d{1,2})?|\d{0,2}(\.\d{1,2})?))$/;
      const isValid = regex.test(str);

      if (!isValid) {
        throw new Error('El porcentaje debe ser un número décimal entre -100.00 y 100.00');
      } else {
        return isValid;
      };

    }
  }
};
export const isPercentage = {// Reglas para validar un porcentaje entre 0 y 1
  ...float,
  custom: {
    options: (value) => {
      const str = String(value);
      const regex = /^(0(\.\d{1,2})?|1(\.00?)?)$/;
      const isValid = regex.test(str);

      if (!isValid) {
        throw new Error('El porcentaje debe ser un número décimal entre 0 y 1');
      } else {
        return isValid;
      };

    }
  }
};
export const curp = {// Reglas para validar un CURP (Clave Única de Registro de Población)
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El campo CURP es requerido.',
  },
  isLength: {
    options: {
      min: 18,
      max: 18,
    },
    errorMessage: 'El campo CURP debe tener una longitud de 18 caracteres',
  },
  custom: {
    options: (value) => {
      const str = String(value).toUpperCase();
      const regex = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/;
      const isValid = regex.test(str);
      if (!isValid) {
        throw new Error('El campo CURP no tiene un formato válido');
      } else {
        return isValid;
      };
    }
  },
};
export const rfc = {// Reglas para validar un RFC (Registro Federal de Contribuyentes) tanto para personas físicas como morales
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El campo RFC es requerido.',
  },
  isLength: {
    options: {
      min: 12,
      max: 13,
    },
    errorMessage: 'El campo RFC debe tener una longitud de 12 o 13 caracteres',
  },
  custom: {
    options: (value) => {
      const str = String(value).toUpperCase();
      // Personas morales (12 caracteres) o físicas (13 caracteres)
      const regex = /^([A-ZÑ&]{3,4})\d{6}(?:[A-Z0-9]{3})$/;
      const isValid = regex.test(str);
      if (!isValid) {
        throw new Error('El campo RFC no tiene un formato válido');
      } else {
        return isValid;
      }
    }
  }
};
export const nss = {// Reglas para validar un NSS (Número de Seguridad Social)
  rtrim: { options: [' '] },
  ltrim: { options: [' '] },
  escape: true,
  notEmpty: {
    errorMessage: 'El campo NSS es requerido.',
  },
  isLength: {
    options: { min: 11, max: 11 },
    errorMessage: 'El campo NSS debe tener exactamente 11 dígitos.',
  },
  isNumeric: {
    errorMessage: 'El campo NSS solo debe contener números.',
  },
  custom: {
    options: (value) => {
      const str = String(value);
      // Validar estructura general: 11 dígitos
      const regex = /^\d{11}$/;
      if (!regex.test(str)) {
        throw new Error('El NSS debe contener exactamente 11 dígitos numéricos.');
      }

      return true;
    }
  }
};
