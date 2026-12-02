import { DetectionService } from "../modules/detection/DetectionService";
import { DecisionPolicy } from "../modules/detection/policy/DecisionPolicy";
import { IpStateStore } from "../modules/detection/store/IpStateStore";
import { Classifier } from "../modules/detection/classifiers/Classifier";
import { TrafficDecision, TrafficSample, TrafficType } from "../modules/detection/trafficTypes";

/**
 * Grazie alla dependency injection il servizio si testa senza database:
 * classificatore e repository vengono sostituiti da versioni finte.
 */
describe("DetectionService", () => {
  const sample: TrafficSample = { sourceIp: "10.0.0.1", packets: 10, bytes: 500, synPacketsCount: 0 };

  let analysisRepository: { save: jest.Mock; findAll: jest.Mock };
  let blockedIpRepository: { save: jest.Mock; findAll: jest.Mock };
  let store: IpStateStore;

  // crea il servizio con un classificatore finto che restituisce sempre il tipo indicato
  function createService(type: TrafficType) {
    const classifier: Classifier = { classify: jest.fn().mockReturnValue(type) };
    return new DetectionService(
      classifier,
      new DecisionPolicy(),
      store,
      analysisRepository as any,
      blockedIpRepository as any
    );
  }

  beforeEach(() => {
    analysisRepository = { save: jest.fn(), findAll: jest.fn() };
    blockedIpRepository = { save: jest.fn(), findAll: jest.fn() };
    store = new IpStateStore();
  });

  test("traffico benigno: ALLOW, analisi salvata, nessun blocco", async () => {
    const result = await createService(TrafficType.BENIGN).analyze(sample);

    expect(result).toEqual({ cached: false, classification: TrafficType.BENIGN, decision: TrafficDecision.ALLOW });
    expect(analysisRepository.save).toHaveBeenCalledTimes(1);
    expect(blockedIpRepository.save).not.toHaveBeenCalled();
    expect(store.isBlocked(sample.sourceIp)).toBe(false);
  });

  test("DoS: blocco temporaneo dell'IP e salvataggio nello storico", async () => {
    const result = await createService(TrafficType.DOS).analyze(sample);

    expect(result.decision).toBe(TrafficDecision.TEMP_BLOCK);
    expect(store.isBlocked(sample.sourceIp)).toBe(true);
    expect(blockedIpRepository.save).toHaveBeenCalledWith(sample.sourceIp, TrafficType.DOS);
  });

  test("IP già bloccato: risposta dalla cache senza nuova analisi", async () => {
    const service = createService(TrafficType.DOS);
    await service.analyze(sample);
    analysisRepository.save.mockClear();

    const result = await service.analyze(sample);

    expect(result).toEqual({ cached: true, classification: TrafficType.BLOCKED, decision: TrafficDecision.TEMP_BLOCK });
    expect(analysisRepository.save).not.toHaveBeenCalled();
  });
});
