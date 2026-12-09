// Trae las reglas reutilizables predefenidas desde (shared/rules). En lugar de escribirlo desde 0 en cada archivo, las reutilizo. :V
import { id, paginacion, string } from '@rules';
// Aplica el spread operator (..paginacion) para exigir/validar parametros de consulta en la URL como page y Limit.
export const schemaGetAplicacion = {
    ...paginacion
};
// Aplica la regla ...id, asegurando que en los parametros de la URL (req.params) venga un id valido (ejemplo, que sea un entero o UUID segun este definido en tus rules).
export const schemaGetAplicacionById = {
    ...id
};
// exige que 'nombre' venga en el body y cumpla la regla de string (que no venga vacio y sea un texto).
export const schemaPostAplicacion = {
    nombre: {
        in: ['body'],
        ...string,
    }
};
// Exige el ID (para  saber que registro editar) y el 'nombre' en el body para actualizarlo.
export const schemaPutAplicacion = {
    ...id,
    nombre: {
        in: ['body'],
        ...string,
    }
};