/**
 * Tipi del dominio "detection".
 */

// possibili classificazioni del traffico
export enum TrafficType {
  BENIGN = "BENIGN",
  DOS = "DoS",
  BRUTE_FORCE = "BRUTE_FORCE",
}

// possibili decisioni applicate al traffico
export enum TrafficDecision {
  ALLOW = "ALLOW",
  ALERT = "ALERT",
  TEMP_BLOCK = "TEMP_BLOCK",
}

/**
 * Campione di traffico inviato dal client: riassume il traffico di un IP sorgente
 * in un breve intervallo di osservazione (già validato dal validationMiddleware).
 */
export interface TrafficSample {
  sourceIp: string;
  packets: number;          // pacchetti totali nell'intervallo
  bytes: number;            // byte totali nell'intervallo
  synPacketsCount: number;  // pacchetti TCP con flag SYN, cioè nuove connessioni richieste
}

// risposta restituita al client
export interface DetectionResult {
  cached: boolean;                // true se l'IP era già bloccato e il campione non è stato analizzato
  classification: TrafficType;    // per un IP già bloccato: la classificazione che ha causato il blocco
  decision: TrafficDecision;
  blockedUntil?: Date;            // presente solo se l'IP risulta bloccato
}
