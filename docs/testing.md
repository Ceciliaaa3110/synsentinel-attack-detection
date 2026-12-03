# Test

[← README](../README.md)

```bash
cd backend
npm test
```

Ultima esecuzione: 12 suite, 58 test superati.

![Esecuzione Jest](images/test-jest.png)

## Cosa coprono

Sono tutti **unit test**. Le dipendenze esterne sono sostituite da versioni finte, definite in `tests/fakes.ts`, e non usano database né rete. Le chiavi RSA vengono generate al volo per ogni esecuzione. I campioni di riferimento sono in `tests/scenario.ts`; il simulatore usa gli stessi valori.

| Suite | Verifica |
|---|---|
| `RuleBasedClassifier` | traffico ordinario e download voluminoso `BENIGN`; campione compatibile con SYN flood e campione oltre la soglia di pacchetti `DoS`; molti SYN dallo stesso indirizzo `BRUTE_FORCE`; molti SYN con rapporto basso non classificati come SYN flood |
| `DecisionPolicy` | `BENIGN` → `ALLOW`; `DoS` → `TEMP_BLOCK`; `BRUTE_FORCE` → `ALERT` sotto la soglia di episodi e `TEMP_BLOCK` alla soglia |
| `IpStateStore` | episodi contati solo dentro la finestra; blocco attivo fino alla scadenza, con il suo motivo |
| `DetectionService` | traffico ordinario consentito; blocco per DoS servito dalla memoria durante il blocco e nuova analisi dopo la scadenza; quattro avvisi e blocco al quinto episodio; episodi distanti nel tempo che restano avvisi (orologio controllato dal test) |
| `AuthService` | token RS256 con `id`, `username`, `role`; token non verificabile con un'altra chiave pubblica; `401` con lo stesso messaggio per password errata e utente inesistente; `400` per campi mancanti |
| `authMiddleware` | token valido accettato e salvato in `req.user`; token mancante, firmato con un'altra chiave o con HS256 rifiutati con `401` |
| `credentialsPolicy` | username e password validi accettati; password corte, senza numeri, senza lettere, con spazi o assenti rifiutate; tutti i problemi segnalati insieme; username non validi rifiutati |
| `UserService` | account creato con ruolo SENSOR, salvato solo come hash, restituito senza password; `400` con i requisiti mancanti; `409` per username duplicato |
| `AdminAccountService` | amministratore creato con ruolo ADMIN e solo hash; stessi requisiti sulle password; `409` per username duplicato; controllo di esistenza |
| `validationMiddleware` | `next()` con tutti i campi; `400 Campi mancanti`; `400 Valori non validi` per IP non validi, valori negativi o non interi, numeri come stringhe, SYN superiori ai pacchetti |
| `roleMiddleware` | ruolo ammesso: `next()`; ruolo non ammesso: `403` |
| `errorMiddleware` | `AppError` tradotto nel suo codice, con eventuali `details`; errore imprevisto: `500` con messaggio generico |

## Cosa non coprono

- Rotte Express, controller e repository insieme a un database reale: non ci sono test di integrazione. Questo percorso si verifica con la collection Postman ([api-reference.md](api-reference.md#postman)).
- Script (`generateKeys`, `createAdmin`, `seedUsers`) e simulatore.
- Comportamento con traffico reale: le soglie non sono state valutate su dataset etichettati, quindi non esistono misure di accuratezza.
