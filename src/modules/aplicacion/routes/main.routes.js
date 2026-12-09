// El enrutador de Express que empaqueta los endpoints. 
import { Router } from 'express';
// Funcion de Express Validator que toma los esquemas de validacion y revisa las peticiones (req).
import { checkSchema } from 'express-validator';
// El middleware personalizado que revisa si checkSchema encontro errores.
import { validateResult } from '@middlewares/validateHelper.middleware';
import {
  schemaGetAplicacion,
  schemaPostAplicacion,
  schemaPutAplicacion,
  schemaGetAplicacionById
} from '../rules/main.rules.js'; //TODO: cambie el nombre del archivo de rules a main.rules.js porque no existe ya un archivo llamado main.schema.js
import {
  getHolaMundo, 
  getHolaMundoById, // 👈 1. IMPORTAMOS LA NUEVA FUNCIÓN
  postHolaMundo, 
  putHolaMundo, 
  deleteHolaMundo 
} from '../controllers/main.controller.js';

// Crea un enrutador aislado para el modulo de aplicacion.
const router = Router();

// =======================================================
// RUTA 1: Buscar por ID (/hola-mundo/:id)
// =======================================================
router.get(
  '/hola-mundo/:id',                    //PASO 1 : La direccion HTTP y parametros 
  checkSchema(schemaGetAplicacionById), //PASO 2 : La regla de validacion
  validateResult,                       //PASO 3 : El flitro/evaluador de errores
  getHolaMundoById                      //PASO 4 : La ejecucion final
);

// =======================================================
// RUTA 2: Agrupación para la ruta base (/hola-mundo)
// =======================================================
router.route('/hola-mundo')
  // Listar todos los activos
  .get(checkSchema(schemaGetAplicacion), validateResult, getHolaMundo)
  // Crear registro
  .post(checkSchema(schemaPostAplicacion), validateResult, postHolaMundo)
  // Actualizar registro
  .put(checkSchema(schemaPutAplicacion), validateResult, putHolaMundo)
  // Soft Delete (Borrado lógico)
  .delete(checkSchema(schemaGetAplicacionById), validateResult, deleteHolaMundo);

// Exporta las rutas configuradas para que el servidor global (src/index.js) las monte. 
export default router;