import { DateTime } from "luxon";

export const dateTimeParser = (dateInput, outputFormat = 'yyyy-MM-dd') => {

  try {

    let dateTime;

    // Verificar el tipo de dateInput y crear un objeto DateTime correspondiente
    if (typeof dateInput === 'string') {
      // Intentar parsear como ISO 8601
      dateTime = DateTime.fromISO(dateInput, { zone: 'utc' });
      if (!dateTime.isValid) {
        // Intentar parsear como formato 'yyyy-MM-dd HH:mm:ss'
        dateTime = DateTime.fromFormat(dateInput, 'yyyy-MM-dd HH:mm:ss', { zone: 'utc' });
        if (!dateTime.isValid) {
          // Intentar parsear como formato 'yyyy-MM-dd'
          dateTime = DateTime.fromFormat(dateInput, 'yyyy-MM-dd', { zone: 'utc' });
          if (!dateTime.isValid) {
            // Intentar parsear como RFC 2822
            dateTime = DateTime.fromRFC2822(dateInput, { zone: 'utc' });
            if (!dateTime.isValid) {
              // Intentar parsear como timestamp
              let timestamp = parseFloat(dateInput);
              if (!isNaN(timestamp)) {
                if (dateInput.includes('.')) {
                  // Timestamp con decimales (en segundos)
                  dateTime = DateTime.fromMillis(timestamp * 1000, { zone: 'utc' });
                } else if (dateInput.length === 10) {
                  // Unix timestamp (en segundos)
                  dateTime = DateTime.fromSeconds(timestamp, { zone: 'utc' });
                } else {
                  // Milisegundos
                  dateTime = DateTime.fromMillis(timestamp, { zone: 'utc' });
                }
              }
            }
          }
        }
      }
    } else if (typeof dateInput === 'number') {
      // Verificar si es Unix timestamp (en segundos) o millis (en milisegundos)
      if (dateInput.toString().includes('.')) {
        // Timestamp con decimales (en segundos)
        dateTime = DateTime.fromMillis(dateInput * 1000, { zone: 'utc' });
      } else if (dateInput.toString().length === 10) {
        // Unix timestamp (en segundos)
        dateTime = DateTime.fromSeconds(dateInput, { zone: 'utc' });
      } else {
        // Milisegundos
        dateTime = DateTime.fromMillis(dateInput, { zone: 'utc' });
      }
    } else if (dateInput instanceof Date) {
      dateTime = DateTime.fromJSDate(dateInput);
    } else {
      throw new Error('Formato de fecha no soportado');
    };

    if (!dateTime.isValid) {
      throw new Error('Fecha inválida');
    };

    // Devolver la fecha en el formato deseado
    return {
      error: false,
      message: 'Fecha parseada correctamente',
      data: dateTime.setLocale('es').toFormat(outputFormat)
    }

  } catch (error) {

    // console.error(`Ocurrió un error al parsear la fecha: ${dateInput}`, error);

    return {
      error: true,
      message: `Ocurrió un error al parsear la fecha: ${dateInput}`,
      data: error.toString()
    }
  }
};
