import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

/**
 * Factory del middleware di autenticazione.
 * I token sono firmati con algoritmo asimmetrico RS256: il server li firma con la chiave privata
 * (in AuthService) e qui li verifica con la chiave pubblica, che non permette di crearne di nuovi.
 * L'algoritmo ammesso è indicato esplicitamente, così un token firmato con un altro algoritmo
 * (ad esempio HS256 o "none") viene rifiutato.
 *
 * Il middleware verifica l'header "Authorization: Bearer <token>" e, se il token è valido,
 * salva il suo contenuto in req.user per i middleware e i controller successivi.
 */
export default function createAuthMiddleware(jwtPublicKey: string) {
  return function authMiddleware(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      res.status(401).json({ error: "Token mancante" });
      return;
    }

    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0] !== "Bearer") {
      res.status(401).json({ error: "Token non valido" });
      return;
    }

    try {
      (req as any).user = jwt.verify(parts[1], jwtPublicKey, { algorithms: ["RS256"] });
      next();
    } catch {
      res.status(401).json({ error: "Token non valido" });
      return;
    }
  };
}
