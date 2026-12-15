// ==============================================================================
// 1. IMPORTACIÓN DE LIBRERÍAS Y MÓDULOS DE NODE.JS
// ==============================================================================

// Importamos la librería jsonwebtoken para la creación y firma de tokens JWT
import jwt from 'jsonwebtoken';

// Importamos el módulo de sistema de archivos (fs) para leer la llave privada local
import fs from 'fs';


// ==============================================================================
// 2. LECTURA DE CLAVES Y CONFIGURACIÓN DEL PAYLOAD
// ==============================================================================

// Leemos la clave privada RSA (.pem) almacenada en el sistema local
const privateKey = fs.readFileSync('C:\\Users\\maximiliano.sanchez\\Documents\\keys\\jwtRS256.pem');

// Definimos los datos del usuario que irán codificados dentro del token (Payload)
const payload = {
  user: {
    idUsuario: 1,
    id_user: 1,
    externo: false // Define el acceso interno (requerido para validar la ruta /I/)
  }
};


// ==============================================================================
// 3. FIRMA DEL TOKEN Y SALIDA EN CONSOLA
// ==============================================================================

// Generamos y firmamos el JWT utilizando la clave privada con la firma asimétrica RS256
const token = jwt.sign(payload, privateKey, { algorithm: 'RS256' });
console.log('Algoritmo:', jwt.decode(token, { complete: true }).header.alg);
console.log('Partes del token', token.split('.').length); // Muestra las tres partes del token: Header, Payload y Signature

// Imprimimos el token resultante en formato 'Bearer <token>' para copiar directamente a Postman
console.log('\n--- TU TOKEN REAL RS256 ---');
console.log(`Bearer ${token}\n`);