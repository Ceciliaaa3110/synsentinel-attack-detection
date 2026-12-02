import type { UserRepository } from "./UserRepository";
import type { PasswordHasher } from "./PasswordHasher";
import { Role } from "./Role";
import { validatePassword, validateUsername } from "./credentialsPolicy";
import { AppError } from "../../shared/errors/AppError";

/**
 * Creazione degli amministratori.
 * Questo servizio NON è collegato a nessuna rotta (non compare nel container dell'app):
 * viene usato solo dagli script eseguiti sul server (seed e "npm run create-admin").
 * Per creare un amministratore serve quindi l'accesso al server, non basta un token:
 * chi ruba il token di un admin non può crearne altri.
 * È lo stesso approccio del comando "createsuperuser" di Django.
 */
export class AdminAccountService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hasher: PasswordHasher
  ) {}

  async exists(username: string): Promise<boolean> {
    return (await this.userRepository.findByUsername(username)) !== null;
  }

  async createAdmin(username: unknown, password: unknown) {
    const problems = [...validateUsername(username), ...validatePassword(password)];
    if (problems.length > 0) {
      throw AppError.badRequest("Credenziali non conformi ai requisiti", problems);
    }

    const name = username as string;
    if (await this.exists(name)) {
      throw AppError.conflict(`Lo username ${name} è già in uso`);
    }

    const user: any = await this.userRepository.create(name, await this.hasher.hash(password as string), Role.ADMIN);
    return { id: user.id, username: user.username, role: user.role };
  }
}
