import { Request, Response, NextFunction } from "express";
import { isIP } from "net";

/**
 * Validazione dei dati di traffico ricevuti da POST /api/detection.
 * 1. tutti i campi devono essere presenti (altrimenti 400 "Campi mancanti");
 * 2. i valori devono essere coerenti (altrimenti 400 "Valori non validi" con l'elenco dei problemi):
 *    - sourceIp è un indirizzo IPv4 o IPv6
 *    - packets, bytes e synPacketsCount sono interi non negativi
 *    - i pacchetti SYN non possono essere più dei pacchetti totali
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

  const isCount = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0;
  const details: string[] = [];

  if (typeof sourceIp !== "string" || isIP(sourceIp) === 0) details.push("sourceIp deve essere un indirizzo IP valido");
  if (!isCount(packets)) details.push("packets deve essere un intero non negativo");
  if (!isCount(bytes)) details.push("bytes deve essere un intero non negativo");
  if (!isCount(synPacketsCount)) details.push("synPacketsCount deve essere un intero non negativo");
  if (details.length === 0 && synPacketsCount > packets) details.push("synPacketsCount non può superare packets");

  if (details.length > 0) {
    res.status(400).json({ error: "Valori non validi", details });
    return;
  }

  next();
}
