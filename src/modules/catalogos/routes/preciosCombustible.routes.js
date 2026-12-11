import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import {
  getObtenerPrecios,
  getObtenerPrecioPorId,
  postCrearPrecio,
  putActualizarPrecio,
  deleteEliminarPrecio
} from "../controllers/preciosCombustible.controller.js";

import {
  getObtenerPreciosSchema,
  getObtenerPrecioPorIdSchema,
  postCrearPrecioSchema,
  putActualizarPrecioSchema,
  deleteEliminarPrecioSchema
} from "../rules/preciosCombustible.rules.js";


console.log('--- REVISANDO CONTROLADORES ---');
console.log('getObtenerPrecios:', getObtenerPrecios);
console.log('getObtenerPrecioPorId:', getObtenerPrecioPorId);
console.log('postCrearPrecio:', postCrearPrecio);
console.log('putActualizarPrecio:', putActualizarPrecio);
console.log('deleteEliminarPrecio:', deleteEliminarPrecio);

console.log('--- REVISANDO ESQUEMAS/RULES ---');
console.log('getObtenerPreciosSchema:', getObtenerPreciosSchema);
console.log('getObtenerPrecioPorIdSchema:', getObtenerPrecioPorIdSchema);

const router = Router();

// /I/ indica al sistema que es una ruta interna con validación de token
router.route('/I/combustibles/precios')
  .get(
    checkSchema(getObtenerPreciosSchema),
    validateResult,
    getObtenerPrecios
  )
  .post(
    checkSchema(postCrearPrecioSchema),
    validateResult,
    postCrearPrecio
  );

router.route('/I/combustibles/precios/:id')
  .get(
    checkSchema(getObtenerPrecioPorIdSchema),
    validateResult,
    getObtenerPrecioPorId
  )
  .put(
    checkSchema(putActualizarPrecioSchema),
    validateResult,
    putActualizarPrecio
  )
  .delete(
    checkSchema(deleteEliminarPrecioSchema),
    validateResult,
    deleteEliminarPrecio
  );

export default router;