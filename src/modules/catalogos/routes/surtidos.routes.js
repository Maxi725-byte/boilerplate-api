import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import {
  getObtenerSurtidos,
  postCrearSurtido,
  putCancelarSurtido
} from "../controllers/surtidos.controller.js";

import {
  getObtenerSurtidosSchema,
  postCrearSurtidoSchema,
  putCancelarSurtidoSchema
} from "../rules/surtidos.rules.js";

const router = Router();

router.route('/I/surtidos')
  .get(
    checkSchema(getObtenerSurtidosSchema),
    validateResult,
    getObtenerSurtidos
  )
  .post(
    checkSchema(postCrearSurtidoSchema),
    validateResult,
    postCrearSurtido
  );

router.route('/I/surtidos/:id/cancelar')
  .put(
    checkSchema(putCancelarSurtidoSchema),
    validateResult,
    putCancelarSurtido
  );

module.exports = router;