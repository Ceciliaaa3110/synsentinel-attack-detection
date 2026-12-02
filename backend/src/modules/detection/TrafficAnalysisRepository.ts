import TrafficAnalysis from "./TrafficAnalysis";
import { TrafficDecision, TrafficSample, TrafficType } from "./trafficTypes";

/**
 * Repository delle analisi di traffico.
 */
export class TrafficAnalysisRepository {
  async save(sample: TrafficSample, classification: TrafficType, decision: TrafficDecision, reportedBy?: string) {
    return TrafficAnalysis.create({
      sourceIp: sample.sourceIp,
      packets: sample.packets,
      bytes: sample.bytes,
      synPacketsCount: sample.synPacketsCount,
      classification,
      decision,
      reportedBy,
    });
  }

  async findAll() {
    return TrafficAnalysis.findAll({ order: [["createdAt", "DESC"]] });
  }
}
