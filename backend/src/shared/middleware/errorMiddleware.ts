import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/AppError";

/**
 * Middleware globale di gestione degli errori.
 * - AppError: restituisce il codice di stato e il messaggio previsti dal servizio che lo ha lanciato
 * - qualsiasi altro errore: viene registrato in console e restituito come 500 con un messaggio generico,
 *   per non esporre al client dettagli interni del server
 */
export default function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json(
      err.details ? { error: err.message, details: err.details } : { error: err.message }
    );
    return;
  }

  console.error(err);
  res.status(500).json({ error: "Errore interno del server" });
}
