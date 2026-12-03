# Configurazione

[← README](../README.md)

Le variabili d'ambiente sono lette e validate in `backend/src/config/env.ts`, all'avvio. `backend/.env.example` le elenca tutte con valori di prova: copiarlo in `.env`, che è escluso da Git e dall'immagine Docker.

Le variabili non obbligatorie si possono omettere: in quel caso si usa il valore di default.

| Variabile | Obbligatoria | Default | Uso |
|---|---|---|---|
| `JWT_PRIVATE_KEY_PATH` | no | `keys/private.pem` | percorso della chiave privata RSA che firma i token |
| `JWT_PUBLIC_KEY_PATH` | no | `keys/public.pem` | percorso della chiave pubblica RSA che verifica i token |
| `JWT_EXPIRES_IN` | no | `1h` | durata dei token |
| `PORT` | no | `3000` | porta del server |
| `DB_STORAGE` | no | `database.sqlite` | percorso del file SQLite |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | no, ma da cambiare fuori dalle prove locali | `admin`, `admin123` | amministratore creato da `npm run seed` |
| `SENSOR_USERNAME`, `SENSOR_PASSWORD` | sì, per il simulatore | nessuno | account SENSOR creato da `npm run seed` e usato da `npm run simulate`; se mancano, il seed non crea il sensore e il simulatore si ferma con un errore |
| `SIMULATOR_BASE_URL` | no | `http://localhost:3000` | server a cui il simulatore invia i campioni |
| `SIMULATOR_SAMPLES` | no | `backend/data/sample-traffic.json` | file JSON dei campioni del simulatore (array `samples`) |
| `NEW_ADMIN_PASSWORD` | sì, per `npm run create-admin` | nessuno | password del nuovo amministratore; va impostata nel terminale, non nel `.env` ([security.md](security.md#creazione-degli-amministratori)) |
| `DOS_SYN_MIN` | no | `200` | SYN minimi per la regola 1 |
| `DOS_SYN_RATIO` | no | `0.8` | rapporto minimo SYN/pacchetti per la regola 1 |
| `DOS_PACKETS_MIN` | no | `10000` | pacchetti minimi per la regola 2 |
| `BRUTE_FORCE_CONNECTIONS_MIN` | no | `20` | SYN minimi per la regola 3 |
| `BRUTE_FORCE_WINDOW_MINUTES` | no | `10` | finestra in cui si contano gli episodi |
| `BRUTE_FORCE_BLOCK_AFTER` | no | `5` | episodi nella finestra che trasformano l'avviso in blocco |
| `BLOCK_MINUTES` | no | `5` | durata del blocco temporaneo |

Le regole 1-3 sono descritte in [detection-rules.md](detection-rules.md). Le variabili numeriche devono essere numeri positivi, altrimenti il server non si avvia.

**Chiavi.** Le variabili delle chiavi indicano solo dove si trovano i file. I file devono comunque esistere, altrimenti il server non si avvia: si creano con `npm run keys`.

**Database.** `sequelize.sync()` crea le tabelle mancanti ma non modifica quelle esistenti. Dopo un cambio di schema, o aggiornando da una versione in cui il ruolo dei sensori si chiamava `USER`, il file del database va cancellato e ricreato con `npm run seed`. Con Docker Compose il file sta dentro il container e viene perso quando il container viene ricreato.

## Comandi

Da eseguire nella cartella `backend`.

| Comando | File | Effetto |
|---|---|---|
| `npm run keys` | `src/scripts/generateKeys.ts` | crea la coppia di chiavi RSA; con `-- --force` le rigenera e invalida tutti i token già emessi |
| `npm run seed` | `src/seed/seedUsers.ts` | crea, se mancano, l'amministratore e l'account SENSOR del `.env` |
| `npm run create-admin -- <username>` | `src/scripts/createAdmin.ts` | crea un altro amministratore, con password da `NEW_ADMIN_PASSWORD` |
| `npm run simulate` | `src/client/trafficSimulator.ts` | si autentica come account SENSOR e invia i campioni del file JSON |
| `npm run dev` | `src/server.ts` | avvia il server in modalità sviluppo (usato anche dal container) |
| `npm test` | `src/tests/` | esegue i test Jest |
