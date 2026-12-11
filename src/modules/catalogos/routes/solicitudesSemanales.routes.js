import { Router } from "express";
import { checkSchema } from "express-validator";
import { validateResult } from '@middlewares/validateHelper.middleware';

import {
  getObtenerSolicitudes,
  getObtenerSolicitudesPorPeriodo,
  postCrearSolicitud,
  putActualizarSolicitud,
  putRevisarSolicitud,
  deleteEliminarSolicitud
} from "../controllers/solicitudesSemanales.controller.js";

import {
  getObtenerSolicitudesSchema,
  getObtenerSolicitudesPorPeriodoSchema,
  postCrearSolicitudSchema,
  putActualizarSolicitudSchema,
  putRevisarSolicitudSchema,
  deleteEliminarSolicitudSchema
} from "../rules/solicitudesSemanales.rules.js";

const router = Router();

router.route('/I/solicitudes-semanales')
  .get(
    checkSchema(getObtenerSolicitudesSchema),
    validateResult,
    getObtenerSolicitudes
  )
  .post(
    checkSchema(postCrearSolicitudSchema),
    validateResult,
    postCrearSolicitud
  );

router.route('/I/solicitudes-semanales/periodo/:idPeriodo')
  .get(
    checkSchema(getObtenerSolicitudesPorPeriodoSchema),
    validateResult,
    getObtenerSolicitudesPorPeriodo
  );

router.route('/I/solicitudes-semanales/revisar/:id')
  .put(
    checkSchema(putRevisarSolicitudSchema),
    validateResult,
    putRevisarSolicitud
  );

router.route('/I/solicitudes-semanales/:id')
  .put(
    checkSchema(putActualizarSolicitudSchema),
    validateResult,
    putActualizarSolicitud
  )
  .delete(
    checkSchema(deleteEliminarSolicitudSchema),
    validateResult,
    deleteEliminarSolicitud
  );

module.exports = router;