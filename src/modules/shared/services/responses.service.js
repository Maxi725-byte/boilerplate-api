import { DateTime } from "luxon";
import { CustomError } from '@services/customError.service.js';

// CustomError vive en customError.service.js; se reexporta para no romper imports existentes
export { CustomError };

// 500s
export const response500 = (res, error) => {
  console.error(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}][ERROR] ${JSON.stringify(error, null, 2)}`);
  return res.status(500).json(error).end();
};

// 400s
export const response400 = (res, error) => {
  console.warn(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}][WARNING] ${JSON.stringify(error, null, 2)}`);
  return res.status(400).json(error).end();
};
export const response401 = (res, error) => {
  console.warn(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}][WARNING] ${JSON.stringify(error, null, 2)}`);
  return res.status(401).json(error).end();
};
export const response403 = (res, error) => {
  console.warn(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}][WARNING] ${JSON.stringify(error, null, 2)}`);
  return res.status(403).json(error).end();
};
export const response404 = (res, error) => {
  console.warn(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}][WARNING] ${JSON.stringify(error, null, 2)}`);
  return res.status(404).json(error).end();
};

// 200s
export const response200 = (res, data) => {
  return res.status(200).json(data).end();
};
export const response201 = (res, data) => {
  return res.status(201).json(data).end();
};
export const response200Error = (res, error) => {
  console.error(`[${DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss')}][ERROR] ${JSON.stringify(error, null, 2)}`);
  return res.status(200).json(error).end();
};

// ==============================================================================
// response y handleError
// ==============================================================================
export const response = (res, result) => {
  if (result && result.error) {
    const status = result.status || 500;
    if (status >= 500) return response500(res, result);
    return res.status(status).json(result).end();
  }
  return response200(res, result);
};

export const handleError = (res, error, functionName) => {
  const status = error?.status || 500;
  const payload = {
    error: true,
    message: error?.message || 'Error interno del servidor',
    data: error?.data ?? null,
    function: functionName
  };

  if (status >= 500) return response500(res, payload);
  return res.status(status).json(payload).end();
};