/**
 * Configurazione centralizzata dell'applicazione.
 * Tutte le variabili d'ambiente vengono lette e validate in un unico punto:
 * se manca una variabile obbligatoria, o un valore numerico non è valido,
 * l'avvio si interrompe subito con un messaggio chiaro.
 */
export interface DetectionConfig {
  synFloodMinSyn: number;          // pacchetti SYN minimi in un intervallo per sospettare un SYN flood
  synFloodMinRatio: number;        // quota minima di pacchetti SYN sul totale (0-1) per un SYN flood
  volumetricMinPackets: number;    // pacchetti in un intervallo oltre i quali il traffico è un DoS volumetrico
  bruteForceMinConnections: number;// nuove connessioni (SYN) in un intervallo che indicano tentativi ripetuti
  bruteForceWindowMinutes: number; // finestra in cui si contano gli episodi di brute force dello stesso IP
  bruteForceBlockAfter: number;    // episodi nella finestra dopo i quali l'avviso diventa un blocco
  blockMinutes: number;            // durata del blocco temporaneo
}

export interface AppConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  detection: DetectionConfig;
}

// legge una variabile obbligatoria, interrompendo l'avvio se è assente o vuota
function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Variabile d'ambiente obbligatoria mancante: ${name}`);
  }
  return value;
}

// legge una variabile numerica facoltativa, con valore di default e controllo che sia un numero positivo
function positiveNumber(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return defaultValue;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`La variabile ${name} deve essere un numero positivo (valore ricevuto: "${raw}")`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  return {
    port: positiveNumber("PORT", 3000),
    jwtSecret: required("JWT_SECRET"),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
    detection: {
      synFloodMinSyn: positiveNumber("DOS_SYN_MIN", 200),
      synFloodMinRatio: positiveNumber("DOS_SYN_RATIO", 0.8),
      volumetricMinPackets: positiveNumber("DOS_PACKETS_MIN", 10000),
      bruteForceMinConnections: positiveNumber("BRUTE_FORCE_CONNECTIONS_MIN", 20),
      bruteForceWindowMinutes: positiveNumber("BRUTE_FORCE_WINDOW_MINUTES", 10),
      bruteForceBlockAfter: positiveNumber("BRUTE_FORCE_BLOCK_AFTER", 5),
      blockMinutes: positiveNumber("BLOCK_MINUTES", 5),
    },
  };
}
