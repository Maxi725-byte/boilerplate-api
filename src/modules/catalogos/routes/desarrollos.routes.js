import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import { getObtenerCatDesarrollos } from "../controllers/desarrollos.controller.js";
import { getObtenerCatDesarrollosSchema } from "../rules/desarrollos.rules.js";

const router = Router();

router.route('/I/desarrollos')
  .get(
    checkSchema(getObtenerCatDesarrollosSchema),
    validateResult,
    getObtenerCatDesarrollos
  );

export default router;