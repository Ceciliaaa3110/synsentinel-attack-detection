import { Sequelize } from "sequelize"; // import della classe Sequelize

/**
 * Istanza Sequelize associata al database SQLite.
 * Il percorso del file è configurabile tramite la variabile DB_STORAGE (di default database.sqlite).
 */
const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: process.env.DB_STORAGE ?? "database.sqlite",
  logging: false,
});

export default sequelize;
