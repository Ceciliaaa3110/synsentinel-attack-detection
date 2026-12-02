import { Request, Response } from "express";
import type { AuthService } from "./AuthService";

/**
 * Controller dell'autenticazione: legge la richiesta HTTP, delega al servizio e formatta la risposta.
 * Con Express 5 gli errori lanciati dalle funzioni async arrivano da soli all'errorMiddleware.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = async (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    const token = await this.authService.login(username, password);
    res.json({ token });
  };
}
