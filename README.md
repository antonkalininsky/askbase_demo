# Askbase

**AI Knowledge Base SaaS (demo project).** A multi-tenant SaaS where teams upload their documents and get an AI assistant that answers questions with links to the sources.

> **Status:** work in progress. The project is developed in the open.

## Tech stack

- **Web:** Next.js, React, Tailwind CSS
- **API:** NestJS
- **Tooling:** TypeScript, pnpm workspaces, Docker Compose, GitHub Actions

## Requirements

- [Docker](https://docs.docker.com/get-docker/) with Compose v2
- [Node.js](https://nodejs.org/) 24 or later
- [pnpm](https://pnpm.io/installation) 9.15.0

## Quick start

```bash
git clone https://github.com/antonkalininsky/askbase_demo.git
cd askbase_demo
pnpm dev
```

This starts both apps in Docker and installs their dependencies inside the containers:

- Web (Next.js): http://localhost:3000
- API (NestJS): http://localhost:3001

To stop the containers, run `pnpm dev:down`. To also delete their volumes, including installed dependencies, run `pnpm dev:reset`.

### Environment variables

Docker Compose sets everything the apps need, so `pnpm dev` works without a `.env` file. To run the API on your machine instead, against the Compose database, create a `.env` in the repo root:

```bash
cp .env.example .env
```

The API validates these variables at startup and refuses to start if one is missing or invalid.

### Code checks

These commands run on your machine, so install the dependencies locally first:

```bash
pnpm install
```

| Command                  | Description                   |
| ------------------------ | ----------------------------- |
| `pnpm lint`              | Lint all apps                 |
| `pnpm typecheck`         | Type-check all apps           |
| `pnpm build`             | Build all apps                |
| `pnpm format`            | Format the code with Prettier |
| `pnpm --filter api test` | Run the API unit tests        |

## License

[MIT](LICENSE)
