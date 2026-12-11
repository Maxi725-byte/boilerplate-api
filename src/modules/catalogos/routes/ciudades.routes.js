import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import { getObtenerCatCiudades } from "../controllers/ciudades.controller.js";
import { getObtenerCatCiudadesSchema } from "../rules/ciudades.rules.js";

const router = Router();

router.route('/I/ciudades')
  .get(
    checkSchema(getObtenerCatCiudadesSchema),
    validateResult,
    getObtenerCatCiudades
  );

export default router;