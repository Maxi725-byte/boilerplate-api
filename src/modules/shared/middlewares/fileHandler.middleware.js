import multer from "multer";
import { response403, response500 } from "@services/responses.service";

export const uploadFilesMiddleware = (uploadMultert) => {// Middleware para manejar la subida de archivos
  return (req, res, next) => {
    const errorHandler = (error) => {
      if (error instanceof multer.MulterError) {
        console.error(error);
        return response500(res, {
          error: true,
          message: 'Ocurrió un error al procesar el archivo',
          data: error.code,
        })
      } else if (error) {
        return response403(res, { error: true, message: error.message, data: null })
      }
      next();
    };
    uploadMultert(req, res, errorHandler);
  };
};