import User from "./User";
import { Role } from "./Role";

/**
 * Repository degli utenti: unico punto di accesso alla tabella User.
 */
export class UserRepository {
  async findByUsername(username: string) {
    return User.findOne({ where: { username } });
  }

  async create(username: string, passwordHash: string, role: Role) {
    return User.create({ username, password: passwordHash, role });
  }

  // elenco degli utenti senza il campo password
  async findAll() {
    return User.findAll({ attributes: ["id", "username", "role", "createdAt"], order: [["id", "ASC"]] });
  }
}
