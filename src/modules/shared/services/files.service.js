import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import fsp from "fs/promises";
import mime from "mime-types";
import { promisify } from 'util';
import { randomUUID } from 'crypto';
import { BUCKETS } from "@environment";
import { slackHook } from "@services/slackNotification.service";
import { response400 } from "./responses.service";
import { extension } from "mime-types";

export const sanitizeFolderName = (nombre) => {// Función para sanitizar el nombre de la carpeta y eliminar caracteres especiales
  return nombre
    .normalize('NFD')                       // Elimina tildes (ej. á -> a)
    .replace(/[\u0300-\u036f]/g, '')       // Quita los acentos
    .replace(/[^a-zA-Z0-9\s-_]/g, '')      // Remueve caracteres especiales
    .trim()
    .replace(/\s+/g, '_')                  // Reemplaza espacios por _
    .toLowerCase();                        // Se cambia a minúsculas
};

export const generateFileName = (id, mimetype) => {// Genera un nombre de archivo único basado en el ID y la fecha actual
  return `${id}_${Date.now()}.${mime.extension(mimetype)}`;
};

export const saveFile = (currentPath, destinationPath, destBucket) => {// Mueve un archivo de una ubicación a otra

  const bucket = BUCKETS[destBucket];
  if (bucket === undefined) {
    return {
      error: true,
      message: "El bucket no existe",
      data: {}
    };
  };

  try {

    if (!fs.existsSync(bucket)) fs.mkdirSync(bucket, { recursive: true }); // Si el bucket no existe, se crea de forma recursiva

    const destination = path.join(bucket, destinationPath);

    path.dirname(destination).split(path.sep).reduce((prev, curr) => { // Si el directorio no existe, se crea de forma recursiva
      const currentPath = prev + path.sep + curr;
      if (!fs.existsSync(currentPath)) fs.mkdirSync(currentPath);
      return currentPath;
    });

    fs.renameSync(currentPath, destination); // Mueve el archivo //! SOLO FUNCIONA SI EL ARCHIVO SE VA A MOVER EN EL MISMO DISCO/VOLUMEN
    // const fileBuffer = fs.readFileSync(currentPath);
    // fs.existsSync(currentPath) && fs.unlinkSync(currentPath);
    // fs.writeFileSync(destination, fileBuffer);
    return { error: false, message: 'ok', data: path.join(destBucket, destinationPath) };
  } catch (error) {
    console.error('Ocurrió un error al mover el archivo: ', error.toString());
    return {
      error: true,
      message: 'Error al mover el archivo en la funcion saveFile',
      data: error,
    };
  };

};

export const validateFilePresence = (req, res, next) => {// Verifica si el archivo existe en la petición
  const { file } = req;
  const existFile = file && file.path && file.filename;

  if (!existFile) {
    return res.status(403).json({
      error: true,
      message: 'Ocurrio un o varios errores en la validacion de los datos, el campo [fingerPrint] no es valido porque "No existe" y el valor es "undefined"}',
      data: {
        errors: [{
          "msg": "No existe",
          "param": "fingerPrint",
          "location": "file"
        }]
      }
    });
  }
  next();
};

// export const cleanUploadsDir = async (files) => {// Limpia la carpeta de uploads eliminando los archivos que se encuentran en ella

//   //eliminar los arhivos del arreglo de files de la carpeta uploads
//   for (let i = 0; i < files.length; i++) {
//     fs.unlinkSync(files[i].path);
//   };

//   return {
//     error: false,
//     message: 'Se limpió la carpeta de uploads correctamente',
//     data: {}
//   };

// };
export const cleanUploadsDir = async (files) => {// Nueva versión de la función cleanUploadsDir

  for (const file of files) {
    try {
      await fsp.access(file.path); // Verifica si existe
      await fsp.unlink(file.path); // Solo lo borra si existe
      // console.log(`Eliminado: ${file.path}`);
    } catch (err) {
      if (err.code === 'ENOENT') {
        // console.log(`Archivo ya no existe: ${file.path}`);
      } else {
        console.warn(`No se pudo eliminar ${file.path}: ${err.message}`);
      }
    }
  };

  return {
    error: false,
    message: 'Finalizó la limpieza de la carpeta de uploads',
    data: {}
  };
};

export const pathParser = (inputPath) => {// Convierte la ruta de un archivo a la ruta del sistema operativo
  const systemSeparator = path.sep; // '\' en Windows, '/' en UNIX
  return inputPath.replace(/[/\\]+/g, systemSeparator);
};

export class UploadFileService {// Clase para manejar la carga de archivos con Multer
  constructor({
    destinationPath = null,                     // Ruta donde se guardarán los archivos subidos
    defaultDestinationPath = BUCKETS.UPLOADS,   // Ruta destino por defecto si no se proporciona destinationPath
    serverMountCheckPath = BUCKETS.SERVER,      // Ruta para verificar si el servidor está montado
    allowedMimeTypes = [                        // Tipos MIME permitidos
      'image/jpeg',                                                                 // .jpg, .jpeg
      'image/png',                                                                  // .png
      'image/gif',                                                                  // .gif
      'image/webp',                                                                 // .webp
      'image/svg+xml',                                                              // .svg
      'image/bmp',                                                                  // .bmp
      'image/tiff',                                                                 // .tif, .tiff
      'application/pdf',                                                            // .pdf
      'application/msword',                                                         // .doc
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',    // .docx
      'application/vnd.ms-excel',                                                   // .xls
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',          // .xlsx
      'application/vnd.ms-powerpoint',                                              // .ppt
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',  // .pptx
      'video/mp4',                                                                  // .mp4
      'video/webm',                                                                 // .webm
      'video/ogg',                                                                  // .ogv, .ogg
      'video/x-msvideo',                                                            // .avi
      'video/quicktime'                                                             // .mov
    ],
    mode = 'fields',                            // 'single' | 'array' | 'fields' | 'any'
    fieldName = 'files',                        // Nombre del campo o campos para la carga de archivos    
    maxCount = 5,                               // aplica solo a "array"
    limits = {},                                // Limites de los archivos
    customFileName = null,                      // Nombre personalizado o función para generar el nombre del archivo (req, file) => string
    optional = false
  }) {
    this.destinationPath = destinationPath;
    this.defaultPath = defaultDestinationPath;
    this.mountCheckFile = path.join(serverMountCheckPath, 'montado.txt');
    this.allowedMimeTypes = allowedMimeTypes;
    this.mode = mode;
    this.fieldName = fieldName;
    this.maxCount = maxCount;
    this.limits = limits;
    this.customFileName = customFileName;
    this.optional = optional;
  }

  #getStorage() {// Configuración del almacenamiento de Multer
    return multer.diskStorage({
      destination: (req, file, cb) => {
        try {
          const destinationPath = this.destinationPath
            ? this.destinationPath(req, file)
            : this.defaultPath;

          if (this.mountCheckFile && !fs.existsSync(this.mountCheckFile)) {// Valida si el directorio de carga de archivos está montado
            slackHook({
              funcion: 'UploadFileService',
              payload: {
                error: true,
                message: 'El directorio de carga de archivos no está montado correctamente.',
                data: { destinationPath },
              },
            });
            return cb(
              new Error('Servicio de carga no disponible, intentelo más tarde.'),
              null
            );
          }

          if (!fs.existsSync(destinationPath)) {// Crea el directorio de destino si no existe dentro de la ruta de carga
            fs.mkdirSync(destinationPath, { recursive: true });
          }

          cb(null, destinationPath);
        } catch (err) {
          cb(err);
        }
      },
      filename: (req, file, cb) => {
        if (typeof this.customFileName === 'function') {// Permite una función personalizada para el nombre del archivo
          return cb(null, this.customFileName(req, file));
        }
        if (typeof this.customFileName === 'string') {// Si se proporciona un nombre de archivo personalizado como string
          return cb(null, this.customFileName);
        }
        // Si no se proporciona un nombre, genera un nombre de archivo único
        const ext = path.extname(file.originalname).toLowerCase();
        const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
        cb(null, filename);
      },
    });
  }

  #getFileFilter() {// Filtro de archivos para Multer
    return (req, file, cb) => {
      try {// Normaliza acentos y extensión en minúscula
        file.originalname = file.originalname.normalize('NFC');
        const ext = path.extname(file.originalname).toLowerCase();
        const nameWithoutExt = path.basename(file.originalname, path.extname(file.originalname));
        file.originalname = `${nameWithoutExt}${ext}`;
      } catch (err) {
        return cb(new Error('Nombre de archivo inválido'), false);
      }

      if (this.allowedMimeTypes.length > 0 && !this.allowedMimeTypes.includes(file.mimetype)) {// Verifica si el tipo MIME del archivo está permitido
        return cb(new Error(`No se permite el tipo ${file.mimetype}`), false);
      }

      cb(null, true);
    };
  }

  #getUploader() {// Crea el uploader de Multer según la configuración
    const uploader = multer({
      storage: this.#getStorage(),
      fileFilter: this.#getFileFilter(),
      limits: this.limits,
    });

    switch (this.mode) {
      case 'single':
        return uploader.single(this.fieldName);
      case 'array':
        return uploader.array(this.fieldName, this.maxCount);
      case 'fields':
        return uploader.fields(
          Array.isArray(this.fieldName) ? this.fieldName : [{ name: this.fieldName }]);
      case 'any':
      default:
        return uploader.any();
    }
  }

  getMiddleware() {
    const upload = this.#getUploader();
    return (req, res, next) => {
      upload(req, res, (err) => {
        if (err) {// Manejo de errores de Multer
          console.log("err: ", err);
          let message = 'Error al subir archivos.';

          if (err.code === 'LIMIT_FILE_SIZE') message = 'El archivo excede el tamaño permitido.';
          else if (err.code === 'LIMIT_FILE_COUNT') message = 'Se excedió el número máximo de archivos.';
          else if (err.code === 'LIMIT_UNEXPECTED_FILE') message = 'Se recibieron archivos inesperados.';
          else if (err.message) message = err.message;

          return response400(res, { error: true, message, data: err });
        }

        if (!this.optional) {// Valida de manera opcional si se recibieron archivos según el modo de carga
          const filesExist =
            (this.mode === 'single' && req.file) ||
            (['array', 'any'].includes(this.mode) && Array.isArray(req.files) && req.files.length > 0) ||
            (this.mode === 'fields' && req.files && Object.values(req.files).some(arr => Array.isArray(arr) && arr.length > 0));

          if (!filesExist) return response400(res, { error: true, message: 'No se envió ningún archivo.', data: {} });
        }

        next();
      });
    };
  }

};

const mkdirAsync = promisify(fs.mkdir);
const copyFileAsync = promisify(fs.copyFile);
const unlinkAsync = promisify(fs.unlink);
const accessAsync = promisify(fs.access);

class FileItem {// Clase para representar un archivo individual con métodos para mover y eliminar
  constructor(file) {
    Object.assign(this, file);
    if (!this.id) this.id = randomUUID();
    if (!this.ext) this.ext = extension(this.mimetype) || path.extname(this.originalname).toLowerCase();
  }

  get(property) {// Obtiene una propiedad del archivo
    return this[property];
  }

  set(updates = {}) {//Permite modificar propiedades del archivo
    Object.assign(this, updates);
    return this;
  }

  async move(destinationDir) {//Mueve este archivo a un destino
    await mkdirAsync(destinationDir, { recursive: true });
    const destPath = path.join(destinationDir, this.originalname);

    await copyFileAsync(this.path, destPath);

    try {
      await accessAsync(destPath, fs.constants.F_OK);
    } catch {
      throw new Error(`Error: no se pudo verificar la copia en ${destPath}`);
    }

    await unlinkAsync(this.path);
    this.path = destPath;
    return destPath;
  }

  async delete() {// Elimina este archivo
    try {
      await unlinkAsync(this.path);
    } catch (err) {
      console.error(`Error eliminando archivo ${this.path}:`, err);
    }
  }
};

export class FileHandlerService {// Clase para manejar operaciones con archivos cargados

  constructor(input) {
    this.files = this.#normalize(input).map(f => new FileItem(f));
  }

  #normalize(input) {
    if (!input) return [];
    if (input.originalname) return [input]; // single
    if (Array.isArray(input)) return input; // array
    if (typeof input === 'object') return Object.values(input).flat(); // fields
    return [];
  }

  // ---------- Validaciones ----------

  hasFiles() {
    return this.files.length > 0;
  }

  isEmpty() {
    return this.files.length === 0;
  }

  // ---------- Métodos ----------

  getIds() {
    return this.files.map(f => f.id);
  }

  getFields() {
    return [...new Set(this.files.map(f => f.fieldname))];
  }

  getById(id) {
    const file = this.files.find(f => f.id === id);
    return file;
  }

  getByField(fieldname) {
    return this.files.filter(f => f.fieldname === fieldname);
  }

  getBy(property, value) {
    return this.files.filter(f => {
      if (Array.isArray(value)) {
        return value.includes(f[property]);
      } else {
        return f[property] === value;
      }
    });
  }

  getAll() {
    return this.files;
  }

  // ---------- Operaciones ----------

  async #moveFile(file, destinationDir) {

    const filename = file.newFileName || file.originalname;

    // 1. Crear ruta si no existe
    await mkdirAsync(destinationDir, { recursive: true });

    const destPath = path.join(destinationDir, filename);

    // 2. Copiar archivo al destino
    await copyFileAsync(file.path, destPath);

    // 3. Confirmar que existe en destino
    try {
      await accessAsync(destPath, fs.constants.F_OK);
    } catch (err) {
      throw new Error(`Error: no se pudo verificar la copia en ${destPath}`);
    }

    // 4. Eliminar archivo original
    await unlinkAsync(file.path);

    // 5. Actualizar referencia interna
    file.path = destPath;

    return destPath;
  }

  async moveById(id, destinationDir) {
    const file = this.files.find(f => f.id === id);
    if (!file) throw new Error(`File with id ${id} not found`);
    return this.#moveFile(file, destinationDir);
  }

  async moveByField(fieldname, destinationDir) {
    const files = this.getByField(fieldname);
    if (files.length === 0) throw new Error(`No files found for field ${fieldname}`);
    return Promise.all(files.map(f => this.#moveFile(f, destinationDir)));
  }

  async moveAll(destinationDir) {
    return Promise.all(this.files.map(f => this.#moveFile(f, destinationDir)));
  }

  async #deleteFile(file) {
    try {
      await unlinkAsync(file.path);
    } catch (err) {
      console.error(`Error eliminando archivo ${file.path}:`, err);
    }
  }

  async deleteById(id) {
    const file = this.files.find(f => f.id === id);
    if (!file) throw new Error(`File with id ${id} not found`);
    return this.#deleteFile(file);
  }

  async deleteByField(fieldname) {
    const files = this.getByField(fieldname);
    if (files.length === 0) throw new Error(`No files found for field ${fieldname}`);
    return Promise.all(files.map(f => this.#deleteFile(f)));
  }

  async deleteAll() {
    return Promise.all(this.files.map(f => this.#deleteFile(f)));
  }

};
