/**
 * Errore applicativo con codice di stato HTTP associato.
 * I servizi lanciano un AppError quando l'errore è previsto (credenziali errate, dati non validi, ...);
 * l'errorMiddleware lo traduce nella risposta HTTP corretta.
 * Qualsiasi altro errore viene invece trattato come errore interno (500).
 * "details" è facoltativo e contiene l'elenco dei problemi da mostrare al client.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: string[]
  ) {
    super(message);
    this.name = "AppError";
  }

  static badRequest(message: string, details?: string[]) { return new AppError(400, message, details); }
  static unauthorized(message: string) { return new AppError(401, message); }
  static forbidden(message: string) { return new AppError(403, message); }
  static notFound(message: string) { return new AppError(404, message); }
  static conflict(message: string) { return new AppError(409, message); }
}
