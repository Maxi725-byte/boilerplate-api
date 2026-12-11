import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { validateResult } from '@middlewares/validateHelper.middleware.js';
// Importación exacta apuntando a autenticacion.middleware.js
import { tokenMiddleware } from '@middlewares/autenticacion.middleware.js';

import {
  getObtenerTarjetas,
  postCrearTarjeta,
  putActualizarTarjeta,
  deleteEliminarTarjeta
} from '../controllers/tarjetasSivale.controller.js';

import {
  getObtenerTarjetasSchema,
  postCrearTarjetaSchema,
  putActualizarTarjetaSchema,
  deleteEliminarTarjetaSchema
} from '../rules/tarjetasSivale.rules.js';

const router = Router();

// Middleware de autenticación para proteger este conjunto de rutas

router.route('/:auth/tarjetas-sivale')
  .get(
    checkSchema(getObtenerTarjetasSchema),
    validateResult,
    getObtenerTarjetas
  )
  .post(
     
    checkSchema(postCrearTarjetaSchema),
    validateResult,
    postCrearTarjeta
  );

router.route('/:auth/tarjetas-sivale/:id')
  .put(
     
    checkSchema(putActualizarTarjetaSchema),
    validateResult,
    putActualizarTarjeta
  )
  .delete(
     
    checkSchema(deleteEliminarTarjetaSchema),
    validateResult,
    deleteEliminarTarjeta
  );

export default router;