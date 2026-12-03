# Architettura

[← README](../README.md)

## Moduli e livelli

Il backend è organizzato per modulo funzionale e, dentro ogni modulo, per livello.

| Modulo | Contenuto | Servizi usati dagli altri moduli |
|---|---|---|
| `auth` | `Role`, modello `User`, `UserRepository`, `PasswordHasher`, `credentialsPolicy`, `AuthService` (login), `UserService` (account SENSOR), `AdminAccountService` (amministratori, solo da script), controller e rotte | `UserService` |
| `detection` | `Classifier` e `RuleBasedClassifier`, `DecisionPolicy`, `IpStateStore`, modelli `TrafficAnalysis` e `BlockedIp` con i repository, `DetectionService`, `MonitoringService`, controller e rotte | `MonitoringService` |
| `admin` | solo controller e rotte: espone ai soli ADMIN le operazioni di `MonitoringService` e `UserService` | – |
| `shared` | `AppError` e middleware (`auth`, `role`, `validation`, `notFound`, `error`) | – |

| Livello | Responsabilità |
|---|---|
| Routes | associano metodo e percorso ai middleware e al metodo del controller |
| Middleware | autenticazione, ruolo e validazione prima del controller; traduzione degli errori dopo |
| Controller | leggono la richiesta HTTP, chiamano il servizio, scrivono la risposta; nessuna logica applicativa |
| Service | logica applicativa |
| Repository | accesso ai dati tramite i modelli Sequelize |
| Model | definizione delle tabelle SQLite |

`IpStateStore` non è un repository: è uno stato in memoria del modulo detection, usato solo da `DetectionService` e `MonitoringService`.

**Regole di dipendenza**

- Un controller dipende da un servizio, un servizio da repository, store o altri componenti del proprio modulo.
- Un modulo usa i servizi pubblici di un altro modulo, mai i suoi repository o il suo store.
- Nessuna classe crea le proprie dipendenze: le riceve nel costruttore.

## Composition root e Dependency Injection

`container.ts` legge la configurazione già caricata da `config/env.ts` e crea tutti gli oggetti in un unico punto: repository, hasher, servizi, classificatore, politica, store, controller e il middleware di autenticazione con la chiave pubblica. `app.ts` riceve il container e monta i router; `server.ts` carica la configurazione, sincronizza il database e avvia il server.

Effetti pratici:

- i test sostituiscono repository, hasher e orologio con versioni finte, senza database;
- le chiavi, la durata dei token e le soglie arrivano dalla configurazione e non sono sparse nel codice;
- cambiare implementazione di un componente richiede di modificare solo il container.

## Strategy: il classificatore

`DetectionService` dipende dall'interfaccia `Classifier`:

```ts
export interface Classifier {
  classify(sample: TrafficSample): TrafficType;
}
```

L'unica implementazione presente è `RuleBasedClassifier`. Per usare un altro algoritmo basta una nuova classe che implementi `Classifier` e una riga diversa in `container.ts`; `DetectionService`, controller e rotte restano invariati. Il frammento seguente è un esempio e **non è incluso** nel repository:

```ts
export class ThresholdClassifier implements Classifier {
  constructor(private readonly maxPackets: number, private readonly maxSyn: number) {}
  classify(sample: TrafficSample): TrafficType {
    if (sample.packets > this.maxPackets) return TrafficType.DOS;
    if (sample.synPacketsCount > this.maxSyn) return TrafficType.BRUTE_FORCE;
    return TrafficType.BENIGN;
  }
}
```

## Repository Pattern

I servizi non usano direttamente i modelli Sequelize.

| Servizio | Repository | Operazioni |
|---|---|---|
| `AuthService`, `UserService`, `AdminAccountService` | `UserRepository` | `findByUsername`, `create`, `findAll` (senza il campo password) |
| `DetectionService`, `MonitoringService` | `TrafficAnalysisRepository` | `save`, `findAll` (dalla più recente) |
| `DetectionService`, `MonitoringService` | `BlockedIpRepository` | `save`, `findAll` (dal più recente) |

## Separazione tra classificazione e decisione

`RuleBasedClassifier` risponde a "che traffico è questo campione?" e non ha memoria. `DecisionPolicy` risponde a "cosa fare con questo indirizzo?" e riceve anche il numero di episodi recenti. Così si possono cambiare le regole senza toccare la politica, e viceversa. Le regole sono descritte in [detection-rules.md](detection-rules.md).

## Stato in memoria e tempo

`IpStateStore` conserva, per ogni indirizzo IP, una voce in una `Map`:

| Campo | Significato |
|---|---|
| `requestCount` | campioni analizzati (non conta quelli respinti durante un blocco) |
| `bruteForceEpisodes` | istanti degli episodi `BRUTE_FORCE` ancora dentro la finestra |
| `blockedUntil`, `blockReason` | scadenza e motivo del blocco attivo |

Gli episodi sono contati in una finestra mobile: a ogni nuovo episodio quelli più vecchi della finestra vengono scartati.

```ts
recordBruteForceEpisode(sourceIp: string, now: Date, windowMinutes: number): number {
  const state = this.get(sourceIp);
  const windowStart = now.getTime() - windowMinutes * 60_000;
  state.bruteForceEpisodes = state.bruteForceEpisodes.filter((t) => t > windowStart);
  state.bruteForceEpisodes.push(now.getTime());
  return state.bruteForceEpisodes.length;
}
```

Ogni metodo che dipende dal tempo riceve `now` come parametro, e `DetectionService` riceve un orologio iniettabile. Nei test il passare del tempo è simulato senza attese.

Lo stato non è persistente e non ha un limite di dimensione: ogni nuovo indirizzo resta nella mappa fino a `DELETE /api/admin/cache`.

## Persistenza

SQLite è un database embedded: gira nel processo Node e salva i dati nel file indicato da `DB_STORAGE` (default `database.sqlite`). Le tabelle sono create da `sequelize.sync()` all'avvio, senza migrazioni: se lo schema cambia, il file va ricreato.

| Tabella | Contenuto |
|---|---|
| `Users` | username, hash bcrypt, ruolo |
| `TrafficAnalyses` | campione, classificazione, decisione, sensore che l'ha inviato (`reportedBy`) |
| `BlockedIps` | indirizzo e motivo del blocco (la scadenza non è salvata) |

## Gestione degli errori

Gli errori previsti sono istanze di `AppError` con codice HTTP e, se servono, dettagli (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`). `errorMiddleware` li traduce in `{ "error": ..., "details": ... }` con il codice corretto. Ogni altro errore produce `500` con il messaggio generico `Errore interno del server`. `notFoundMiddleware` risponde `404` per le rotte inesistenti.

## Diagrammi

- [Componenti](diagrams/diagrammaComponenti.png): i componenti esterni sono tratteggiati.
- [Casi d'uso](diagrams/diagrammaCasiUso.png).
- Diagrammi di sequenza delle rotte: [api-reference.md](api-reference.md).
