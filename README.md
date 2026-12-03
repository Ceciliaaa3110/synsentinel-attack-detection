# SynSentinel

API REST in Node.js e TypeScript che riceve campioni aggregati di traffico di rete, li classifica con regole a soglia e restituisce una decisione operativa (`ALLOW`, `ALERT`, `TEMP_BLOCK`) per l'indirizzo IP sorgente.

![Node.js 22](https://img.shields.io/badge/Node.js-22-339933) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6) ![Express 5](https://img.shields.io/badge/Express-5-000000) ![Jest](https://img.shields.io/badge/tests-58%20unit-C21325) ![License: MIT](https://img.shields.io/badge/license-MIT-blue)

## 1. Project Overview

SynSentinel è il componente di analisi di un'architettura di rilevamento. Un sensore esterno riassume il traffico di ciascun indirizzo IP in un campione: pacchetti, byte e pacchetti SYN. Il sensore invia il campione a `POST /api/detection` e riceve una classificazione (`BENIGN`, `DoS`, `BRUTE_FORCE`) e una decisione.

Il backend conserva lo stato recente di ogni indirizzo in memoria e lo storico delle analisi e dei blocchi in SQLite. Espone agli amministratori le rotte di consultazione e di gestione degli account dei sensori.

Il progetto è costruito attorno a tre scelte progettuali:

- **architettura modulare**: moduli `auth`, `detection` e `admin` con livelli separati, e tutte le dipendenze create in un'unica composition root;
- **estendibilità**: il classificatore è un'interfaccia (Strategy) distinta dalla politica decisionale, quindi un altro algoritmo di classificazione si inserisce senza modificare servizi e rotte; tutte le soglie sono configurabili;
- **testabilità**: repository, hasher e orologio sono iniettati, così classificazione, finestre temporali e autenticazione sono verificati da 58 unit test senza database.

È nato come progetto d'esame di Programmazione Avanzata ed è stato poi riprogettato. Le regole di rilevamento sono volutamente semplici: il loro perimetro è descritto in [Scope and Limitations](#3-scope-and-limitations).

## 2. Problem Statement

Scenario di riferimento: il negozio online di un'azienda manifatturiera, esposto a due rischi.

- **Indisponibilità del servizio**: traffico che satura le risorse del server, per esempio un SYN flood.
- **Accessi non autorizzati**: tentativi ripetuti di indovinare le credenziali di un pannello di amministrazione.

Un sensore di rete davanti al sito invia periodicamente a SynSentinel un riassunto del traffico di ciascun indirizzo. SynSentinel risponde con una decisione, e un altro componente la applica. Un amministratore consulta lo storico e gestisce gli account dei sensori.

## 3. Scope and Limitations

| Elemento | Stato | Responsabilità |
|---|---|---|
| API REST, autenticazione, ruoli, validazione | implementato | backend |
| Classificazione e decisione | implementato | backend |
| Stato degli indirizzi e finestra temporale | implementato, in memoria | backend |
| Storico di analisi, blocchi e account | implementato, su SQLite | backend |
| Simulatore che invia campioni sintetici | implementato | client di prova |
| Sensore di rete che produce i campioni | **ipotizzato, non incluso** | infrastruttura di rete |
| Applicazione del blocco (firewall, proxy) | **ipotizzata, non inclusa** | infrastruttura di rete |

**Limiti del prototipo**

- **Indicatori, non prove.** Le regole usano solo conteggi aggregati. Riconoscono un comportamento *compatibile* con un attacco, ma non possono stabilire se le connessioni siano state completate, verso quale servizio, né se ci siano stati login falliti. Le soglie sono didattiche e non sono calibrate su traffico reale ([dettagli](docs/detection-rules.md)).
- **Durata del campione.** Il campione non contiene la propria durata. Le soglie presuppongono un intervallo fissato dal sensore, che il backend non verifica.
- **Indirizzo IP, non dispositivo.** Lo stato è mantenuto per indirizzo IP. NAT, proxy, VPN e IP spoofing rompono la corrispondenza con un singolo dispositivo; contro un attacco distribuito o con indirizzi falsificati un blocco per indirizzo è poco efficace.
- **Il backend decide, non blocca.** Non intercetta né filtra traffico: restituisce la decisione e la registra.
- **Stato volatile.** Blocchi attivi, contatori ed episodi stanno in memoria: un riavvio li azzera. Lo storico dei blocchi non registra la scadenza. Lo stato si può svuotare solo per tutti gli indirizzi insieme.
- **Token.** I JWT non sono revocabili singolarmente e restano validi fino alla scadenza (1 h di default). Non esiste un cambio password. La rigenerazione delle chiavi invalida tutti i token.
- **Login.** `POST /api/auth/login` non limita i tentativi.
- **Database.** SQLite è embedded e lo schema è creato con `sequelize.sync()`, senza migrazioni. Con Docker Compose il file del database sta nel container: `docker compose down` lo cancella.
- **Esecuzione.** Il container avvia il server in modalità sviluppo (`ts-node-dev`) e mantiene lo stato in un solo processo.

## 4. Key Features

- **API REST** con 8 rotte, errori JSON uniformi e codici HTTP coerenti (400, 401, 403, 404, 409, 500).
- **JWT RS256 con due chiavi**: la privata firma al login, la pubblica verifica; l'algoritmo è fissato, quindi i token HS256 o `none` vengono rifiutati.
- **Role-Based Access Control** con due ruoli: `SENSOR` per gli account di servizio, `ADMIN` per l'amministratore. Gli amministratori si creano solo da script sul server.
- **Credenziali** salvate come hash bcrypt, con requisiti verificati sia via API sia negli script.
- **Classificazione e decisione separate**: il `Classifier` (Strategy) valuta il singolo campione, la `DecisionPolicy` tiene conto della storia recente dell'indirizzo.
- **Finestra mobile** per gli episodi ripetuti e blocchi temporanei con scadenza, con il tempo iniettato per renderli testabili.
- **Dependency Injection** tramite composition root (`container.ts`) e **Repository Pattern** per la persistenza.
- **58 unit test** Jest, collection Postman con test sui codici di stato, avvio con Docker Compose.

## 5. Technology Stack

| Tecnologia | Versione | Uso |
|---|---|---|
| Node.js | 22 | runtime |
| TypeScript | 6 (strict) | linguaggio |
| Express | 5 | server HTTP e routing |
| Sequelize + SQLite | 6 / sqlite3 6 | ORM e database embedded |
| jsonwebtoken | 9 | firma e verifica dei JWT (RS256) |
| bcrypt | 6 | hash delle password |
| Jest + ts-jest | 30 / 29 | unit test |
| Docker Compose | – | avvio del backend |
| Postman | – | test manuali e automatici delle API |

## 6. System Architecture

![Diagramma dei componenti](docs/diagrams/diagrammaComponenti.png)

Il codice è organizzato per modulo funzionale (`auth`, `detection`, `admin`) e, dentro ogni modulo, per livello: routes, controller, service, repository, model. Un modulo usa solo i servizi pubblici di un altro modulo: per esempio `admin` usa `MonitoringService` e `UserService`, mai i loro repository. Tutte le dipendenze sono create in `container.ts` e passate nei costruttori.

Dettagli su livelli, pattern e gestione degli errori: [docs/architecture.md](docs/architecture.md).

## 7. Detection and Decision Workflow

L'elaborazione di un campione ha quattro fasi distinte:

1. **Classificazione** (`RuleBasedClassifier`): il campione da solo, senza storia.
2. **Decisione** (`DecisionPolicy`): la classificazione più gli episodi recenti dello stesso indirizzo.
3. **Stato del blocco** (`IpStateStore` più lo storico su SQLite): per la durata del blocco le richieste per quell'indirizzo ricevono la decisione registrata, senza nuova analisi.
4. **Applicazione**: compito di un componente esterno, non incluso.

| Ordine | Condizione sul campione (default) | Classificazione | Decisione |
|---|---|---|---|
| 1 | SYN ≥ 200 **e** SYN/pacchetti ≥ 0,8 | `DoS` (compatibile con SYN flood) | `TEMP_BLOCK` per 5 min |
| 2 | pacchetti ≥ 10.000 | `DoS` (volumetrico) | `TEMP_BLOCK` per 5 min |
| 3 | SYN ≥ 20 | `BRUTE_FORCE` (molti tentativi di connessione) | `ALERT`; `TEMP_BLOCK` al 5° episodio dello stesso indirizzo in 10 min |
| 4 | altrimenti | `BENIGN` (nessuna regola soddisfatta) | `ALLOW` |

`BENIGN` indica solo che il campione non corrisponde a nessuna delle regole implementate: non garantisce che il traffico sia innocuo. I pacchetti SYN approssimano i tentativi di connessione ma non li contano esattamente, perché includono anche le ritrasmissioni.

Tutte le soglie si configurano con variabili d'ambiente. Regole, casi limite ed esempio completo: [docs/detection-rules.md](docs/detection-rules.md).

## 8. Getting Started

**Requisiti:** Docker con Docker Compose e Node.js 22. Node serve sul proprio computer per generare le chiavi ed eseguire il simulatore. Postman è facoltativo.

```bash
git clone https://github.com/Ceciliaaa3110/synsentinel-attack-detection.git
cd synsentinel-attack-detection/backend
npm install                      # dipendenze per chiavi, simulatore e test
npm run keys                     # crea keys/private.pem e keys/public.pem (esclusi dal repository)
cp .env.example .env             # valori di prova; cambiare le password fuori dall'ambiente locale
docker compose up --build        # avvia il backend su http://localhost:3000
```

In un secondo terminale, sempre dalla cartella `backend`:

```bash
docker compose exec backend npm run seed   # crea l'amministratore e l'account SENSOR del .env
npm run simulate                           # invia i campioni di data/sample-traffic.json
```

Il simulatore usa campioni sintetici inclusi nel repository e mostra, in ordine: traffico ordinario, blocco per DoS, risposta durante il blocco, quattro avvisi e il blocco al quinto episodio. Variabili d'ambiente e creazione di altri amministratori: [docs/configuration.md](docs/configuration.md) e [docs/security.md](docs/security.md).

## 9. API Overview

| Metodo | Rotta | Ruolo | Descrizione |
|---|---|---|---|
| `POST` | `/api/auth/login` | – | Verifica le credenziali e restituisce un JWT RS256 |
| `POST` | `/api/detection` | SENSOR, ADMIN | Analizza un campione e restituisce classificazione e decisione |
| `GET` | `/api/admin/statistics` | ADMIN | Stato in memoria di ogni indirizzo |
| `GET` | `/api/admin/analysis` | ADMIN | Storico delle analisi, con il sensore che le ha inviate |
| `GET` | `/api/admin/blocked` | ADMIN | Storico dei blocchi |
| `DELETE` | `/api/admin/cache` | ADMIN | Svuota lo stato in memoria di tutti gli indirizzi |
| `POST` | `/api/admin/users` | ADMIN | Crea un account SENSOR |
| `GET` | `/api/admin/users` | ADMIN | Elenca gli account, senza password |

```bash
curl -X POST http://localhost:3000/api/detection \
  -H "Content-Type: application/json" -H "Authorization: Bearer <token>" \
  -d '{"sourceIp":"198.51.100.4","packets":5000,"bytes":300000,"synPacketsCount":4900}'
# {"cached":false,"classification":"DoS","decision":"TEMP_BLOCK","blockedUntil":"..."}
```

Richieste, risposte, errori e diagrammi di sequenza di ogni rotta: [docs/api-reference.md](docs/api-reference.md).

## 10. Testing

```bash
cd backend && npm test
```

Le 12 suite (58 test) sono unit test con dipendenze finte e orologio controllato, senza database. Coprono classificatore, politica decisionale, finestra temporale, servizio di detection, autenticazione RS256, requisiti delle credenziali, middleware e gestione degli errori. Il percorso completo rotta → database si verifica con la collection Postman (`SynSentinel.postman_collection.json`, 21 richieste con test sul codice di stato). Elenco dei casi: [docs/testing.md](docs/testing.md).

## 11. Project Structure

```
backend/
├── data/sample-traffic.json   campioni sintetici del simulatore
├── src/
│   ├── config/                variabili d'ambiente, connessione SQLite
│   ├── shared/                AppError e middleware (auth, role, validation, notFound, error)
│   ├── modules/
│   │   ├── auth/              utenti, ruoli, credenziali, login
│   │   ├── detection/         classifier, policy, store, servizi, modelli e repository
│   │   └── admin/             rotte e controller riservati ad ADMIN
│   ├── scripts/               generateKeys (npm run keys), createAdmin (npm run create-admin)
│   ├── seed/                  creazione degli account iniziali
│   ├── client/                simulatore di un sensore
│   ├── tests/                 unit test Jest
│   ├── container.ts           composition root
│   ├── app.ts                 applicazione Express
│   └── server.ts              avvio
├── Dockerfile, docker-compose.yml, .env.example
docs/                          approfondimenti e diagrammi
SynSentinel.postman_*.json     collection ed environment Postman
```

## 12. Future Improvements

- Durata dell'intervallo (o timestamp) nel campione, per rendere confrontabili le soglie.
- Sblocco del singolo indirizzo al posto dello svuotamento globale.
- Persistenza della scadenza dei blocchi e ricaricamento dello stato all'avvio.
- Limite ai tentativi di login e revoca dei token.
- Rimozione degli stati inattivi da `IpStateStore`, che oggi cresce senza limite.
- Test di integrazione delle rotte con un database in memoria.
- Immagine Docker di produzione (build compilata, utente non root, volume per il database).

## Author

Cecilia Lisci. Progetto nato per l'insegnamento di Programmazione Avanzata (Laurea Magistrale in Ingegneria Informatica e dell'Automazione, Università Politecnica delle Marche, A.A. 2025/2026) e poi esteso.

## License

[MIT](LICENSE)
