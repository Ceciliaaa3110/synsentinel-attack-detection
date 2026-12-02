import { TrafficDecision, TrafficType } from "../trafficTypes";

/**
 * Politica di risposta: associa a ogni classificazione la decisione da applicare.
 * È separata dal classificatore perché risponde a una domanda diversa
 * ("cosa faccio con questo traffico?" e non "che traffico è?").
 */
export class DecisionPolicy {
  decide(classification: TrafficType): TrafficDecision {
    switch (classification) {
      case TrafficType.DOS:
        return TrafficDecision.TEMP_BLOCK;
      case TrafficType.BRUTE_FORCE:
        return TrafficDecision.ALERT;
      case TrafficType.BENIGN:
      default:
        return TrafficDecision.ALLOW;
    }
  }
}
