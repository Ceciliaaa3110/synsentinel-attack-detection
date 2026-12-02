import { TrafficSample, TrafficType } from "../trafficTypes";

/**
 * Interfaccia del pattern Strategy: qualsiasi algoritmo di classificazione che la implementa
 * può essere passato al DetectionService (dal container) senza modificare il servizio.
 */
export interface Classifier {
  classify(sample: TrafficSample): TrafficType;
}
