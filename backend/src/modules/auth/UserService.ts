import type { UserRepository } from "./UserRepository";
import type { PasswordHasher } from "./PasswordHasher";
import { Role } from "./Role";
import { validatePassword, validateUsername } from "./credentialsPolicy";
import { AppError } from "../../shared/errors/AppError";

export interface PublicUser {
  id: number;
  username: string;
  role: string;
}

/**
 * Gestione degli utenti. È il servizio pubblico del modulo auth usato dal modulo admin.
 * Gli utenti creati da qui hanno sempre ruolo SENSOR: il ruolo non viene mai letto dalla richiesta,
 * così nessuno può creare un amministratore tramite API.
 */
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hasher: PasswordHasher
  ) {}

  async createUser(username: unknown, password: unknown): Promise<PublicUser> {
    const problems = [...validateUsername(username), ...validatePassword(password)];
    if (problems.length > 0) {
      throw AppError.badRequest("Credenziali non conformi ai requisiti", problems);
    }

    const name = username as string;
    if (await this.userRepository.findByUsername(name)) {
      throw AppError.conflict(`Lo username ${name} è già in uso`);
    }

    const user: any = await this.userRepository.create(name, await this.hasher.hash(password as string), Role.SENSOR);
    return { id: user.id, username: user.username, role: user.role };
  }

  async listUsers() {
    return this.userRepository.findAll();
  }
}
