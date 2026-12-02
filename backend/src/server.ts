import "dotenv/config"; // carica le variabili del file .env prima di tutto il resto
import { loadConfig } from "./config/env";
import sequelize from "./config/database";
import { createContainer } from "./container";
import { createApp } from "./app";

/**
 * Punto di avvio: legge la configurazione, prepara il database, collega le dipendenze e avvia il server.
 */
async function start() {
  const config = loadConfig();

  await sequelize.sync();

  const app = createApp(createContainer(config));
  app.listen(config.port, () => {
    console.log(`Server avviato sulla porta ${config.port}`);
  });
}

start().catch((err) => {
  console.error("Errore durante l'avvio del server:", err);
  process.exit(1);
});
