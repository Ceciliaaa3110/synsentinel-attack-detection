# Regole di classificazione e decisione

[← README](../README.md)

## Il campione

Ogni richiesta a `POST /api/detection` contiene un campione:

| Campo | Tipo | Significato | Usato dalle regole |
|---|---|---|---|
| `sourceIp` | IPv4 o IPv6 | indirizzo sorgente osservato dal sensore | sì, come chiave dello stato |
| `packets` | intero ≥ 0 | pacchetti totali nell'intervallo | sì |
| `bytes` | intero ≥ 0 | byte totali nell'intervallo | no, solo salvato nello storico |
| `synPacketsCount` | intero ≥ 0, ≤ `packets` | pacchetti TCP con flag SYN | sì |

**Pacchetti SYN e connessioni.** Ogni tentativo di apertura di una connessione TCP inizia con un SYN, ma il numero di SYN non coincide con il numero di nuove connessioni: un client che non riceve risposta ritrasmette lo stesso SYN, e se il sensore osserva entrambe le direzioni conta anche i SYN-ACK del server. `synPacketsCount` è quindi un'approssimazione dei tentativi di connessione.

`validationMiddleware` rifiuta con `400` i campi mancanti, gli IP non validi, i valori negativi o non interi, i numeri passati come stringhe e un numero di SYN superiore ai pacchetti.

**Due misure di tempo diverse**

- **Intervallo del campione.** È il periodo che il sensore riassume. Non è un campo del campione: il backend non lo conosce e non lo verifica. Le soglie su `packets` e `synPacketsCount` hanno senso solo se tutti i campioni coprono lo stesso intervallo, fissato dal sensore.
- **Finestra della politica.** È il periodo (default 10 minuti) in cui si contano gli episodi `BRUTE_FORCE` dello stesso indirizzo. È misurata con l'orologio del server, all'arrivo di ogni campione.

## Classificazione

`RuleBasedClassifier` valuta un campione alla volta, senza storia, e applica le regole in quest'ordine: vale la prima soddisfatta.

| Ordine | Condizione (valori di default) | Classificazione | Cosa indica | Cosa non può stabilire |
|---|---|---|---|---|
| 1 | `synPacketsCount ≥ 200` **e** `synPacketsCount / packets ≥ 0,8` | `DoS` | traffico compatibile con un SYN flood: molti SYN, quasi nessun altro pacchetto | se le connessioni siano rimaste incomplete; se l'indirizzo sia falsificato |
| 2 | `packets ≥ 10000` | `DoS` | volume oltre la soglia nell'intervallo del campione | il tasso effettivo, perché la durata dell'intervallo non è nota |
| 3 | `synPacketsCount ≥ 20` | `BRUTE_FORCE` | molti SYN dallo stesso indirizzo, cioè molti tentativi di connessione o ritrasmissioni | quante connessioni siano state davvero aperte; servizio di destinazione, durata delle connessioni, tentativi di login e loro esito |
| 4 | nessuna delle precedenti | `BENIGN` | il campione non soddisfa nessuna regola | che il traffico sia innocuo: un attacco che non supera le soglie, o che non usa SYN, resta `BENIGN` |

Il nome `BRUTE_FORCE` indica l'ipotesi che la regola vuole intercettare, non un fatto accertato. Lo stesso comportamento può derivare da una scansione delle porte, da un crawler o da più client dietro lo stesso indirizzo (NAT).

**Casi limite**

- Un campione con molti SYN ma un rapporto inferiore a 0,8 non soddisfa la regola 1 e, se ha almeno 20 SYN e meno di 10.000 pacchetti, ricade nella regola 3. Esempio: 5.000 pacchetti con 1.000 SYN → `BRUTE_FORCE`.
- Un campione con almeno 10.000 pacchetti è `DoS` anche se contiene pochi SYN (regola 2).
- Le soglie sono didattiche: scelte per rendere riconoscibili gli scenari d'esempio, non calibrate su traffico reale.

## Decisione

`DecisionPolicy` associa la decisione alla classificazione, tenendo conto degli episodi recenti dello stesso indirizzo.

| Classificazione | Decisione |
|---|---|
| `BENIGN` | `ALLOW` |
| `DoS` | `TEMP_BLOCK` immediato |
| `BRUTE_FORCE` | `ALERT`; `TEMP_BLOCK` quando gli episodi dell'indirizzo nella finestra arrivano a 5 (episodio corrente compreso) |

Quando la decisione è `TEMP_BLOCK`:

1. `IpStateStore` registra il blocco con motivo e scadenza (default 5 minuti) e azzera gli episodi dell'indirizzo;
2. `BlockedIpRepository` aggiunge una riga allo storico (indirizzo e motivo);
3. la risposta contiene `blockedUntil`.

Fino alla scadenza, ogni campione per quell'indirizzo riceve subito `cached: true`, il motivo e la scadenza del blocco, senza classificazione né nuovo record. Dopo la scadenza l'indirizzo torna a essere analizzato.

**Cosa il backend non fa.** Non intercetta, non filtra e non blocca traffico. Restituisce la decisione al sensore e la registra; applicarla in rete spetta a un componente esterno. Il blocco attivo esiste solo in memoria: un riavvio o `DELETE /api/admin/cache` lo cancellano, quest'ultimo per tutti gli indirizzi.

## Configurazione delle soglie

| Variabile | Default | Regola |
|---|---|---|
| `DOS_SYN_MIN` | 200 | 1 |
| `DOS_SYN_RATIO` | 0.8 | 1 |
| `DOS_PACKETS_MIN` | 10000 | 2 |
| `BRUTE_FORCE_CONNECTIONS_MIN` | 20 | 3 |
| `BRUTE_FORCE_WINDOW_MINUTES` | 10 | finestra della politica |
| `BRUTE_FORCE_BLOCK_AFTER` | 5 | episodi per il blocco |
| `BLOCK_MINUTES` | 5 | durata del blocco |

Ogni valore deve essere un numero positivo, altrimenti il server non si avvia.

## Esempio completo

È la sequenza inviata da `npm run simulate` (`backend/data/sample-traffic.json`), con le soglie di default. I campioni sono sintetici.

| # | Indirizzo | packets | synPacketsCount | Risposta |
|---|---|---|---|---|
| 1 | 192.0.2.10 | 60 | 6 | `BENIGN` / `ALLOW` |
| 2 | 192.0.2.11 | 3.000 | 3 | `BENIGN` / `ALLOW` |
| 3 | 198.51.100.4 | 5.000 | 4.900 | `DoS` / `TEMP_BLOCK`, con `blockedUntil` |
| 4 | 198.51.100.4 | 5.200 | 5.100 | `cached: true`, `DoS` / `TEMP_BLOCK` (non rianalizzato) |
| 5 | 203.0.113.50 | 12.000 | 40 | `DoS` / `TEMP_BLOCK` (regola 2) |
| 6-9 | 198.51.100.9 | ~400 | ~40 | `BRUTE_FORCE` / `ALERT` (episodi 1-4) |
| 10 | 198.51.100.9 | 400 | 40 | `BRUTE_FORCE` / `TEMP_BLOCK` (5° episodio) |

Risposta al campione 3:

```json
{"cached":false,"classification":"DoS","decision":"TEMP_BLOCK","blockedUntil":"2026-11-27T09:05:00.000Z"}
```

Subito dopo, `GET /api/admin/statistics` riporta per `198.51.100.4` `requestCount: 1`: il campione 4, servito dal blocco, non viene contato.
