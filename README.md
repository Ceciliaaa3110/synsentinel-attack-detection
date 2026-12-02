# Sistema multi-utente per il rilevamento di attacchi di rete basato su architettura client-server

Il sistema sviluppato si inserisce in un contesto applicativo in cui è necessario monitorare il traffico di rete per individuare possibili attività sospette.
Nell'infrastruttura ipotizzata, più client o utenti possono generare traffico verso un backend centrale, mentre un sistema di analisi si occupa di elaborare i flussi ricevuti e segnalare eventuali comportamenti anomali.

## Obiettivo del progetto

Il presente progetto simula tale scenario attraverso l'impiego di un'architettura client-server, all'interno della quale il client invia al backend richieste contenenti feature estratte da flussi di rete.
Nello specifico, sono state selezionate quattro features:
- **sourceIP**, ovvero l'indirizzo sorgente del traffico, che identidica l'host che genera i pacchetti;
- **packets**, cioè il numero dei pacchetti inviati in un intervallo di tempo specifico, utile per individuare il volume di traffico anomalo;
- **bytes**, ovvero la quantità totale di bytes trasmessi nella comunicazione tra client (host) e service;
- **synPacketsCount**, cioè l numero di pacchetti TCP che possiedono la flag SYN, che costituisce una caratteristica rilevante nell'osservazione del traffico di rete, per individuare attacchi SYN Flood;

Nello specifico, il backend riceve le richieste tramite API REST sviluppate con Node.js, Express e TypeScript, verifica autenticazione e autorizzazione mediante token JWT per le rotte riservate, valida i dati ricevuti e avvia la pipeline di elaborazione.

Il traffico viene classificato tramite un approccio rule-based, basato su regole e soglie predefinite, distinguendo tra:
- traffico benigno
- attacchi DoS
- tentativi di Brute Force

Sulla base della classificazione ottenuta, il sistema produce una decisione operativa tra: consentire la richiesta, generare un avviso o applicare un blocco temporaneo all'IP sorgente.

Il sistema include inoltre una componente di persistenza dei dati basata sull'utilizzo di database relazionale esterno, interfacciato mediante Sequelize, così da memorizzare le analisi effettuate e mantenere uno storico delle richieste analizzate.

Le informazioni salvate possono essere consultate attraverso rotte protette riservate agli utenti amministratori.

## Strumenti per lo sviluppo

- Node.JS
- Express
- TypeScript
- Sequelize
- SQLite
- JWT
- Docker
- Jest
- Postman

## Diagrammi UML

### Diagramma dei casi d'uso

![Diagramma casi d'uso](diagrammi/diagrammaCasiUso.png)


### Diagramma di sequenza

Prima di analizzare nel dettaglio il funzioanamento delle singole rotte mediante i daigrammi di sequenza, di seguito si riporta una tabella che ne riassume le principali caratteristiche.

| Metodo | Endpoint | Descrizione | Autenticazione | Gestore richiesta HTTP |
|--------|----------|------------|-------------|----------------|
| `POST` | `/api/auth/login` | Verifica le credenziali dell'utente e genera un token JWT | No | AuthController |
| `POST` | `/api/detection` | Riceve i dati di traffico e ne restituisce la classificazione e la decisone | No | DetectionController |
| `GET` | `/api/admin/statistics` | Restituisce il numero di richieste e l'eventuale stato di blocco temporaneo associato a ciascun Ip monitorato presente in cache | JWT | AdminController |
| `GET` | `/api/admin/analysis` | Restituisce l'elenco delle analisi di traffico memorizzate nel database | JWT | AdminController |
| `DELETE` | `/api/admin/cache` | Svuota la cache del sistema | JWT | AdminController |


#### Rotta /api/auth/login
<p align="center">
<img src="diagrammi/sequenzaLogin.png" width="100%">
</p>

Questa rotta autentica l'utente verificando username e password forniti.
Se le credenziali inserite sono corrette, il server genera e restituisce un token JWT.
Nella collection Postman è stato configurato uno **script Post-response** che, al termine di un login eseguito con successo, estrae automaticamente il token della risposta e lo salva nella variabile `token` contenuta nell'Environment: 
```bash
const response = pm.response.json();
pm.environment.set("token", response.token);
```
In questo modo, tutte le richieste protette da eseguire successivamente possono utilizzare automaticamente il token, senza la necessità di 
inserirlo manualmente nell'_header Authorization_.
L'_header Authorization_ è uno degli header della richiesta HTTP che il client invia, e serve per trasmettere le credenziali di autenticazione al server; nello specifico, contiene il token utilizzando lo schema Bearer definito dallo standard HTTP
```bash
Authorization: Bearer <JWT>
```

Il flusso di esecuzione della rotta è il seguente:
- Il client (Postman) invia una richiesta `POST` all'endpoint `/api/auth/login`, contenente username e password
- La richiesta viene intercettata da `authRoutes`, che la inoltra al metodo `login()` dell'`AuthController`
- L'`AuthController` estrae le credenziali dalla richiesta e richiama il metodo `login()` dell'`AuthService`
- L'`AuthService` utilizza il `UserRepository` per cercare l'utente nel database SQLite tramite il metodo `findByUsername()`
- Lo `UserRepository` esegue una query sul database e restituisce i dati dell'utente eventualmente presente; se l'utente non esiste
il server restituisce un'eccezione `Credenziali non valide`
- L'`AuthService` quindi verifica che la password fornita corrisponda a quella memorizzata nel database tramite il metodo `bcrypt.compare()`
- Se le credenziali sono corrette, viene generato un token JWT e il server restituisce una risposta `HTTP 200 OK` contenente il token; se invece le credenziali non sono valide, viene restituita un'eccezione contenente il messaggio `Credenziali non valide`



#### Rotta /api/detection
<p align="center">
<img src="diagrammi/sequenzaDetection.png" width="100%">
</p>

Questa rotta riceve i dati di traffico provenienti dal client e li analizza per individuare eventuali attacchi di rete.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `POST` all'endpoint `/api/detection`
- La richiesta viene intercettata da `detectionRoutes`, che la inoltra al `validationMiddleware`
- Il `validationMiddlewar`e verifica che tutti i campi obbligatori siano presenti; se alcuni parametri mancano, la richiesta viene interrotta e viene restituita una risposta `HTTP 400 Bad Request`. Se la validazione ha esito positivo, la richiesta viene inoltrata al `DetectionController`
- Il `DetectionController` richiama il metodo `analyze()` del `DetectionService`
- Il `DetectionService` verifica, tramite il `CacheManagerService`, se l'indirizzo IP sorgente è già temporaneamente bloccato tramite il metodo `isBlocked()`. Di qui possono verificarsi due casi:
  - Caso 1 – IP già bloccato
    se l'IP risulta già presente nella cache dei blocchi temporanei, il servizio restituisce immediatamente l'esito `BLOCKED + TEMP_BLOCK`, ed il client riceve una risposta `HTTP 200 OK` contenente l'esito

  - Caso 2 – IP non bloccato
    Il `DetectionService` aggiorna il contatore delle richieste dell'IP sorgente attraverso il metodo `updateRequestCount()` del `CacheManagerService`, e successivamente invia i dati al `RuleBasedClassifier`, che esegue la classificazione del traffico.
    Quindi, il risultato della classificazione viene passato al `DecisionService` che determina la decisione finale ad esso associata.
    L'analisi effettuata viene poi salvata nel database tramite il `TrafficAnalysisRepository`.
    Se la decisione finale corrisponde a `TEMP_BLOCK`, il `BlockedIpRepository` salva anche le informazioni relative al blocco dell'indirizzo IP.
    Infine il `DetectionService` restituisce al `DetectionController` la classificazione e la decisione ottenute, che vengono inviate al client in formato JSON con risposta `HTTP 200 OK`.

Se durante l'elaborazione si verifica un'eccezione, questa viene inoltrata all'`errorMiddleware`, che restituisce una risposta `HTTP 500 Internal Server Error`.




#### Rotta /api/admin/statistics
<p align="center">
<img src="diagrammi/sequenzaAdminStatistics.png" width="100%">
</p>

Questa rotta consente ad un amministratore autenticato di visualizzare lo stato degli indirizzi Ip monitorati dal sistema.
Il flusso di esecuzione della rotta è il seguente:
- Il client (Admin/Postman) invia una richiesta `GET` all'endpoint `/api/admin/statistics`, includendo il Bearer Token nell'_header Authorization_
- La richiesta viene intercettata da `adminRoutes`, che la inoltra all'`authMiddleware`
- L'`authMiddleware` verifica la validità del token JWT:
  - se il token è assente o non valido, la richiesta viene interrotta e il server restituisce una risposta `HTTP 401 Unauthorized`.
  - se il token è valido, l'`authMiddleware` decodifica il token, salva le informazioni dell'utente in `req.user` e richiama  la funzione `next()` per proseguire l'elaborazione della richiesta
- La richiesta viene quindi inoltrata al `roleMiddleware`, che verifica che l'utente abbia il ruolo ADMIN:
  - se l'utente non possiede il ruolo richiesto, il server restituisce una risposta `HTTP 403 Forbidden`
  - se l'utente è un amministratore, il roleMiddleware richiama next() e inoltra la richiesta all'AdminController
- L'`AdminController` richiama quindi il metodo `getAllStatistics()` del `CacheManagerService` per recuperare le statistiche degli indirizzi Ip monitorati (numero di richieste effettuate, evetnuale stato di blocco temporaneo), memorizzate nella cache. Tali statistiche verranno poi restituite all'`AdminController`, che invierà al client una risposta `HTTP 200 OK` contenente le relative statistiche.

La **cache** è stata realizzata tramite una `Map`, una struttura dati nativa di JavaScrpt basata su coppie _chiave-valore_
```bash
private cache = new Map<string, CacheEntry>();
```
- la _chiave_ è rappresentata dall'indirizzo Ip sorgente del traffico inviato
- il _valore_ è associato alla variabile `CacheEntry`, contenente il numero di richieste effettuate dall'Ip ed eventualmente la data di scadenza del blocco temporaneo


Nel contesto di questo progetto, la gestione della cache è stata affidata al metodo  `updateRequestCount` che recupera il record associato all'indirizzo IP mediante il metodo `this.cache.get(sourceIp)`: se l'IP non è ancora presente, viene creato un nuovo CacheEntry con il contatore delle richieste effettuale inizializzato a zero. 
Successivamente il numero di richieste viene incrementato, e la cache viene aggiornata tramite il metodo `this.cache.set(sourceIp, current)`.
```bash
updateRequestCount(sourceIp: string): CacheEntry {
    
    const current = this.cache.get(sourceIp) || { requestCount: 0 };

    current.requestCount += 1;
    this.cache.set(sourceIp, current);
    return current;
  }
```

Il metodo `isBlocked()` ha il compito di verificare se un determinato indirizzo IP risulta attualmente soggetto ad un blocco temporaneo. 

Per farlo, consulta la Map tramite il metodo `this.cache.get(sourceIp)`, recuperando il `CacheEntry` associato all'indirizzo Ip:
-  se il record non è presente nella cache, allora l'IP non è mai stato bloccato e il metodo restituisce `false`
-  se invece il record esiste ma il campo `blockedUntil` non è presente, l'indirizzo Ip non è soggetto ad alcun blocco attivo e viene anche in questo caso restituito `false`
-  se il record è presente nella cache e presenta una data di scadenza del blocco, il metodo `new Date()` confronta tale valore con la data e l'ora correnti, e se il campo `blockedUntil` è successivo all'istante corrente, significa che il blocco è ancora valido; in questo scenario il metodo restituisce `true`, mentre altrimenti restituisce `false` consentendo ancora in futuro l'elaborazione delle richieste provenienti da quell'indirizzo IP.

```bash
isBlocked(sourceIp: string): boolean {
    
    const entry = this.cache.get(sourceIp);

    if (!entry) {
      return false;
    }
    if (!entry.blockedUntil) {
      return false;
    }
    return entry.blockedUntil > new Date();
  }
```

Il metodo `blockTemporarily()` viene richiamato quando il `DecisionService` stabilisce che un indirizzo Ip deve essere bloccato temporaneamente.
Servendosi del metodo `this.cache.get(sourceIp)` recupera il record associato all'indirizzo IP, e se questo non è ancora presente nella Map, viene creato un nuovo `CacheEntry`.
Successivamente viene creato un nuovo oggetto `Date`, al quale vengono aggiunti 5 minuti di blocco mediante il metodo `setMinutes()`, e la data ottenuta viene salvata nel campo `blockedUntil` del relativo `CacheEntry`.
Infine, il record aggiornato viene memorizzato nuovamente nella Map tramite il metodo `this.cache.set(sourceIp, entry)`.

```bash
blockTemporarily(sourceIp: string, minutes: number = 5): void {
    
    const entry = this.cache.get(sourceIp) || { requestCount: 0 };

    const blockedUntil = new Date();

    blockedUntil.setMinutes(blockedUntil.getMinutes() + minutes);

    entry.blockedUntil = blockedUntil;

    this.cache.set(sourceIp, entry);
  }
```

#### Rotta /api/admin/analysis
<p align="center">
<img src="diagrammi/sequenzaAdminAnalysis.png" width="100%">
</p>

Questa rotta consente ad un amministratore autenticato di visualizzare tutte le analisi del traffico memorizzate nel database.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `GET` all'endpoint `/api/admin/analysis`, includendo il Bearer Token nell'_header Authorization_
- La richiesta viene intercettata da `adminRoutes`, che la inoltra all'`authMiddleware`
- L'`authMiddleware` verifica la validità del token JWT:
  - se il token è assente o non valido, la richiesta viene interrotta e il server restituisce una risposta `HTTP 401 Unauthorized`
  - se il token è valido, l'`authMiddleware` decodifica il token, salva le informazioni dell'utente in `req.user` e richiama il metodo `next()` per proseguire l'elaborazione della richiesta
- La richiesta viene quindi inoltrata al `roleMiddleware`, che verifica che l'utente possieda il ruolo ADMIN:
  - se l'utente non è autorizzato, il server restituisce una risposta `HTTP 403 Forbidden` 
  - se l'utente possiede il ruolo ADMIN, il `roleMiddleware` richiama il metodo `next()` e inoltra la richiesta all'`AdminController`
- L'`AdminController` richiama il metodo `findAll()` del `TrafficAnalysisRepository`: tale metodo esegue una query `SELECT` sul database SQLite per recuperare tutte le analisi del traffico memorizzate
- L'elenco delle analisi viene quindi restituito all'`AdminController`, che poi invia al client una risposta `HTTP 200 OK` contenente la lista delle analisi in formato JSON.



#### Rotta /api/admin/cache
<p align="center">
<img src="diagrammi/sequenzaAdminCache.png" width="100%">
</p>

Questa rotta consente ad un amministratore autenticato di svuotare la cache utilizzata dal sistema.
Il flusso di esecuzione della rotta è il seguente:
- Il client invia una richiesta `DELETE` all'endpoint `/api/admin/cache`, includendo il Bearer Token nell'_header Authorization_
- La richiesta viene intercettata da `adminRoutes`, che la inoltra all'`authMiddleware` per verificare la validità del token JWT:
  - se il token è assente o non valido, la richiesta viene interrotta e il server restituisce una risposta `HTTP 401 Unauthorized`
  - se il token è valido, l'`authMiddleware` decodifica il token, salva le informazioni dell'utente in `req.user` e richiama il metodo `next()` per proseguire l'elaborazione della richiesta
- La richiesta viene quindi inoltrata al `roleMiddleware`, che verifica che l'utente possieda il ruolo ADMIN:
  - se l'utente non è autorizzato, il server restituisce una risposta `HTTP 403 Forbidden` 
  - se l'utente possiede il ruolo ADMIN, il `roleMiddleware` richiama il metodo `next()` e inoltra la richiesta all'`AdminController`, che a sua volta richiama il metodo `clearCache()` dell'`AdminService`
- L'`AdminService` richiama il metodo `clear()` del `CacheManagerService`, che fa sì che tutti i dati memorizzati nella cache vengano eliminati. La conferma dell'operazione viene poi inoltrata all'`AdminService` che a sua volta restituisce l'esito all'`AdminController`
- L'`AdminController`, quindi, invia al client una risposta `HTTP 200 OK` contenente il messaggio `"Cache svuotata"`


## Architettura

Il codice è organizzato **per modulo funzionale** (auth, detection, admin) e, all'interno di ogni modulo, **per livello** (routes, controller, service, repository, model).

```
backend/src/
├── config/                 configurazione (env.ts, database.ts)
├── shared/
│   ├── errors/             AppError: errori applicativi con codice HTTP
│   └── middleware/         auth, role, validation, notFound, error
├── modules/
│   ├── auth/               login: Role, User, UserRepository, AuthService, controller, routes
│   ├── detection/
│   │   ├── classifiers/    Classifier (interfaccia), RuleBasedClassifier
│   │   ├── policy/         DecisionPolicy: classificazione -> decisione
│   │   ├── store/          IpStateStore: stato degli IP in memoria
│   │   └── ...             modelli, repository, DetectionService, MonitoringService, controller, routes
│   └── admin/              solo controller e routes: espone MonitoringService ai soli ADMIN
├── container.ts            composition root: crea gli oggetti e collega le dipendenze
├── app.ts                  crea l'app Express e monta i router
└── server.ts               legge la configurazione e avvia il server
```

Regole seguite:
- **le dipendenze vanno in una sola direzione**: routes -> middleware -> controller -> service -> repository -> model;
- **un modulo usa i servizi pubblici di un altro modulo, mai i suoi repository o il suo store**: ad esempio admin usa `MonitoringService`, non `IpStateStore` o `TrafficAnalysisRepository`;
- **le dipendenze vengono passate nel costruttore** e create in un unico punto (`container.ts`);
- **gli errori previsti** (dati mancanti, credenziali errate, ...) sono `AppError` con il proprio codice HTTP; tutti gli altri diventano `500` con un messaggio generico.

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

L'esempio segue una sequenza di richieste lungo i livelli dell'architettura. Le risposte riportate sono quelle prodotte dal codice con le soglie di default.

**1. Un cliente sfoglia il catalogo**

```bash
curl -X POST http://localhost:3000/api/detection \
  -H "Content-Type: application/json" \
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
1. `validationMiddleware` verifica che i campi ci siano e siano valori coerenti (IP valido, interi non negativi, SYN non superiori ai pacchetti);
2. `DetectionController` costruisce il campione e lo passa a `DetectionService`;
3. `DetectionService` controlla in `IpStateStore` che l'IP non sia già bloccato e ne incrementa il contatore;
4. il `Classifier` ricevuto dal container (`RuleBasedClassifier`) classifica il campione come `DoS`;
5. `DecisionPolicy` associa a `DoS` la decisione `TEMP_BLOCK`;
6. `TrafficAnalysisRepository` salva l'analisi; `IpStateStore` blocca l'IP per 5 minuti e `BlockedIpRepository` lo registra nello storico.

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

Docker Desktop installato, Postman installato.

### Avvio

Il progetto si avvia tramite **Docker Compose**, effettuando la procedura seguente: 
1. clonare il repository con il comando

```bash
git clone https://github.com/Ceciliaaa3110/Project_PA.git
```
2. entrare nella cartella del progetto
```bash
cd Project_PA
```
3. entrare nella cartella del backend, per raggiungere il file `docker-compose.yml`
```bash
cd backend
```
4. creare il file `.env` a partire dal modello e inserire una chiave segreta in `JWT_SECRET`
```bash
cp .env.example .env
```
5. generare l'immagine docker dell'applicazione, ricostruendola senza usare la cache

```bash
docker compose build --no-cache
```
6. avvio dei servizi definiti nel file `docker-compose.yml`
```bash
docker compose up
```

7. al primo avvio, in un secondo terminale, creare l'utente amministratore
```bash
docker compose exec backend npm run seed
```

8. sempre dalla cartella `backend`, eseguire il simulatore di traffico
```bash
npm run simulate
```
9. aprire **Postman** e importare la collection `Project_collection.json`: da Postman è possibile inviare le richieste agli endpoint dell'applicazione.





## Configurazione

Le variabili d'ambiente sono lette e validate in `src/config/env.ts`. Il file `.env.example` elenca tutte le variabili; il file `.env` con i valori reali **non va pubblicato** ed è escluso dal repository tramite `.gitignore`.

| Variabile | Obbligatoria | Default | Uso |
|---|---|---|---|
| `JWT_SECRET` | sì | – | chiave per firmare e verificare i token JWT; senza di essa il server non si avvia |
| `JWT_EXPIRES_IN` | no | `1h` | durata dei token |
| `PORT` | no | `3000` | porta del server |
| `DB_STORAGE` | no | `database.sqlite` | percorso del database SQLite |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | no | `admin`, `admin123` | credenziali dell'amministratore creato da `npm run seed` |
| `DOS_SYN_MIN` | no | `200` | SYN minimi in un campione per un SYN flood |
| `DOS_SYN_RATIO` | no | `0.8` | quota minima di SYN sui pacchetti per un SYN flood |
| `DOS_PACKETS_MIN` | no | `10000` | pacchetti oltre i quali il campione è un DoS volumetrico |
| `BRUTE_FORCE_CONNECTIONS_MIN` | no | `20` | SYN minimi in un campione per un episodio di brute force |
| `BRUTE_FORCE_WINDOW_MINUTES` | no | `10` | finestra in cui si contano gli episodi di brute force |
| `BRUTE_FORCE_BLOCK_AFTER` | no | `5` | episodi nella finestra dopo i quali l'avviso diventa blocco |
| `BLOCK_MINUTES` | no | `5` | durata del blocco temporaneo |

Se si aggiorna un'installazione precedente, eliminare il vecchio `database.sqlite`: la tabella delle analisi ora contiene anche `synPacketsCount` e `sequelize.sync()` non modifica le tabelle già esistenti.

Il file `docker-compose.yml` definisce i servizi Docker necessari all'esecuzione del progetto e ne automatizza l'avvio

Il file `seedUsers.ts` (comando `npm run seed`) inizializza il database `database.sqlite` creando, in caso di assenza, un utente amministratore con password memorizzata come hash generato con bcrypt.

Il file `TrafficSimulator.ts` genera il traffico di rete simulato.

Il file `Project_collection.json` contiene la Collection Postman di richieste HTTP già configurate, per testare automaticamente le API del progetto.

Il file `Project_PA.postman_environment.json` contiene le variabili utilizzate dalla collection, ovvero l'indirizzo del server (`baseURL`) e i token di autenticazione per le rotte amministrative (`token`). La definizione di questo Environment permette di modificare i volori in esso contenuti senza dover riaggiornare manualmente tutte le richieste contenute nella Collection.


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
  I test garantiscono che un `AppError` venga tradotto nel proprio codice HTTP (ad esempio `401`) e che un errore imprevisto produca un `500` con messaggio generico.

I test di validazione verificano anche il rifiuto (`400 Valori non validi`) di IP non validi, valori negativi o non interi, numeri passati come stringhe e SYN superiori ai pacchetti.

**Logica di detection** (con dipendenze finte e orologio controllato dal test, senza database)

I campioni di riferimento sono raccolti in `tests/scenario.ts` e riproducono lo scenario d'uso del README.

- **RuleBasedClassifier**: cliente normale e download voluminoso `BENIGN`, SYN flood e traffico volumetrico `DoS`, accessi ripetuti `BRUTE_FORCE`, molti SYN con quota bassa non scambiati per SYN flood.
- **DecisionPolicy**: brute force `ALERT` sotto la soglia di episodi e `TEMP_BLOCK` alla soglia.
- **IpStateStore**: episodi contati solo dentro la finestra temporale; blocco attivo fino alla scadenza, con il suo motivo.
- **DetectionService**: cliente normale consentito; SYN flood bloccato, servito dalla cache durante il blocco e di nuovo analizzato dopo la scadenza; brute force con quattro avvisi e blocco al quinto episodio; episodi distanti nel tempo che restano avvisi.
- **AuthService**: token JWT con id, username e ruolo per credenziali corrette; `401` per password errata o utente inesistente; `400` per campi mancanti.

### Test API

Le API sono state testate manualmente tramite **Postman**, utilizzando la collection `Project_collection.json` contenente tutte le rotte implementate dal sistema.

Sono stati verificati sia i casi di successo, che quelli di errore per le operazioni di autenticazione, rilevamento del traffico, consultazione delle statistiche, recupero dello storico delle analisi, e pulizia della cache.

## Autore

Cecilia Lisci

## License

MIT License

Copyright © 2026 Cecilia Lisci