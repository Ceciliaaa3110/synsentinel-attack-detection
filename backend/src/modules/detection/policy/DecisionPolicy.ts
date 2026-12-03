import { TrafficDecision, TrafficType } from "../trafficTypes";

/**
 * Politica di risposta: associa a ogni classificazione la decisione da applicare.
 * È separata dal classificatore perché risponde a una domanda diversa
 * ("cosa faccio con questo traffico?" e non "che traffico è?") e, a differenza del classificatore,
 * tiene conto della storia recente dell'IP.
 *
 * - DoS: blocco temporaneo immediato.
 * - Brute force: prima un avviso, perché un singolo episodio è un indizio debole (può essere traffico legittimo);
 *   se gli episodi dello stesso indirizzo nella finestra raggiungono la soglia, blocco temporaneo.
 *
 * La decisione viene solo restituita al sensore e registrata: applicarla in rete spetta a un componente esterno.
 * - BENIGN (nessuna regola soddisfatta): consentito.
 */
export class DecisionPolicy {
  constructor(private readonly bruteForceBlockAfter: number) {}

  decide(classification: TrafficType, recentBruteForceEpisodes: number = 0): TrafficDecision {
    switch (classification) {
      case TrafficType.DOS:
        return TrafficDecision.TEMP_BLOCK;
      case TrafficType.BRUTE_FORCE:
        return recentBruteForceEpisodes >= this.bruteForceBlockAfter
          ? TrafficDecision.TEMP_BLOCK
          : TrafficDecision.ALERT;
      case TrafficType.BENIGN:
      default:
        return TrafficDecision.ALLOW;
    }
  }
}
