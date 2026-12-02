import { Request, Response, NextFunction } from "express";

/**
 * Validazione dei dati di traffico ricevuti da POST /api/detection:
 * controlla che nel body siano presenti tutti i campi necessari all'analisi.
 */
export default function validationMiddleware(req: Request, res: Response, next: NextFunction) {
  const { sourceIp, packets, bytes, synPacketsCount } = req.body ?? {};

  if (
    !sourceIp ||
    packets === undefined ||
    bytes === undefined ||
    synPacketsCount === undefined
  ) {
    res.status(400).json({ error: "Campi mancanti" });
    return;
  }

  next();
}
