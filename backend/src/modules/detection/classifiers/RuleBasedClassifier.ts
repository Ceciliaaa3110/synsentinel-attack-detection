import { Classifier } from "./Classifier";
import { TrafficSample, TrafficType } from "../trafficTypes";

/**
 * Implementazione del Classifier basata su regole.
 */
export class RuleBasedClassifier implements Classifier {
  classify(sample: TrafficSample): TrafficType {
    if (sample.packets > 1 || sample.bytes > 1) {
      return TrafficType.DOS;
    }
    if (sample.synPacketsCount > 0) {
      return TrafficType.BRUTE_FORCE;
    }
    return TrafficType.BENIGN;
  }
}
