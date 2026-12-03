import "dotenv/config"; // legge le credenziali del sensore dal file .env
import fs from "fs";
import path from "path";
import axios from "axios";

/**
 * Simulatore di un sensore di rete.
 * Si autentica come account SENSOR e invia a POST /api/detection i campioni del file JSON indicato,
 * uno alla volta e nell'ordine del file, stampando la risposta del server.
 *
 * Di default usa data/sample-traffic.json, un insieme di campioni sintetici incluso nel repository.
 * Con SIMULATOR_SAMPLES si può indicare un altro file con la stessa struttura.
 */

const BASE_URL = process.env.SIMULATOR_BASE_URL ?? "http://localhost:3000";
const SAMPLES_FILE = process.env.SIMULATOR_SAMPLES ?? path.join(__dirname, "../../data/sample-traffic.json");

interface SimulatedSample {
  label?: string;
  sourceIp: string;
  packets: number;
  bytes: number;
  synPacketsCount: number;
}

function loadSamples(filePath: string): SimulatedSample[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File dei campioni non trovato: ${filePath}`);
  }
  const content = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  if (!Array.isArray(content.samples)) {
    throw new Error(`Il file ${filePath} deve contenere un array "samples"`);
  }
  return content.samples;
}

async function login(): Promise<string> {
  const username = process.env.SENSOR_USERNAME;
  const password = process.env.SENSOR_PASSWORD;
  if (!username || !password) {
    throw new Error("Impostare SENSOR_USERNAME e SENSOR_PASSWORD nel file .env");
  }
  const response = await axios.post(`${BASE_URL}/api/auth/login`, { username, password });
  return response.data.token;
}

async function runSimulation() {
  const samples = loadSamples(SAMPLES_FILE);
  const token = await login();
  const headers = { Authorization: `Bearer ${token}` };

  for (const [index, sample] of samples.entries()) {
    const { label, ...body } = sample; // l'etichetta serve solo per la stampa, non viene inviata
    try {
      const response = await axios.post(`${BASE_URL}/api/detection`, body, { headers });
      console.log(`${index + 1}. ${label ?? body.sourceIp}`);
      console.log("   inviato: ", body);
      console.log("   risposta:", response.data);
    } catch (error: any) {
      console.log(`${index + 1}. errore:`, error.response?.data ?? error.message);
    }
  }

  console.log("Simulazione completata");
}

runSimulation().catch((error: any) => {
  console.error("Simulazione interrotta:", error.response?.data ?? error.message);
  process.exitCode = 1;
});
