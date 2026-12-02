import { DataTypes } from "sequelize";
import sequelize from "../../config/database";

/**
 * Modello Sequelize della tabella degli utenti.
 */
const User = sequelize.define("User", {
  username: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false }, // hash bcrypt, mai la password in chiaro
  role: { type: DataTypes.STRING, allowNull: false },
});

export default User;
