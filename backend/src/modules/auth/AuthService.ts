import jwt, { SignOptions } from "jsonwebtoken";
import bcrypt from "bcrypt";
import type { UserRepository } from "./UserRepository";
import { AppError } from "../../shared/errors/AppError";

/**
 * Logica di autenticazione.
 * Le dipendenze (repository, chiave segreta, durata del token) vengono ricevute nel costruttore:
 * il servizio non sa da dove arrivano, e nei test si possono sostituire con versioni di prova.
 */
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string
  ) {}

  /**
   * Verifica le credenziali e, se sono valide, restituisce un token JWT firmato
   * che contiene id, username e ruolo dell'utente.
   */
  async login(username: unknown, password: unknown): Promise<string> {
    if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
      throw AppError.badRequest("Username e password sono obbligatori");
    }

    const user: any = await this.userRepository.findByUsername(username);

    // stesso messaggio per utente inesistente e password errata, per non rivelare quali username esistono
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw AppError.unauthorized("Credenziali non valide");
    }

    return jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn as SignOptions["expiresIn"] }
    );
  }
}
