import axios from 'axios';
import crypto from 'crypto';
import { SECRETS } from '@environment';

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

export const generateAuthorizationHeader = ({ appId = '', data = {}, params = {}, request = {} }) => {

  const timestamp = Math.floor(Date.now() / 1000);

  const stringToSign = `${appId}${timestamp}${normalizeToJson(request)}${normalizeToJson(data)}${normalizeToJson(params)}`;

  const hmac = crypto.createHmac('sha256', SECRETS.get(appId));
  hmac.update(stringToSign);
  const signature = hmac.digest('hex');

  return `HMAC ${signature}:${appId}:${timestamp}`;
};

export const requestApiHandler = async ({
  method = 'GET',
  url,
  data,
  params,
  token,
  headers = {},
  fn = 'requestApiHandler',
}) => {

  const request = {
    method,
    url,
    headers: {
      ...headers,
    }
  }

  if (data) {
    request.data = data;
  } else if (params) {
    request.params = params;
  }

  if (token && token.includes('Bearer')) {
    request.headers.Authorization = token;
  } else if (token && token.includes('HMAC')) {

    const urlObject = new URL(request.url);

    request.headers.Authorization = generateAuthorizationHeader({
      appId: token.split(' ')[1],
      data: (request.data) ? request.data : {},
      params: (request.params) ? request.params : {},
      request: {
        method: request.method,
        url: urlObject.pathname,
      }
    });

  } else if (token) {
    request.headers.Authorization = `Bearer ${token}`;
  } else {
    return {
      error: true,
      message: `Falta el token de autorización, en la función: ${fn}`,
      data: {}
    }
  }

  try {
    const res = await axios(request);
    const { headers: { 'content-type': contentType } } = res;
    const headers = contentType.split(';').map(item => item.trim());
    if (!headers.includes('application/json')) {
      return {
        error: true,
        message: `La api de respondió con un content-type no válido: ${res.headers['content-type']}, en la función: ${fn}`,
        data: {},
      }
    }
    const { data: response } = res;
    const { error, message, data } = response;
    if (error == undefined && message == undefined && data == undefined) {
      return {
        error: true,
        message: `La api respondió con un json incorrecto, en la función: ${fn}`,
        data: response,
      }
    }
    return response;
  } catch (error) {
    const { response } = error;
    if (response != undefined) {
      const { status, data } = response;
      data.message = `La api respondió con un error, en la función: ${fn}, con el mensaje: ${data.message}`
      return {
        error: true,
        message: data.message,
        data: {
          status,
          data
        }
      }
    } else {
      return {
        error: true,
        message: `Fallo al hacer la peticion a la api, en la función: ${fn}`,
        data: error.toString()
      };
    }
  }
};
