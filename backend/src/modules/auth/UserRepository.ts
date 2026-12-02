import User from "./User";

/**
 * Repository degli utenti: unico punto di accesso alla tabella User.
 */
export class UserRepository {
  async findByUsername(username: string) {
    return User.findOne({ where: { username } });
  }
}
