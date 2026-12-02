import { DataTypes } from "sequelize";
import sequelize from "../../config/database";

/**
 * Modello Sequelize delle analisi di traffico salvate.
 */
const TrafficAnalysis = sequelize.define("TrafficAnalysis", {
  sourceIp: { type: DataTypes.STRING, allowNull: false },
  packets: { type: DataTypes.INTEGER, allowNull: false },
  bytes: { type: DataTypes.INTEGER, allowNull: false },
  synPacketsCount: { type: DataTypes.INTEGER, allowNull: false },
  classification: { type: DataTypes.STRING, allowNull: false },
  decision: { type: DataTypes.STRING, allowNull: false },
  reportedBy: { type: DataTypes.STRING, allowNull: true }, // utente (client) che ha inviato il campione
});

export default TrafficAnalysis;
