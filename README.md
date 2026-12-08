# Hono REST Starter

Hono 5 + TypeScript + Drizzle + MySQL, con struttura ispirata a Laravel. Include requests, resources, model, controller, enum, migrazioni, seed, JWT e una CLI di progetto.

## Avvio

Node.js 22+, pnpm e MySQL 8+ oppure MariaDB. Il setup è stato verificato sul MariaDB locale.

```sh
pnpm install
cp .env.example .env        # solo se .env non esiste già
pnpm husky key:generate    # solo se JWT_SECRET è vuoto
```

Configura in `.env` i campi `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`. I valori di esempio sono `127.0.0.1:3306`, database `hono_starter`, utente `root` senza password. La password è un valore separato, non serve URL encoding.

```sh
pnpm db:create
pnpm db:migrate
pnpm db:seed                # facoltativo: autore e articolo demo, senza account/password
pnpm dev                   # avvio manuale con watch
```

Il server ascolta su `http://localhost:3000`. `HOST` e `PORT` sono configurabili; per un container usa `HOST=0.0.0.0`. Il `.env` locale già preparato contiene una chiave JWT casuale. Il comando `key:generate` non sovrascrive una chiave esistente.

## Struttura essenziale

```text
src/
  config/          # .env validato e database
  controllers/     # azioni HTTP
  database/        # schema, colonne comuni, migrazioni, tabelle generate
  enums/           # UserRole, PostStatus, AuthTokenType
  middleware/      # JWT, autorizzazione, errori
  models/          # query Drizzle: paginate, findOrFail, create, update, delete
  requests/        # schemi Zod + tipi input dedotti
  resources/       # campi JSON da esporre + tipi output dedotti
  routes/          # route pubbliche, protette e auth
  services/        # logica autenticazione
  support/         # paginazione, password, JWT, factory Hono, resource helper
  app.ts           # app senza server, usata da test e Hono CLI
  index.ts         # server Node e graceful shutdown
scripts/
  husky.ts         # CLI simile ad Artisan
  stubs/           # template modificabili per il generatore
```

**Request → Controller → Model/Service → Resource.** Non ci sono file DTO/RTO da mantenere in parallelo: i tipi input sono `z.output<typeof schema>` esportati dalla Request; il tipo output è dedotto dal serializer della Resource. Gli enum sono condivisi tra schema SQL, validazione e logica.

```ts
import { createResource } from '@/support/resource.js'
import type { UserRecord } from '@/models/user.js'

export const UserResource = createResource((user: UserRecord) => ({
  id: user.id,
  name: user.name,
}))

// UserResource.make(user)       -> { data: { id, name } }
// UserResource.collection(page) -> { data: [...], meta: {...} }
// UserResource.toArray(user)    -> { id, name }
```

Le Resources selezionano esplicitamente i campi: aggiungere una colonna al database non la espone automaticamente. Password e hash non vengono restituiti; l'autore di un articolo pubblico espone solo `id` e `name`.

Gli import applicativi usano `@/`; gli script possono usare `@scripts/`. `tsx` legge gli alias da tsconfig, mentre `pnpm build` usa `tsc-alias` per convertirli in import ESM risolvibili da Node. I model sono classi TypeScript con query Drizzle tipizzate, non una replica completa di Eloquent.

## Route pubbliche e protette

Le URL dell'API iniziano con `/api`, senza prefissi di versione.

| Accesso | Metodo | Endpoint | Comportamento |
| --- | --- | --- | --- |
| Pubblico | GET | `/`, `/health`, `/health/ready` | Informazioni, liveness, connessione DB |
| Pubblico | POST | `/api/auth/register` | Crea account e restituisce JWT |
| Pubblico | POST | `/api/auth/login` | Restituisce JWT |
| Pubblico | GET | `/api/posts`, `/api/posts/:id` | Solo articoli published; bozze nascoste |
| JWT | GET | `/api/me`, `/api/auth/me` | Profilo autenticato |
| JWT | GET | `/api/me/posts`, `/api/me/posts/:id` | Propri articoli, comprese bozze; admin vede tutti |
| JWT | GET | `/api/users`, `/api/users/:id` | Proprio profilo; admin vede tutti |
| JWT | PATCH, DELETE | `/api/users/:id` | Proprio profilo; admin può gestire tutti |
| Admin | POST | `/api/users` | Crea un autore senza credenziali di login |
| JWT | POST | `/api/posts` | Crea un proprio articolo |
| JWT | PATCH, DELETE | `/api/posts/:id` | Modifica/elimina un proprio articolo; admin può gestire tutti |

`/api/users` senza token risponde **401**, non 404. La registrazione pubblica assegna sempre `UserRole.User`; ruolo e hash non sono accettati nei payload. Per promuovere un account registrato, dal terminale del progetto:

```sh
pnpm husky user:admin mario@example.com
```

Gli articoli accettano `userId`, `title`, `slug`, `body`, `status`; gli status sono `draft` e `published`. Nelle scritture l'utente normale può usare solo il proprio `userId`. Le liste sono ordinate per ID decrescente e accettano `?page=1&per_page=15` (massimo 100). Gli articoli accettano `user_id`; la lista privata accetta anche `status`. La lista pubblica forza sempre `published`, anche se viene passato un altro status.

## Esempio JWT

```sh
curl -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Mario Rossi","email":"mario@example.com","password":"Una-password-lunga!"}'
```

Risposta: `{ "data": { "accessToken", "tokenType": "Bearer", "expiresIn", "user" } }`. La password richiede 12–128 caratteri e viene hashata con scrypt e salt casuale.

```sh
curl http://localhost:3000/api/me \
  -H 'Authorization: Bearer IL_TOKEN_RICEVUTO'

curl -X POST http://localhost:3000/api/posts \
  -H 'Authorization: Bearer IL_TOKEN_RICEVUTO' \
  -H 'Content-Type: application/json' \
  -d '{"userId":2,"title":"Primo articolo","slug":"primo-articolo","body":"Ciao Hono!","status":"published"}'
```

Sostituisci `userId` con l'ID ricevuto dalla registrazione. Il login usa `email` e `password`. I JWT HS256 hanno durata predefinita di 15 minuti (`JWT_TTL_SECONDS`), issuer e audience verificati. Ogni richiesta privata verifica anche l'esistenza dell'account e il ruolo attuale. Non sono inclusi refresh token o revoca per singolo token: alla scadenza serve un nuovo login. Il logout del client elimina il token; un token copiato resta valido fino alla scadenza, salvo eliminazione dell'account o rotazione della chiave. Il rate limiting va configurato sul gateway prima di esporre pubblicamente il login.

## CLI come Artisan

```sh
pnpm husky --help
pnpm husky make:model Product --dry-run
pnpm husky make:model Product
pnpm husky make:model BlogCategory
pnpm husky make:model Person --table=people
```

`make:model` genera:

- tabella Drizzle in `database/tables/`;
- model con CRUD e paginazione;
- Request di creazione/aggiornamento e relativi tipi dedotti;
- Resource;
- controller CRUD;
- route, registrata automaticamente insieme allo schema.

Il template iniziale contiene `id`, `name`, `createdAt`, `updatedAt`. Le route generate sono protette e riservate agli admin: scegli la policy nel file delle route generato. Il comando non sovrascrive file esistenti. Per plurali irregolari usa `--table`. Le migrazioni SQL vengono generate dopo aver personalizzato i campi:

```sh
pnpm db:generate --name=create_products
pnpm husky migrate
pnpm husky route:list
pnpm husky db:seed
```

`husky` è il nome della CLI locale, non il pacchetto npm Husky per Git hook. Non viene installato alcun sistema di Git hook.

## Risposte ed errori

Dettagli e scritture: `{ data: {...} }`. Liste: `{ data: [...], meta: { current_page, per_page, total, last_page } }`. Creazioni: 201 + `Location`; cancellazioni: 204. Date ISO 8601 UTC. Le PATCH preservano i campi omessi e rifiutano body vuoti o campi sconosciuti.

Gli errori usano `{ error: { code, message, fields? }, requestId }`: 400 JSON malformato, 401 autenticazione, 403 autorizzazione, 404 non trovato, 409 duplicato/vincolo, 413 body oltre 1 MiB, 422 validazione, 503 database non disponibile. Email e slug sono univoci. Un utente con articoli non può essere eliminato finché gli articoli non vengono rimossi o riassegnati.

Sono inclusi request ID, security headers, CORS da `CORS_ORIGINS`, log HTTP e chiusura del pool su SIGINT/SIGTERM. Gli errori non espongono SQL, password o credenziali DB.

## Migrazioni, test e build

```sh
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:smoke
pnpm build
pnpm start
```

`test` non richiede query al database; verifica richieste, resources, JWT, autorizzazione anonima e generatore. `test:integration` usa le credenziali locali per creare un database casuale, applicare le migrazioni e provare CRUD/auth/ownership: richiede CREATE/DROP DATABASE e rimuove solo il proprio database temporaneo. `test:smoke` usa Hono CLI sul database configurato, senza creare record o avviare un dev server.

```sh
pnpm exec hono request /api/posts src/app.ts --external mysql2 --external dotenv
pnpm routes
pnpm db:studio
```

I flag external evitano che la CLI incorpori dipendenze Node con require dinamici. Committa migrazioni, journal e snapshot insieme; dopo il rilascio, correggi lo schema con nuove migrazioni. Nessun reset distruttivo è incluso. Il seed è rieseguibile ed è disabilitato in produzione.

Gli script database usano `tsx` e il sorgente: il job di migrazione deve avere anche `scripts/`, `src/`, migrazioni e dipendenze di sviluppo. L'app compilata parte con `node dist/index.js`.

Pattern di riferimento: [Hono: handler tipizzati e routes](https://hono.dev/docs/guides/best-practices), [Laravel: API Resources](https://laravel.com/php/docs/13.x/eloquent-resources), [Laravel: make:model e classi associate](https://laravel.com/php/docs/13.x/eloquent), [Drizzle e MySQL](https://orm.drizzle.team/docs/get-started/mysql-new).
