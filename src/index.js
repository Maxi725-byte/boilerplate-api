import hpp from 'hpp';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import express from 'express';
import { PORT, DEBUG, DEBUG_LEVEL } from '@environment';
import { response404 } from '@services/responses.service.js';
import { routeGenerator } from '@services/routeGenerator.service.js';
import { validateDBConnections } from '@services/dbConnection.service.js';
import { filterBodyBlanks, filterQueryBlanks } from '@middlewares/filterEmptyValues.middleware.js';
import { tokenMiddleware, tokenMiddlewareExtraNet, tokenMiddlewareBoth } from '@middlewares/autenticacion.middleware.js';


//* Server config
const app = express();
app.set('port', PORT || 5000);
app.use(express.json({ limit: '300mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

//* Security
app.use(cors());
app.use(hpp());
app.use(helmet());
app.disable('x-powered-by');

//* Debug config
const _DEBUG = DEBUG ?? process.env.DEBUG ?? 0;
if (_DEBUG == 1) {
  console.info('🔊 DEBUG MODE ON');
  app.use(morgan('dev'));
  const _DEBUG_LEVEL = DEBUG_LEVEL ?? process.env.DEBUG_LEVEL ?? 1;
  const vervoseLog = (json) => {
    console.info(json);
  };
  app.use((req, res, next) => {
    if (_DEBUG_LEVEL == 1) {
      console.info('💬>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>');
      const { query, params, body } = req;
      vervoseLog({ query, params, body });
      console.info('<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<💬');
    } else if (_DEBUG_LEVEL == 2) {
      console.info('💬>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>');
      const resJson = res.json;
      res.json = function (json) {
        vervoseLog(json);
        const result = resJson.apply(res, arguments);
        console.info('<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<💬');
        return result;
      };
    } else if (_DEBUG_LEVEL == 3) {
      console.info('💬>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>');
      const { query, params, body } = req;
      vervoseLog({ query, params, body });
      const resJson = res.json;
      res.json = function (json) {
        vervoseLog(json);
        const result = resJson.apply(res, arguments);
        console.info('<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<💬');
        return result;
      };
    } else {
      vervoseLog(`DEBUG_LEVEL: ${_DEBUG_LEVEL} no es valido`);
    }
    next();
  });
}
app.use(morgan('common'));

//* Routes config
const apiVersion = '/api/v1';

// Filtro que elimina valores vacíos de la query
// puede ser en body(post,put) y en query(get)
// { bar: 1, foo: '', att: null } -> { bar: 1 } 
// Por ejemplo, si la query tiene valores vacíos, estos se eliminan antes de llegar al controlador.

app.all('/api/v1/*', filterQueryBlanks, filterBodyBlanks);
 app.all('/api/v1/*/:auth([EIAH])/*', tokenMiddleware); //Se comenta para que no te pida autenticación en las rutas

// E externos  // usuratios proveedores 
// I internos // usurios de intranet
// A ambos // usurios internos y externos
// H HMAC authenticated requests

const routes = routeGenerator(path.join(__dirname, 'modules'), apiVersion);

//TODO: agregaremos temporalmente un console log pra despues quitarlo despues de la prueba

console.log(
  'ARCHIVOS DE RUTAS:',
  routes.map(r => ({
    modulo: r.module,
    archivo: r.path
  }))
);



routes.forEach(({ module, path }) => {
  const routeModule = require(path);
  app.use(module, routeModule.default || routeModule);
});

app.all('*', function (req, res) {
  return response404(res, {
    error: true,
    messsage: "🖐️ These Aren't the 🤖Droids You're Looking For, La ruta no existe",
    data: { method: req.method, url: req.originalUrl, api: 'boilerplate-api' },
  });
});

(async () => {
  //await validateDBConnections();

  app.listen(app.get('port'), () => {
    console.info(`✅ Servidor iniciado en el puerto ${app.get('port')}`);
  });
})();
