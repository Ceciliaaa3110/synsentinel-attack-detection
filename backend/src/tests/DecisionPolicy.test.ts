import { DecisionPolicy } from "../modules/detection/policy/DecisionPolicy";
import { TrafficDecision, TrafficType } from "../modules/detection/trafficTypes";

describe("DecisionPolicy", () => {
  const policy = new DecisionPolicy(5);

  test("BENIGN: ALLOW", () => {
    expect(policy.decide(TrafficType.BENIGN)).toBe(TrafficDecision.ALLOW);
  });

  test("DoS: TEMP_BLOCK immediato", () => {
    expect(policy.decide(TrafficType.DOS)).toBe(TrafficDecision.TEMP_BLOCK);
  });

  test("BRUTE_FORCE sotto la soglia di episodi: ALERT", () => {
    expect(policy.decide(TrafficType.BRUTE_FORCE, 4)).toBe(TrafficDecision.ALERT);
  });

  test("BRUTE_FORCE alla soglia di episodi: TEMP_BLOCK", () => {
    expect(policy.decide(TrafficType.BRUTE_FORCE, 5)).toBe(TrafficDecision.TEMP_BLOCK);
  });
});
