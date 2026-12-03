import { RuleBasedClassifier } from "../modules/detection/classifiers/RuleBasedClassifier";
import { TrafficType } from "../modules/detection/trafficTypes";
import { DEFAULT_THRESHOLDS, LARGE_DOWNLOAD, LOGIN_ATTEMPTS, NORMAL_CUSTOMER, SYN_FLOOD } from "./scenario";

describe("RuleBasedClassifier", () => {
  const classifier = new RuleBasedClassifier(DEFAULT_THRESHOLDS);

  test("cliente che sfoglia il catalogo: BENIGN", () => {
    expect(classifier.classify(NORMAL_CUSTOMER)).toBe(TrafficType.BENIGN);
  });

  test("download voluminoso ma con connessioni normali: BENIGN", () => {
    expect(classifier.classify(LARGE_DOWNLOAD)).toBe(TrafficType.BENIGN);
  });

  test("SYN flood: DoS", () => {
    expect(classifier.classify(SYN_FLOOD)).toBe(TrafficType.DOS);
  });

  test("traffico volumetrico oltre la soglia di pacchetti: DoS", () => {
    expect(classifier.classify({ ...LARGE_DOWNLOAD, packets: 12000 })).toBe(TrafficType.DOS);
  });

  test("tentativi di accesso ripetuti: BRUTE_FORCE", () => {
    expect(classifier.classify(LOGIN_ATTEMPTS)).toBe(TrafficType.BRUTE_FORCE);
  });

  test("molti SYN ma con quota bassa sul traffico totale: non è un SYN flood", () => {
    // 250 SYN su 2000 pacchetti (12,5%): connessioni che vengono completate -> brute force, non DoS
    expect(classifier.classify({ sourceIp: "203.0.113.7", packets: 2000, bytes: 200000, synPacketsCount: 250 }))
      .toBe(TrafficType.BRUTE_FORCE);
  });
});
