import { Request, Response } from "express";

/**
 * Risposta JSON per le rotte inesistenti (al posto della pagina HTML di default di Express).
 */
export default function notFoundMiddleware(req: Request, res: Response) {
  res.status(404).json({ error: `Rotta non trovata: ${req.method} ${req.originalUrl}` });
}
