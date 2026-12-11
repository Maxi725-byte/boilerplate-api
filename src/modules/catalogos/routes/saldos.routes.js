import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import {
  getObtenerSaldos,
  getObtenerSaldoPorId,
  postCrearSaldo,
  putActualizarSaldo,
  deleteEliminarSaldo
} from "../controllers/saldos.controller.js";

import {
  getObtenerSaldosSchema,
  getObtenerSaldoPorIdSchema,
  postCrearSaldoSchema,
  putActualizarSaldoSchema,
  deleteEliminarSaldoSchema
} from "../rules/saldos.rules.js";

const router = Router();

router.route('/I/saldos')
  .get(
    checkSchema(getObtenerSaldosSchema),
    validateResult,
    getObtenerSaldos
  )
  .post(
    checkSchema(postCrearSaldoSchema),
    validateResult,
    postCrearSaldo
  );

router.route('/I/saldos/:id')
  .get(
    checkSchema(getObtenerSaldoPorIdSchema),
    validateResult,
    getObtenerSaldoPorId
  )
  .put(
    checkSchema(putActualizarSaldoSchema),
    validateResult,
    putActualizarSaldo
  )
  .delete(
    checkSchema(deleteEliminarSaldoSchema),
    validateResult,
    deleteEliminarSaldo
  );

module.exports = router;