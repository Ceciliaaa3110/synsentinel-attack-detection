# SynSentinel – API REST per il rilevamento di attacchi di rete (DoS e brute force)

Sistema multi-utente per il rilevamento di attacchi di rete basato su architettura client-server.

Il sistema sviluppato si inserisce in un contesto applicativo in cui è necessario monitorare il traffico di rete per individuare possibili attività sospette.
Nell'infrastruttura ipotizzata, più client o utenti possono generare traffico verso un backend centrale, mentre un sistema di analisi si occupa di elaborare i flussi ricevuti e segnalare eventuali comportamenti anomali.

## Obiettivo del progetto

Il presente progetto simula tale scenario attraverso l'impiego di un'architettura client-server, all'interno della quale il client invia al backend richieste contenenti feature estratte da flussi di rete.
Nello specifico, sono state selezionate quattro features:
- **sourceIP**, ovvero l'indirizzo sorgente del traffico, che identidica l'host che genera i pacchetti;
- **packets**, cioè il numero dei pacchetti inviati in un intervallo di tempo specifico, utile per individuare il volume di traffico anomalo;
- **bytes**, ovvero la quantità totale di bytes trasmessi nella comunicazione tra client (host) e service;
- **synPacketsCount**, cioè l numero di pacchetti TCP che possiedono la flag SYN, che costituisce una caratteristica rilevante nell'osservazione del traffico di rete, per individuare attacchi SYN Flood;

Nello specifico, il backend riceve le richieste tramite API REST sviluppate con Node.js, Express e TypeScript, verifica autenticazione e autorizzazione mediante token JWT firmati con chiave asimmetrica (RS256), valida i dati ricevuti e avvia la pipeline di elaborazione.

Il traffico viene classificato tramite un approccio rule-based, basato su regole e soglie predefinite, distinguendo tra:
- traffico benigno
- attacchi DoS
- tentativi di Brute Force

Sulla base della classificazione ottenuta, il sistema produce una decisione operativa tra: consentire la richiesta, generare un avviso o applicare un blocco temporaneo all'IP sorgente.

Il sistema include inoltre una componente di persistenza dei dati basata sull'utilizzo di database relazionale esterno, interfacciato mediante Sequelize, così da memorizzare le analisi effettuate e mantenere uno storico delle richieste analizzate.

Le informazioni salvate possono essere consultate attraverso rotte protette riservate agli utenti amministratori, che gestiscono anche gli account dei client.

## Scenario d'uso

Un calzaturificio del Fermano vende online. Il sito gira su un server aziendale e un tecnico esterno ne cura la sicurezza. I rischi principali sono due:
- **il sito smette di funzionare** (DoS): durante un SYN flood il server esaurisce le connessioni disponibili e i clienti non riescono più ad aprire le pagine. Nel giorno del Black Friday significa fatturato perso e pubblicità pagata inutilmente;
- **qualcuno prende il controllo del negozio** (brute force): indovinando la password del pannello di amministrazione, un attaccante può rubare i dati dei clienti (con obbligo di notifica al Garante entro 72 ore secondo il GDPR), alterare la pagina di pagamento o inviare truffe a nome dell'azienda.

Il sistema si inserisce così:

| Nella realtà | Nel sistema |
|---|---|
| il proxy davanti al sito, che ogni pochi secondi riassume il traffico di ciascun IP | client con ruolo `SENSOR`, che chiama `POST /api/detection` |
| il riassunto del traffico | campione: `packets`, `bytes`, `synPacketsCount` |
| il server centrale di analisi | il backend di questo progetto |
| il tecnico informatico | utente `ADMIN` |

Una giornata tipo:
- **Black Friday, ore 9:00.** Un IP sconosciuto invia migliaia di pacchetti SYN senza completare le connessioni. Il sistema risponde `DoS` / `TEMP_BLOCK` e il proxy scarta quell'IP per 5 minuti: i clienti continuano a comprare. Se l'IP riprova, la risposta arriva subito dallo stato in memoria, senza nuova analisi.
- **Durante la notte.** Un IP apre ripetutamente connessioni brevi verso il pannello di login. I primi episodi generano solo un `ALERT`, perché potrebbe essere il titolare che sbaglia password; al quinto episodio in 10 minuti l'IP viene bloccato.
- **Lunedì mattina.** Il tecnico, con il proprio token di amministratore, consulta lo storico delle analisi e dei blocchi e, se un fornitore è stato bloccato per errore, svuota la cache.

Il sistema **decide ma non applica**: la decisione viene restituita al client, ed è il proxy a scartare il traffico bloccato. Feature e soglie sono semplificate a scopo didattico rispetto a un sistema di rilevamento reale.

## Strumenti per lo sviluppo

- Node.JS
- Express
- TypeScript
- Sequelize
- SQLite
- JWT (RS256)
- bcrypt
- Docker
- Jest
- Postman

## Diagrammi UML

### Diagramma dei casi d'uso

![Diagramma casi d'uso](diagrammi/diagrammaCasiUso.png)


### Diagramma di sequenza

Prima di analizzare nel dettaglio il funzionamento delle singole rotte mediante i diagrammi di sequenza, di seguito si riporta una tabella che ne riassume le principali caratteristiche.

| Metodo | Endpoint | Descrizione | Autenticazione | Gestore richiesta HTTP |
|--------|----------|------------|-------------|----------------|
| `POST` | `/api/auth/login` | Verifica le credenziali e genera un token JWT firmato RS256 | No | AuthController |
| `POST` | `/api/detection` | Riceve un campione di traffico e ne restituisce classificazione e decisione | JWT (SENSOR o ADMIN) | DetectionController |
| `GET` | `/api/admin/statistics` | Stato in memoria di ciascun IP: richieste, episodi di brute force, eventuale blocco attivo con motivo e scadenza | JWT (ADMIN) | AdminController |
| `GET` | `/api/admin/analysis` | Storico delle analisi di traffico, con il client che ha inviato ogni campione | JWT (ADMIN) | AdminController |
| `GET` | `/api/admin/blocked` | Storico dei blocchi applicati, anche già scaduti | JWT (ADMIN) | AdminController |
| `DELETE` | `/api/admin/cache` | Svuota lo stato in memoria degli IP | JWT (ADMIN) | AdminController |
| `POST` | `/api/admin/users` | Crea un utente con ruolo SENSOR, verificando i requisiti di username e password | JWT (ADMIN) | AdminController |
| `GET` | `/api/admin/users` | Elenco degli utenti, senza password | JWT (ADMIN) | AdminController |


#### Rotta /api/auth/login
<p align="center">
<img src="diagrammi/sequenzaLogin.png" width="100%">
</p>

Questa rotta autentica un utente (amministratore o client SENSOR) verificando username e password.
Se le credenziali sono corrette, il server genera e restituisce un token JWT **firmato con la chiave privata RSA** (algoritmo RS256).

Nella collection Postman le richieste di login hanno uno **script Post-response** che salva il token ricevuto nell'Environment: `token` per l'amministratore, `userToken` per il proxy.
```bash
pm.environment.set("token", pm.response.json().token);
```
In questo modo le richieste protette usano automaticamente il token, senza inserirlo a mano nell'_header Authorization_, che trasmette le credenziali con lo schema Bearer:
```bash
Authorization: Bearer <JWT>
```

Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `POST` all'endpoint `/api/auth/login`, contenente username e password
- `authRoutes` inoltra la richiesta al metodo `login()` dell'`AuthController`, che estrae le credenziali e richiama `AuthService.login()`
- Se username o password mancano, l'`AuthService` lancia un `AppError` 400
- L'`AuthService` cerca l'utente tramite `UserRepository.findByUsername()` e confronta la password con l'hash memorizzato tramite il `PasswordHasher` (bcrypt)
- Se l'utente non esiste o la password è errata, viene lanciato un `AppError` 401 con lo stesso messaggio `Credenziali non valide` nei due casi, per non rivelare quali username esistono; l'`errorMiddleware` lo traduce nella risposta `HTTP 401 Unauthorized`
- Se le credenziali sono corrette, l'`AuthService` firma un token contenente id, username e ruolo e il server restituisce `HTTP 200 OK` con il token


#### Rotta /api/detection
<p align="center">
<img src="diagrammi/sequenzaDetection.png" width="100%">
</p>

Questa rotta riceve un campione di traffico da un client autenticato (ad esempio il proxy del sito) e lo analizza per individuare eventuali attacchi.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `POST` all'endpoint `/api/detection` con il proprio token nell'_header Authorization_
- L'`authMiddleware` verifica il token con la chiave pubblica: se è assente o non valido la risposta è `HTTP 401 Unauthorized`
- Il `roleMiddleware` ammette i ruoli SENSOR e ADMIN; altrimenti la risposta è `HTTP 403 Forbidden`
- Il `validationMiddleware` verifica che i campi siano presenti e coerenti (IP valido, interi non negativi, SYN non superiori ai pacchetti); altrimenti la risposta è `HTTP 400 Bad Request`
- Il `DetectionController` costruisce il campione e richiama `DetectionService.analyze()`, passando anche lo username del client
- Il `DetectionService` chiede a `IpStateStore` se l'IP ha un blocco attivo. Di qui possono verificarsi due casi:
  - Caso 1 – IP già bloccato
    il servizio restituisce subito il motivo del blocco, la decisione `TEMP_BLOCK` e la scadenza (`blockedUntil`), senza nuova analisi
  - Caso 2 – IP non bloccato
    il servizio incrementa il contatore dell'IP e passa il campione al `Classifier` (`RuleBasedClassifier`). Se la classificazione è `BRUTE_FORCE`, registra l'episodio in `IpStateStore` e ottiene quanti episodi dello stesso IP cadono nella finestra temporale.
    La `DecisionPolicy` stabilisce la decisione; l'analisi viene salvata dal `TrafficAnalysisRepository` insieme allo username del client.
    Se la decisione è `TEMP_BLOCK`, `IpStateStore` registra il blocco con motivo e scadenza e il `BlockedIpRepository` lo salva nello storico.
    Il client riceve `HTTP 200 OK` con classificazione e decisione.

Se durante l'elaborazione si verifica un errore imprevisto, l'`errorMiddleware` restituisce `HTTP 500 Internal Server Error` con un messaggio generico.


#### Rotta /api/admin/statistics
<p align="center">
<img src="diagrammi/sequenzaAdminStatistics.png" width="100%">
</p>

Questa rotta consente a un amministratore di visualizzare lo stato in memoria degli indirizzi IP monitorati.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `GET` all'endpoint `/api/admin/statistics` con il Bearer Token
- L'`authMiddleware` verifica il token (`401` se assente o non valido) e il `roleMiddleware` verifica il ruolo ADMIN (`403` altrimenti); i due controlli sono applicati una volta sola a tutto il router `adminRoutes`
- L'`AdminController` richiama `MonitoringService.getIpStatistics()`, che legge lo stato da `IpStateStore`
- Il client riceve `HTTP 200 OK` con, per ogni IP: richieste analizzate, episodi recenti di brute force, eventuale blocco attivo con motivo e scadenza

Lo stato degli IP è conservato in `IpStateStore` tramite una `Map`, struttura dati nativa di JavaScript basata su coppie _chiave-valore_:
```ts
private readonly states = new Map<string, IpState>();
```
- la _chiave_ è l'indirizzo IP sorgente
- il _valore_ (`IpState`) contiene il numero di richieste, gli istanti degli episodi di brute force recenti ed eventualmente scadenza e motivo del blocco

Gli episodi di brute force vengono contati in una **finestra mobile**: a ogni nuovo episodio quelli più vecchi della finestra vengono scartati.
```ts
recordBruteForceEpisode(sourceIp: string, now: Date, windowMinutes: number): number {
  const state = this.get(sourceIp);
  const windowStart = now.getTime() - windowMinutes * 60_000;
  state.bruteForceEpisodes = state.bruteForceEpisodes.filter((t) => t > windowStart);
  state.bruteForceEpisodes.push(now.getTime());
  return state.bruteForceEpisodes.length;
}
```
Il metodo `getActiveBlock()` restituisce scadenza e motivo del blocco solo se la scadenza è successiva all'istante corrente; quando il blocco scade l'IP torna a essere analizzato.
Tutti i metodi che dipendono dal tempo ricevono l'istante `now` come parametro: così il comportamento è deterministico e verificabile nei test.


#### Rotta /api/admin/analysis
<p align="center">
<img src="diagrammi/sequenzaAdminAnalysis.png" width="100%">
</p>

Questa rotta consente a un amministratore di visualizzare tutte le analisi di traffico memorizzate nel database.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `GET` all'endpoint `/api/admin/analysis` con il Bearer Token
- `authMiddleware` e `roleMiddleware` verificano token e ruolo ADMIN (`401` / `403` in caso di esito negativo)
- L'`AdminController` richiama `MonitoringService.listAnalyses()`, che delega a `TrafficAnalysisRepository.findAll()` la query sul database
- Il client riceve `HTTP 200 OK` con l'elenco delle analisi, dalla più recente, ciascuna con lo username del client che ha inviato il campione

La rotta `/api/admin/blocked` segue lo stesso flusso, usando `MonitoringService.listBlockedIps()` e `BlockedIpRepository.findAll()`: restituisce lo storico permanente dei blocchi, anche di quelli già scaduti o cancellati dalla cache.


#### Rotta /api/admin/cache
<p align="center">
<img src="diagrammi/sequenzaAdminCache.png" width="100%">
</p>

Questa rotta consente a un amministratore di svuotare lo stato in memoria degli IP, ad esempio per sbloccare un IP legittimo bloccato per errore.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `DELETE` all'endpoint `/api/admin/cache` con il Bearer Token
- `authMiddleware` e `roleMiddleware` verificano token e ruolo ADMIN (`401` / `403` in caso di esito negativo)
- L'`AdminController` richiama `MonitoringService.clearIpStates()`, che svuota `IpStateStore`
- Il client riceve `HTTP 200 OK` con il messaggio `"Cache svuotata"`

Lo storico nel database (analisi e blocchi) non viene modificato.


#### Rotta /api/admin/users
<p align="center">
<img src="diagrammi/sequenzaAdminUsers.png" width="100%">
</p>

Questa rotta consente a un amministratore di creare gli account dei client che inviano traffico, ad esempio il proxy del sito.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `POST` all'endpoint `/api/admin/users` con il Bearer Token, username e password
- `authMiddleware` e `roleMiddleware` verificano token e ruolo ADMIN (`401` / `403` in caso di esito negativo)
- L'`AdminController` richiama `UserService.createUser()`, il servizio pubblico del modulo auth
- Lo `UserService` verifica username e password con `credentialsPolicy`: se qualche requisito non è rispettato la risposta è `HTTP 400 Bad Request` con l'elenco completo dei requisiti mancanti (campo `details`)
- Se lo username è già in uso la risposta è `HTTP 409 Conflict`
- Altrimenti la password viene trasformata in hash dal `PasswordHasher` (bcrypt) e l'utente viene salvato con ruolo **SENSOR**: il ruolo non viene mai letto dalla richiesta, quindi tramite API non si possono creare amministratori
- Il client riceve `HTTP 201 Created` con id, username e ruolo del nuovo utente, senza password

Con `GET /api/admin/users` l'amministratore ottiene l'elenco degli utenti; il campo password è escluso già nella query del `UserRepository`.


## Architettura

Il codice è organizzato **per modulo funzionale** (auth, detection, admin) e, all'interno di ogni modulo, **per livello** (routes, controller, service, repository, model).

```
backend/src/
├── config/                 configurazione (env.ts, database.ts)
├── shared/
│   ├── errors/             AppError: errori applicativi con codice HTTP
│   └── middleware/         auth, role, validation, notFound, error
├── modules/
│   ├── auth/               Role, User, UserRepository, PasswordHasher, credentialsPolicy,
│   │                       AuthService (login), UserService (utenti SENSOR),
│   │                       AdminAccountService (amministratori, solo da script), controller, routes
│   ├── detection/
│   │   ├── classifiers/    Classifier (interfaccia), RuleBasedClassifier
│   │   ├── policy/         DecisionPolicy: classificazione -> decisione
│   │   ├── store/          IpStateStore: stato degli IP in memoria
│   │   └── ...             modelli, repository, DetectionService, MonitoringService, controller, routes
│   └── admin/              solo controller e routes: espone MonitoringService e UserService ai soli ADMIN
├── scripts/                generateKeys.ts (npm run keys), createAdmin.ts (npm run create-admin)
├── container.ts            composition root: crea gli oggetti e collega le dipendenze
├── app.ts                  crea l'app Express e monta i router
└── server.ts               legge la configurazione e avvia il server
```

Regole seguite:
- **le dipendenze vanno in una sola direzione**: routes -> middleware -> controller -> service -> repository -> model;
- **un modulo usa i servizi pubblici di un altro modulo, mai i suoi repository o il suo store**: ad esempio admin usa `MonitoringService` e `UserService`, non `IpStateStore`, `TrafficAnalysisRepository` o `UserRepository`;
- **le dipendenze vengono passate nel costruttore** e create in un unico punto (`container.ts`);
- **gli errori previsti** (dati mancanti, credenziali errate, ...) sono `AppError` con il proprio codice HTTP; tutti gli altri diventano `500` con un messaggio generico.

## Sicurezza

**Token JWT con due chiavi (RS256)**

I token sono firmati con un algoritmo asimmetrico, che usa una coppia di chiavi RSA:
- la **chiave privata** (`keys/private.pem`) firma i token al login; resta solo sul server e non viene mai pubblicata;
- la **chiave pubblica** (`keys/public.pem`) verifica i token nell'`authMiddleware`; può essere condivisa con altri servizi, che così controllano i token senza poterne creare di falsi.

Il middleware accetta esplicitamente solo l'algoritmo `RS256`: un token firmato con un'altra chiave o con un altro algoritmo (ad esempio HS256) viene rifiutato con `401`. Le chiavi si generano con `npm run keys`, sono escluse dal repository e in Docker vengono montate in sola lettura, quindi la chiave privata non entra nell'immagine.

**Requisiti delle credenziali** (`credentialsPolicy.ts`)

| Campo | Requisiti |
|---|---|
| username | da 3 a 30 caratteri; solo lettere, numeri, punto, trattino e underscore |
| password | almeno 8 caratteri (al massimo 72, limite di bcrypt); almeno una lettera e almeno un numero; nessuno spazio |

Se un requisito non è rispettato, la risposta `400` elenca tutti i problemi nel campo `details`, così l'amministratore corregge tutto in una volta. Le password sono salvate solo come hash bcrypt e non compaiono mai nelle risposte.

**Ruoli**
- `ADMIN`: consulta e gestisce il sistema, crea gli utenti SENSOR; può inviare traffico per prova;
- `SENSOR`: account di servizio dei programmi che inviano campioni di traffico (il proxy del sito, il simulatore); non accede alle rotte `/api/admin`.

Gli account di SynSentinel non hanno nulla a che vedere con gli eventuali clienti registrati al sito protetto: SynSentinel non conosce i visitatori, vede solo indirizzi IP e numeri di pacchetti nei campioni inviati dai sensori. Ogni sensore ha il proprio account, così ogni analisi registra quale sensore l'ha inviata (campo `reportedBy`). Uno sviluppo naturale sarebbe una rotta per disattivare un singolo sensore compromesso, oggi non presente.

Gli utenti creati tramite API hanno sempre ruolo `SENSOR`.

**Creazione degli amministratori**

Gli amministratori **non si creano tramite API**, ma solo con script eseguiti sul server:
- il primo nasce dal seed (`npm run seed`), con `ADMIN_USERNAME` e `ADMIN_PASSWORD` del file `.env`;
- i successivi si creano con `npm run create-admin`.

```bash
read -s NEW_ADMIN_PASSWORD && export NEW_ADMIN_PASSWORD   # la password non viene mostrata né salvata nella cronologia
docker compose exec -e NEW_ADMIN_PASSWORD backend npm run create-admin -- tecnico2
```

La password viene passata solo tramite la variabile `NEW_ADMIN_PASSWORD`: lo script rifiuta una password scritta nel comando. Entrambi usano `AdminAccountService`, che applica gli stessi requisiti delle altre password e rifiuta gli username già in uso. Il servizio non è collegato a nessuna rotta.

La scelta segue l'approccio di strumenti diffusi come Django, il cui comando `createsuperuser` si lancia sul server: per creare un amministratore serve l'accesso al server, non basta un token. Così chi riuscisse a rubare il token di un amministratore non potrebbe crearsi altri account amministrativi e restare nel sistema dopo il cambio della password. In un'organizzazione con molti tecnici si potrebbe aggiungere una gestione degli amministratori via API, ma solo con ulteriori protezioni (registro delle operazioni, autenticazione a due fattori, un ruolo superiore): per lo scenario del progetto, con uno o due tecnici, sarebbe sproporzionato.

## Regole di classificazione e decisione

Ogni richiesta a `/api/detection` è un **campione**: riassume il traffico di un IP sorgente in un breve intervallo di osservazione (pacchetti totali, byte totali, pacchetti SYN cioè nuove connessioni richieste).

**Classificazione** (`RuleBasedClassifier`, valuta il singolo campione):

| Ordine | Condizione | Classificazione | Significato |
|---|---|---|---|
| 1 | almeno 200 SYN **e** SYN ≥ 80% dei pacchetti | `DoS` | SYN flood: connessioni aperte e mai completate |
| 2 | almeno 10.000 pacchetti | `DoS` | DoS volumetrico |
| 3 | almeno 20 SYN | `BRUTE_FORCE` | molte connessioni brevi e complete, come tentativi di login ripetuti |
| 4 | nessuna delle precedenti | `BENIGN` | traffico normale |

**Decisione** (`DecisionPolicy`, tiene conto della storia recente dell'IP):

| Classificazione | Decisione |
|---|---|
| `BENIGN` | `ALLOW` |
| `DoS` | `TEMP_BLOCK` immediato per 5 minuti |
| `BRUTE_FORCE` | `ALERT`; diventa `TEMP_BLOCK` al 5° episodio dello stesso IP in 10 minuti |

Durante il blocco le richieste dell'IP non vengono rianalizzate: la risposta arriva dallo stato in memoria e riporta il motivo e la scadenza del blocco.

Tutte le soglie sono configurabili con variabili d'ambiente (vedi [Configurazione](#configurazione)). Sono **soglie didattiche**, scelte per rendere riconoscibili gli scenari d'uso, non calibrate su traffico reale.

## Esempio di funzionamento

L'esempio segue una sequenza di richieste lungo i livelli dell'architettura. Le risposte riportate sono quelle prodotte dalla logica di detection con le soglie di default.

**0. Il proxy si autentica**

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"proxy","password":"proxy2026"}'
```

La risposta contiene il token (`{"token":"..."}`), da inviare in tutte le richieste successive.

**1. Un cliente sfoglia il catalogo**

```bash
curl -X POST http://localhost:3000/api/detection \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token del proxy>" \
  -d '{"sourceIp":"93.40.12.7","packets":60,"bytes":45000,"synPacketsCount":6}'
```

```json
{"cached":false,"classification":"BENIGN","decision":"ALLOW"}
```

**2. Un host lancia un SYN flood**

Richiesta: `{"sourceIp":"185.220.101.4","packets":5000,"bytes":300000,"synPacketsCount":4900}`

```json
{"cached":false,"classification":"DoS","decision":"TEMP_BLOCK","blockedUntil":"2026-11-27T09:05:00.000Z"}
```

Percorso della richiesta:
1. `authMiddleware` verifica il token con la chiave pubblica e `roleMiddleware` ammette il ruolo SENSOR; `validationMiddleware` verifica che i campi ci siano e siano valori coerenti (IP valido, interi non negativi, SYN non superiori ai pacchetti);
2. `DetectionController` costruisce il campione e lo passa a `DetectionService`;
3. `DetectionService` controlla in `IpStateStore` che l'IP non sia già bloccato e ne incrementa il contatore;
4. il `Classifier` ricevuto dal container (`RuleBasedClassifier`) classifica il campione come `DoS`;
5. `DecisionPolicy` associa a `DoS` la decisione `TEMP_BLOCK`;
6. `TrafficAnalysisRepository` salva l'analisi con lo username del client; `IpStateStore` blocca l'IP per 5 minuti e `BlockedIpRepository` lo registra nello storico.

**3. Lo stesso host riprova due minuti dopo**

```json
{"cached":true,"classification":"DoS","decision":"TEMP_BLOCK","blockedUntil":"2026-11-27T09:05:00.000Z"}
```

`DetectionService` trova il blocco in `IpStateStore` e risponde subito, indicando il motivo: nessuna nuova classificazione e nessun nuovo record nel database.

**4. Un altro host tenta accessi ripetuti**

Richiesta: `{"sourceIp":"45.155.205.9","packets":400,"bytes":48000,"synPacketsCount":40}`

```json
{"cached":false,"classification":"BRUTE_FORCE","decision":"ALERT"}
```

Il primo episodio genera solo un avviso; se lo stesso IP arriva a 5 episodi in 10 minuti, il quinto riceve `TEMP_BLOCK`.

**5. L'amministratore consulta lo stato degli IP**

```bash
curl http://localhost:3000/api/admin/statistics -H "Authorization: Bearer <token admin>"
```

```json
[
  {"sourceIp":"93.40.12.7","requestCount":1,"recentBruteForceEpisodes":0,"blocked":false},
  {"sourceIp":"185.220.101.4","requestCount":1,"recentBruteForceEpisodes":0,"blocked":true,"blockedUntil":"2026-11-27T09:05:00.000Z","blockReason":"DoS"},
  {"sourceIp":"45.155.205.9","requestCount":1,"recentBruteForceEpisodes":1,"blocked":false}
]
```

`AdminController` non legge direttamente lo store: chiama `MonitoringService.getIpStatistics()`. Il contatore dell'host bloccato vale 1 perché la richiesta respinta dalla cache non viene conteggiata.

**6. Cambiare algoritmo di classificazione (Strategy + Dependency Injection)**

Per usare un altro algoritmo basta scrivere una nuova classe che implementi `Classifier`, ad esempio:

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

e cambiare una sola riga in `container.ts`:

```ts
new ThresholdClassifier(1000, 100), // al posto di new RuleBasedClassifier({ ... })
```

`DetectionService`, i controller e le rotte restano invariati.

## Design Pattern utilizzati

Il progetto adotta diversi pattern software al fine di garantire separazione delle responsabilità, facilità di manutenzione ed estendibilità del codice:

- **Layered Architecture**
    Il progetto è organizzato a livelli, affinchè ogni livello abbia una responsabilità precisa.
    Nello specifico, i livelli realizzati sono:
    - **Routes**
      è il livello che contiene le rotte, che definiscono gli edpoint API e associano ogni URL al controller corretto. 
    - **Middleware**
      è il livello che contiene i middleware, che intercettano le richieste HTTP prima che giugnano ai controllers, ed eseguono le operazioni di autenticazione, validazione dei dati e gestione degli errori. 
    - **Controller**
      è il livello che si costiuisce dei controllers, che ricevono la richiesta HTTP e la inoltrano al service appropriato, senza applicare alcuna logica applicativa.
    - **Service**
      è il livello che contiene i service, che implementano le logiche applicative del sistema, coordinano le varie operazioni.
    - **Repository**
      è il livello che contiene i repository, che gestiscono l'accesso ai dati sul database.
    - **Model**
      è il livello che contiene i modelli Sequelize, che servono a rappresentare in TypeScript le tabelle presenti all'interno del database SQLite usato dall'applicazione, permettendo di fatto il dialogo tra applicazione e database.

- **Repository Pattern**
  Il Repository Pattern è stato usato per **separare la logica applicativa dalle operazioni di persistenza dei dati, evitando che i services interagissero direttamente con il database**.
  Infatti, come sopra riportato:
  - il service implementa la logica applicativa relativa alla specifica funzionalità (autenticazione, rilevamento degli attacchi, gestione operazioni amministrative)
  - la repository contiene le operazioni di accesso ai dati del database SQLite (lettura, scrittura, e ricerca) delegate da parte del service, e utilizza i modelli sequelize per eseguirele sul database.

  Gli esempi di Repository Pattern sono applicati nelle seguenti fasi:

  - autenticazione
     in quanto l'`AuthService.ts` non interroga direttamente il database tramite il modello Sequelize `User.findOne()`, ma delega la ricerca dell'utente al metodo `UserRepository.findByUsername()` (che incapsula al proprio interno l'utilizzo del modello Sequelize)

  - rilevamento degli attacchi (detection)
     in quanto il `DetectionService.ts` delega le operazioni di persistenza ai repository `TrafficAnalysisRepository.ts` e `BlockedIpRepository.ts`, che utilizzano i rispettivi modelli Sequelize per eseguire le operazioni di lettura e scrittura sul database

  - consultazione dello storico (`/api/admin/analysis`)
     in quanto l'`AdminController.ts` chiama `MonitoringService.listAnalyses()`, che delega la lettura a `TrafficAnalysisRepository.findAll()`.

     Le rotte `/api/admin/statistics` e `/api/admin/cache` non usano repository: `MonitoringService` legge e svuota lo stato in memoria degli IP tramite `IpStateStore`.

- **Strategy Pattern**
  Lo Strategy Pattern è stato utilizzato **per separare la logica di classificazione del traffico di rete dalla logica applicativa**, qualora in futuro si necessitasse di introdurre un nuovo algoritmo di classificazione: nello specifico, basterebbe solo creare una nuova classe che sia in grado di implementare l'interfaccia `Classifier.ts`, evitando di intaccare il codice relativo al `DetectionService.ts`.

  Per fare ciò è stata definita l'interfaccia `Classifier.ts` che serve a chiamare un qualunque classificatore che possieda il metodo `classify(data)`.

  L'implementazione concreta del metodo è attuata dalla classe `RuledBasedClassifier.ts`, che produce la classificazione del traffico in termini di `BENIGN`, `DOS` e `BRUTE_FORCE`.

  Il `DetectionService.ts` riceve nel costruttore un oggetto di tipo `Classifier` e ne chiama il metodo `classify(sample)`, senza sapere quale implementazione sta usando. La scelta dell'implementazione avviene in `container.ts`: per adottare un nuovo algoritmo basta creare la nuova classe e cambiare una sola riga del container.

- **Dependency Injection**
  Servizi, controller e repository sono classi che ricevono le proprie dipendenze nel costruttore, invece di importare istanze già create. Gli oggetti vengono creati e collegati in un unico punto, `container.ts` (composition root).
  In questo modo:
  - lo Strategy Pattern funziona davvero, perché il classificatore è scelto dall'esterno;
  - i servizi si possono testare con Jest sostituendo repository e classificatore con versioni finte, senza database (vedi `DetectionService.test.ts`);
  - la configurazione (chiave JWT, durata del token, porta) arriva da `config/env.ts` e non è sparsa nel codice.







## Installazione

### Requisiti

Docker Desktop, Node.js (per generare le chiavi e avviare il simulatore dal proprio computer) e Postman.

### Avvio

Il progetto si avvia tramite **Docker Compose**, effettuando la procedura seguente:
1. clonare il repository ed entrare nella cartella del backend
```bash
git clone https://github.com/Ceciliaaa3110/synsentinel-attack-detection.git
cd synsentinel-attack-detection/backend
```
2. installare le dipendenze sul proprio computer (servono per generare le chiavi e per il simulatore)
```bash
npm install
```
3. generare la coppia di chiavi RSA per i token JWT (vengono create in `keys/`, esclusa dal repository)
```bash
npm run keys
```
4. creare il file `.env` a partire dal modello; i valori di default funzionano, ma conviene cambiare le password
```bash
cp .env.example .env
```
5. costruire l'immagine Docker e avviare il backend
```bash
docker compose build --no-cache
docker compose up
```
6. al primo avvio, in un secondo terminale, creare l'amministratore e l'utente SENSOR del proxy
```bash
docker compose exec backend npm run seed
```
7. sempre dalla cartella `backend`, eseguire il simulatore di traffico: si autentica come `PROXY_USERNAME` e invia i campioni con il proprio token
```bash
npm run simulate
```
8. aprire **Postman**, importare la collection `SynSentinel.postman_collection.json` e l'environment `SynSentinel.postman_environment.json`, ed eseguire per prime le due richieste di login, che salvano i token.

## Configurazione

Le variabili d'ambiente sono lette e validate in `src/config/env.ts`. Il file `.env.example` elenca tutte le variabili; il file `.env` con i valori reali **non va pubblicato** ed è escluso dal repository tramite `.gitignore`.

| Variabile | Obbligatoria | Default | Uso |
|---|---|---|---|
| `JWT_PRIVATE_KEY_PATH` | no | `keys/private.pem` | percorso della chiave privata RSA che firma i token |
| `JWT_PUBLIC_KEY_PATH` | no | `keys/public.pem` | percorso della chiave pubblica RSA che verifica i token |
| `JWT_EXPIRES_IN` | no | `1h` | durata dei token |
| `PORT` | no | `3000` | porta del server |
| `DB_STORAGE` | no | `database.sqlite` | percorso del database SQLite |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | no, ma da cambiare fuori dall'ambiente di prova | `admin`, `admin123` | credenziali dell'amministratore creato da `npm run seed`; il default è pensato solo per le prove locali |
| `PROXY_USERNAME`, `PROXY_PASSWORD` | sì, per il simulatore | nessuno | account SENSOR creato da `npm run seed` e usato dal simulatore; se mancano il seed non crea il sensore e `npm run simulate` si ferma con un errore |
| `SIMULATOR_BASE_URL` | no | `http://localhost:3000` | indirizzo del server a cui il simulatore invia il traffico |
| `NEW_ADMIN_PASSWORD` | sì, per `npm run create-admin` | nessuno | password del nuovo amministratore; non va scritta nel `.env` ma impostata nel terminale al momento del comando (vedi "Creazione degli amministratori") |
| `DOS_SYN_MIN` | no | `200` | SYN minimi in un campione per un SYN flood |
| `DOS_SYN_RATIO` | no | `0.8` | quota minima di SYN sui pacchetti per un SYN flood |
| `DOS_PACKETS_MIN` | no | `10000` | pacchetti oltre i quali il campione è un DoS volumetrico |
| `BRUTE_FORCE_CONNECTIONS_MIN` | no | `20` | SYN minimi in un campione per un episodio di brute force |
| `BRUTE_FORCE_WINDOW_MINUTES` | no | `10` | finestra in cui si contano gli episodi di brute force |
| `BRUTE_FORCE_BLOCK_AFTER` | no | `5` | episodi nella finestra dopo i quali l'avviso diventa blocco |
| `BLOCK_MINUTES` | no | `5` | durata del blocco temporaneo |

Le variabili indicate come non obbligatorie possono essere omesse: in quel caso si usa il valore di default. Le variabili delle chiavi indicano solo dove si trovano i file: i file delle chiavi devono comunque esistere, altrimenti il server non si avvia, e si creano con `npm run keys`.

Se si aggiorna un'installazione precedente, eliminare il vecchio `database.sqlite`: la tabella delle analisi ora contiene anche `synPacketsCount` e `reportedBy`, e `sequelize.sync()` non modifica le tabelle già esistenti. Va ricreato anche perché il ruolo dei client si chiama ora `SENSOR` (prima `USER`): gli account creati in precedenza non sarebbero più riconosciuti.

Il file `docker-compose.yml` definisce i servizi Docker necessari all'esecuzione del progetto, ne automatizza l'avvio e monta la cartella `keys` in sola lettura.

Il file `seedUsers.ts` (comando `npm run seed`) inizializza il database `database.sqlite` creando, in caso di assenza, l'amministratore e, se configurato, l'utente SENSOR del proxy, con password memorizzate come hash bcrypt e verificate secondo i requisiti delle credenziali.

Il file `trafficSimulator.ts` (comando `npm run simulate`) genera il traffico di rete simulato: si autentica come utente SENSOR e invia i campioni con il proprio token.

Il file `createAdmin.ts` (comando `npm run create-admin -- <username>`) crea un ulteriore amministratore; va eseguito sul server, ad esempio con `docker compose exec`. La password si legge solo dalla variabile `NEW_ADMIN_PASSWORD` e non viene mai accettata come argomento del comando, dove resterebbe visibile sullo schermo, nella cronologia del terminale e nell'elenco dei processi.

Il file `generateKeys.ts` (comando `npm run keys`) genera la coppia di chiavi RSA; non sovrascrive chiavi esistenti, salvo con `npm run keys -- --force`, che invalida i token già emessi.

Il file `SynSentinel.postman_collection.json` contiene la Collection Postman di richieste HTTP già configurate, per testare automaticamente le API del progetto.

Il file `SynSentinel.postman_environment.json` contiene le variabili utilizzate dalla collection, ovvero l'indirizzo del server (`baseURL`, di default `http://localhost:3000`), il token dell'amministratore (`token`) e quello del proxy (`userToken`), salvati automaticamente dalle richieste di login. La definizione di questo Environment permette di modificare i valori in esso contenuti senza dover riaggiornare manualmente tutte le richieste contenute nella Collection.


## Test

### Test con JEST

I test si eseguono dalla cartella `backend` con `npm test`.

**Middleware**

- **validationMiddleware**
  è il middleware che si occupa di controllare che la richiesta inviata alla rotta `/api/detection` contenga tutti i campi necessari: `sourceIP`, `packets`, `bytes`, e `synPacketsCount`.
  I relativi test JEST garantiscono che:
  - in caso di presenza di tutti i campi,  venga invocata la funzione `next()`
  - in caso di campi mancanti, venga restituito un errore HTTP `400 Bad request`

- **roleMiddleware**
  è il middleware che controlla che un utente autenticato abbia il ruolo richiesto ad accedere alle rotte amministrative.
  I relativi test JEST garantiscono che:
  - la richiesta di un utente con ruolo compatibile possa essere elaborata
  - la richiesta di utente non autorizzato venga interrotta e si associata alla restituzione di un errore HTTP `403 Forbidden`.

- **errorMiddleware**
  I test garantiscono che un `AppError` venga tradotto nel proprio codice HTTP (ad esempio `401`), che gli eventuali dettagli vengano inclusi nella risposta e che un errore imprevisto produca un `500` con messaggio generico.

I test di validazione verificano anche il rifiuto (`400 Valori non validi`) di IP non validi, valori negativi o non interi, numeri passati come stringhe e SYN superiori ai pacchetti.

**Logica di detection** (con dipendenze finte e orologio controllato dal test, senza database)

I campioni di riferimento sono raccolti in `tests/scenario.ts` e riproducono lo scenario d'uso del README.

- **RuleBasedClassifier**: cliente normale e download voluminoso `BENIGN`, SYN flood e traffico volumetrico `DoS`, accessi ripetuti `BRUTE_FORCE`, molti SYN con quota bassa non scambiati per SYN flood.
- **DecisionPolicy**: brute force `ALERT` sotto la soglia di episodi e `TEMP_BLOCK` alla soglia.
- **IpStateStore**: episodi contati solo dentro la finestra temporale; blocco attivo fino alla scadenza, con il suo motivo.
- **DetectionService**: cliente normale consentito; SYN flood bloccato, servito dalla cache durante il blocco e di nuovo analizzato dopo la scadenza; brute force con quattro avvisi e blocco al quinto episodio; episodi distanti nel tempo che restano avvisi.
**Autenticazione e utenti** (con chiavi RSA generate al volo e hasher finto, definiti in `tests/fakes.ts`)

- **AuthService**: token firmato RS256 con id, username e ruolo; token non verificabile con una chiave pubblica diversa; `401` per password errata o utente inesistente; `400` per campi mancanti.
- **authMiddleware**: token RS256 valido accettato e salvato in `req.user`; token mancante, firmato con un'altra chiave privata o firmato HS256 rifiutati con `401`.
- **credentialsPolicy**: password e username validi accettati; password corte, senza numeri, senza lettere, con spazi o assenti rifiutate, con tutti i problemi segnalati insieme.
- **AdminAccountService**: amministratore creato con ruolo ADMIN e salvato solo come hash; stessi requisiti sulle password (`400`); `409` per username già in uso.
- **UserService**: utente creato con ruolo SENSOR, salvato solo come hash e restituito senza password; `400` con l'elenco dei requisiti mancanti; `409` per username già in uso.

L'immagine seguente mostra l'esecuzione completa: 12 suite e 58 test superati.

![Test JEST](diagrammi/EsecuzionetestJest.png)

### Test API

Le API si testano con **Postman**, usando la collection `SynSentinel.postman_collection.json` e l'environment `SynSentinel.postman_environment.json`. Ogni richiesta contiene un test automatico sul codice di stato atteso, quindi l'intera collection si può eseguire con il Collection Runner.

| Cartella | Contenuto |
|---|---|
| Authentication | login admin e proxy (salvano i token), password errata (`401`), password mancante (`400`) |
| Admin - Utenti | creazione utente (`201`), password non conforme (`400` con requisiti), username duplicato (`409`), elenco utenti |
| Detection (token SENSOR) | cliente normale (`ALLOW`), SYN flood (`TEMP_BLOCK`), accessi ripetuti (`BRUTE_FORCE`), campo mancante e valori non validi (`400`) |
| Admin - Monitoraggio | statistiche, storico analisi, storico blocchi, svuotamento cache |
| Security Tests | detection e rotte admin senza token (`401`), rotte admin con token SENSOR (`403`) |

## Autore

Cecilia Lisci – progetto realizzato per l'insegnamento di Programmazione Avanzata, Laurea Magistrale in Ingegneria Informatica e dell'Automazione, Università Politecnica delle Marche (A.A. 2025/2026), ed estesa successivamente.

## License

MIT License

Copyright © 2026 Cecilia Lisci