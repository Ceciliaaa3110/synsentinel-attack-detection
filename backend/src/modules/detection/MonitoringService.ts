import type { IpStateStore } from "./store/IpStateStore";
import type { TrafficAnalysisRepository } from "./TrafficAnalysisRepository";

/**
 * Operazioni di consultazione e manutenzione del modulo detection.
 * È l'unico punto da cui altri moduli (ad esempio admin) accedono ai dati di detection:
 * nessun modulo esterno usa direttamente lo store o i repository.
 */
export class MonitoringService {
  constructor(
    private readonly ipStateStore: IpStateStore,
    private readonly analysisRepository: TrafficAnalysisRepository
  ) {}

  getIpStatistics() {
    return this.ipStateStore.getAll();
  }

  clearIpStates(): void {
    this.ipStateStore.clear();
  }

  async listAnalyses() {
    return this.analysisRepository.findAll();
  }
}
