# Architecture

A short map of the codebase for contributors. The full design rationale is in [TASARIM.md](TASARIM.md) (Turkish);
this file is the English overview and only describes how things are today.

## The big picture

Reqster is a local web application wrapped in a desktop window.

```
┌──────────────── desktop window (Tauri, src-tauri/) ────────────────┐
│  WebView ── loads http://127.0.0.1:<port>/ ──┐                      │
└──────────────────────────────────────────────┼──────────────────────┘
                                               ▼
        Node server (packages/server, runs as a sidecar process)
          ├─ serves the React UI (packages/app)
          ├─ /api: collections, variables, history, execute …
          ├─ SQLite file in the user's data folder
          ├─ sends the actual HTTP requests (undici)
          └─ script worker (child process + isolated-vm)
```

- The UI never calls the target API itself. Every request goes UI → `/api/execute` → server → target. This avoids
  CORS and keeps secrets out of the WebView.
- The shell and the UI do not use Tauri IPC. The shell starts the server, waits for a `REQSTER_READY <url>` line on
  its stdout and navigates the window there. The same server also runs headless (Linux archive, Docker).
- Nothing leaves the machine except the requests the user sends and the update check of the desktop shell.

## Repository layout

| Path | What |
|---|---|
| `packages/shared` | Types, constants and zod schemas. The API contract lives here; it depends on nothing. |
| `packages/server` | Fastify server, SQLite storage, request engine, script sandbox, importers and exporters. |
| `packages/app` | React + Vite + zustand UI. |
| `src-tauri` | Desktop shell (Rust, Tauri 2): window, sidecar lifecycle, updater, native dialogs. |
| `launcher` | Packaging: bundles the server into a single executable (Node SEA) and the smoke test. |
| `deploy` | Release script, changelog tooling, Docker image, builder image. |

## Server (`packages/server/src`)

Layers, from the outside in:

- `api/`: thin routes. Validate with zod, call `core/`, return. No business logic.
- `core/`: domain logic (hierarchy resolution, variables, duplication, proxy profiles).
- `db/repositories/`: the only place that contains SQL. Schema changes are numbered files in `db/migrations/`
  and are applied in order at startup.
- `engine/`: the life of one request (below).
- `scripting/`: the sandbox for user scripts (below).
- `importers/`, `exporters/`: Postman v2.1, cURL and the `.reqster.json` bundle. Importers always return a report.
- `security/localGuard.ts`: Host and Origin checks plus a per-session token on `/api`.
- `i18n/`: every message sent to the user, in Turkish and English.

### One request, end to end (`engine/executor.ts`)

1. Resolve the request → folder(s) → collection chain once. Headers defined on the collection and folders are merged
   into the request's own list here (`mergeInheritedHeaders` in `shared`: the closest level wins by name, a disabled row
   switches an inherited header off), so scripts see them.
2. Run pre-request scripts from the collection down to the request. A failing script stops the request.
3. Resolve inherited auth, then interpolate `{{variables}}` (environment → collection → global). This happens after
   the scripts so their changes are visible.
4. Send with undici (`engine/dispatcher.ts`): optional proxy, shared keep-alive pool, redirects, timing probe.
5. Run post-response scripts in reverse order. A failing script does not discard the response.
6. Write a history snapshot with secret values masked, and return the result.

Cancelling aborts the HTTP request and kills a script that is still running.

### Script sandbox (`scripting/`)

User scripts run in a separate child process, inside an `isolated-vm` isolate with time and memory limits and no
access to the network, the file system or `require`. A child process is used rather than a worker thread so that a
native crash cannot take the server down.

- Data goes in and comes out as copies; no live references are shared.
- The script API is `rq.*`; `pm.*` is a compatibility layer on top of it that throws a clear error for anything
  unsupported.
- `rq.sendRequest` is the one bridge out: the worker asks the host over IPC, and the host performs the request.

## UI (`packages/app/src`)

- `stores/appStore.ts`: a single zustand store. Each open tab carries its own draft, dirty flag and response.
- `features/`: vertical slices (`request-builder`, `response-viewer`, `collections`, `environments`, …).
- `components/`: shared pieces. The code editor is CodeMirror 6 and must be imported through `LazyCodeEditor`. Script autocomplete (`scriptCompletion.ts`) reads the API description in `packages/shared/src/scriptApi.ts`; when you add or remove an `rq.*` / `pm.*` member in the sandbox, update that file too (`npm run check:script-api` compares the two).
- `locales/tr.ts` and `en.ts`: every visible text. A missing key fails the typecheck.
- `styles.css`: theme tokens. Components do not hard-code colors.

## Data

One SQLite file (`reqster.db`) in the data folder: `%APPDATA%\Reqster`, `~/Library/Application Support/Reqster` or
`~/.local/share/Reqster`; override with `REQSTER_DATA_DIR`.

- `collections → folders (tree) → requests`; header and parameter lists are JSON columns.
- `variables`: one table for the three scopes (environment, collection, global).
- `history`: snapshots without foreign keys, so entries survive when a request is deleted.
- Full response bodies are kept as temporary files under `tmp/responses/` and are cleared at startup.

## Desktop shell (`src-tauri/src`)

| File | Role |
|---|---|
| `lib.rs` | Starts the sidecar, waits for READY, creates the window, stops the sidecar on exit. |
| `update.rs` | Update check at startup and every 24 hours; honours the app's proxy and TLS settings and the update channel (stable or preview). |
| `download.rs` | "Save as" dialog for exported files. |
| `picker.rs` | Native file picker, requested by the server over stdout. |
| `logging.rs` | `shell.log` in the data folder, including panics. |

## Build, test and release

- `npm run typecheck` checks all packages. There is no unit test suite yet.
- `launcher/package.mjs` produces the packaged server; `launcher/smoke.mjs` starts it and exercises the API, the
  sidecar contract and the local guard. CI runs both on every push and pull request.
- A `v*` tag builds Windows, macOS and Linux packages and publishes a GitHub Release (`.github/workflows/release.yml`).
  Update packages are signed with minisign; the installers are not code-signed yet.

## Rules that are easy to break

- No SQL outside `db/repositories/`; no logic in routes.
- Multi-step writes run in one transaction.
- Secret variable values never reach history, logs or exports in plain text.
- User scripts never run in the main process, and never through `node:vm` or `eval`.
- A form-data file is read from disk only when the user's own request names that path; a script cannot add or change it.
- No new outgoing network calls, accounts or telemetry.
