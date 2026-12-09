import fs from 'fs';
import path from 'path';
import { DB, BUCKETS } from '@environment';
import { pathParser } from '@services/files.service';
import { response500, response200Error, response404, response403 } from '@services/responses.service';
import { executeSafeSQL, onSuccessAsObject, getPoolConnection } from '@services/dbConnection.service';

const DB_SERVER = 'SERVER1';

export const getMediaController = async (req, res) => {
  let connection = null;
  try {
    const { params: { id: idadmonMedia } } = req;

    connection = await getPoolConnection(DB_SERVER);
    if (connection instanceof Error) {
      return response500(res, {
        error: true,
        message: 'Error en la conexión a la base de datos en la fn: getMediaController',
        data: connection.toString()
      });
    };

    const sql = await connection.format(
      `
        SELECT
          idadmon_media idadmonMedia,
          nombre_sistema nombreArchivo,
          mimetype,
          extension,
          size,
          bucket,
          ubicacion_actual rutaArchivo

        FROM ${DB.ADMIN}.admon_media am
        WHERE am.eliminado = 0
        AND am.idadmon_media = ?
      `, [idadmonMedia]
    );
    const result = await executeSafeSQL(connection, sql, {
      onSuccess: onSuccessAsObject({ destroyIfNoData: true })
    });
    if (result.error) return response200Error(res, result);

    await connection.destroy();

    const { nombreArchivo: filename, mimetype, extension, size, bucket, rutaArchivo: unparsed_route } = result.data;

    // Validar existencia del bucket
    if (!BUCKETS[bucket]) {
      return response403(res, {
        error: true,
        message: 'No se tiene acceso a este recurso desde aquí: bucket no permitido o no existe',
        data: { bucket }
      });
    };

    const ruta_archivo = pathParser(unparsed_route);
    const route = path.join(BUCKETS[bucket], ruta_archivo);

    fs.stat(route, (err, stats) => {
      if (err || !stats.isFile()) {
        return response404(res, {
          error: true,
          message: 'Archivo no encontrado',
          data: {}
        });
      };

      const range = req.headers.range;

      // Si no hay rango, se envía el archivo completo
      if (!range) {
        res.setHeader('Content-Type', mimetype ?? 'application/octet-stream');
        res.setHeader('Content-Length', stats.size);
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

        const fileStream = fs.createReadStream(route);
        fileStream.pipe(res);

        fileStream.on('error', (err) => {
          console.error('Error al leer el archivo:', err);
          return response500(res, {
            error: true,
            message: 'Error al leer el archivo',
            data: err.toString()
          });
        });

        return;
      };

      // Soporte para Range
      const CHUNK_SIZE = 10 ** 6;
      const videoSize = stats.size;
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + CHUNK_SIZE - 1, videoSize - 1);

      if (start >= videoSize || end >= videoSize) {
        res.status(416).setHeader('Content-Range', `bytes */${videoSize}`);
        return res.end();
      };

      const contentLength = end - start + 1;

      const headers = {
        'Content-Range': `bytes ${start}-${end}/${videoSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': contentLength,
        'Content-Type': mimetype ?? 'video/mp4',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Access-Control-Allow-Headers': 'Range',
      };

      res.writeHead(206, headers);

      const stream = fs.createReadStream(route, { start, end });
      stream.pipe(res);

      res.on('close', () => {
        stream.destroy();
      });

      stream.on('error', (err) => {
        console.error('Error al leer el archivo:', err);
      });
    });
  } catch (err) {
    console.error(err);
    if (connection && !connection.connection._closing) await connection.destroy();
    return response500(res, {
      error: true,
      message: 'Ocurrió un al obtener el archivo',
      data: err.toString()
    });
  };
};
