# Devpulse Web Application Flow and Blockers

## Purpose and current state

This guide maps the web application from browser entry through frontend services,
backend APIs, and persistence, and records the known flow blockers.

**Current state (reviewed 2026-11-10): hybrid, not browser-only.** Unless
`NEXT_PUBLIC_DATA_MODE=local` is set, the app uses the Express API for the main
repositories and editor flows. Browser services can initialize for local/demo
features or hooks that request them. Local mode uses
PGlite, IndexedDB, and browser file storage; server-backed flows use
PostgreSQL/Prisma, Redis, and optional Docker, object storage, AI, and Socket.IO
services. These stores are not automatically synchronized. A screen being
present in the UI does not by itself mean its production integration is
complete.

The findings below are based on source and repository documentation. They are
not a claim that every service or integration was run and verified. See
[Validation limits](#validation-limits).

## System overview

```mermaid
flowchart LR
    User[User] --> Browser[Browser]
    Browser --> Web[Next.js web app]

    Web -->|Local reads and writes| BrowserServices[Browser services]
    BrowserServices --> PGlite[(PGlite / IndexedDB)]
    BrowserServices --> FileStore[OPFS / IndexedDB fallback]
    BrowserServices --> LocalRealtime[BroadcastChannel / optional SharedWorker]

    Web -->|HTTP requests| API[Express API]
    Web -. optional realtime .-> Socket[Socket.IO service]
    API --> Prisma[Prisma client]
    Prisma --> Postgres[(PostgreSQL)]
    API --> Redis[(Redis)]
    API --> MinIO[(S3-compatible object storage)]
    API -->|AI proxy and usage| AI[Legacy AI service]
    AI --> Provider[Anthropic API]
    Socket --> Redis

    Worker[Cloudflare AI Worker] -. separate AI proxy path .-> Provider
```

| Layer | Main implementation | Role in the current flow |
|---|---|---|
| Frontend | `apps/web/app/`, `apps/web/src/` | Next.js UI, app state, browser services, and HTTP clients |
| Backend | `apps/api/src/` | Authentication, project/file APIs, AI proxy, execution, and product endpoints |
| Realtime | `apps/socket/src/` and browser realtime helpers | Socket.IO service for cross-client events; browser channels for same-origin contexts |
| Server database | `packages/database/prisma/` | Prisma schema and PostgreSQL persistence used by the API |
| Browser database | `apps/web/src/lib/db/` and `apps/web/src/lib/db.ts` | PGlite/Drizzle persistence in the browser's origin |
| Auxiliary services | `apps/ai/`, `apps/ai-worker/` | Legacy AI service and a separate edge-worker proxy implementation |

### Request lifecycle at a glance

**Server-backed request:** a screen/action in `apps/web/app/` calls
`authenticatedFetch` with the in-memory bearer token. The Express API's
`/v1` middleware verifies the RS256 access token; the route then validates its
input, checks the relevant user/workspace/project relationship where
implemented, and reads or writes PostgreSQL through Prisma. The response is
returned to the screen, which updates its React state. Some server-backed
flows also call Redis, object storage, Docker, the AI service, or Socket.IO.

**Browser-local request:** a screen or browser service obtains PGlite through
`getDB()`, applies the browser SQL migrations, and reads or writes the
IndexedDB-backed database. File bytes may instead be stored through OPFS or
the IndexedDB file fallback. This path does not pass through Express and does
not synchronize with PostgreSQL or other browsers.

Treat these as separate persistence and trust boundaries. A successful local
write does not establish that the server has the same record; a successful
server response does not imply the browser database was updated. Browser
storage is shared only within the browser origin/profile; it is not a sync path
to another device or API client.

### Backend route map

| Route group | Backend responsibility | Persistence or dependency |
|---|---|---|
| `/api/auth/*` | OAuth, magic-link, refresh, development login, logout | PostgreSQL user/workspace records; Redis for short-lived auth/session data; provider/email configuration as applicable |
| `/v1/me`, `/v1/projects`, `/v1/repositories`, `/v1/files/*`, `/v1/projects/*/artifacts` | Current identity, project/repository listing, file content, revisions, editor sessions, and project artifacts | PostgreSQL through Prisma; project/file membership checks are applied on the corresponding resource routes; artifacts use MinIO/S3-compatible storage |
| `/v1/ai/*` | Chat streaming, AI usage, conversations, and applying generated changes | PostgreSQL conversation/usage/revision records; legacy AI service and Anthropic for chat |
| `/v1/execute`, `/v1/executions/*` | Run source in a sandbox and retrieve execution records | Docker runtime, PostgreSQL records, and Redis rate-limit/cache behavior |
| `/v1/devboxes/*`, `/v1/deployments/*`, `/v1/environment-variables/*` | Persist and return workspace, release, and environment-variable records | PostgreSQL; current handlers do not provision real compute or perform deployment |
| `/health`, `/ready` | Health check and readiness response | `/health` checks PostgreSQL, Redis, and MinIO; `/ready` returns a simple API readiness status |
| Socket.IO events | Workspace join/leave, presence, file-editing, code, cursor, and typing updates | Redis when available; local in-memory session fallback |

The route list describes implemented server surfaces, not a guarantee that a
product UI currently calls every route or that each route has complete
workspace-level authorization. Check the blockers below before relying on a
route for production data.

## End-to-end flows

### 1. Browser startup and screen navigation

1. The browser requests the Next.js app. The root route mounts the app shell and
   `AppProvider`.
2. The root screen switches between login, theme selection, and product screens
   using frontend state. Most screens are selected within the root page rather
   than through a distinct URL route.
3. `AppProvider` initializes browser services, including PGlite/browser SQL
   migrations, demo seeding, state/file storage, and same-origin realtime.
   Additional browser-service hooks use a separate service initializer.
4. Features that still use server data separately call the API and handle their
   own loading, error, and fallback states.

The root UI and feature service initialization are separate concerns; a
successful web shell load does not prove that the API or all browser services
are ready. See [Frontend implementation](apps/web/app/page.tsx),
[AppContext](apps/web/app/context/AppContext.tsx), and
[browser services](apps/web/src/lib/services.ts).

### 2. Authentication and session

**Production provider/email path**

1. The user starts GitHub/Google OAuth or requests a magic link from the web UI.
2. The browser calls the API auth routes. OAuth uses a provider redirect and
   callback; magic-link email uses Resend in production.
3. The API validates the flow, creates or resolves the user and workspace,
   issues an access token, and sets an HTTP-only refresh-token cookie.
4. The web app keeps the access token only in the shared in-memory auth store.
   Authenticated requests include credentials; a 401 triggers one refresh and
   retry. A failed retry clears the token and returns the UI to login.
5. On startup, the app refreshes the session and requests `/v1/me`. It restores
   a saved local profile only when the API is unreachable and data mode is
   explicitly `local`.

**Development path**

In development, the login UI calls `POST /api/auth/magic-link`. The API returns
a development verification link/token instead of sending email; following the
link calls `POST /api/auth/magic-link/verify`, which returns a signed access
token and sets the refresh cookie. The browser uses the API-issued token; it
does not mint a client token. Production mode sends the link through the
configured email provider.

Magic-link verification sets the returned API access token before loading the
canonical profile from `/v1/me`. The app's `login()` action only updates profile
state and does not issue or replace credentials. Logout clears the in-memory
token and requests the API logout route to expire its cookies.

Relevant code: [login UI](apps/web/app/components/LoginPage.tsx),
[auth API](apps/api/src/routes/auth.ts),
[JWT helpers](apps/api/src/lib/jwt.ts), and
[AppContext auth actions](apps/web/app/context/AppContext.tsx).

### 3. Repositories, workspaces, and product screens

1. The user navigates through the app shell to repositories, workspaces,
   deployments, chat, AI Studio, or other screens.
2. Some screen data comes from browser-local PGlite/demo state; other data is
   requested from the Express API.
3. Several actions have local demo/simulation behavior when real infrastructure
   is not connected. For example, the new-release action creates a simulated
   deployment rather than executing a production deployment pipeline.

These are not yet a single consistent server-backed data flow. The UI's
repositories, workspace, deployment, and other data ownership needs to be
considered feature-by-feature. Relevant implementation includes
[AppContext](apps/web/app/context/AppContext.tsx) and
[API routes](apps/api/src/index.ts).

| User area | Current data/action path | Current limitation |
|---|---|---|
| Login and theme setup | API auth plus app/session state; theme selection is frontend state | Demo login and production API identity are not interchangeable |
| Repositories | Browser-local database and app state, with API-backed product data in some paths | Local and server records do not automatically synchronize |
| Workspaces/devboxes | API calls with demo/local fallback behavior | A persisted devbox record is not proof that a real compute workspace was provisioned |
| Editor | Browser-local and API-backed project/file paths | Persistence depends on which project/file path was selected |
| Deployments/environment | API-backed data in some flows; release action may be simulated | UI state does not guarantee a real release pipeline or billing integration |
| Team Chat | Browser database and same-origin broadcasts; optional Socket.IO path | Local messages and server collaboration are separate paths |
| AI Studio | Uses the shared streaming hook and authenticated `POST /v1/ai/chat` API route | The visible conversation is component state; it does not load or persist conversation history through the editor's conversation endpoints |
| Remote Control | Optional Socket.IO collaboration flow | Current client uses a demo workspace identity rather than the selected workspace |
| Plans and other product screens | UI state/presentation | Subscription/payment behavior needs a real billing integration |

### 4. Editor and file persistence

1. The editor selects or discovers a project and obtains file metadata/content.
   It first checks browser-local PGlite for the requested project; with no
   project ID, it can select the first local project before trying the API.
   When no matching local project exists, it lists/creates a server project and
   loads the file tree and file contents through API requests.
2. Monaco edits the active file. Local/imported/new files can remain browser
   state; API-backed files are saved through the server.
3. The API validates the request, persists the file and version/revision using
   Prisma, and returns the saved result. The editor handles loading, save
   errors/conflicts, and session restoration.
4. Browser-backed saves write to PGlite and browser file storage instead; they
   do not automatically become PostgreSQL records.

Server-backed file PATCH requests include `expectedVersion`; the API applies an
optimistic version check in a transaction, increments the version, and creates
a revision. A stale version returns `409`, so the UI must resolve the conflict
instead of assuming the write succeeded.

Relevant implementation: [EditorWorkbench](apps/web/app/components/EditorWorkbench.tsx),
[editor data flow](apps/web/app/context/AppContext.tsx),
[API file routes](apps/api/src/index.ts),
[browser database](apps/web/src/lib/db.ts), and
[Prisma schema](packages/database/prisma/schema.prisma).

### 5. Code execution

1. The editor sends source and execution options to the API.
2. The API starts the execution path, which uses Docker for an isolated
   short-lived runtime and returns output/status to the web UI.
3. This flow therefore depends on the API and execution infrastructure; local
   PGlite or a working editor screen alone cannot execute server-side code.

Relevant implementation: execution handlers in
[apps/api/src/index.ts](apps/api/src/index.ts) and the resource checks in
[authorization middleware](apps/api/src/middleware/auth.ts). The request
requires an authenticated user and a file in a workspace that user belongs to;
runtime availability of Redis and Docker still needs to be verified.

### 6. AI chat and apply-to-editor

**Editor AI path**

1. The editor sends chat input and optional file/selection context to the API
   streaming endpoint.
2. The API applies its authentication/usage/resource checks, forwards the
   request to the legacy AI service, and relays server-sent events.
3. The AI service calls Anthropic using its server-side key and streams chunks
   back through the API.
4. The editor renders the response. Apply actions preview the proposed change
   before updating/saving the editor file.

**Separate edge path**

The Cloudflare Worker is a separate AI proxy implementation. Its existence
does not mean the editor is currently using that Worker; the main editor path
uses the API-to-AI-service route.

**AI Studio**

AI Studio and the editor both use `useAiStream`, which sends authenticated
server-sent-event requests to the configured API's `/v1/ai/chat` endpoint. The
API checks the user's AI usage and proxies to the separate AI service at
`/v1/chat`, forwarding `X-Internal-Key` when `AI_INTERNAL_KEY` is configured.
The AI service requires that internal key for its `/v1` routes; its health
route is public. The AI service then calls Anthropic using its server-side key.

AI Studio currently keeps its messages in component state and does not fetch or
save the editor's persisted AI conversations. It also does not pass editor
context in its chat payload. A browser refresh therefore loses that Studio
conversation, even though editor AI conversation endpoints are available.

Relevant implementation: [EditorWorkbench](apps/web/app/components/EditorWorkbench.tsx),
[FullScreenAiPage](apps/web/app/components/FullScreenAiPage.tsx),
[API AI handlers](apps/api/src/index.ts),
[legacy AI service](apps/ai/src/index.ts), and
[AI Worker](apps/ai-worker/src/index.ts).

### 7. Team chat and realtime collaboration

There are two distinct realtime/data paths:

- Team Chat can read/write messages in browser-local storage and broadcast
  same-origin changes using `BroadcastChannel`.
- The optional Socket.IO client connects to the separate realtime service for
  workspace events such as presence, typing, cursor/selection, and code changes.
  That server uses Redis for cross-client state.

Browser-local events do not automatically synchronize with Socket.IO or
PostgreSQL. Remote Control also has a demo workspace identity in its current
client flow, so it should not be treated as connected to whichever workspace
the user selected.

Relevant implementation: [TeamChatPage](apps/web/app/components/TeamChatPage.tsx),
[browser realtime](apps/web/src/lib/realtime.ts),
[Socket.IO client](apps/web/src/lib/socket-client.ts),
[Socket.IO server](apps/socket/src/index.ts), and
[RemoteControlPage](apps/web/app/components/RemoteControlPage.tsx).

### 8. Database and storage paths

| Data path | Store | Consumers | Important boundary |
|---|---|---|---|
| Server-side account, workspace, project, file/revision, chat, AI usage, and related records | PostgreSQL through Prisma | Express API | Requires reachable PostgreSQL and applicable Prisma migrations |
| Rate limits, ephemeral/session/realtime state | Redis | API and Socket.IO | Not a durable replacement for PostgreSQL |
| Larger artifacts/object storage | S3-compatible service such as MinIO | API | Requires storage configuration and a reachable bucket |
| Browser-local relational data | PGlite with IndexedDB persistence and Drizzle | Web browser services | Scoped to browser profile/origin; not shared across devices or server clients |
| Browser-local state and file bytes | IndexedDB and OPFS, with fallback behavior | Web browser services | Local to the origin/profile; not equivalent to server backup or collaboration |

The browser schema and Prisma schema are separate implementations. They do
not share a migration history, automatically replicate data, or have identical
feature coverage. The browser schema does not currently model every server-side
feature.

## Known blockers and issues

The entries below distinguish **confirmed code/documentation gaps** from
**external setup or runtime verification requirements**. “Blocker” means the
affected flow is incomplete or cannot be relied on in the stated situation; it
does not imply that every deployment is currently failing.

### Frontend and authentication blockers

| Issue | Impact | Evidence / next step |
|---|---|---|
| Browser-local and API-backed data paths are mixed | A browser-local write is not persisted to PostgreSQL and will not appear automatically on another device or API consumer. | Choose the source of truth per feature and implement explicit migration/synchronization if required. See [AppContext](apps/web/app/context/AppContext.tsx) and [browser services](apps/web/src/lib/services.ts). |
| Local-mode editor can mix API projects with local saves | `AppProvider` initializes its `services` only in local data mode. In that mode, `loadEditorProject` can fall back to the API for a requested server project, but `saveFileContent` then routes any existing file through `saveEditorPreview` because local services exist. The helper requires that project ID in PGlite and fails if it is absent. This is specific to local mode opening an API-origin project; the Playwright setup defaults to API mode. | Route API-origin files through `PATCH /v1/files/:fileId`; reserve `saveEditorPreview` for browser-local files. Add coverage for local mode opening an API project. See [AppContext](apps/web/app/context/AppContext.tsx), [editor preview saver](apps/web/app/services/editorMocks.ts), and [Playwright project fixture](apps/web/tests/editor/fixtures/project.ts). |
| Client-generated and persisted access tokens could override API credentials | **Resolved in the current worktree.** Access tokens now live in one in-memory store, and authenticated requests refresh/retry once before expiring the session. | Vitest covers in-memory storage, verified-token reuse, refresh/retry, and logout; Playwright covers development login to an authorized project request. See [auth store](apps/web/src/lib/auth-store.ts) and [auth tests](apps/web/src/lib/auth-store.test.ts). |
| Development and magic-link login could replace valid API credentials | **Resolved in the current worktree.** Development login consumes the API-issued JWT; magic-link verification installs the returned token before `/v1/me`; profile login does not mint tokens. | See [login UI](apps/web/app/components/LoginPage.tsx), [verification UI](apps/web/app/auth/verify/page.tsx), and [API auth routes](apps/api/src/routes/auth.ts). |
| AI Studio conversation is not persisted or restored | AI replies use the authenticated streaming API, but the Studio conversation is only held in component state and editor context is not included in its request. Refreshing loses the conversation and the editor's saved conversation history is not shown there. | Connect Studio to the existing conversation/message APIs and include appropriate editor context when available. See [FullScreenAiPage](apps/web/app/components/FullScreenAiPage.tsx), [AI stream hook](apps/web/src/hooks/useAiStream.ts), and [API AI handlers](apps/api/src/index.ts). |
| Some UI actions are simulations or placeholders | A successful UI state can be mistaken for real deployment/provisioning/billing behavior. | Label demo behavior clearly and connect actions to provisioner/provider APIs before claiming production support. See [AppContext](apps/web/app/context/AppContext.tsx) and the unavailable feature handling in [page.tsx](apps/web/app/page.tsx). |
| Root navigation is mostly frontend state, not deep-linked routes | Refreshing or sharing a URL may not restore the selected product screen. | Define URL routes/deep-link behavior if direct navigation and refresh restoration are required. See [page.tsx](apps/web/app/page.tsx). |

### Backend and service blockers

| Issue | Impact | Evidence / next step |
|---|---|---|
| API requires server infrastructure/configuration | API startup depends on database connectivity and configured JWT material; OAuth/email/AI features additionally need provider configuration. | Provide and verify environment values, database, Redis/storage where needed, and signing keys before starting the API. See [API startup](apps/api/src/index.ts) and [environment validation](apps/api/src/lib/env.ts). |
| API authentication is in place, but workspace authorization is incomplete on some product routes | All `/v1` routes pass through the bearer-token gate except the explicit public allow-list; project/file routes and execution perform membership or ownership checks. However, the current devbox, deployment, and environment-variable handlers include unscoped reads or mutations and do not consistently verify membership in the target project's workspace. | Scope every query/mutation to the authenticated user's workspace/project and require the appropriate membership/role before returning or changing records. Add cross-workspace API tests. See [API authorization middleware](apps/api/src/middleware/auth.ts), [API routes](apps/api/src/index.ts), and [authorization tests](apps/api/src/authorization.test.ts). |
| Socket.IO accepts workspace identity without apparent credential verification | The server lets a client join a workspace room and submit presence/code/cursor events without verifying its access token or workspace membership. API bearer authentication does not protect Socket.IO connections. | Authenticate the socket handshake and authorize workspace joins and every event against the authenticated user. See [Socket.IO server](apps/socket/src/index.ts) and [Socket.IO client](apps/web/src/lib/socket-client.ts). |
| AI has multiple proxy implementations and requires matching service secrets | The editor and Studio use the authenticated Express API, which checks user usage and forwards to `apps/ai`. The AI service protects `/v1` endpoints with `X-Internal-Key`; the separate Cloudflare Worker has its own token/origin checks and is not the web app's current path. A missing or mismatched internal key blocks API-to-AI calls; a missing Anthropic key leaves generation unconfigured. | Keep the AI service private to trusted callers, configure matching `AI_INTERNAL_KEY` values and the provider key, and select/document one supported proxy path. See [legacy AI service](apps/ai/src/index.ts), [API AI handlers](apps/api/src/index.ts), and [AI Worker](apps/ai-worker/src/index.ts). |
| Production integrations need owner-provided secrets and configuration | OAuth, magic-link email, and AI provider calls cannot complete against real providers without their credentials, registered callback URLs, sender setup, and account access. | Configure secrets in the deployment secret store and verify each provider flow; do not put secret keys in browser-exposed variables. |
| Devbox, deployment, and environment-variable APIs persist records but are not provisioning/deployment integrations | Devbox handlers generate placeholder URL/port values and change database status; deployment handlers create placeholder release records rather than invoking a build/deploy pipeline. Environment-variable values are stored in the application database, not a deployment secret manager. | Integrate a real provisioner/deployment platform and secret manager, protect values at rest and in responses, and report asynchronous job status/errors from those providers. Do not equate a created record with a running environment or completed release. See [product API handlers](apps/api/src/index.ts) and [Prisma schema](packages/database/prisma/schema.prisma). |
| Code execution requires operational infrastructure | Editor execution uses the API, Redis rate-limit/cache behavior, and a Docker runtime. Without those dependencies it cannot execute code; API health alone does not establish that the sandbox is usable. | Deploy and health-check the runner and dependencies, retain per-user/file authorization and limits, and exercise the real execution path in staging. See execution handlers in [apps/api/src/index.ts]. |

### Database and persistence blockers

| Issue | Impact | Evidence / next step |
|---|---|---|
| Duplicate project-column migrations | **Resolved in the current worktree.** The two same-timestamp migrations were replaced with one uniquely timestamped migration that adds each `Project` column once using `IF NOT EXISTS`. Fresh deploy, migration status, schema diff, and Prisma validation passed against throwaway PostgreSQL. | Retained migration: [20260928120100_add_project_template_and_privacy](packages/database/prisma/migrations/20260928120100_add_project_template_and_privacy/migration.sql). PR verification is in [.github/workflows/db.yml](.github/workflows/db.yml). |
| OAuth primary-key constraint name differed from Prisma schema | **Resolved in the current worktree.** The schema diff on the fresh database detected the old constraint name after the table rename; a guarded forward migration now aligns it without rewriting prior migration history. | See [20261030000000_rename_oauth_accounts_primary_key](packages/database/prisma/migrations/20261030000000_rename_oauth_accounts_primary_key/migration.sql). |
| Prisma and browser schema/migrations are independent | Migration success in one store does not migrate or synchronize the other. The browser schema also lacks some server-side feature tables. | Establish the authoritative schema for each supported mode and document/implement any required import or sync contract. See [Prisma schema](packages/database/prisma/schema.prisma), [browser schema](apps/web/src/lib/db/schema.ts), and [browser migrations](apps/web/src/lib/db.ts). |
| Browser service ownership is split across parallel implementations | The main app context uses `src/lib/services.ts`; hooks using `useBrowserServices` use `src/lib/browser-services.ts`; `src/services/index.ts` defines another overlapping service set. These implementations create separate singleton lifecycles over browser DB/storage/realtime and can leave consumers observing different service state. | Select one service entry point, migrate its consumers, and remove or clearly isolate unused alternatives. Verify app startup, retry/cleanup, auth, files, chat, and AI through the selected provider. See [main browser services](apps/web/src/lib/services.ts), [hook browser services](apps/web/src/lib/browser-services.ts), [service module](apps/web/src/services/index.ts), and [AppContext](apps/web/app/context/AppContext.tsx). |
| Browser persistence is origin/profile-local | Data is not automatically backed up, shared between users, or available on another device. Browser storage can also be cleared by the user/browser. | Provide export/backup and/or a server sync path if data durability and multi-device access are product requirements. |
| Full database-backed feature integration is not established by migration checks | The new CI job verifies fresh migration deployment and schema parity, but does not exercise every API persistence flow. | Add feature-level database integration coverage where required; keep [.github/workflows/db.yml](.github/workflows/db.yml) as the migration/schema check. |

### Integration, operations, and verification blockers

- **Hybrid runtime requirements:** local API-backed workflows depend on the API;
  database-backed API workflows depend on PostgreSQL; other flows depend on
  Redis, MinIO, Docker, Socket.IO, or AI as applicable. A web-only startup does
  not imply these dependencies are available.
- **CI gates do not configure repository branch protection:** the PR workflow
  runs for pull requests, but whether its result is a required merge check is a
  repository settings decision. Configure branch protection/rulesets to require
  the validation checks before claiming failed migrations, type errors, or
  integration smoke failures block merges.
- **Browser E2E coverage is narrower than the full feature surface:** the
  stable Playwright suite contains three tests and runs in the E2E workflow on
  main pushes and pull requests targeting `main`; the PR validation workflow
  separately runs typecheck, unit tests, migration deployment, API smoke, and
  build. The AI browser test stubs the stream, so it verifies UI stream handling,
  not the real Anthropic/provider path.
- **Web lint is intentionally scoped:** the PR lint step covers non-web
  packages and the changed web tests/fixtures, not every existing web component.
  Full web lint currently reports pre-existing errors in untouched source files;
  that debt remains outside this CI gate.
- **Conflicting setup paths:** repository docs describe both browser-local
  development and the legacy Docker/service stack. Use the instructions for the
  specific flow being tested; keep the root scripts, setup docs, and deployment
  configuration aligned.
- **Email/OAuth/AI are externally gated:** real delivery/provider exchanges
  require valid secrets and provider-side setup. Demo/dev responses are not
  proof of production integration.
- **Provider and browser-runtime verification is incomplete:** local workspace
  typecheck, unit tests, configured lint, web build, and the service smoke were
  verified. Playwright discovery reports exactly three tests, but a local
  browser run was blocked by an already-running non-test API on port 4000.
  Provider-backed OAuth/email/Anthropic calls were not verified with real
  credentials. The PR and E2E workflows should provide clean-runner validation.
  See [Playwright editor report](PLAYWRIGHT_EDITOR_E2E_REPORT.md) and
  [troubleshooting guide](TROUBLESHOOTING.md).

## Suggested order to unblock the end-to-end flow

1. Keep the fresh-database Prisma migration and schema-diff checks green in CI.
2. Decide which features are server-backed versus browser-local; define the
   data ownership/synchronization contract and consolidate browser service
   initialization.
3. Fix AI Studio's endpoint/context flow and choose one production AI proxy
   path; test streaming and error handling end to end.
4. Finish workspace/project authorization on devbox, deployment, and
   environment-variable routes; add authenticated Socket.IO handshake and
   per-event authorization.
5. Restrict the standalone AI service to trusted traffic and protect
   environment-variable secrets; integrate actual compute/deployment/billing
   providers where those product flows are required.
6. Clearly label local/demo/simulated behavior and define what is not
   production-ready.
7. Run migrations, API/web tests, and Playwright E2E against a fully configured
   local stack, then separately verify OAuth, email, AI, and deployment
   integrations in a safe staging environment.

## Validation limits

This guide is based on source inspection and local validation recorded for the
current worktree. `pnpm test`, `pnpm typecheck:stack`, configured lint checks,
`pnpm build`, and `pnpm smoke` passed; the smoke was run against temporary local
API/socket/AI services. Prisma migrations deployed successfully and no pending
migrations remained. `pnpm --filter @devpulse/web exec playwright test --list`
confirmed three browser tests, but a local browser run was blocked by an
already-running non-test API on port 4000. Real OAuth, email, and Anthropic
provider exchanges were not exercised. Runtime findings therefore distinguish
source-confirmed gaps from external setup and verification requirements.

## CI flow and coverage

The current pull-request gate in [.github/workflows/pr.yml](.github/workflows/pr.yml)
runs frozen dependency installation, Prisma client generation, configured lint,
workspace typecheck, unit tests, Prisma migration deployment, the API/socket/AI
service smoke, and the web production build. The independent database workflow
also checks a fresh migration deploy, migration status, seed idempotency,
schema parity, and Prisma validation. The Playwright workflow in
[.github/workflows/e2e.yml](.github/workflows/e2e.yml) installs Chromium through
`pnpm setup:e2e` and runs the three stable browser tests on main pushes and PRs
targeting main.

The service smoke checks API, Socket.IO, and AI health; performs development
login; lists/creates a project; creates and updates a file; checks the version
increment and stale-version `409`; and calls AI chat, accepting an explicit
unconfigured result. It does not substitute for provider-backed AI testing or
the browser E2E suite. Branch protection must require the relevant workflow
checks for them to be merge blockers.

## Related documentation

- [Project blueprint](PROJECT_BLUEPRINT.md) — architecture and browser/legacy transition.
- [Project handoff](PROJECT_HANDOFF.md) — historical setup, implementation status, and test notes.
- [Development guide](DEVELOPMENT.md) — local workflows and configuration.
- [Integration status](INTEGRATION_STATUS.md) — email and AI integration setup/status.
- [Troubleshooting guide](TROUBLESHOOTING.md) — local infrastructure recovery.
- [PR validation workflow](.github/workflows/pr.yml) — migration and service smoke gate.
- [Playwright workflow](.github/workflows/e2e.yml) — Chromium setup and browser gate.
