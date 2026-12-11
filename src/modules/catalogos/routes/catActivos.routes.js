import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import { getObtenerCatActivos } from "../controllers/catActivos.controller.js";
import { getObtenerCatActivosSchema } from "../rules/catActivos.rules.js";

const router = Router();

router.route('/I/cat-activos')
  .get(
    checkSchema(getObtenerCatActivosSchema),
    validateResult,
    getObtenerCatActivos
  );

module.exports = router;