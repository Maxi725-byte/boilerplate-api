import { decodeToken } from '@services/decodeToken.service.js';
import { response401 } from '@services/responses.service.js'
import { SECRETS } from '@environment'
import crypto from 'crypto';

const normalize = (value, seen = new WeakSet()) => {
  if (value === null || value === undefined) return String(value);

  if (Array.isArray(value)) {
    return value.map(v => normalize(v, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);

    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = normalize(value[key], seen);
        return acc;
      }, {});
  }

  return String(value);
};

const normalizeToJson = obj => JSON.stringify(normalize(obj));

const generateToken = ({ appId, timestamp, secret, request, body, query }) => {
  try {
    const stringToSign = `${appId}${timestamp}${normalizeToJson(request)}${normalizeToJson(body)}${normalizeToJson(query)}`;
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(stringToSign);
    return {
      error: false,
      message: 'Token generado correctamente',
      data: hmac.digest('hex'),
    };
  } catch (error) {
    console.log(error);
    return {
      error: true,
      message: 'Error al generar el token',
      data: null
    };
  }

};

const validateFormatToken = (token) => {

  const parts = token.split(':');

  if (parts.length != 3) {
    return {
      error: true,
      message: 'Token mal formado, debe tener 3 partes',
      data: null,
      isValid: false,
    };
  }
  if (parts.some(p => !p)) {
    return {
      error: true,
      message: 'Token mal formado, contiene partes vacías',
      data: null,
      isValid: false,
    };
  }
  const [signature, appId, timestamp] = parts

  if (isNaN(Number(timestamp))) {
    return {
      error: true,
      message: 'Timestamp inválido',
      data: null,
      isValid: false,
    };
  }
  if (!/^[a-f0-9]{64}$/i.test(signature)) {
    return {
      error: true,
      message: 'Firma inválida',
      data: null,
      isValid: false,
    };
  }

  const now = Math.floor(Date.now() / 1000);

  if (Math.abs(now - parseInt(timestamp)) > 600) {
    return {
      error: true,
      message: 'Token expirado',
      data: null,
      isValid: false,
    };
  }

  const secret = SECRETS.get(appId);

  if (!secret) {
    return {
      error: true,
      message: 'App ID no válido',
      data: null,
      isValid: false,
    };
  }

  return {
    error: false,
    message: 'Token válido',
    data: {
      signature,
      appId,
      timestamp,
      secret,
    },
    isValid: true,
  };

};

const hmacAuth = (token, req) => {
  const { method, params, query = {}, body = {}, path } = req;
  console.log('HMAC Auth - Method:', method, 'Path:', path, 'Params:', params, 'Query:', query, 'Body:', body);
  if (params?.auth != 'H') {
    return {
      error: true,
      message: 'No se puede determinar el tipo de autorización',
      data: null
    };
  }

  const isValidFormat = validateFormatToken(token);
  if (isValidFormat.error) { return isValidFormat; }
  const { data: { signature, appId, timestamp, secret } } = isValidFormat;

  const generatedToken = generateToken({
    appId,
    timestamp,
    secret,
    request: { method, path },
    body,
    query
  });
  if (generatedToken.error) { return generatedToken; }
  const { data: expectedSignature } = generatedToken;

  const isSameEqualSignature = crypto.timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expectedSignature, 'hex')
  );

  const data = { user: { idUsuario: -1, id_user: -1 } };

  return {
    error: !isSameEqualSignature,
    message: isSameEqualSignature ? 'Token válido' : 'Firma inválida',
    data: isSameEqualSignature ? data : null,
    isValid: isSameEqualSignature,
  };

};

const validateAccess = (data, auth) => {

  const { user: { externo } } = data;

  if (externo == undefined) {
    return {
      error: true,
      message: 'No tienes permisos para acceder a este recurso.',
      data: null,
      isValid: false
    };
  }

  if (auth == 'I' && externo == false) {
    return {
      error: false,
      message: 'Token válido, recurso interno',
      data,
      isValid: true,
    };
  } else if (auth == 'E' && externo == true) {
    return {
      error: false,
      message: 'Token válido, recurso externo',
      data,
      isValid: true,
    };
  } else if (auth == 'A') {
    return {
      error: false,
      message: 'Token válido, recurso interno/externo',
      data,
      isValid: true,
    };
  } else {
    return {
      error: true,
      message: 'No tienes permisos para acceder a este recurso.',
      data: null,
      isValid: false,
    };
  }

};

const bearerAuth = (token, { params }) => {
console.log('Bearer Auth - Token:', token, 'Params:', params);
  if (params?.auth == undefined) {
    return {
      error: true,
      message: 'No se puede determinar el tipo de autorización',
      data: null
    };
  }

  const decoded = decodeToken(token);
  if (decoded.error || !decoded.isValid) { return { ...decoded, error: true } }
  const { data: tokenDecoded } = decoded;

  return validateAccess({
    ...tokenDecoded,
    user: {
      idUsuario: tokenDecoded.user.idUsuario ?? tokenDecoded.user.id_user ?? null,
      id_user: tokenDecoded.user.id_user ?? tokenDecoded.user.idUsuario ?? null,
      externo: tokenDecoded.user.externo
    }
  }, params.auth);

};

const authorizationHandler = new Map([
  ['HMAC', hmacAuth],
  ['BEARER', bearerAuth]
]);

export const tokenMiddleware = async (req, res, next) => {

  const { headers: { authorization } } = req;

  if (!authorization) {
    return response401(res, {
      error: true,
      message: 'No se ha enviado el token',
      data: null
    });
  }

  try {
    const regex = /(\w+)\s+(.+)/;
    const match = authorization.match(regex);

    if (match) {
      const type = match[1];
      const token = match[2];

      const handler = authorizationHandler.get(type.toUpperCase());
      if (handler === undefined) {
        return response401(res, {
          error: true,
          message: 'Autorizacion no soportada',
          data: null
        });
      }

      const result = handler(token, req);
      if (result.error || !result.isValid) {
        return response401(res, {
          error: true,
          message: result.message,
          data: null
        });
      }
      req.token = result.data;

      next();
    } else {
      return response401(res, {
        error: true,
        message: 'Formato de autorización no soportado',
        data: null
      });
    }
  } catch (error) {
    console.error('Error en la autorización:', error);
    return response401(res, {
      error: true,
      message: 'Error en la autorización',
      data: null
    });
  }
};
