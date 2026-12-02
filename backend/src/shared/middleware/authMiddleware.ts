import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

/**
 * Factory del middleware di autenticazione.
 * La chiave segreta viene passata dall'esterno (dal container) invece di essere letta qui da process.env:
 * così il middleware dipende solo da ciò che riceve ed è testabile con una chiave di prova.
 *
 * Il middleware verifica l'header "Authorization: Bearer <token>" e, se il token è valido,
 * salva il suo contenuto in req.user per i middleware e i controller successivi.
 */
export default function createAuthMiddleware(jwtSecret: string) {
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
      (req as any).user = jwt.verify(parts[1], jwtSecret);
      next();
    } catch {
      res.status(401).json({ error: "Token non valido" });
      return;
    }
  };
}
