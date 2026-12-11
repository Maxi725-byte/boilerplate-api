//! Codigo ejemplo para rutas
// se basa en el controlador combustible

// traduce la peticon (urs) a las funciones
// eje: 
// /actividadesMaquinaria/filteredByProcesoConstructivo -> getActividadesMaquinariaFilteredByProcesoConstructivo
import { Router } from "express";


// Midlewares

// revisa los datos de entrada del peticino 
// por ejemplo 
// si se espera un numero, un strig, un array etc, y se manda otro tipo, se genera un error de validacion.
import { checkSchema } from "express-validator";

// Si falla checkSchema responde de forma adeucuada en formato estandarizado.
/**
 * {
 * error: tre
 * message: '....',
 * data: [] // informacion adicional sobre el error
 * }
 */
import { validateResult } from '@middlewares/validateHelper.middleware';



// Filtra que solo usuraion con token valido puedan acceder a las rutas.
// E externos  // usuratios proveedores 
// I internos // usurios de intranet
// A ambos // usurios internos y externos
// H HMAC authenticated requests
// ya no se usa por la letra I
// import { tokenMiddleware } from "@middlewares/autenticacion.middleware";
//router.use(tokenMiddleware);

// inportacion de nuestras funciones 
import {
  getObtenerTipos,
  getObtenerTipo,
  postCrearTipo,
  putActualizarTipo,
  deleteEliminarTipo
  // Importar el resto de controladores necesarios
}
  from "../controllers/combustible.controller";


import {
  getObtenerTiposSchema,
  getObtenerTipoSchema,
  postCrearTipoSchema,
  putActualizarTipoSchema,
  deleteEliminarTipoSchema
  // schemaGetObtenerTipos
  // getObtenerTiposRules
} from "../rules/combustible.rules.js";


// traduce la peticon (urs) a las funciones
// Instancia del router de express
const router = Router(); //Investigar opcional


// :auth(IEHA) 
// /I/filteredByProcesoConstructivo
// /E/filteredByProcesoConstructivo
// /A/filteredByProcesoConstructivo
// /H/filteredByProcesoConstructivo
// Todas las rutas anteriores son validas solo que el proceso de validacion de acceso se realiza mediante el token y el middleware correspondiente.
console.log('combustible.routes.js - router creado correctamente');
//Url -> funcion
router.route('/I/combustibles/tipos')
  .get(
    checkSchema(getObtenerTiposSchema),
    validateResult,
    getObtenerTipos
  )
  .post(
    checkSchema(postCrearTipoSchema),
    validateResult,
    postCrearTipo
  )

  router.route('/I/combustibles/tipos/:id')
    .get(
      checkSchema(getObtenerTipoSchema),
      validateResult,
      getObtenerTipo
    )
    .put(
      checkSchema(putActualizarTipoSchema),
      validateResult,
      putActualizarTipo
    )
    .delete(
      checkSchema(deleteEliminarTipoSchema),
      validateResult,
      deleteEliminarTipo
    );
module.exports = router;