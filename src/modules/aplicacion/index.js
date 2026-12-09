//import { Router } from "express";
//import combustibleRoutes from "./routes/combustible.routes.js";
//import periodosRoutes from "./routes/periodos.routes.js";
//import solicitudesRoutes from "./routes/solicitudesSemanales.routes.js"; // 1. Añadimos la importación
//import tarjetaSiValeRoutes from './routes/tarjetaSivale.routes.js';
//import preciosCombustibleRoutes from './routes/precios_combustible.routes.js';
//import saldosRoutes from './routes/saldos.routes.js';
//import dispersionesSivaleRoutes from './routes/dispersionesSivale.routes.js';
//import surtidosRoutes from './routes/surtidos.routes.js';

//const router = Router();

//router.use((req, res, next) => {
  //console.log('APLICACION RECIBE:', req.method, req.originalUrl, '| url relativa:', req.url);
  //next();
//});

//router.use("/:auth([EIAH])/combustibles", combustibleRoutes);
//router.use("/:auth([EIAH])/periodos", periodosRoutes);
//router.use("/:auth([EIAH])/solicitudes-semanales", solicitudesRoutes); // 2. Añadimos la nueva ruta sin alterar las anteriores
//router.use("/:auth([EIAH])/tarjetas-sivale", tarjetaSiValeRoutes); // 3. Añadimos la nueva ruta sin alterar las anteriores
//router.use("/:auth([EIAH])/precios-combustible", preciosCombustibleRoutes); // 4. Añadimos la nueva ruta sin alterar las anteriores
//router.use("/:auth([EIAH])/saldos", saldosRoutes); // 5. Añadimos la nueva ruta sin alterar las anteriores
//router.use("/:auth([EIAH])/dispersiones-sivale", dispersionesSivaleRoutes); // 6. Añadimos la nueva ruta sin alterar las anteriores
//router.use("/:auth([EIAH])/surtidos", surtidosRoutes); // 7. Añadimos la nueva ruta sin alterar las anteriores
//export default router;  