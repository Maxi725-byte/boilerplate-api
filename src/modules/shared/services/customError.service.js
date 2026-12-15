export class CustomError extends Error {// Clase de error personalizado
  /**
   * Acepta dos formas de uso:
   *   new CustomError({ status: 500, message: 'Texto', data: {} })  // estándar del boilerplate
   *   new CustomError('Texto', errorOriginal)                       // forma anterior
   */
  constructor(messageOrOptions, errorDetails) {
    const usaObjeto = typeof messageOrOptions === 'object' && messageOrOptions !== null;
    const {
      status = 500,
      message = 'Error interno',
      data = null
    } = usaObjeto
      ? messageOrOptions
      : { message: messageOrOptions, data: errorDetails ?? null };

    super(message);
    this.name = this.constructor.name;  // Nombre del error
    this.status = status;               // Código HTTP que leerá handleError
    this.data = data;                   // Detalles que se devuelven en la respuesta
    this.errorDetails = data;           // Compatibilidad con el código anterior
  }
};