# CLAUDE.md

Askbase is a multi-tenant AI knowledge base SaaS (demo project, work in progress): teams upload documents and get an AI assistant that answers questions with links to the sources. See [README.md](README.md) and [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md).

## Working rules

s

- **Talk to the user in the same language they use to communicate with you.**.
- **Write code, comments, commit messages, docs, issues and PRs only in English**, unless told otherwise.
- **Comments only where they carry information the code cannot**: contracts, invariants, edge cases, security or timing constraints, and why a non-obvious choice was made. Do not add comments that restate what the code plainly does, and no empty or placeholder comments. The existing code (`WorkspaceDb`, `AuthService`, `auth.dto.ts`) shows the intended style.
- **Commits follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)**: `<type>(<scope>): <description>`.
  - Types: `feat`, `fix`, `docs`, `refactor`, `test`, `ci`, `chore`.
  - Put the scope in parentheses when the work is in one sub-package: `api`, `web`, `db`. Omit it for repo-wide changes (`ci: ...`, `chore: ...`).
  - Mark breaking changes with `!`: `feat(api)!: rename the documents endpoint`.
  - End every commit message with a co-authorship trailer naming the model you run as, e.g.:
    ```text
    feat(api): add document upload endpoint

    Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
    ```
- Commit or push only when asked.

## Repository layout

pnpm 9 monorepo, Node.js 24, TypeScript 6. Shared dependency versions live in the `catalog` of [pnpm-workspace.yaml](pnpm-workspace.yaml); packages reference them as `"catalog:"`.

| Path          | Package | What                                                              |
| ------------- | ------- | ----------------------------------------------------------------- |
| `apps/api`    | `api`   | NestJS 12 on Express, ESM. Port 3001 in Docker                    |
| `apps/web`    | `web`   | Next.js 16, React 19 with React Compiler, Tailwind CSS 4          |
| `packages/db` | `db`    | Drizzle ORM schema, client, migrations and seed for PostgreSQL 17 |

## Commands

Run from the repo root.

| Command                                    | What                                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `pnpm dev` / `pnpm dev:down` / `dev:reset` | Start / stop / stop and wipe volumes of the Docker Compose stack                        |
| `pnpm totalcheck:ci`                       | lint + typecheck + format check + build + unit tests. Run it before declaring work done |
| `pnpm lint` / `typecheck` / `build`        | Across all packages                                                                     |
| `pnpm format` / `format:check`             | Prettier (single quotes, trailing commas)                                               |
| `pnpm --filter api test:unit`              | API unit tests, no database needed (this is what CI runs)                               |
| `pnpm --filter api test:integration`       | Needs the running Compose stack (API on :3001, DB on :5433, seeded)                     |
| `pnpm db:generate`                         | Generate a migration from `packages/db/src/schema.ts`                                   |
| `pnpm db:migrate` / `db:seed` / `db:psql`  | Run in Docker against the Compose database                                              |

Local checks need `pnpm install` on the host; the Compose stack installs its own dependencies into Docker volumes.

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on PRs to `main`: lint, typecheck, build, then `test:ci` (unit tests only).

## API (`apps/api`)

- **ESM with `nodenext`**: relative imports must end in `.js` (`./app.module.js`). `@/*` maps to `src/*`.
- **Module layout**: `src/modules/<name>/` with `<name>.module.ts`, `controllers/`, `services/`, `dtos/`, `types/types.ts`, `utils/utils.ts`, and an `index.ts` that is the module's public API.
- **Module boundaries are lint-enforced** (Oxlint, [.oxlintrc.json](apps/api/.oxlintrc.json)): import another module only through `@/modules/<name>/index.js`, never its internals or via `../../`. Tests are exempt.
- **Validation**: a global `ValidationPipe` is registered in `AppModule` with `whitelist`, `forbidNonWhitelisted` and `transform`, so unknown body fields return 400. Controllers must import DTO classes as values, not with `import type`, or validation silently stops working.
- **Versioning**: all routes are served under `/v1` (URI versioning in [app.setup.ts](apps/api/src/app.setup.ts), shared by `main.ts` and e2e tests).
- **Responses**: the global `SuccessResponseInterceptor` ([src/common/](apps/api/src/common/)) sends every successful HTTP response as `{ success: true, data?, meta? }`.
  - Handlers return an `ApiResult<D, M>` (`{ data, meta? }`) and declare it as their return type: every other field of the returned object is dropped, so a bare value would arrive as `{ success: true }`.
  - Mark Server-Sent Events and non-JSON handlers (or their controller) with `@RawResponse()`. `StreamableFile` and non-HTTP transports are never wrapped.
  - Errors keep NestJS's default `{ statusCode, message, error }` body for now.
- **Env vars**: loaded and validated once, by `ConfigModule.forRoot` in `AppModule`, against the schema in [config/env.ts](apps/api/src/config/env.ts): `DATABASE_URL`, `JWT_SECRET` (required), `PORT` (default 3001). Missing or invalid ones fail at startup.
  - Read them through the global `ConfigService<EnvironmentVariables, true>`, never `process.env`. Oxlint's `node/no-process-env` enforces this outside `src/config/`.
  - Outside Docker they come from the repo-root `.env` (copy [.env.example](.env.example)). Variables already in the environment, such as the ones `compose.yaml` sets, win over the file.
  - A new variable goes into `EnvironmentVariables` (and the object `validateEnv` returns), `.env.example` and `compose.yaml`.
  - `CORS_ORIGIN` is set in `compose.yaml` but not used yet.
- **Auth**: email/password with bcrypt and a 1h HS256 JWT. Keep login responses identical (message and timing) for unknown email and wrong password, and keep the 72-byte bcrypt password limit.

## Database and tenant isolation

- Apps import query helpers (`eq`, `and`, `sql`, ...) from `db`, never from `drizzle-orm` directly.
- `db` exports types from `src/` but runtime code from `dist/`: build it (`pnpm --filter db build`, or `pnpm build`) before running the API or its tests outside Docker. In Docker, `db-watch` rebuilds it.
- **Roles**: the API connects as `app_user` (no superuser, no `BYPASSRLS`), so RLS applies. Migrations and seed run as the owner `app` and bypass RLS.
- **Tenant isolation is enforced by Postgres RLS** on workspace-scoped tables (`documents`), keyed on the `app.workspace_id` setting:
  - Use `WorkspaceDb.run(workspaceId, fn)` for workspace-scoped data. It sets the workspace for that transaction only. It does **not** check membership: callers must verify that the user belongs to the workspace first.
  - Use `WorkspaceDb.runUnscoped(fn)` only for tables without RLS (`users`, `workspaces`, `memberships`). Scoped tables return no rows there.
  - Every new workspace-scoped table needs a `workspace_id` column and a `pgPolicy` like `documents_workspace_isolation` in [schema.ts](packages/db/src/schema.ts).
- **Schema changes**: edit `schema.ts`, run `pnpm db:generate`, and commit the generated SQL and `drizzle/meta` snapshot together. Do not edit already-applied migrations.

## Tests

- API tests are plain JavaScript in `apps/api/test/**/*.js` (Vitest with globals: `describe`, `it`, `vi`, `expect`), split into `unit/` and `integration/`. `*.e2e-spec.ts` files use the separate `test:e2e` config.
- Unit tests construct services directly with stubbed dependencies; they must not need a database or network.
- Integration tests hit the running API over HTTP and clean up every row they create (unique email domain per run).
- Write tests for boundary conditions and contracts (validation limits, error status codes, isolation), not only the happy path.

## Web (`apps/web`)

This Next.js version has breaking changes compared to older ones. Before writing web code, read [apps/web/AGENTS.md](apps/web/AGENTS.md) and the relevant guide in `apps/web/node_modules/next/dist/docs/`. `next.config.ts` enables `cacheComponents`, `partialPrefetching` and `reactCompiler`. Lint is ESLint (`eslint-config-next`).
