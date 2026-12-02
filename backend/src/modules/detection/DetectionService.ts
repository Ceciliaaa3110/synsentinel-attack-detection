import type { Classifier } from "./classifiers/Classifier";
import type { DecisionPolicy } from "./policy/DecisionPolicy";
import type { IpStateStore } from "./store/IpStateStore";
import type { TrafficAnalysisRepository } from "./TrafficAnalysisRepository";
import type { BlockedIpRepository } from "./BlockedIpRepository";
import { DetectionResult, TrafficDecision, TrafficSample, TrafficType } from "./trafficTypes";

export interface DetectionOptions {
  blockMinutes: number;
  bruteForceWindowMinutes: number;
}

/**
 * Servizio principale di detection.
 * Riceve tutte le dipendenze nel costruttore: il Classifier è un'interfaccia (Strategy),
 * e anche l'orologio ("clock") è iniettato, così i test possono simulare il passare del tempo.
 */
export class DetectionService {
  constructor(
    private readonly classifier: Classifier,
    private readonly policy: DecisionPolicy,
    private readonly ipStateStore: IpStateStore,
    private readonly analysisRepository: TrafficAnalysisRepository,
    private readonly blockedIpRepository: BlockedIpRepository,
    private readonly options: DetectionOptions,
    private readonly clock: () => Date = () => new Date()
  ) {}

  /**
   * Analizza un campione di traffico. reportedBy è lo username del client che lo ha inviato.
   */
  async analyze(sample: TrafficSample, reportedBy?: string): Promise<DetectionResult> {
    const now = this.clock();

    // 1. un IP già bloccato non viene rianalizzato: si restituisce il blocco in corso e il suo motivo
    const activeBlock = this.ipStateStore.getActiveBlock(sample.sourceIp, now);
    if (activeBlock) {
      return {
        cached: true,
        classification: activeBlock.reason,
        decision: TrafficDecision.TEMP_BLOCK,
        blockedUntil: activeBlock.until,
      };
    }

    this.ipStateStore.incrementRequestCount(sample.sourceIp);

    // 2. classificazione del singolo campione (Strategy)
    const classification = this.classifier.classify(sample);

    // 3. per il brute force conta anche la storia recente dello stesso IP
    const recentEpisodes =
      classification === TrafficType.BRUTE_FORCE
        ? this.ipStateStore.recordBruteForceEpisode(sample.sourceIp, now, this.options.bruteForceWindowMinutes)
        : 0;

    // 4. decisione
    const decision = this.policy.decide(classification, recentEpisodes);

    await this.analysisRepository.save(sample, classification, decision, reportedBy);

    // 5. eventuale blocco temporaneo, registrato anche nello storico del database
    if (decision === TrafficDecision.TEMP_BLOCK) {
      const blockedUntil = this.ipStateStore.block(sample.sourceIp, classification, now, this.options.blockMinutes);
      await this.blockedIpRepository.save(sample.sourceIp, classification);
      return { cached: false, classification, decision, blockedUntil };
    }

    return { cached: false, classification, decision };
  }
}
