# Autenticazione e autorizzazione

[← README](../README.md)

## JWT con due chiavi (RS256)

I token sono firmati con RS256, un algoritmo asimmetrico che usa una coppia di chiavi RSA a 2048 bit.

| Chiave | File di default | Chi la usa | Per cosa |
|---|---|---|---|
| privata | `keys/private.pem` | `AuthService` | firmare il token al login |
| pubblica | `keys/public.pem` | `authMiddleware` | verificare i token; non permette di crearne |

- `authMiddleware` passa a `jwt.verify` l'opzione `algorithms: ["RS256"]`: un token firmato con un altro algoritmo (per esempio HS256 o `none`) o con un'altra chiave viene rifiutato con `401`.
- `npm run keys` genera le chiavi e non sovrascrive chiavi esistenti, salvo con `npm run keys -- --force`.
- `keys/` è esclusa da Git e dall'immagine Docker (`.dockerignore`) e viene montata nel container in sola lettura.
- Il token contiene `id`, `username` e `role` e scade dopo `JWT_EXPIRES_IN` (default `1h`).

**Limiti**

- Un token valido resta tale fino alla scadenza: non esiste logout né revoca del singolo token.
- Il ruolo è letto dal token: un cambiamento dell'account si riflette solo sui token emessi dopo.
- Non esiste un cambio password.
- L'unico modo per invalidare i token già emessi è rigenerare le chiavi con `--force`, che li invalida tutti.
- Il token non contiene i claim `iss` e `aud`.
- `POST /api/auth/login` non limita il numero di tentativi.

## Credenziali

Requisiti verificati da `credentialsPolicy.ts`, sia in `POST /api/admin/users` sia negli script:

| Campo | Requisiti |
|---|---|
| username | da 3 a 30 caratteri; solo lettere, numeri, punto, trattino e underscore |
| password | da 8 a 72 caratteri (72 è il limite di bcrypt); almeno una lettera e un numero; nessuno spazio |

Se qualcosa non va, la risposta `400` elenca tutti i problemi in `details`. Le password sono salvate solo come hash bcrypt e non compaiono mai nelle risposte. Il login risponde `Credenziali non valide` sia per utente inesistente sia per password errata, così non rivela quali username esistono.

## Ruoli

| Ruolo | Chi è | Rotte |
|---|---|---|
| `SENSOR` | account di servizio di un programma che invia campioni: un sensore di rete o il simulatore | `POST /api/detection` |
| `ADMIN` | la persona che amministra SynSentinel | tutte, comprese `/api/admin/*` |

Gli account di SynSentinel non sono gli utenti del sito protetto: SynSentinel non conosce i visitatori, vede solo indirizzi IP e conteggi di pacchetti. Ogni sensore dovrebbe avere il proprio account, così il campo `reportedBy` di ogni analisi indica quale sensore l'ha inviata. Non esiste una rotta per disattivare un account.

## Creazione degli amministratori

Gli amministratori non si creano via API, ma solo con script eseguiti sul server, come per il `createsuperuser` di Django.

- **Primo amministratore**: `npm run seed`, con `ADMIN_USERNAME` e `ADMIN_PASSWORD` del `.env` (default `admin` / `admin123`, da cambiare fuori dalle prove locali). Lo stesso comando crea l'account SENSOR indicato da `SENSOR_USERNAME` e `SENSOR_PASSWORD`, se presenti.
- **Amministratori successivi**: `npm run create-admin -- <username>`. La password si legge solo dalla variabile `NEW_ADMIN_PASSWORD` e lo script rifiuta una password scritta nel comando, dove resterebbe visibile nella cronologia e nell'elenco dei processi.

```bash
read -s NEW_ADMIN_PASSWORD && export NEW_ADMIN_PASSWORD
docker compose exec -e NEW_ADMIN_PASSWORD backend npm run create-admin -- tecnico2
```

Entrambi gli script usano `AdminAccountService`, che applica gli stessi requisiti e rifiuta gli username già in uso; il servizio non è collegato a nessuna rotta.

Cosa ottiene questa scelta: chi possiede un token ADMIN non può creare altri amministratori. Fino alla scadenza del token può però usare tutte le rotte ADMIN, compresa la creazione di account SENSOR, che restano dopo la scadenza.
