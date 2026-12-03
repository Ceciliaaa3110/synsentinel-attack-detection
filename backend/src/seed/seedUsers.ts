import "dotenv/config";
import sequelize from "../config/database";
import { UserRepository } from "../modules/auth/UserRepository";
import { BcryptPasswordHasher } from "../modules/auth/PasswordHasher";
import { UserService } from "../modules/auth/UserService";
import { AdminAccountService } from "../modules/auth/AdminAccountService";

/**
 * Inizializza il database con gli utenti di partenza, se non esistono già:
 * - il primo amministratore (ADMIN_USERNAME / ADMIN_PASSWORD, di default admin / admin123);
 * - facoltativamente l'utente SENSOR del client che invia il traffico, ad esempio un sensore di rete o il simulatore
 *   (SENSOR_USERNAME / SENSOR_PASSWORD).
 * Gli amministratori successivi si creano con "npm run create-admin".
 * Tutte le password devono rispettare i requisiti di credentialsPolicy.
 */
async function seed() {
  await sequelize.sync();

  const userRepository = new UserRepository();
  const hasher = new BcryptPasswordHasher();
  const admins = new AdminAccountService(userRepository, hasher);

  const adminUsername = process.env.ADMIN_USERNAME ?? "admin";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "admin123";
  if (await admins.exists(adminUsername)) {
    console.log(`Amministratore ${adminUsername} già presente`);
  } else {
    await admins.createAdmin(adminUsername, adminPassword);
    console.log(`Amministratore ${adminUsername} creato`);
  }

  const sensorUsername = process.env.SENSOR_USERNAME;
  const sensorPassword = process.env.SENSOR_PASSWORD;
  if (sensorUsername && sensorPassword) {
    if (await userRepository.findByUsername(sensorUsername)) {
      console.log(`Utente ${sensorUsername} già presente`);
    } else {
      await new UserService(userRepository, hasher).createUser(sensorUsername, sensorPassword);
      console.log(`Utente ${sensorUsername} (SENSOR) creato`);
    }
  }
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Errore durante il seed:", err.details ?? err.message ?? err);
    process.exit(1);
  });
