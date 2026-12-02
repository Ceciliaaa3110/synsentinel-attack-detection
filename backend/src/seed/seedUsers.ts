import "dotenv/config";
import sequelize from "../config/database";
import User from "../modules/auth/User";
import { Role } from "../modules/auth/Role";
import { UserRepository } from "../modules/auth/UserRepository";
import { BcryptPasswordHasher } from "../modules/auth/PasswordHasher";
import { UserService } from "../modules/auth/UserService";
import { validatePassword } from "../modules/auth/credentialsPolicy";

/**
 * Inizializza il database con gli utenti di partenza, se non esistono già:
 * - l'amministratore (ADMIN_USERNAME / ADMIN_PASSWORD, di default admin / admin123);
 * - facoltativamente l'utente del client che invia il traffico, ad esempio il proxy del sito
 *   (PROXY_USERNAME / PROXY_PASSWORD), creato con ruolo USER tramite UserService.
 * Anche le password del seed devono rispettare le regole di credentialsPolicy.
 */
async function seed() {
  await sequelize.sync();

  const hasher = new BcryptPasswordHasher();
  const userRepository = new UserRepository();

  // amministratore
  const adminUsername = process.env.ADMIN_USERNAME ?? "admin";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "admin123";
  const problems = validatePassword(adminPassword);
  if (problems.length > 0) {
    throw new Error(`ADMIN_PASSWORD non valida: ${problems.join("; ")}`);
  }
  const [, adminCreated] = await User.findOrCreate({
    where: { username: adminUsername },
    defaults: { password: await hasher.hash(adminPassword), role: Role.ADMIN },
  });
  console.log(adminCreated ? `Amministratore ${adminUsername} creato` : `Amministratore ${adminUsername} già presente`);

  // utente del client (facoltativo)
  const proxyUsername = process.env.PROXY_USERNAME;
  const proxyPassword = process.env.PROXY_PASSWORD;
  if (proxyUsername && proxyPassword) {
    if (await userRepository.findByUsername(proxyUsername)) {
      console.log(`Utente ${proxyUsername} già presente`);
    } else {
      await new UserService(userRepository, hasher).createUser(proxyUsername, proxyPassword);
      console.log(`Utente ${proxyUsername} (USER) creato`);
    }
  }
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Errore durante il seed:", err.details ?? err.message ?? err);
    process.exit(1);
  });
