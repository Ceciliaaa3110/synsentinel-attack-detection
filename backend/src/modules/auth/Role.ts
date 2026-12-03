/**
 * Ruoli previsti dal sistema.
 * - ADMIN: chi amministra SynSentinel (nello scenario, il tecnico informatico)
 * - SENSOR: account di servizio dei programmi che inviano il traffico da analizzare (il sensore di rete ipotizzato, il simulatore).
 *   Non sono utenti del sito protetto: SynSentinel non conosce i visitatori, vede solo IP e pacchetti.
 */
export enum Role {
  ADMIN = "ADMIN",
  SENSOR = "SENSOR",
}
