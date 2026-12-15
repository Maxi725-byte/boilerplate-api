import { validationResult } from 'express-validator';

// Middleware que intercepta la peticion justo despues de ejecutar el esquema de validacion
export const validateResult = (req, res, next) => { 
  // req: Datos que envio el cliente 
  // res: Respuesta que le enviaremos al cliente 
  // next: Funcion para ceder el control al siguiente paso (el controlador)
  try {
    // Revisa req. Si Express Validator encontro algun fallo de las reglas en main.schemas.js
    // .throw() interrumpe el try y salta directo al bloque catch.
    validationResult(req).throw(); 

    // Si todo esta correcto y no hubo errores. Da "Luz verde" para ir al controlado.
    next(); 
  } catch (err) { 
    // Blooquea que se ejecuta SOLO si hubo fallos de validacion.
    const { errors } = err;

    // Reccorre la lista de errores capturadas y arma una frase clara para el cliente
    const message = errors.map((currentValue) => {
      return `el campo [${currentValue.param ?? currentValue.path}] no es valido porque "${currentValue.msg}" y el valor es "${currentValue.value}"`;
    });
    
    // Detiene la peticion enviando un HTTP 403 (Prohibido) con el detalle en formato JSON.
    // Al hacer 'return res...'. La peticion muere aqui y NUNCA toca la base de datos.
    return res.status(403).json({ 
      error: true,
      message: `Ocurrió un o varios errores en la validación de los datos, ${message.join(', ')}`,
      data: { errors: err.errors },
    });
  }
};