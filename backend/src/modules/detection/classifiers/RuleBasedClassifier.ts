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
 * Classificatore a regole. Valuta un singolo campione, senza memoria degli altri.
 * Il campione contiene solo conteggi aggregati (pacchetti, byte, pacchetti SYN): le regole individuano
 * comportamenti compatibili con un attacco, non lo dimostrano.
 *
 * 1. DoS (compatibile con SYN flood): molti pacchetti SYN, che costituiscono quasi tutto il traffico
 *    del campione. Il campione non dice se le connessioni siano state completate.
 * 2. DoS volumetrico: numero di pacchetti oltre la soglia. La soglia presuppone una durata del campione
 *    fissata dal sensore, che il backend non riceve né verifica.
 * 3. Brute force (indicatore): molti pacchetti SYN dallo stesso indirizzo nel campione, sotto le soglie
 *    del DoS. I SYN approssimano i tentativi di connessione ma includono anche le ritrasmissioni. Il campione non indica servizio di destinazione, durata delle connessioni né esito dei login:
 *    lo stesso comportamento può derivare da scansioni o da più client dietro lo stesso indirizzo.
 * 4. Altrimenti BENIGN: nessuna regola è soddisfatta, il che non garantisce che il traffico sia innocuo.
 *
 * Le regole sono valutate in quest'ordine: un campione con molti SYN ma un rapporto sotto la soglia del
 * SYN flood ricade nella regola 3. Il campo bytes non è usato.
 *
 * Le soglie sono didattiche: sono state scelte per rendere riconoscibili gli scenari della documentazione,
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
