import { Classifier } from "./Classifier";
import { TrafficSample, TrafficType } from "../trafficTypes";

/**
 * Soglie del classificatore, configurabili da variabili d'ambiente (vedi config/env.ts).
 */
export interface RuleThresholds {
  synFloodMinSyn: number;
  synFloodMinRatio: number;
  volumetricMinPackets: number;
  bruteForceMinConnections: number;
}

/**
 * Classificatore a regole. Valuta un singolo campione, senza memoria degli altri:
 *
 * 1. DoS SYN flood: molti pacchetti SYN che sono quasi tutto il traffico dell'intervallo
 *    (l'attaccante apre connessioni senza mai completarle né inviare dati).
 * 2. DoS volumetrico: un numero di pacchetti abnormemente alto nell'intervallo.
 * 3. Brute force: molte nuove connessioni complete ma brevi (tipico di tentativi di login ripetuti),
 *    sotto le soglie del DoS.
 * 4. Altrimenti il traffico è benigno.
 *
 * Le soglie sono didattiche: sono state scelte per rendere riconoscibili gli scenari descritti nel README,
 * non calibrate su dati reali.
 */
export class RuleBasedClassifier implements Classifier {
  constructor(private readonly thresholds: RuleThresholds) {}

  classify(sample: TrafficSample): TrafficType {
    const { packets, synPacketsCount } = sample;
    const t = this.thresholds;

    const synRatio = packets > 0 ? synPacketsCount / packets : 0;

    if (synPacketsCount >= t.synFloodMinSyn && synRatio >= t.synFloodMinRatio) {
      return TrafficType.DOS;
    }
    if (packets >= t.volumetricMinPackets) {
      return TrafficType.DOS;
    }
    if (synPacketsCount >= t.bruteForceMinConnections) {
      return TrafficType.BRUTE_FORCE;
    }
    return TrafficType.BENIGN;
  }
}
