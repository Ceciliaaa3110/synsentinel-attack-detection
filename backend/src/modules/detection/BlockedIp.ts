import { DataTypes } from "sequelize";
import sequelize from "../../config/database";

/**
 * Modello Sequelize dello storico degli IP bloccati.
 */
const BlockedIp = sequelize.define("BlockedIp", {
  sourceIp: { type: DataTypes.STRING, allowNull: false },
  reason: { type: DataTypes.STRING, allowNull: false },
});

export default BlockedIp;
