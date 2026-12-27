# Devpulse Development Commands

## Full-stack quick start

The workspace includes the Next.js web app and the API, Socket.IO, and AI
services. PGlite and OPFS still run in the browser for local-first features.

Requirements: Node.js 20.10+ and pnpm 9.15+.

```bash
pnpm install
pnpm run bootstrap
node scripts/dev-start.mjs
```

Bootstrap creates `.env` only when missing, fills a blank/placeholder
`SESSION_SECRET`, and creates the RS256 keypair when needed without replacing
an existing `.env` or complete keypair. It reports optional integrations whose
credentials are unset. The startup script checks Docker, starts PostgreSQL,
Redis, and MinIO, waits for healthchecks, creates the MinIO bucket, generates
the Prisma client, applies migrations, starts the app services, and waits for
the API, Socket.IO, and AI health endpoints.

Open <http://localhost:3000>. In browser DevTools, inspect **Application →
IndexedDB** for PGlite data and **Storage → Origin private file system** for
OPFS files. Clearing site data removes local browser data.

Browser database migrations execute when PGlite initializes in the browser;
`pnpm migrate` is the legacy Prisma/PostgreSQL migration command and is not
needed by the browser database.

For browser-only development without the server-backed services, run
`pnpm --filter @devpulse/web dev` after installing dependencies.

### AI service

The web AI Studio and editor both stream through the authenticated API endpoint
`POST /v1/ai/chat`; the API applies JWT and quota checks before forwarding
requests to the internal AI service. Configure the same strong `AI_INTERNAL_KEY`
for the API and AI service, and set `ANTHROPIC_API_KEY` on the AI service to
enable responses. Without the Anthropic key the service remains healthy and
returns a clear `AI_NOT_CONFIGURED` stream event.

The Cloudflare AI Worker under `apps/ai-worker` is an optional standalone
deployment for consumers outside the web app. It is not part of the production
web AI path and does not share the API's authoritative quota accounting.

To develop that optional Worker, run Wrangler locally (normally on port 8787)
and create its local secrets file:

```powershell
Copy-Item apps/ai-worker/.dev.vars.example apps/ai-worker/.dev.vars
```

On macOS/Linux, use `cp apps/ai-worker/.dev.vars.example apps/ai-worker/.dev.vars`.
Then run `pnpm --filter @devpulse/ai-worker dev`. The Worker needs its own
Anthropic key and API RS256 public JWT key in `.dev.vars`; neither belongs in a
`NEXT_PUBLIC_*` variable or the browser bundle.

### Static hosting and browser resource compatibility

`pnpm build` exports the web app to `apps/web/out`. The repository includes
Cloudflare Pages and Vercel configuration without COOP/COEP cross-origin
isolation headers. The current IndexedDB-backed PGlite setup does not require
`SharedArrayBuffer`; omitting COEP also avoids blocking external fonts, images,
and scripts that do not opt in to cross-origin embedding.

The app remains visible while PGlite initializes. If browser services fail to
start, the app displays a warning and a **Retry** action instead of blocking
rendering. The database stays IndexedDB-backed; it does not silently switch to
temporary in-memory storage that would lose data after a reload. Browser app
data uses the `devpulse` IndexedDB database.

### Chrome browser debugging

1. Start the browser app from the repository root:

   ```powershell
   pnpm install
   pnpm --filter @devpulse/web dev
   ```

2. Open <http://localhost:3000> in Chrome. Open DevTools with **F12** (or
   **Ctrl+Shift+I**), select **Console**, and note the first red error and its
   file/line before changing anything. Use **Ctrl+Shift+R** for a hard reload
   after a fix.
3. Match the first error to the likely cause:

   | Console symptom | Check |
   | --- | --- |
   | `SharedArrayBuffer is not defined`, COOP/COEP, or cross-origin isolation | Check hosting response headers. This PGlite IndexedDB configuration does not require cross-origin isolation. Do not add COOP/COEP headers. |
   | `WebAssembly.instantiate is not a function` or a missing `@electric-sql/pglite` module | Verify dependencies with `pnpm --filter @devpulse/web list @electric-sql/pglite` and inspect `apps/web/next.config.mjs` for the WebAssembly setting. |
   | `ServicesProvider` or a null-property exception | This repository uses `AppProvider` in `apps/web/app/context/AppContext.tsx`; look for the earliest application error and the browser-services warning. The login page should still render and offer **Retry** if initialization failed. |
   | `Cannot find module`, TypeScript diagnostics, or a Next.js build error | Run the typecheck below and fix the first reported source error before rebuilding. |
   | CORS or `fetch failed` for the API/auth/AI service | This may indicate an unavailable optional service rather than a Next.js startup failure. Check the request URL and the service-specific setup below; API-backed auth and AI features can remain unavailable. |

4. Confirm browser storage: in DevTools open **Application → Storage →
   IndexedDB** and inspect the `devpulse` database. The application opens this
   database through PGlite and applies its migrations on initialization. Do not
   clear site data unless you intend to delete local browser data.
5. On the login page, use the development **Continue with GitHub** button
   (it runs the local demo login in development). After login, confirm the
   repositories page contains the four seeded demo repositories. Repository
   metadata is stored on the `Project` model; Prisma does not define a separate
   `Repository` model.

### Typecheck and build verification

From the repository root, run:

```powershell
pnpm --filter @devpulse/web typecheck
pnpm --filter @devpulse/web build
```

Resolve the first TypeScript error reported by `tsc --noEmit`, then rerun the
typecheck before building. For missing-module errors, first confirm the package
is declared in `apps/web/package.json` and restore dependencies with
`pnpm install --frozen-lockfile`; do not add a package that is already declared.
For optional object fields, validate or default the value before passing it to
an API that requires a string. For database query results, use the inferred
schema type and handle the possibility that a row is absent rather than
asserting an arbitrary type.

Chrome verification checklist:

- [ ] `pnpm --filter @devpulse/web typecheck` passes.
- [ ] `pnpm --filter @devpulse/web build` passes.
- [ ] Chrome opens <http://localhost:3000>.
- [ ] The Console has no unexpected red application errors.
- [ ] DevTools shows the `devpulse` database under **Application → IndexedDB**.
- [ ] The login page renders with the Devpulse logo.
- [ ] Development demo login works with `demo@devpulse.local`.
- [ ] The repositories page shows four seeded repositories.

For a static web deployment, set `NEXT_PUBLIC_API_URL` to the deployed API
origin. Set `AI_INTERNAL_KEY` on the API and AI service, and set
`ANTHROPIC_API_KEY` only on the AI service. The optional Worker is independently
configured and is not used by AI Studio or the editor.

### Server-backed service development

Some routes still depend on the Express API and Socket.IO services. The
`node scripts/dev-start.mjs` workflow is the recommended full-stack setup.
Individual service commands are also available:

- `pnpm setup:stack` runs the legacy environment/key setup.
- `pnpm dev` starts the server-backed workspace when infrastructure and the
  Prisma client are already ready.
- `pnpm dev:stack` is an alias for the server-backed workspace launcher.
- `pnpm build:stack` builds all workspace packages.
- `pnpm dev:api`, `pnpm dev:socket`, and `pnpm dev:ai` start individual services.

The legacy Compose stack keeps the `minio` service name and S3 endpoint for
backward compatibility, but runs RustFS because the old MinIO Docker Hub image
is no longer available. RustFS uses a new `devpulse-rustfs` volume; any prior
`devpulse-minio` volume is left untouched. Export existing object data before
migrating it to RustFS.

## Legacy requirements

```powershell
corepack enable
```

## Legacy full-stack setup

From the repository root:

```bash
pnpm install
pnpm setup:stack
```

The legacy setup script creates `.env` from `.env.example` only when `.env` does
not already exist. It generates a 32-byte `SESSION_SECRET` when the template
placeholder is present and creates the RS256 JWT key pair when absent. It
does not overwrite an existing `.env` or replace an existing private key; if
only an orphaned public key exists, it stops and asks you to restore the
matching private key or move that public key aside.

The `pnpm setup:stack` command selects the Bash setup script on macOS/Linux and the
PowerShell setup script on Windows. You can also run the platform-specific
script directly:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-env.ps1
```

Docker publishes PostgreSQL on host port `5433` (`5433:5432`); host processes
and Prisma use `localhost:5433`. Services running inside Docker Compose must
use `postgres:5432`. Update `.env` with real credentials before using
Anthropic, Stripe, OAuth, email, or AWS features.

### Verify environment setup

Start the database and check that Docker reports it as healthy:

```bash
docker compose up -d postgres
docker compose ps postgres
```

Confirm the host port answers PostgreSQL's readiness probe:

```bash
docker compose exec -T postgres pg_isready -U devpulse -d devpulse
```

The expected output includes `accepting connections`. Confirm the host port is
`5433` (typically shown as `0.0.0.0:5433`):

```bash
docker compose port postgres 5432
```

Confirm a host process can open TCP port `5433`:

```bash
node -e "require('node:net').connect(5433, '127.0.0.1').on('connect', function () { console.log('PostgreSQL host port 5433 is reachable'); this.end(); }).on('error', function (error) { console.error(error.message); process.exitCode = 1; })"
```

Confirm the API's environment loader sees the configured host-side database
URL and session secret without printing secret values:

```bash
pnpm --filter @devpulse/api exec tsx -e "import './src/lib/load-env.ts'; console.log({ databaseHost: new URL(process.env.DATABASE_URL!).host, sessionSecretConfigured: Boolean(process.env.SESSION_SECRET) })"
```

The expected database host is `localhost:5433` and
`sessionSecretConfigured` should be `true`. Inside Compose, the API's
`DATABASE_URL` is overridden to use `postgres:5432`; do not change that to
`localhost:5433`.

Verify the generated private key and that the public key corresponds to it:

```bash
openssl pkey -in apps/api/keys/private.pem -check -noout
```

The command should report `Key is valid`. To verify the public key belongs to
the private key, compare their normalized public-key fingerprints:

```bash
openssl pkey -in apps/api/keys/private.pem -pubout -outform DER | openssl dgst -sha256
openssl pkey -pubin -in apps/api/keys/public.pem -pubout -outform DER | openssl dgst -sha256
```

The two SHA-256 fingerprints must match. This check works in Bash and
PowerShell.

If a host connection uses port `5432` while Compose publishes `5433`, it will
typically fail with `ECONNREFUSED` / `connection refused` (or reach a separate
local PostgreSQL instance if one is listening there). Use host port `5433`;
the `5432` port is only for connections from other Compose containers.

## OAuth sign-in setup

OAuth credentials are server-side secrets. Put them in the repository-root
`.env` only; do not add them to `NEXT_PUBLIC_*` variables or commit `.env`.
The API can start without OAuth credentials. The login screen queries
`GET /api/auth/providers` and disables providers that are not configured.

### GitHub (local development)

1. Sign in to GitHub and open **Settings → Developer settings → OAuth Apps**.
2. Select **New OAuth App**.
3. Enter:
   - **Application name:** `Devpulse (Dev)`
   - **Homepage URL:** `http://localhost:3000`
   - **Application description:** `Devpulse development`
   - **Authorization callback URL:** `http://localhost:4000/api/auth/github/callback`
4. Select **Register application** and copy the **Client ID** from the app page.
5. Select **Generate a new client secret** and copy it immediately; GitHub
   displays the secret only once.
6. Set the values in the repository-root `.env`:

   ```dotenv
   GITHUB_CLIENT_ID=your-github-client-id
   GITHUB_CLIENT_SECRET=your-github-client-secret
   GITHUB_CALLBACK_URL=http://localhost:4000/api/auth/github/callback
   ```

The API requests GitHub's `user:email` scope. For production, create a separate
OAuth App with homepage `https://devpulse.io` and callback
`https://api.devpulse.io/api/auth/github/callback`; use its credentials only in
the production API environment.

### Google (local development)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a
   project named `Devpulse`, or select the existing Devpulse project.
2. Configure the OAuth consent screen (branding, audience, and test users as
   needed for the project).
3. In **APIs & Services → Library**, enable **People API** if the project
   requires it. Google+ API is retired and should not be used.
4. Open **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
5. Select **Web application** and name it `Devpulse Dev`.
6. Add this **Authorized redirect URI**:
   `http://localhost:4000/api/auth/google/callback`
7. Create the client, then copy its **Client ID** and **Client Secret**.
8. Set the values in the repository-root `.env`:

   ```dotenv
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   GOOGLE_CALLBACK_URL=http://localhost:4000/api/auth/google/callback
   ```

The API requests the `profile` and `email` scopes. Restart the API after editing
`.env`; the strategies are registered at API startup. Production must use a
separate Google OAuth client and the production callback URL
`https://api.devpulse.io/api/auth/google/callback`.

### Verify OAuth configuration

With the API running, inspect provider availability:

```bash
curl http://localhost:4000/api/auth/providers
```

The response has boolean `github`, `google`, and `magicLink` fields. An OAuth
provider is enabled only when its client ID, client secret, and callback URL are
all set. When disabled, its `/api/auth/{provider}` endpoint returns HTTP 503
with `OAUTH_NOT_CONFIGURED`.

To verify GitHub end to end:

1. Open the Devpulse login page and select **Continue with GitHub**.
2. Confirm the GitHub authorization page appears.
3. Select **Authorize**.
4. Confirm the browser returns through `/auth/callback` and signs in to Devpulse.
5. Confirm the signed-in user is visible in the app's top bar.

Repeat the flow with **Continue with Google** to verify Google sign-in.

## Generating JWT Keys

The recommended `pnpm run bootstrap` command creates the RS256 keypair when
either key is missing. The platform-specific scripts remain available for
manual key generation:

```bash
bash apps/api/scripts/generate-keys.sh
```

```powershell
powershell -ExecutionPolicy Bypass -File apps/api/scripts/generate-keys.ps1
```

The scripts create `apps/api/keys/private.pem` and `public.pem`. The paths in
`.env` are resolved from either the API package directory or repository root:

```dotenv
JWT_PRIVATE_KEY_PATH=./keys/private.pem
JWT_PUBLIC_KEY_PATH=./keys/public.pem
```

Verify the private key:

```bash
openssl rsa -in apps/api/keys/private.pem -check -noout
```

The key files are excluded by `.gitignore`. Never commit or share
`private.pem`. Regenerating replaces neither file when both keys already
exist; remove `apps/api/keys/*.pem` first to create a new pair.

Generate a session secret separately:

```bash
openssl rand -hex 32
```

Set the generated value as `SESSION_SECRET`. Keep the private key and OAuth
client secrets out of version control. Apply the checked-in OAuth account
migration and regenerate the client:

```bash
pnpm --filter @devpulse/database exec prisma migrate deploy
pnpm --filter @devpulse/database db:generate
```

For magic-link email delivery, sign up at [Resend](https://resend.com), verify
the sending domain in the Resend dashboard, create an API key, and set
`RESEND_API_KEY`, `EMAIL_FROM`, and `EMAIL_FROM_NAME` in `.env`. Production
magic-link requests fail closed if Redis or Resend is unavailable. Development
and test responses include a one-time token and do not send email.

OAuth access tokens are held in browser memory and delivered in a URL fragment;
the frontend removes the fragment immediately. Refresh tokens are httpOnly
cookies. The Redis-backed OAuth state session expires after ten minutes. The
development magic-link flow returns a verification token in the API response;
production email delivery still requires an email provider integration.

## Database and infrastructure

Start PostgreSQL, Redis, and MinIO:

```bash
docker compose up -d postgres redis minio
```

Check service status:

```bash
docker compose ps
```

View infrastructure logs:

```bash
docker compose logs -f postgres redis minio
```

Generate the Prisma client:

```bash
pnpm generate
```

Deploy pending migrations. The database package generates the Prisma client
before applying migrations, so `pnpm migrate` also works on a fresh clone:

```bash
pnpm migrate
```

Confirm the Prisma client was generated at the package-local location:

```bash
ls packages/database/node_modules/.prisma/
```

On Windows PowerShell, use `Get-ChildItem packages/database/node_modules/.prisma/`.
The directory should contain `client`; `pnpm migrate` regenerates it before
every deploy migration if it is missing or stale.

Create a new development migration with:

```bash
pnpm --filter @devpulse/database exec prisma migrate dev --name <migration-name>
```

For the seed upsert indexes in a database that predates the checked-in
migration, apply the migration with:

```bash
pnpm --filter @devpulse/database exec prisma migrate deploy
```

Seed demo data repeatedly without creating duplicates:

```bash
pnpm seed
pnpm seed
pnpm seed
```

Each invocation should finish with `Seed complete.` Reset only the known
Devpulse demo fixtures, then reseed them, with:

```bash
pnpm seed:reset
```

This reset preserves other users, workspaces, and OAuth accounts.

Seed demo data:

```bash
pnpm seed
```

Open Prisma Studio:

```bash
pnpm studio
```

Reset the development database and rerun migrations:

```bash
pnpm --filter @devpulse/database exec prisma migrate reset
```

Stop infrastructure:

```bash
docker compose stop postgres redis minio
```

Remove infrastructure containers and local volumes:

```bash
docker compose down -v
```

## Run all applications locally

The recommended cross-platform startup command starts infrastructure, waits
for PostgreSQL, Redis, and MinIO, generates the Prisma client, applies
migrations, creates the MinIO bucket, starts the web/API/Socket.IO/AI services,
and verifies the three backend health endpoints:

```bash
node scripts/dev-start.mjs
```

After infrastructure and Prisma are ready, `pnpm dev` starts the app services
directly. `pnpm dev:stack` runs the same service launcher. The older
platform-specific startup scripts are retained for existing workflows.
Mobile/Expo is intentionally separate; use `pnpm dev:mobile`. `pnpm dev:all`
includes mobile and performs the same prerequisite checks.

To run the full service health check independently after starting services:

```bash
make verify
bash scripts/verify-services.sh
```

On Windows, run the PowerShell checker with:

```powershell
make verify-win
```

The verification script exits with status 1 when a required check fails.
Warnings for optional services or credentials do not prevent development.
It checks Docker, PostgreSQL, Redis, MinIO and its bucket, then (for the full
check) the API, Socket.IO, AI service, and web app. It also checks required
environment values and JWT key files. Passing checks appear in green; required
missing/unhealthy dependencies and configuration appear in red with a suggested
command or action. Optional services or features that are stopped or not
configured appear in yellow.

The local services use these URLs:

| Service       | URL                          |
| ------------- | ---------------------------- |
| Web frontend  | http://localhost:3000        |
| API           | http://localhost:4000        |
| API health    | http://localhost:4000/health |
| Socket server | http://localhost:4001        |
| Socket health | http://localhost:4001/health |
| AI service    | http://localhost:4002        |
| AI health     | http://localhost:4002/health |
| PostgreSQL    | localhost:5433               |
| Redis         | localhost:6379               |
| MinIO API     | http://localhost:9000        |
| MinIO console | http://localhost:9001        |

## Service Health Endpoints

Use these endpoints and commands to check each running service. The API health
response checks PostgreSQL, Redis, and the configured MinIO bucket; it returns
`{"status":"ok"}` only when all three checks pass. The AI endpoint returns HTTP 200 with `configured: false` when
`ANTHROPIC_API_KEY` is unset; AI requests themselves remain unavailable until
the key is configured.

| Service | Check | Healthy result |
| ------- | ----- | -------------- |
| Web | `http://localhost:3000` | App responds with HTTP 2xx |
| API | `http://localhost:4000/health` | JSON `status` is `ok` |
| Socket.IO | `http://localhost:4001/health` | JSON `status` is `ok` |
| AI | `http://localhost:4002/health` | JSON `status` is `ok`, `configured` is `true` |
| PostgreSQL | `localhost:5433` | `pg_isready` reports accepting connections |
| Redis | `localhost:6379` | `redis-cli ping` returns `PONG` |
| MinIO | `http://localhost:9000/minio/health/live` | HTTP 200 |
| MinIO Console | `http://localhost:9001` | Console login page responds |

Quick checks from Bash (Mac/Linux/Git Bash):

```bash
curl -i http://localhost:3000/
curl -sS http://localhost:4000/health
curl -sS http://localhost:4001/health
curl -i http://localhost:4002/health
pg_isready -h localhost -p 5433 -U devpulse -d devpulse
redis-cli -h localhost -p 6379 ping
curl -i http://localhost:9000/minio/health/live
curl -i http://localhost:9001/
```

On Windows PowerShell, use `Invoke-WebRequest` for HTTP endpoints and the
Docker CLI for PostgreSQL and Redis:

```powershell
Invoke-WebRequest http://localhost:3000/ -UseBasicParsing
Invoke-RestMethod http://localhost:4000/health
Invoke-RestMethod http://localhost:4001/health
Invoke-WebRequest http://localhost:4002/health -UseBasicParsing
docker compose exec -T postgres pg_isready -U devpulse -d devpulse
docker compose exec -T redis redis-cli ping
Invoke-WebRequest http://localhost:9000/minio/health/live -UseBasicParsing
Invoke-WebRequest http://localhost:9001/ -UseBasicParsing
```

Run the complete local verification after starting the stack:

```bash
make verify
```

On Windows, run `make verify-win` when Make is installed, or invoke the script
directly:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify-services.ps1
```

Both scripts return exit code 1 for failed required checks and 0 when checks
pass or only optional checks warn. To check just Docker-backed infrastructure,
skip application endpoint checks with `bash scripts/verify-services.sh
--infrastructure-only` or append `--infrastructure-only` to the PowerShell
command. Environment, JWT key, and Prisma Client checks still run.

### Fixing verification failures

| Failure | Fix |
| ------- | --- |
| `.env` missing | Run `bash scripts/setup-env.sh` or `powershell -ExecutionPolicy Bypass -File scripts/setup-env.ps1`. |
| Docker stopped | Start Docker Desktop, or start the Docker service on Linux; rerun `make infra`. |
| PostgreSQL unreachable | Run `docker compose up -d postgres`; check `docker compose logs postgres`. Host connections use port `5433` (container port `5432`). |
| Redis unreachable | Run `docker compose up -d redis`; check `docker compose logs redis`. |
| MinIO unreachable | Run `docker compose up -d minio`; check `docker compose logs minio`. |
| MinIO bucket missing | Run `docker compose run --rm minio-init`, then rerun verification. |
| API unhealthy | Check `docker compose logs api` or start it with `pnpm dev:api`; ensure migrations are applied with `pnpm migrate`. |
| Socket or web unavailable | Start the service with `pnpm dev:socket` or `pnpm dev:web`, respectively; inspect its terminal output. |
| AI unavailable | Start it with `pnpm dev:ai`. If it warns that AI is unconfigured, set `ANTHROPIC_API_KEY` in `.env` only when AI features are needed. |
| Required configuration missing | Set the reported value in `.env`; OAuth and email credentials are optional for local development. |
| JWT key missing | Run `bash apps/api/scripts/generate-keys.sh` or `powershell -ExecutionPolicy Bypass -File apps/api/scripts/generate-keys.ps1`. |
| Prisma Client missing | Run `pnpm generate`. |

### GitHub Actions

Run the verifier after the workflow has installed dependencies, created `.env`,
generated JWT keys and Prisma Client, applied migrations, and started the
services. For example, add this step to a job that has already prepared the
stack:

```yaml
- name: Verify Devpulse services
  run: bash scripts/verify-services.sh
```

For an infrastructure-only CI check, use:

```yaml
- name: Verify Devpulse infrastructure
  run: bash scripts/verify-services.sh --infrastructure-only
```

## MinIO Object Storage

MinIO provides S3-compatible object storage for uploaded project artifacts.
The `minio-init` service creates the bucket after MinIO is healthy. The API
also checks for the configured bucket during startup and attempts to create it
if missing; a MinIO failure is logged as a warning and does not stop the API.
The default bucket is `devpulse-files`; set `MINIO_BUCKET` to use another name.

### Access the MinIO Console

- URL: http://localhost:9001
- Username: `devpulse` by default, or the configured
  `MINIO_ACCESS_KEY` / `S3_MINIO_ROOT_USER`
- Password: `devpulse123` by default, or the configured
  `MINIO_SECRET_KEY` / `S3_MINIO_ROOT_PASSWORD`

### Verify the bucket

With the MinIO Client (`mc`) installed, set an alias and list the bucket:

```bash
mc alias set devpulse-local http://localhost:9000 devpulse devpulse123
mc ls devpulse-local/devpulse-files
```

Replace the credentials and bucket name when using custom environment values.
You can also verify it in the console by opening **Buckets** and confirming
`devpulse-files` is listed.

Alternatively, rerun the idempotent Compose initializer and check its exit
status:

```bash
docker compose run --rm minio-init
```

### Create the bucket manually

1. Open http://localhost:9001.
2. Sign in with the credentials above (or the configured MinIO credentials).
3. Select **Buckets** in the sidebar, then choose **Create Bucket**.
4. Enter `devpulse-files` (or the value of `MINIO_BUCKET`).
5. Choose **Create Bucket** to finish.

### Test an artifact upload

The API stores project artifacts at
`POST /v1/projects/:projectId/artifacts` as JSON with base64-encoded content
(not as a multipart `POST /v1/files`). Use the ID of an existing project:

```bash
curl -X POST http://localhost:4000/v1/projects/<project-id>/artifacts \
  -H "Content-Type: application/json" \
  -d '{"name":"test.txt","contentBase64":"SGVsbG8gRGV2cHVsc2UhCg==","contentType":"text/plain"}'
```

A successful upload returns HTTP 201 with the bucket, object key, and size.

## Run the frontend only

```bash
pnpm --filter @devpulse/web dev
```

Open http://localhost:3000.

The development server writes its build output to `apps/web/.next-dev`, separate
from the production build output in `apps/web/.next`. This prevents a production
build from replacing chunks used by a running development server.

Production-style frontend build and start:

```bash
pnpm --filter @devpulse/web build
pnpm --filter @devpulse/web start
```

## Run Playwright E2E tests

Install the workspace dependencies and Chromium:

```bash
pnpm install --filter @devpulse/web --frozen-lockfile
pnpm --dir apps/web exec playwright install chromium
```

On Linux/CI, also install Chromium's system dependencies:

```bash
pnpm --dir apps/web exec playwright install-deps chromium
```

Verify Docker, the test-mode API, environment variables, JWT keys, seeded demo
user, and Chromium before running tests:

```bash
bash scripts/verify-e2e-ready.sh
```

Local runs use one worker by default to avoid overwhelming the Next.js
development server; pass `--workers=N` to override it.

The stable Playwright smoke suite covers login and repositories, saved editor
content after reload, and the AI streamed-response state. CI installs Chromium
and runs these three tests on the main branch:

```bash
pnpm --filter @devpulse/web test:e2e
```

The API service smoke flow checks API, socket, and AI health; development
login; project listing; file versioning and stale-write rejection; and AI chat:

```bash
pnpm smoke
```

The local Playwright reporter writes `apps/web/playwright-report`. Open the HTML
report in a browser with:

```bash
pnpm --dir apps/web exec playwright show-report
```

The report lists each test's result and duration. Select a failed test to inspect
its error, screenshot, video, or trace. The `make e2e-report` target opens the
same report.

## Run the backend API only

```bash
pnpm --filter @devpulse/api dev
```

Check the API:

```bash
curl http://localhost:4000/health
```

Build and start the API:

```bash
pnpm --filter @devpulse/api build
pnpm --filter @devpulse/api start
```

## Run the real-time Socket.IO server

```bash
pnpm --filter @devpulse/socket dev
```

Build and start it:

```bash
pnpm --filter @devpulse/socket build
pnpm --filter @devpulse/socket start
```

## Run the AI service

Set `ANTHROPIC_API_KEY` in `.env`, then run:

```bash
pnpm --filter @devpulse/ai dev
```

Build and start it:

```bash
pnpm --filter @devpulse/ai build
pnpm --filter @devpulse/ai start
```

## Mobile Development (Expo)

Mobile is intentionally excluded from `pnpm dev:stack`, which starts the
legacy web, API, Socket.IO, and AI services after checking prerequisites.
Start Expo separately with `pnpm dev:mobile`, or use `pnpm dev:all` to start
every workspace, including mobile.

### Prerequisites

- Expo CLI is provided by the Expo SDK through `npx expo`; a global Expo CLI
  installation is not required.
- For iOS: Xcode 14+ and an iOS simulator on macOS, or the Expo Go app on a
  physical iPhone.
- For Android: Android Studio with an Android Virtual Device, or the Expo Go
  app on a physical Android device.
- For web: a modern browser.

For a physical device, install Expo Go from the App Store (iOS) or Google Play
(Android). Keep Expo Go updated; this project uses Expo SDK 52.

### Quick start with Expo Go

1. Start infrastructure and the web/API/Socket.IO/AI application services with
   `make dev`. If infrastructure is already running, `pnpm dev:stack` starts just the
   application services. Wait for the API on port 4000 and Socket.IO on port
   4001.
2. Find your computer's LAN IP:

   ```bash
   bash scripts/get-local-ip.sh
   ```

   On Windows PowerShell, run `ipconfig` and use the IPv4 address of your
   active Wi-Fi or Ethernet adapter (not a VPN, virtual, or loopback address).
3. Create `apps/mobile/.env` and replace `<IP>` with the computer's LAN IP:

   ```dotenv
   EXPO_PUBLIC_API_URL=http://<IP>:4000
   EXPO_PUBLIC_SOCKET_URL=http://<IP>:4001
   EXPO_PUBLIC_AI_URL=http://<IP>:4002
   ```

4. Start Expo:

   ```bash
   pnpm dev:mobile
   ```

5. Test connectivity from the phone itself: open `http://<IP>:4000/health` in
   its browser and confirm the API responds with JSON containing
   `"status":"ok"`. This confirms the phone can reach the local API over Wi-Fi.
   `apps/mobile` currently displays the Expo shell and does not make API
   requests itself.
6. Scan the QR code in the terminal with the iOS Camera app or the Expo Go
   app on Android. Keep the phone and development computer on the same network.

Do not use `localhost` or `127.0.0.1` for a physical phone: those addresses
refer to the phone itself. The app displays a warning on native platforms when
its API URL is set to localhost. Android Emulator can reach the development
computer at `10.0.2.2`; iOS Simulator can usually use `localhost`.
If you change `apps/mobile/.env`, stop and restart Expo so the `EXPO_PUBLIC_*`
values are included in the new bundle.

For a quick way to retrieve the LAN address, run
`bash scripts/get-local-ip.sh` on macOS/Linux/Git Bash. On Windows, run
`ipconfig` and select the active adapter's IPv4 address.

### Android emulator

1. Install Android Studio and create an Android Virtual Device (AVD).
2. Start the emulator.
3. Set `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000`,
   `EXPO_PUBLIC_SOCKET_URL=http://10.0.2.2:4001`, and
   `EXPO_PUBLIC_AI_URL=http://10.0.2.2:4002` in `apps/mobile/.env`.
4. Run:

   ```bash
   pnpm --filter @devpulse/mobile android
   ```

### iOS simulator (macOS only)

1. Install Xcode 14+ and start an iOS simulator.
2. Run:

   ```bash
   pnpm --filter @devpulse/mobile ios
   ```

### Web browser

Run:

```bash
pnpm --filter @devpulse/mobile web
```

Expo starts the web target and prints its local URL in the terminal.

### Common issues

- **“Network request failed” on a phone:** confirm the phone and computer share
  a network, set the three `EXPO_PUBLIC_*_URL` values to the computer's LAN IP,
  and make sure the OS firewall allows ports 4000-4002.
- **Metro bundler does not start:** run
  `pnpm --filter @devpulse/mobile dev -- --clear`.
- **Module not found:** run `pnpm install`, then `pnpm dev:mobile`.
- **Expo Go version mismatch:** update Expo Go on the phone. This project uses
  Expo SDK 52; a native development build may be needed if the installed Expo Go
  no longer supports that SDK.

## Run the complete Docker development stack

This explicitly starts PostgreSQL, Redis, MinIO, web, API, Socket.IO, AI, and
the Expo mobile container with development commands and mounted source files:

```bash
docker compose up
```

Run it in the background:

```bash
docker compose up -d
```

Follow all application logs:

```bash
docker compose logs -f web api socket ai mobile
```

Stop the full stack:

```bash
docker compose down
```

## Validation commands

Run the complete build:

```bash
pnpm build
```

Run all tests:

```bash
pnpm test
```

Run linting:

```bash
pnpm lint
```

Run TypeScript checks:

```bash
pnpm typecheck
```

Check formatting:

```bash
pnpm format:check
```

Automatically format files:

```bash
pnpm format
```

Equivalent Make commands:

```bash
make build
make test
make lint
make typecheck
make migrate
make seed
make studio
```

## Clean generated output

```bash
pnpm clean
```

To reinstall dependencies completely on Windows PowerShell:

```powershell
Remove-Item -Recurse -Force node_modules
pnpm install
```

## Useful logs and shutdown commands

View logs for one service:

```bash
docker compose logs -f api
```

Restart one service:

```bash
docker compose restart api
```

Stop all running containers without removing them:

```bash
docker compose stop
```
