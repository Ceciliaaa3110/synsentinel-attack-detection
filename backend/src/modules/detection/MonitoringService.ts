import type { IpStateStore } from "./store/IpStateStore";
import type { TrafficAnalysisRepository } from "./TrafficAnalysisRepository";
import type { BlockedIpRepository } from "./BlockedIpRepository";

/**
 * Operazioni di consultazione e manutenzione del modulo detection.
 * È l'unico punto da cui altri moduli (ad esempio admin) accedono ai dati di detection:
 * nessun modulo esterno usa direttamente lo store o i repository.
 */
export class MonitoringService {
  constructor(
    private readonly ipStateStore: IpStateStore,
    private readonly analysisRepository: TrafficAnalysisRepository,
    private readonly blockedIpRepository: BlockedIpRepository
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

  // storico permanente dei blocchi (dal database), anche di quelli già scaduti
  async listBlockedIps() {
    return this.blockedIpRepository.findAll();
  }
}
