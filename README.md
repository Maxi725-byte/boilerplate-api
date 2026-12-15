# boilerplate-api

Bolierplate API

## Acceso a recursos mediante APIs: definición de URLs

La base de todas las URLs de la API sigue el siguiente patrón:

`/api/v1/modulo/[E|I|A|H]/recurso`

Donde:

- `/api/v1/` es la base de la api
- `modulo` es la carpeta donde se encuentras los controladores
- `[E|I|A|H]` es el tipo de acceso
  - `E`: Externo (clientes externos)
  - `I`: Interno (aplicaciones internas)
  - `A`: Ambos (externo e interno)
  - `H`: Firma con Hash
- `recurso` la ruta del recurso al que se quiere acceder en el controlador

Por ejemplo:

- `/api/v1/modulo/E/recurso` para acceder a un recurso externo.
- `/api/v1/modulo/I/recurso` para acceder a un recurso interno.
- `/api/v1/modulo/A/recurso` para acceder a un recurso que puede ser interno o externo.
- `/api/v1/modulo/H/recurso` para acceder a un recurso que requiere autenticación HMAC.

## Uso de `requestApiHandler`

requestApiHandler es una función que facilita la realización de solicitudes HTTP a otras APIs desde el servidor.

Parametros

- `method` Metodo para la peticion por defecto GET
- `url` URL de la API a la que se quiere acceder
- `data` Datos a enviar en la peticion en el caso de POST o PUT
- `params` Parametros de la peticion en la query
- `token` Forma de autenticacion
- `headers` Cabeceras de la peticion
- `fn` nombre de la funcion, para rastreo de errores

En el caso de token, se puede usar estos strings:

- 'Bearer <token>', extraido directamente del flujo de autenticación
- '<token>', El token en sí, si se ha obtenido de otra manera
- 'HMAC <appId>', si se está utilizando autenticación HMAC id de la aplicación

Nota, es importante que en el env este definido el secret de la aplicación
