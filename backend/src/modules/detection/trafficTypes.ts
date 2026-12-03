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
 * Campione di traffico inviato da un sensore (già validato dal validationMiddleware): riassume il traffico
 * di un indirizzo IP sorgente in un intervallo di osservazione. La durata dell'intervallo è decisa dal sensore
 * e non fa parte del campione; il backend non la conosce.
 */
export interface TrafficSample {
  sourceIp: string;         // indirizzo IP sorgente osservato (non identifica necessariamente un dispositivo)
  packets: number;          // pacchetti totali nell'intervallo
  bytes: number;            // byte totali nell'intervallo (salvati nello storico, non usati dalle regole)
  synPacketsCount: number;  // pacchetti TCP con flag SYN (approssimano i tentativi di connessione, ritrasmissioni comprese)
}

// risposta restituita al client
export interface DetectionResult {
  cached: boolean;                // true se l'IP era già bloccato e il campione non è stato analizzato
  classification: TrafficType;    // per un IP già bloccato: la classificazione che ha causato il blocco
  decision: TrafficDecision;
  blockedUntil?: Date;            // presente solo se l'IP risulta bloccato
}
