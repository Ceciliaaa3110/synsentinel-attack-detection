import { TrafficType } from "../trafficTypes";

/**
 * Archivio in memoria dello stato di ciascun IP sorgente.
 * Non contiene logica di dominio: memorizza contatori, episodi sospetti e blocchi,
 * e i servizi decidono cosa farne. I dati si perdono al riavvio del server.
 *
 * Tutti i metodi che dipendono dal tempo ricevono "now" come parametro:
 * così il comportamento è deterministico e verificabile nei test.
 */
export interface IpState {
  requestCount: number;          // campioni analizzati per questo IP
  bruteForceEpisodes: number[];  // istanti (ms) degli episodi di brute force recenti
  blockedUntil?: Date;
  blockReason?: TrafficType;
}

export interface ActiveBlock {
  until: Date;
  reason: TrafficType;
}

export class IpStateStore {
  private readonly states = new Map<string, IpState>();

  private get(sourceIp: string): IpState {
    let state = this.states.get(sourceIp);
    if (!state) {
      state = { requestCount: 0, bruteForceEpisodes: [] };
      this.states.set(sourceIp, state);
    }
    return state;
  }

  incrementRequestCount(sourceIp: string): number {
    const state = this.get(sourceIp);
    state.requestCount += 1;
    return state.requestCount;
  }

  /**
   * Registra un episodio di brute force e restituisce quanti episodi dello stesso IP
   * cadono nella finestra temporale (episodi più vecchi vengono scartati).
   */
  recordBruteForceEpisode(sourceIp: string, now: Date, windowMinutes: number): number {
    const state = this.get(sourceIp);
    const windowStart = now.getTime() - windowMinutes * 60_000;
    state.bruteForceEpisodes = state.bruteForceEpisodes.filter((t) => t > windowStart);
    state.bruteForceEpisodes.push(now.getTime());
    return state.bruteForceEpisodes.length;
  }

  getActiveBlock(sourceIp: string, now: Date): ActiveBlock | undefined {
    const state = this.states.get(sourceIp);
    if (state?.blockedUntil && state.blockReason && state.blockedUntil > now) {
      return { until: state.blockedUntil, reason: state.blockReason };
    }
    return undefined;
  }

  block(sourceIp: string, reason: TrafficType, now: Date, minutes: number): Date {
    const state = this.get(sourceIp);
    state.blockedUntil = new Date(now.getTime() + minutes * 60_000);
    state.blockReason = reason;
    state.bruteForceEpisodes = []; // dopo il blocco il conteggio riparte da zero
    return state.blockedUntil;
  }

  getAll(now: Date = new Date()) {
    return Array.from(this.states.entries()).map(([sourceIp, state]) => {
      const blocked = state.blockedUntil !== undefined && state.blockedUntil > now;
      return {
        sourceIp,
        requestCount: state.requestCount,
        recentBruteForceEpisodes: state.bruteForceEpisodes.length,
        blocked,
        blockedUntil: blocked ? state.blockedUntil : undefined,
        blockReason: blocked ? state.blockReason : undefined,
      };
    });
  }

  clear(): void {
    this.states.clear();
  }
}
