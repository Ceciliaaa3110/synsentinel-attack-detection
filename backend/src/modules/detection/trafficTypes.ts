/**
 * Tipi del dominio "detection".
 */

// possibili classificazioni del traffico
export enum TrafficType {
  BENIGN = "BENIGN",
  DOS = "DoS",
  BRUTE_FORCE = "BRUTE_FORCE",
  BLOCKED = "BLOCKED",
}

// possibili decisioni applicate al traffico
export enum TrafficDecision {
  ALLOW = "ALLOW",
  TEMP_BLOCK = "TEMP_BLOCK",
  ALERT = "ALERT",
}

// dati di traffico inviati dal client (già validati dal validationMiddleware)
export interface TrafficSample {
  sourceIp: string;
  packets: number;
  bytes: number;
  synPacketsCount: number;
}

// risposta restituita al client dopo l'analisi
export interface DetectionResult {
  cached: boolean;
  classification: TrafficType;
  decision: TrafficDecision;
}
