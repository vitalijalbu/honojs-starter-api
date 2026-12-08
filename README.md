# Hono REST Starter

Starter REST API con Hono 5, TypeScript, Drizzle ORM e MySQL (`mysql2`). Struttura ispirata a Laravel, con controller, model, richieste validate, migrazioni e seed. Compatibile anche con il MariaDB locale verificato durante il setup.

## Avvio rapido

Prerequisiti: Node.js 22+, pnpm e MySQL 8+ / MariaDB in esecuzione.

```sh
pnpm install
cp .env.example .env # solo se .env non esiste già
```

Configura `.env`: `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`. I valori di esempio puntano a `127.0.0.1:3306`, database `hono_starter`, utente `root` senza password. La password è una stringa separata, quindi non richiede URL encoding. Non committare `.env`.

```sh
pnpm db:create       # crea solo il database configurato, se non esiste
pnpm db:migrate      # applica le migrazioni ancora non eseguite
pnpm db:seed         # dati demo; rieseguibile senza duplicarli
pnpm dev            # avvio manuale con watch
```

API: `http://localhost:3000/api/v1`. Il server ascolta su `127.0.0.1:3000`; `HOST` e `PORT` sono configurabili. Per un container imposta `HOST=0.0.0.0`. Se il database esiste già, puoi saltare `db:create`.

Il seed inserisce `demo@example.com` e l'articolo `hello-hono`. È disabilitato con `NODE_ENV=production` e conserva i record esistenti.

## Organizzazione e corrispondenza con Laravel

| Laravel | Questo starter | Responsabilità |
| --- | --- | --- |
| `routes/api.php` | `src/routes/api.ts` | Endpoint versionati `/api/v1` |
| Controller | `src/controllers/*-controller.ts` | Azioni `index`, `show`, `store`, `update`, `destroy` |
| Form Request | `src/requests/*.ts` | Schemi Zod, tipi input, validazione prima delle query |
| Model Eloquent | `src/models/user.ts`, `post.ts` | `paginate`, `findOrFail`, `create`, `update`, `delete` |
| Schema e relazioni | `src/database/schema.ts` | Tabelle, indici, vincoli e relazione User → Post |
| Migrations | `src/database/migrations/` | SQL versionato e snapshot Drizzle |
| Seeder | `scripts/db-seed.ts` | Dati demo in transazione |
| Config | `src/config/` | `.env` validato e connessione database |
| Exception handler | `src/middleware/error-handler.ts` | Errori JSON uniformi |

I model sono classi TypeScript che usano query Drizzle tipizzate: non replicano l'intero Active Record di Eloquent. Gli handler `defineHandler()` di Hono mantengono i tipi anche separando controller e routes. Non serve un container DI per questo starter.

`src/app.ts` esporta l'app senza aprire un server; `src/index.ts` gestisce il server Node e la chiusura del pool su SIGINT/SIGTERM. Per test e CLI si importa sempre `src/app.ts`.

## Endpoint

| Metodo | URL | Risultato |
| --- | --- | --- |
| GET | `/` | Informazioni API |
| GET | `/health` | Liveness, senza accesso al database |
| GET | `/health/ready` | Verifica connessione database; 503 se non disponibile |
| GET | `/api/v1/users` | Utenti paginati |
| POST | `/api/v1/users` | Crea utente, 201 + header Location |
| GET | `/api/v1/users/:id` | Dettaglio utente |
| PATCH | `/api/v1/users/:id` | Aggiornamento parziale |
| DELETE | `/api/v1/users/:id` | Elimina utente, 204 |
| GET | `/api/v1/posts` | Articoli paginati con autore |
| POST | `/api/v1/posts` | Crea articolo, 201 + header Location |
| GET | `/api/v1/posts/:id` | Dettaglio articolo con autore |
| PATCH | `/api/v1/posts/:id` | Aggiornamento parziale |
| DELETE | `/api/v1/posts/:id` | Elimina articolo, 204 |

Paginazione: `?page=1&per_page=15` (massimo 100). Ordinamento per ID decrescente. Gli articoli supportano anche `?user_id=1&status=published`. Gli attributi JSON sono camelCase; i parametri di paginazione e i metadati seguono lo stile Laravel.

```json
{
  "data": [],
  "meta": { "current_page": 1, "per_page": 15, "total": 0, "last_page": 1 }
}
```

Le risposte di dettaglio e scrittura usano `{ "data": { ... } }`. Gli articoli includono `author`. Gli aggiornamenti accettano solo i campi dichiarati: campi sconosciuti e PATCH vuote restituiscono 422. `status` è `draft` di default e non viene reimpostato dalle PATCH che lo omettono. Email normalizzate in minuscolo; date JSON in ISO 8601 UTC.

Queste sono **risorse dimostrative pubbliche, senza autenticazione o autorizzazione**: `User` rappresenta un autore, non un account con password. Anche gli articoli draft sono visibili. Prima di esporre dati reali, aggiungi il sistema di autenticazione e le policy di accesso del tuo progetto. CORS non sostituisce l'autorizzazione.

## Esempi

```sh
curl -X POST http://localhost:3000/api/v1/users \
  -H 'Content-Type: application/json' \
  -d '{"name":"Mario Rossi","email":"mario@example.com"}'

# Usa l'ID dell'utente appena creato al posto di 1.
curl -X POST http://localhost:3000/api/v1/posts \
  -H 'Content-Type: application/json' \
  -d '{"userId":1,"title":"Primo articolo","slug":"primo-articolo","body":"Ciao Hono!"}'

curl 'http://localhost:3000/api/v1/posts?page=1&per_page=10&status=draft'

curl -X PATCH http://localhost:3000/api/v1/posts/1 \
  -H 'Content-Type: application/json' \
  -d '{"status":"published"}'
```

Gli errori usano `{ "error": { "code", "message", "fields"? }, "requestId" }`:

- 400: JSON malformato.
- 404: risorsa o route inesistente.
- 409: email/slug duplicato, oppure utente con articoli ancora associati.
- 413: body oltre 1 MiB.
- 422: validazione fallita o autore inesistente.
- 503: database non disponibile.
- 500: errore inatteso, senza SQL o credenziali nella risposta.

Ogni risposta include `X-Request-Id`. CORS accetta gli origin di `CORS_ORIGINS`, separati da virgola. Sono inclusi security headers e logging HTTP. Le cancellazioni sono definitive; il vincolo `RESTRICT` richiede di eliminare o riassegnare gli articoli prima di cancellare l'autore.

## Migrazioni e nuovi model

1. Aggiungi o modifica le tabelle in `src/database/schema.ts`.
2. Esegui `pnpm db:generate --name=nome_modifica` e controlla l'SQL generato.
3. Esegui `pnpm db:migrate` e committa SQL, snapshot e journal insieme.
4. Aggiungi schema Zod, model, controller e route seguendo `User`/`Post`.
5. Aggiungi il caso al test di integrazione.

Drizzle tiene traccia delle migrazioni applicate. Non modificare migrazioni già applicate; crea una nuova migrazione correttiva. Non sono inclusi reset distruttivi o rollback automatici. `pnpm db:studio` apre l'interfaccia locale per esplorare il database.

## Verifica senza dev server

```sh
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:smoke
pnpm build
pnpm routes

pnpm exec hono request /api/v1/posts src/app.ts --external mysql2 --external dotenv
```

`pnpm test` verifica validazione, errori, CORS e liveness senza query al database. `pnpm test:integration` usa le credenziali locali per **creare un database temporaneo con nome casuale**, applica le migrazioni, verifica CRUD/relazioni/vincoli e rimuove solo quel database nel teardown. Richiede privilegi CREATE/DROP DATABASE. Non svuota il database dell'applicazione.

`pnpm test:smoke` usa Hono CLI sul database configurato: richiede migrazioni applicate, esegue letture e richieste non valide senza creare record. I flag `--external mysql2 --external dotenv` evitano che il bundler della CLI incorpori dipendenze Node con require dinamici. Non serve avviare `pnpm dev` per verificare il lavoro.

## Build e avvio compilato

```sh
pnpm build
pnpm start
```

La build compila `src/` in `dist/`. Gli script database girano dal sorgente con `tsx`: in una release distribuisci anche `scripts/`, `src/`, le migrazioni e le dipendenze di sviluppo nel job che esegue `db:migrate`. Non avviare automaticamente seed o migrazioni a ogni istanza del server.

Riferimenti: [Hono best practices](https://hono.dev/docs/guides/best-practices), [Drizzle e MySQL](https://orm.drizzle.team/docs/get-started/mysql-new).
