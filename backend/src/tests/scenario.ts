import { TrafficSample } from "../modules/detection/trafficTypes";
import { RuleThresholds } from "../modules/detection/classifiers/RuleBasedClassifier";

/**
 * Campioni di riferimento ispirati allo scenario della documentazione (negozio online di un calzaturificio).
 * Ogni campione riassume il traffico di un indirizzo IP in un intervallo di osservazione.
 * Il simulatore (data/sample-traffic.json) usa gli stessi valori.
 */

// soglie di default (le stesse di config/env.ts)
export const DEFAULT_THRESHOLDS: RuleThresholds = {
  synFloodMinSyn: 200,
  synFloodMinRatio: 0.8,
  volumetricMinPackets: 10000,
  bruteForceMinConnections: 20,
};

// un cliente che sfoglia il catalogo: poche connessioni, molti dati scaricati
export const NORMAL_CUSTOMER: TrafficSample = { sourceIp: "192.0.2.10", packets: 60, bytes: 45000, synPacketsCount: 6 };

// un cliente che scarica il catalogo in PDF: tanti pacchetti, ma connessioni normali
export const LARGE_DOWNLOAD: TrafficSample = { sourceIp: "192.0.2.11", packets: 3000, bytes: 4200000, synPacketsCount: 3 };

// compatibile con un SYN flood: quasi tutti i pacchetti del campione sono SYN
export const SYN_FLOOD: TrafficSample = { sourceIp: "198.51.100.4", packets: 5000, bytes: 300000, synPacketsCount: 4900 };

// molti pacchetti SYN dallo stesso indirizzo (indicatore di brute force)
export const LOGIN_ATTEMPTS: TrafficSample = { sourceIp: "198.51.100.9", packets: 400, bytes: 48000, synPacketsCount: 40 };
