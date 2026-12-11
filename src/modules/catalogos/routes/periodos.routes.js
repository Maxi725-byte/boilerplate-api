import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import {
  getObtenerPeriodos,
  getObtenerPeriodoActivo,
  postCrearPeriodo,
  putActualizarPeriodo,
  putCerrarPeriodo,
  deleteEliminarPeriodo
} from "../controllers/periodos.controller.js";

import {
  getObtenerPeriodosSchema,
  getObtenerPeriodoActivoSchema,
  postCrearPeriodoSchema,
  putActualizarPeriodoSchema,
  putCerrarPeriodoSchema,
  deleteEliminarPeriodoSchema
} from "../rules/periodos.rules.js";

const router = Router();

// Endpoint para obtener el período activo
router.route('/I/periodos/activo')
  .get(
    checkSchema(getObtenerPeriodoActivoSchema),
    validateResult,
    getObtenerPeriodoActivo
  );

// Endpoint para cerrar un período por su ID
router.route('/I/periodos/cerrar/:id')
  .put(
    checkSchema(putCerrarPeriodoSchema),
    validateResult,
    putCerrarPeriodo
  );

// Rutas generales para listar y crear períodos
router.route('/I/periodos')
  .get(
    checkSchema(getObtenerPeriodosSchema),
    validateResult,
    getObtenerPeriodos
  )
  .post(
    checkSchema(postCrearPeriodoSchema),
    validateResult,
    postCrearPeriodo
  );

// Rutas por ID para actualizar y eliminar
router.route('/I/periodos/:id')
  .put(
    checkSchema(putActualizarPeriodoSchema),
    validateResult,
    putActualizarPeriodo
  )
  .delete(
    checkSchema(deleteEliminarPeriodoSchema),
    validateResult,
    deleteEliminarPeriodo
  );

module.exports = router;