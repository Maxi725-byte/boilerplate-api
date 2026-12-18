import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { validateResult } from '@middlewares/validateHelper.middleware';

import {
  getReporteSaldos,
  getReporteSurtidos,
  getReporteSolicitudes,
  getReporteDispersiones,
  getReportePrecios
} from '../controllers/reportes.controller.js';

import {
  getReporteSaldosSchema,
  getReporteSurtidosSchema,
  getReporteSolicitudesSchema,
  getReporteDispersionesSchema,
  getReportePreciosSchema
} from '../rules/reportes.rules.js';

const router = Router();

router.route('/I/reportes/saldos').get(
  checkSchema(getReporteSaldosSchema),
  validateResult,
  getReporteSaldos
);

router.route('/I/reportes/surtidos').get(
  checkSchema(getReporteSurtidosSchema),
  validateResult,
  getReporteSurtidos
);

router.route('/I/reportes/solicitudes').get(
  checkSchema(getReporteSolicitudesSchema),
  validateResult,
  getReporteSolicitudes
);

router.route('/I/reportes/dispersiones').get(
  checkSchema(getReporteDispersionesSchema),
  validateResult,
  getReporteDispersiones
);

router.route('/I/reportes/precios').get(
  checkSchema(getReportePreciosSchema),
  validateResult,
  getReportePrecios
);

module.exports = router;