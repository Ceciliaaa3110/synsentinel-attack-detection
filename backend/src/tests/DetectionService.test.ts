import { DetectionService } from "../modules/detection/DetectionService";
import { DecisionPolicy } from "../modules/detection/policy/DecisionPolicy";
import { IpStateStore } from "../modules/detection/store/IpStateStore";
import { RuleBasedClassifier } from "../modules/detection/classifiers/RuleBasedClassifier";
import { TrafficDecision, TrafficType } from "../modules/detection/trafficTypes";
import { DEFAULT_THRESHOLDS, LOGIN_ATTEMPTS, NORMAL_CUSTOMER, SYN_FLOOD } from "./scenario";

/**
 * Test dello scenario completo, senza database: i repository sono finti e l'orologio è controllato dal test.
 * È possibile grazie alla dependency injection.
 */
describe("DetectionService – scenario del calzaturificio", () => {
  let now: Date;
  let analysisRepository: { save: jest.Mock; findAll: jest.Mock };
  let blockedIpRepository: { save: jest.Mock; findAll: jest.Mock };
  let store: IpStateStore;
  let service: DetectionService;

  const advanceMinutes = (m: number) => { now = new Date(now.getTime() + m * 60_000); };

  beforeEach(() => {
    now = new Date("2026-11-27T09:00:00Z"); // venerdì del Black Friday
    analysisRepository = { save: jest.fn(), findAll: jest.fn() };
    blockedIpRepository = { save: jest.fn(), findAll: jest.fn() };
    store = new IpStateStore();
    service = new DetectionService(
      new RuleBasedClassifier(DEFAULT_THRESHOLDS),
      new DecisionPolicy(5),
      store,
      analysisRepository as any,
      blockedIpRepository as any,
      { blockMinutes: 5, bruteForceWindowMinutes: 10 },
      () => now
    );
  });

  test("un cliente normale compra senza ostacoli", async () => {
    const result = await service.analyze(NORMAL_CUSTOMER, "sensore01");

    expect(result).toEqual({ cached: false, classification: TrafficType.BENIGN, decision: TrafficDecision.ALLOW });
    // l'analisi registra anche quale client ha inviato il campione
    expect(analysisRepository.save).toHaveBeenCalledWith(NORMAL_CUSTOMER, TrafficType.BENIGN, TrafficDecision.ALLOW, "sensore01");
    expect(blockedIpRepository.save).not.toHaveBeenCalled();
  });

  test("SYN flood: l'IP viene bloccato per 5 minuti, poi torna libero", async () => {
    const first = await service.analyze(SYN_FLOOD);
    expect(first.decision).toBe(TrafficDecision.TEMP_BLOCK);
    expect(blockedIpRepository.save).toHaveBeenCalledWith(SYN_FLOOD.sourceIp, TrafficType.DOS);

    // ritenta dopo 2 minuti: risposta dalla cache, nessuna nuova analisi salvata
    advanceMinutes(2);
    analysisRepository.save.mockClear();
    const retry = await service.analyze(SYN_FLOOD);
    expect(retry).toMatchObject({ cached: true, classification: TrafficType.DOS, decision: TrafficDecision.TEMP_BLOCK });
    expect(analysisRepository.save).not.toHaveBeenCalled();

    // dopo la scadenza del blocco il traffico viene di nuovo analizzato
    advanceMinutes(4);
    const afterExpiry = await service.analyze({ ...NORMAL_CUSTOMER, sourceIp: SYN_FLOOD.sourceIp });
    expect(afterExpiry).toEqual({ cached: false, classification: TrafficType.BENIGN, decision: TrafficDecision.ALLOW });
  });

  test("tentativi di accesso ripetuti: avvisi, poi blocco al quinto episodio in 10 minuti", async () => {
    const decisions: TrafficDecision[] = [];
    for (let i = 0; i < 5; i++) {
      decisions.push((await service.analyze(LOGIN_ATTEMPTS)).decision);
      advanceMinutes(1);
    }

    expect(decisions).toEqual([
      TrafficDecision.ALERT,
      TrafficDecision.ALERT,
      TrafficDecision.ALERT,
      TrafficDecision.ALERT,
      TrafficDecision.TEMP_BLOCK,
    ]);
    expect(blockedIpRepository.save).toHaveBeenCalledWith(LOGIN_ATTEMPTS.sourceIp, TrafficType.BRUTE_FORCE);
  });

  test("episodi di brute force distanti nel tempo restano semplici avvisi", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await service.analyze(LOGIN_ATTEMPTS)).decision).toBe(TrafficDecision.ALERT);
      advanceMinutes(15); // ogni episodio esce dalla finestra prima del successivo
    }
  });
});
