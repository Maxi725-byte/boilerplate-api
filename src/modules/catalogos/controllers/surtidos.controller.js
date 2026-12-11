// ============================================================================
// Surtidos de Combustible (Bitácora diaria: Canal OBRA / Canal SÍ VALE)
// ============================================================================

import { createPool, handleQuery, CustomError, handleError } from '@services/handleQuery.service';
import { response } from '@services/responses.service.js';
import SqlString from 'sqlstring';

const DB = 'ADMIN';

// ==========================================
// QUERIES / CONSULTAS A LA BASE DE DATOS
// ==========================================

const selectSurtidos = async ({ pool, wheres }) => {
  const conditions = ['s.eliminado = 0'];

  if (wheres.idPeriodo) {
    conditions.push(SqlString.format('s.id_periodo = ?', [wheres.idPeriodo]));
  }
  if (wheres.fkCatDesarrollo) {
    conditions.push(SqlString.format('s.fk_cat_desarrollo = ?', [wheres.fkCatDesarrollo]));
  }
  if (wheres.canal) {
    conditions.push(SqlString.format('UPPER(s.canal) = UPPER(?)', [wheres.canal]));
  }
  if (wheres.estatus) {
    conditions.push(SqlString.format('UPPER(s.estatus) = UPPER(?)', [wheres.estatus]));
  }
  if (wheres.fecha) {
    conditions.push(SqlString.format('DATE(s.fecha_carga) = DATE(?)', [wheres.fecha]));
  }

  const sql = `
SELECT
  s.id_surtido AS idSurtido,
  s.canal,
  s.id_periodo AS idPeriodo,
  s.id_saldo AS idSaldo,
  s.fk_idmaqint_cat_activo AS fkIdmaqintCatActivo,
  a.nombre AS activoNombre,
  a.codigo_fracttal AS activoCodigoFracttal,
  a.placa AS activoPlaca,
  s.fk_cat_desarrollo AS fkCatDesarrollo,
  s.fk_cat_tipo_combustible AS fkCatTipoCombustible,
  s.fk_id_tarjeta_sivale AS fkIdTarjetaSivale,
  t.numero_enmascarado AS tarjetaNumeroEnmascarado,
  s.folio_vale AS folioVale,
  s.fecha_carga AS fechaCarga,
  s.litros,
  s.precio_litro AS precioLitro,
  s.importe,
  s.lectura_anterior AS lecturaAnterior,
  s.lectura_medidor AS lecturaMedidor,
  s.uso_medidor AS usoMedidor,
  s.operador_nombre AS operadorNombre,
  s.id_usuario_registra AS idUsuarioRegistra,
  s.estatus,
  s.motivo_cancelacion AS motivoCancelacion,
  s.observaciones
FROM logistica.maqint_surtidos s
LEFT JOIN logistica.maqint_cat_activos a
  ON a.idmaqint_cat_activo = s.fk_idmaqint_cat_activo
LEFT JOIN logistica.maqint_tarjetas_sivale t
  ON t.id_maqint_tarjeta = s.fk_id_tarjeta_sivale
WHERE ${conditions.join(' AND ')}
ORDER BY s.fecha_carga DESC, s.id_surtido DESC
  `;

  return handleQuery(
    pool,
    sql,
    {
      onFail: 'throwError',
      messages: {
        success: 'Surtidos obtenidos correctamente',
        notFound: 'No se encontraron surtidos',
        fail: 'selectSurtidos'
      }
    },
    3,
    'selectSurtidos'
  );
};

/**
- Obtiene la última lectura válida registrada para el activo.
 */
const obtenerUltimaLecturaActivo = async ({ pool, fkIdmaqintCatActivo }) => {
  const sql = SqlString.format(
    `SELECT lectura_medidor AS lecturaMedidor
     FROM logistica.maqint_surtidos
     WHERE fk_idmaqint_cat_activo = ?
       AND UPPER(estatus) = 'APLICADO'
       AND eliminado = 0
     ORDER BY fecha_carga DESC, id_surtido DESC
     LIMIT 1`,
    [fkIdmaqintCatActivo]
  );

  const res = await handleQuery(pool, sql, { onFail: 'throwError' }, 3, 'obtenerUltimaLecturaActivo');
  return Number(res?.data?.[0]?.lecturaMedidor ?? 0);
};

/**
- Valida folio único por desarrollo (canal OBRA) y disponibilidad de bolsa o tarjeta.
 */
const validarReglasSurtido = async ({
  pool,
  canalUpper,
  idPeriodo,
  idSaldo,
  fkCatDesarrollo,
  fkIdTarjetaSivale,
  folioVale,
  importe
}) => {
  if (canalUpper === 'OBRA') {
    const folioLimpio = String(folioVale || '').trim();
    if (!folioLimpio) {
      throw new CustomError({
        status: 400,
        message: 'El folio del vale es obligatorio para surtidos por canal Obra'
      });
    }

    const sqlFolio = SqlString.format(
      `SELECT id_surtido
       FROM logistica.maqint_surtidos
       WHERE fk_cat_desarrollo = ?
         AND UPPER(canal) = 'OBRA'
         AND folio_vale = ?
         AND UPPER(estatus) = 'APLICADO'
         AND eliminado = 0
       LIMIT 1`,
      [fkCatDesarrollo, folioLimpio]
    );
    const resFolio = await handleQuery(pool, sqlFolio, { onFail: 'throwError' }, 3, 'validarFolioUnico');
    if (resFolio?.data?.length) {
      throw new CustomError({
        status: 400,
        message: `El folio ${folioLimpio} ya existe en este desarrollo`
      });
    }

    if (!idSaldo) {
      throw new CustomError({
        status: 400,
        message: 'Debes seleccionar una bolsa de saldo para el canal Obra'
      });
    }

    const sqlBolsa = SqlString.format(
      `SELECT saldo_disponible AS saldoDisponible, bloqueado
       FROM logistica.maqint_saldos
       WHERE id_maqint_saldo = ? AND fk_id_maqint_periodo = ? AND eliminado = 0
       LIMIT 1`,
      [idSaldo, idPeriodo]
    );
    const resBolsa = await handleQuery(pool, sqlBolsa, { onFail: 'throwError' }, 3, 'validarBolsaSurtido');
    const bolsa = resBolsa?.data?.[0];

    if (!bolsa) {
      throw new CustomError({
        status: 404,
        message: 'No se encontró la bolsa de saldo del desarrollo en este período'
      });
    }
    if (Number(bolsa.bloqueado) === 1) {
      throw new CustomError({
        status: 400,
        message: 'La bolsa de saldo se encuentra bloqueada'
      });
    }
    if (Number(bolsa.saldoDisponible ?? 0) < importe) {
      throw new CustomError({
        status: 400,
        message: `Saldo insuficiente en la bolsa ($${Number(bolsa.saldoDisponible).toFixed(2)} disponibles vs $${importe.toFixed(2)} del surtido)`
      });
    }
  } else if (canalUpper === 'SIVALE') {
    if (!fkIdTarjetaSivale) {
      throw new CustomError({
        status: 400,
        message: 'Selecciona la tarjeta Sí Vale con la que se realizó la carga'
      });
    }

    const sqlTarjeta = SqlString.format(
      `SELECT
         t.activa,
         COALESCE((
           SELECT SUM(d.monto)
           FROM logistica.maqint_dispersiones_sivale d
           WHERE d.id_tarjeta = t.id_maqint_tarjeta
             AND d.id_periodo = ?
             AND UPPER(d.estatus) = 'APLICADA'
             AND d.eliminado = 0
         ), 0) AS totalDispersado,
         COALESCE((
           SELECT SUM(s.importe)
           FROM logistica.maqint_surtidos s
           WHERE s.fk_id_tarjeta_sivale = t.id_maqint_tarjeta
             AND s.id_periodo = ?
             AND UPPER(s.canal) = 'SIVALE'
             AND UPPER(s.estatus) = 'APLICADO'
             AND s.eliminado = 0
         ), 0) AS totalConsumido
       FROM logistica.maqint_tarjetas_sivale t
       WHERE t.id_maqint_tarjeta = ? AND t.eliminado = 0
       LIMIT 1`,
      [idPeriodo, idPeriodo, fkIdTarjetaSivale]
    );

    const resTarjeta = await handleQuery(pool, sqlTarjeta, { onFail: 'throwError' }, 3, 'validarTarjetaSurtido');
    const tarjeta = resTarjeta?.data?.[0];

    if (!tarjeta) {
      throw new CustomError({
        status: 404,
        message: 'No se encontró la tarjeta Sí Vale seleccionada'
      });
    }
    if (Number(tarjeta.activa) !== 1) {
      throw new CustomError({
        status: 400,
        message: 'La tarjeta Sí Vale seleccionada está inactiva'
      });
    }

    const disponibleTarjeta = Number(tarjeta.totalDispersado) - Number(tarjeta.totalConsumido);
    if (disponibleTarjeta < importe) {
      throw new CustomError({
        status: 400,
        message: `Saldo insuficiente en la tarjeta Sí Vale ($${disponibleTarjeta.toFixed(2)} disponibles vs $${importe.toFixed(2)} del surtido)`
      });
    }
  } else {
    throw new CustomError({
      status: 400,
      message: 'El canal debe ser OBRA o SIVALE'
    });
  }
};

const ajustarConsumoSaldo = async ({ pool, idSaldo, deltaMonto, editadoPor }) => {
  if (!idSaldo || !deltaMonto) return;

  const sql = SqlString.format(
    `
UPDATE logistica.maqint_saldos
SET
  monto_consumido = GREATEST(0, monto_consumido + ?),
  bloqueado = CASE
    WHEN (monto_asignado + monto_ampliado - GREATEST(0, monto_consumido + ?)) <= 0 THEN 1
    ELSE 0
  END,
  editado_por = ?
WHERE id_maqint_saldo = ? AND eliminado = 0
    `,
    [deltaMonto, deltaMonto, editadoPor, idSaldo]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Saldo actualizado con el surtido',
      noChanged: 'Sin cambios en saldo',
      notFound: 'No se encontró la bolsa de saldo',
      fail: 'ajustarConsumoSaldo'
    }
  });
};

const insertSurtido = async ({ pool, values }) => {
  const sql = SqlString.format(
    `
INSERT INTO logistica.maqint_surtidos (
  canal,
  id_periodo,
  id_saldo,
  fk_idmaqint_cat_activo,
  fk_cat_desarrollo,
  fk_cat_tipo_combustible,
  fk_id_tarjeta_sivale,
  folio_vale,
  fecha_carga,
  litros,
  precio_litro,
  lectura_anterior,
  lectura_medidor,
  operador_nombre,
  id_usuario_registra,
  estatus,
  observaciones,
  creado_por
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APLICADO', ?, ?)
    `,
    [
      values.canal,
      values.idPeriodo,
      values.idSaldo,
      values.fkIdmaqintCatActivo,
      values.fkCatDesarrollo,
      values.fkCatTipoCombustible,
      values.fkIdTarjetaSivale,
      values.folioVale,
      values.fechaCarga,
      values.litros,
      values.precioLitro,
      values.lecturaAnterior,
      values.lecturaMedidor,
      values.operadorNombre,
      values.idUsuarioRegistra,
      values.observaciones,
      values.creadoPor
    ]
  );

  return handleQuery(pool, sql, {
    handler: 'insert',
    onFail: 'throwError',
    messages: {
      success: 'Surtido registrado correctamente',
      notInserted: 'No se pudo registrar el surtido',
      fail: 'insertSurtido'
    },
    options: { insertId: 'idSurtido' }
  });
};

const cancelarSurtidoDB = async ({ pool, values, wheres }) => {
  const sql = SqlString.format(
    `
UPDATE logistica.maqint_surtidos
SET
  estatus = 'CANCELADO',
  motivo_cancelacion = ?,
  editado_por = ?
WHERE id_surtido = ? AND UPPER(estatus) = 'APLICADO' AND eliminado = 0
    `,
    [values.motivoCancelacion, values.editadoPor, wheres.idSurtido]
  );

  return handleQuery(pool, sql, {
    handler: 'update',
    onFail: 'throwError',
    messages: {
      success: 'Surtido cancelado correctamente',
      noChanged: 'El surtido ya se encontraba cancelado',
      notFound: 'No se encontró el surtido',
      fail: 'cancelarSurtidoDB'
    }
  });
};

// ==========================================
// CONTROLADORES HTTP (API ENDPOINTS)
// ==========================================

export const getObtenerSurtidos = async (req, res) => {
  let pool;
  try {
    const { query: { idPeriodo, fkCatDesarrollo, canal, estatus, fecha } } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: getObtenerSurtidos'
      });
    }
    pool = createdPool.data;

    const surtidos = await selectSurtidos({
      pool,
      wheres: { idPeriodo, fkCatDesarrollo, canal, estatus, fecha }
    });
    return response(res, surtidos);

  } catch (error) {
    return handleError(res, error, 'getObtenerSurtidos');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const postCrearSurtido = async (req, res) => {
  let pool;
  try {
    const {
      body: {
        canal,
        idPeriodo,
        idSaldo,
        fkIdmaqintCatActivo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        fkIdTarjetaSivale,
        folioVale,
        fechaCarga,
        litros,
        precioLitro,
        lecturaAnterior,
        lecturaMedidor,
        operadorNombre,
        observaciones
      },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: postCrearSurtido'
      });
    }
    pool = createdPool.data;

    const canalUpper = String(canal || '').toUpperCase().trim();
    const litrosNum = Number(litros || 0);
    const precioNum = Number(precioLitro || 0);

    if (litrosNum <= 0 || precioNum <= 0) {
      throw new CustomError({
        status: 400,
        message: 'Los litros y el precio por litro deben ser mayores a 0'
      });
    }

    const importeCalculado = Number((litrosNum * precioNum).toFixed(2));

    const lecturaPrevBD = await obtenerUltimaLecturaActivo({
      pool,
      fkIdmaqintCatActivo
    });
    const lecturaAnteriorFinal =
      lecturaAnterior !== undefined && lecturaAnterior !== null && lecturaAnterior !== ''
        ? Number(lecturaAnterior)
        : lecturaPrevBD;

    const lecturaActualNum = Number(lecturaMedidor ?? 0);
    if (lecturaActualNum < lecturaAnteriorFinal) {
      throw new CustomError({
        status: 400,
        message: `La lectura actual (${lecturaActualNum}) no puede ser menor a la lectura anterior (${lecturaAnteriorFinal})`
      });
    }

    await validarReglasSurtido({
      pool,
      canalUpper,
      idPeriodo,
      idSaldo,
      fkCatDesarrollo,
      fkIdTarjetaSivale,
      folioVale,
      importe: importeCalculado
    });

    const insertedSurtido = await insertSurtido({
      pool,
      values: {
        canal: canalUpper,
        idPeriodo,
        idSaldo: canalUpper === 'OBRA' ? idSaldo : null,
        fkIdmaqintCatActivo,
        fkCatDesarrollo,
        fkCatTipoCombustible,
        fkIdTarjetaSivale: canalUpper === 'SIVALE' ? fkIdTarjetaSivale : null,
        folioVale: canalUpper === 'OBRA' ? String(folioVale).trim() : null,
        fechaCarga,
        litros: litrosNum,
        precioLitro: precioNum,
        lecturaAnterior: lecturaAnteriorFinal,
        lecturaMedidor: lecturaActualNum,
        operadorNombre: String(operadorNombre || '').trim(),
        idUsuarioRegistra: idUsuario,
        observaciones: observaciones ? String(observaciones).trim() : null,
        creadoPor: idUsuario
      }
    });

    if (canalUpper === 'OBRA' && idSaldo) {
      await ajustarConsumoSaldo({
        pool,
        idSaldo,
        deltaMonto: importeCalculado,
        editadoPor: idUsuario
      });
    }

    return response(res, insertedSurtido);

  } catch (error) {
    return handleError(res, error, 'postCrearSurtido');
  } finally {
    if (pool) { pool.end(); }
  }
};

export const putCancelarSurtido = async (req, res) => {
  let pool;
  try {
    const {
      params: { id },
      body: { motivoCancelacion },
      token: { user: { idUsuario } }
    } = req;

    const createdPool = await createPool(DB);
    if (createdPool.error) {
      throw new CustomError({
        status: 500,
        message: 'Error al conectar con la base de datos en la función: putCancelarSurtido'
      });
    }
    pool = createdPool.data;

    const motivoLimpio = String(motivoCancelacion || '').trim();
    if (!motivoLimpio) {
      throw new CustomError({
        status: 400,
        message: 'El motivo de cancelación es obligatorio'
      });
    }

    const sqlPrev = SqlString.format(
      `SELECT canal, id_saldo AS idSaldo, importe, estatus
       FROM logistica.maqint_surtidos
       WHERE id_surtido = ? AND eliminado = 0
       LIMIT 1`,
      [id]
    );
    const resPrev = await handleQuery(pool, sqlPrev, { onFail: 'throwError' }, 3, 'putCancelarSurtido');
    const prev = resPrev?.data?.[0];

    if (!prev) {
      throw new CustomError({
        status: 404,
        message: 'No se encontró el surtido'
      });
    }
    if (String(prev.estatus || '').toUpperCase() === 'CANCELADO') {
      throw new CustomError({
        status: 400,
        message: 'Este surtido ya se encuentra cancelado'
      });
    }

    const canceledSurtido = await cancelarSurtidoDB({
      pool,
      values: {
        motivoCancelacion: motivoLimpio,
        editadoPor: idUsuario
      },
      wheres: { idSurtido: id }
    });

    if (String(prev.canal || '').toUpperCase() === 'OBRA' && prev.idSaldo) {
      await ajustarConsumoSaldo({
        pool,
        idSaldo: prev.idSaldo,
        deltaMonto: -Number(prev.importe || 0),
        editadoPor: idUsuario
      });
    }

    return response(res, canceledSurtido);

  } catch (error) {
    return handleError(res, error, 'putCancelarSurtido');
  } finally {
    if (pool) { pool.end(); }
  }
};