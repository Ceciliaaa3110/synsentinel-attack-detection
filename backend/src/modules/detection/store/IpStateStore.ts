/**
 * Archivio in memoria dello stato di ciascun IP sorgente: numero di richieste ricevute
 * ed eventuale scadenza del blocco temporaneo.
 * Non è un servizio (non contiene logica di dominio): è il "magazzino" che i servizi interrogano.
 * I dati si perdono al riavvio del server.
 */
export interface IpState {
  requestCount: number;
  blockedUntil?: Date;
}

export class IpStateStore {
  private readonly states = new Map<string, IpState>();

  incrementRequestCount(sourceIp: string): IpState {
    const state = this.states.get(sourceIp) ?? { requestCount: 0 };
    state.requestCount += 1;
    this.states.set(sourceIp, state);
    return state;
  }

  isBlocked(sourceIp: string, now: Date = new Date()): boolean {
    const blockedUntil = this.states.get(sourceIp)?.blockedUntil;
    return blockedUntil !== undefined && blockedUntil > now;
  }

  blockTemporarily(sourceIp: string, minutes: number): void {
    const state = this.states.get(sourceIp) ?? { requestCount: 0 };
    state.blockedUntil = new Date(Date.now() + minutes * 60_000);
    this.states.set(sourceIp, state);
  }

  getAll() {
    return Array.from(this.states.entries()).map(([sourceIp, state]) => ({
      sourceIp,
      requestCount: state.requestCount,
      blockedUntil: state.blockedUntil,
    }));
  }

  clear(): void {
    this.states.clear();
  }
}
