/**
 * Configurazione centralizzata dell'applicazione.
 * Tutte le variabili d'ambiente vengono lette e validate in un unico punto:
 * se manca una variabile obbligatoria l'avvio si interrompe subito con un messaggio chiaro,
 * invece di fallire più avanti o di usare valori di ripiego insicuri.
 */
export interface AppConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
}

// legge una variabile obbligatoria, interrompendo l'avvio se è assente o vuota
function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Variabile d'ambiente obbligatoria mancante: ${name}`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  return {
    port: Number(process.env.PORT ?? 3000),
    jwtSecret: required("JWT_SECRET"),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
  };
}
