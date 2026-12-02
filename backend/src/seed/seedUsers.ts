import "dotenv/config";
import bcrypt from "bcrypt";
import sequelize from "../config/database";
import User from "../modules/auth/User";
import { Role } from "../modules/auth/Role";

/**
 * Crea, se non esiste già, l'utente amministratore di default.
 * Credenziali configurabili con ADMIN_USERNAME e ADMIN_PASSWORD (di default admin / admin123).
 */
async function seed() {
  await sequelize.sync();

  const username = process.env.ADMIN_USERNAME ?? "admin";
  const password = process.env.ADMIN_PASSWORD ?? "admin123";

  const [, created] = await User.findOrCreate({
    where: { username },
    defaults: { password: await bcrypt.hash(password, 10), role: Role.ADMIN },
  });

  console.log(created ? `Utente ${username} creato` : `Utente ${username} già presente`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Errore durante il seed:", err);
    process.exit(1);
  });
