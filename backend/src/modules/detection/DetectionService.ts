import type { Classifier } from "./classifiers/Classifier";
import type { DecisionPolicy } from "./policy/DecisionPolicy";
import type { IpStateStore } from "./store/IpStateStore";
import type { TrafficAnalysisRepository } from "./TrafficAnalysisRepository";
import type { BlockedIpRepository } from "./BlockedIpRepository";
import { DetectionResult, TrafficDecision, TrafficSample, TrafficType } from "./trafficTypes";

/**
 * Servizio principale di detection.
 * Riceve tutte le dipendenze nel costruttore: in particolare il Classifier è un'interfaccia,
 * quindi per usare un altro algoritmo basta passarne un'altra implementazione dal container.
 */
export class DetectionService {
  constructor(
    private readonly classifier: Classifier,
    private readonly policy: DecisionPolicy,
    private readonly ipStateStore: IpStateStore,
    private readonly analysisRepository: TrafficAnalysisRepository,
    private readonly blockedIpRepository: BlockedIpRepository,
    private readonly blockMinutes: number = 5
  ) {}

  async analyze(sample: TrafficSample): Promise<DetectionResult> {
    // un IP già bloccato non viene rianalizzato
    if (this.ipStateStore.isBlocked(sample.sourceIp)) {
      return { cached: true, classification: TrafficType.BLOCKED, decision: TrafficDecision.TEMP_BLOCK };
    }

    this.ipStateStore.incrementRequestCount(sample.sourceIp);

    const classification = this.classifier.classify(sample);
    const decision = this.policy.decide(classification);

    await this.analysisRepository.save(sample, classification, decision);

    if (decision === TrafficDecision.TEMP_BLOCK) {
      this.ipStateStore.blockTemporarily(sample.sourceIp, this.blockMinutes);
      await this.blockedIpRepository.save(sample.sourceIp, classification);
    }

    return { cached: false, classification, decision };
  }
}
