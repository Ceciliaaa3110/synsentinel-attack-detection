import "dotenv/config";
import sequelize from "../config/database";
import { UserRepository } from "../modules/auth/UserRepository";
import { BcryptPasswordHasher } from "../modules/auth/PasswordHasher";
import { AdminAccountService } from "../modules/auth/AdminAccountService";
import { AppError } from "../shared/errors/AppError";

/**
 * Crea un nuovo amministratore. Va eseguito sul server, ad esempio:
 *   docker compose exec backend npm run create-admin -- mario
 * La password viene letta dalla variabile NEW_ADMIN_PASSWORD oppure, se assente,
 * dal secondo argomento (sconsigliato: resta nella cronologia della shell).
 */
async function main() {
  const [username, passwordArg] = process.argv.slice(2);
  const password = process.env.NEW_ADMIN_PASSWORD ?? passwordArg;

  if (!username || !password) {
    console.error("Uso: npm run create-admin -- <username>   (password in NEW_ADMIN_PASSWORD)");
    process.exit(1);
  }

  await sequelize.sync();
  const service = new AdminAccountService(new UserRepository(), new BcryptPasswordHasher());
  const admin = await service.createAdmin(username, password);
  console.log(`Amministratore ${admin.username} creato (id ${admin.id})`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    if (err instanceof AppError) {
      console.error(err.message + (err.details ? ":\n - " + err.details.join("\n - ") : ""));
    } else {
      console.error("Errore durante la creazione dell'amministratore:", err);
    }
    process.exit(1);
  });
