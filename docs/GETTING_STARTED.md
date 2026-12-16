# Getting started

**AI Knowledge Base SaaS (demo project).** A multi-tenant SaaS where teams upload their documents and get an AI assistant that answers questions with links to the sources.

## Language

The primary language of this repository is English. Use it for code, comments, documentation, commit messages, issues, and pull requests.

## Commits

Commit messages must follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```text
<type>[optional scope]: <description>
```

Common types:

| Type       | Use for                                             |
| ---------- | --------------------------------------------------- |
| `feat`     | A new feature                                       |
| `fix`      | A bug fix                                           |
| `docs`     | Documentation only                                  |
| `refactor` | A code change that neither fixes nor adds a feature |
| `test`     | Adding or updating tests                            |
| `ci`       | CI configuration                                    |
| `chore`    | Maintenance, such as tooling or dependencies        |

Examples:

```text
feat(api): add document upload endpoint
fix(web): show an error when sign-in fails
ci: add pull request checks workflow
```

Mark a breaking change with `!` before the colon, for example `feat(api)!: rename the documents endpoint`.

## Tech stack

The repository is a pnpm monorepo with two apps: `apps/web` and `apps/api`.

| Area       | Technologies                                                 |
| ---------- | ------------------------------------------------------------ |
| Web        | Next.js 16, React 19 with React Compiler, Tailwind CSS 4     |
| API        | NestJS 12 on Express                                         |
| Language   | TypeScript 6                                                 |
| Runtime    | Node.js 24                                                   |
| Tests      | Vitest and Supertest (API)                                   |
| Linting    | ESLint (web), Oxlint (API)                                   |
| Formatting | Prettier                                                     |
| Local dev  | Docker Compose                                               |
| CI         | GitHub Actions: lint, type check, and build on pull requests |
