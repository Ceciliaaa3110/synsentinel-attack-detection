import "dotenv/config";
import sequelize from "../config/database";
import { UserRepository } from "../modules/auth/UserRepository";
import { BcryptPasswordHasher } from "../modules/auth/PasswordHasher";
import { AdminAccountService } from "../modules/auth/AdminAccountService";
import { AppError } from "../shared/errors/AppError";

/**
 * Crea un nuovo amministratore. Va eseguito sul server, ad esempio:
 *   docker compose exec backend npm run create-admin -- mario
 * La password viene letta solo dalla variabile NEW_ADMIN_PASSWORD e mai dagli argomenti del comando:
 * scritta nel comando finirebbe sullo schermo, nella cronologia della shell e nell'elenco dei processi.
 */
async function main() {
  const args = process.argv.slice(2);
  const username = args[0];
  const password = process.env.NEW_ADMIN_PASSWORD;

  if (args.length !== 1 || !username) {
    console.error("Uso: npm run create-admin -- <username>");
    console.error("La password non va scritta nel comando: va impostata nella variabile NEW_ADMIN_PASSWORD.");
    process.exit(1);
  }
  if (!password) {
    console.error("Variabile NEW_ADMIN_PASSWORD mancante. Impostarla senza mostrarla con:");
    console.error("  read -s NEW_ADMIN_PASSWORD && export NEW_ADMIN_PASSWORD");
    console.error("e, con Docker, passarla al container con: docker compose exec -e NEW_ADMIN_PASSWORD backend ...");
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
