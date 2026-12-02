import { TrafficSample } from "../modules/detection/trafficTypes";
import { RuleThresholds } from "../modules/detection/classifiers/RuleBasedClassifier";

/**
 * Campioni di riferimento ispirati allo scenario del README (negozio online di un calzaturificio).
 * Ogni campione riassume il traffico di un IP in un breve intervallo di osservazione.
 */

// soglie di default (le stesse di config/env.ts)
export const DEFAULT_THRESHOLDS: RuleThresholds = {
  synFloodMinSyn: 200,
  synFloodMinRatio: 0.8,
  volumetricMinPackets: 10000,
  bruteForceMinConnections: 20,
};

// un cliente che sfoglia il catalogo: poche connessioni, molti dati scaricati
export const NORMAL_CUSTOMER: TrafficSample = { sourceIp: "93.40.12.7", packets: 60, bytes: 45000, synPacketsCount: 6 };

// un cliente che scarica il catalogo in PDF: tanti pacchetti, ma connessioni normali
export const LARGE_DOWNLOAD: TrafficSample = { sourceIp: "93.40.12.8", packets: 3000, bytes: 4200000, synPacketsCount: 3 };

// SYN flood: quasi tutti i pacchetti sono richieste di connessione mai completate
export const SYN_FLOOD: TrafficSample = { sourceIp: "185.220.101.4", packets: 5000, bytes: 300000, synPacketsCount: 4900 };

// tentativi di accesso ripetuti al pannello di amministrazione: molte connessioni complete ma brevi
export const LOGIN_ATTEMPTS: TrafficSample = { sourceIp: "45.155.205.9", packets: 400, bytes: 48000, synPacketsCount: 40 };
