import { IpStateStore } from "../modules/detection/store/IpStateStore";
import { TrafficType } from "../modules/detection/trafficTypes";

describe("IpStateStore", () => {
  const ip = "198.51.100.9";
  const t0 = new Date("2026-11-27T09:00:00Z");
  const minutesLater = (m: number) => new Date(t0.getTime() + m * 60_000);

  test("conta gli episodi di brute force solo dentro la finestra temporale", () => {
    const store = new IpStateStore();
    expect(store.recordBruteForceEpisode(ip, t0, 10)).toBe(1);
    expect(store.recordBruteForceEpisode(ip, minutesLater(5), 10)).toBe(2);
    // 11 minuti dopo il primo episodio: il primo esce dalla finestra di 10 minuti
    expect(store.recordBruteForceEpisode(ip, minutesLater(11), 10)).toBe(2);
  });

  test("il blocco è attivo fino alla scadenza e ne conserva il motivo", () => {
    const store = new IpStateStore();
    store.block(ip, TrafficType.DOS, t0, 5);

    expect(store.getActiveBlock(ip, minutesLater(4))).toEqual({ until: minutesLater(5), reason: TrafficType.DOS });
    expect(store.getActiveBlock(ip, minutesLater(6))).toBeUndefined();
  });
});
