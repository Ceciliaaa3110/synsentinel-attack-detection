# Riferimento API

[← README](../README.md)

Base URL di default: `http://localhost:3000`. Corpi di richiesta e risposta in JSON.

## Convenzioni

**Autenticazione.** Le rotte protette richiedono l'header:

```
Authorization: Bearer <JWT>
```

**Errori.** Ogni errore ha la forma `{"error": "<messaggio>"}`, con `details` (array di stringhe) quando serve elencare più problemi.

| Codice | Quando |
|---|---|
| 400 | campi mancanti o non validi |
| 401 | token mancante, malformato, scaduto o non verificabile; credenziali errate |
| 403 | ruolo non ammesso (`Permessi insufficienti`) |
| 404 | rotta inesistente |
| 409 | username già in uso |
| 500 | errore imprevisto (`Errore interno del server`) |

Sulle rotte `/api/admin/*` autenticazione e ruolo ADMIN sono verificati una sola volta per tutto il router.

## POST /api/auth/login

Pubblica. Verifica le credenziali e restituisce un JWT firmato RS256 con `id`, `username` e `role`, valido per `JWT_EXPIRES_IN` (default 1 h).

```jsonc
// richiesta
{"username": "sensore01", "password": "sensore2026"}
// 200
{"token": "eyJhbGciOiJSUzI1NiIs..."}
```

| Errore | Causa |
|---|---|
| 400 `Username e password sono obbligatori` | campo mancante o non stringa |
| 401 `Credenziali non valide` | utente inesistente o password errata (stesso messaggio nei due casi) |

![Sequenza login](diagrams/sequenzaLogin.png)

## POST /api/detection

Ruoli: SENSOR, ADMIN. Analizza un campione (definizione dei campi in [detection-rules.md](detection-rules.md)). L'analisi viene salvata con lo username dell'account che l'ha inviata (`reportedBy`).

```jsonc
// richiesta
{"sourceIp": "45.155.205.9", "packets": 400, "bytes": 48000, "synPacketsCount": 40}
// 200, indirizzo non bloccato
{"cached": false, "classification": "BRUTE_FORCE", "decision": "ALERT"}
// 200, indirizzo con blocco attivo (nessuna nuova analisi)
{"cached": true, "classification": "DoS", "decision": "TEMP_BLOCK", "blockedUntil": "2026-11-27T09:05:00.000Z"}
```

| Errore | Causa |
|---|---|
| 400 `Campi mancanti` | manca uno dei quattro campi |
| 400 `Valori non validi` + `details` | IP non valido, valori negativi, non interi o stringhe, SYN superiori ai pacchetti |
| 401 / 403 | token o ruolo |

![Sequenza detection](diagrams/sequenzaDetection.png)

## GET /api/admin/statistics

Ruolo: ADMIN. Stato in memoria di ogni indirizzo visto dall'ultimo avvio o dall'ultimo svuotamento.

```jsonc
[
  {"sourceIp": "93.40.12.7", "requestCount": 1, "recentBruteForceEpisodes": 0, "blocked": false},
  {"sourceIp": "185.220.101.4", "requestCount": 1, "recentBruteForceEpisodes": 0, "blocked": true,
   "blockedUntil": "2026-11-27T09:05:00.000Z", "blockReason": "DoS"}
]
```

`requestCount` non conta i campioni ricevuti durante un blocco.

![Sequenza statistics](diagrams/sequenzaAdminStatistics.png)

## GET /api/admin/analysis

Ruolo: ADMIN. Storico delle analisi dal database, dalla più recente: campi del campione, `classification`, `decision`, `reportedBy`, `createdAt`.

![Sequenza analysis](diagrams/sequenzaAdminAnalysis.png)

## GET /api/admin/blocked

Ruolo: ADMIN. Storico dei blocchi dal database, dal più recente: `sourceIp`, `reason`, `createdAt`. Contiene anche i blocchi scaduti o cancellati dalla memoria; la scadenza non è registrata. Segue lo stesso flusso di `/api/admin/analysis`.

## DELETE /api/admin/cache

Ruolo: ADMIN. Svuota lo stato in memoria di **tutti** gli indirizzi: blocchi attivi, contatori ed episodi. Lo storico nel database non cambia. Non esiste uno sblocco per singolo indirizzo.

```jsonc
// 200
{"message": "Cache svuotata"}
```

![Sequenza cache](diagrams/sequenzaAdminCache.png)

## POST /api/admin/users

Ruolo: ADMIN. Crea un account con ruolo SENSOR; il ruolo non viene letto dalla richiesta, quindi via API non si creano amministratori. Requisiti delle credenziali in [security.md](security.md).

```jsonc
// richiesta
{"username": "sensore_01", "password": "Sensore2026"}
// 201
{"id": 3, "username": "sensore_01", "role": "SENSOR"}
```

| Errore | Causa |
|---|---|
| 400 `Credenziali non conformi ai requisiti` + `details` | tutti i requisiti non rispettati, elencati insieme |
| 409 | username già in uso |

![Sequenza users](diagrams/sequenzaAdminUsers.png)

## GET /api/admin/users

Ruolo: ADMIN. Elenco degli account con `id`, `username`, `role`, `createdAt`; il campo password è escluso già nella query.

## Postman

`SynSentinel.postman_collection.json` contiene 21 richieste in 5 cartelle, ognuna con un test sul codice di stato atteso. `SynSentinel.postman_environment.json` definisce `baseURL`, `token` (amministratore) e `sensorToken` (sensore); le richieste di login salvano i token con uno script post-response:

```js
pm.environment.set("token", pm.response.json().token);
```

| Cartella | Contenuto |
|---|---|
| Authentication | login amministratore e sensore, password errata (`401`), password mancante (`400`) |
| Admin - Utenti | creazione (`201`), password non conforme (`400`), username duplicato (`409`), elenco |
| Detection (token SENSOR) | traffico ordinario (`ALLOW`), SYN flood (`TEMP_BLOCK`), molte connessioni (`BRUTE_FORCE`), campo mancante e valori non validi (`400`) |
| Admin - Monitoraggio | statistiche, storico analisi, storico blocchi, svuotamento |
| Security Tests | rotte senza token (`401`), rotte admin con token SENSOR (`403`) |

Le richieste di login vanno eseguite per prime. Con il Collection Runner l'intera collection si esegue in sequenza.
