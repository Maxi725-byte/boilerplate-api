import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import {
  getObtenerDispersiones,
  postCrearDispersion,
  putActualizarDispersion,
  deleteEliminarDispersion
} from "../controllers/dispersionesSivale.controller.js";

import {
  getObtenerDispersionesSchema,
  postCrearDispersionSchema,
  putActualizarDispersionSchema,
  deleteEliminarDispersionSchema
} from "../rules/dispersionesSivale.rules.js";

const router = Router();

router.route('/I/dispersiones-sivale')
  .get(
    checkSchema(getObtenerDispersionesSchema),
    validateResult,
    getObtenerDispersiones
  )
  .post(
    checkSchema(postCrearDispersionSchema),
    validateResult,
    postCrearDispersion
  );

router.route('/I/dispersiones-sivale/:id')
  .put(
    checkSchema(putActualizarDispersionSchema),
    validateResult,
    putActualizarDispersion
  )
  .delete(
    checkSchema(deleteEliminarDispersionSchema),
    validateResult,
    deleteEliminarDispersion
  );

module.exports = router;