import jwt, { SignOptions } from "jsonwebtoken";
import type { UserRepository } from "./UserRepository";
import type { PasswordHasher } from "./PasswordHasher";
import { AppError } from "../../shared/errors/AppError";

/**
 * Logica di autenticazione.
 * I token sono firmati con la chiave privata RSA (algoritmo RS256): solo il server può crearli,
 * mentre chiunque abbia la chiave pubblica può verificarli.
 * Le dipendenze vengono ricevute nel costruttore e nei test si sostituiscono con versioni di prova.
 */
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly jwtPrivateKey: string,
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
    if (!user || !(await this.hasher.compare(password, user.password))) {
      throw AppError.unauthorized("Credenziali non valide");
    }

    return jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      this.jwtPrivateKey,
      { algorithm: "RS256", expiresIn: this.jwtExpiresIn as SignOptions["expiresIn"] }
    );
  }
}
