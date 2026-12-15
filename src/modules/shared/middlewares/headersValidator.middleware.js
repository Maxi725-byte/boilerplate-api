import { response400 } from '@services/responses.service.js';

export const validateJsonHeader = (req, res, next) => {
  if (req.is('application/json')) {
    next()
  } else {
    response400(res, {
      error: true,
      message: 'Solo se permite application/json',
      data: {},
    })
  }
};
export const validateMultipartFormDataHeader = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    next()
  } else {
    response400(res, {
      error: true,
      message: 'Solo se permite multipart/form-data',
      data: {},
    })
  }
};
