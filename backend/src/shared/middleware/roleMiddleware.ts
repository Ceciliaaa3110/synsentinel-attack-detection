import { Request, Response, NextFunction } from "express";

/**
 * Middleware di autorizzazione: lascia proseguire la richiesta solo se il ruolo dell'utente autenticato
 * (salvato in req.user dall'authMiddleware) è tra quelli ammessi.
 * Accetta uno o più ruoli, ad esempio roleMiddleware("ADMIN") oppure roleMiddleware("ADMIN", "SENSOR").
 */
export default function roleMiddleware(...allowedRoles: string[]) {
  return function (req: Request, res: Response, next: NextFunction) {
    const user = (req as any).user;

    if (!user || !allowedRoles.includes(user.role)) {
      res.status(403).json({ error: "Permessi insufficienti" });
      return;
    }

    next();
  };
}
