# Clippy

## About

This project is part of my journey to learn how to build real systems using AI tools (like Codex and agents).

Instead of isolated examples, the goal is to design and evolve a complete system with real constraints:
API, worker, frontend, persistence, and integration.

Everything here is intentionally built step by step, focusing on clarity, structure, and continuous evolution.

Clippy is a monorepo learning project for building a real AI-assisted system end to end. The goal is practical experimentation: using Codex and other agents, test-driven development, explicit contracts, and small iterative changes to ship something concrete instead of only discussing architecture in theory.

The current system extracts structured knowledge-base entries from raw text, persists the results, and exposes them through an API and a small web UI.

## Purpose

This repository is used to learn by building:

- a real backend with persistence and API contracts
- an isolated Python worker for deterministic extraction
- a frontend that consumes the API like a normal product client
- a development workflow centered on TDD, small commits, and agent-assisted implementation

The emphasis is experimentation with working software. Ideas are validated through code, tests, and real integration points.

## Monorepo Structure

```text
clippy/
+-- api/     Fastify API, Prisma models, PostgreSQL persistence
+-- worker/  Python extraction pipeline
+-- web/     Next.js frontend
`-- docker-compose.yml  Local PostgreSQL
```

### Responsibilities

- `api/`: owns HTTP transport, business logic, persistence, OpenAPI generation, request tracing, and logging
- `worker/`: owns text loading, normalization, extraction, validation, and structured output generation
- `web/`: owns the user interface and consumes the API only

## System Flow

```text
User -> Web (Next.js) -> API (Fastify) -> Worker (Python pipeline)
                                      -> PostgreSQL
```

Flow summary:

1. The user submits text from the web UI or directly to the API.
2. The API validates the request, assigns or propagates `request_id`, and calls the Python worker.
3. The worker returns structured data: title, summary, and tags.
4. The API persists the extraction result in PostgreSQL.
5. The web and API can list, inspect, and reprocess previous extractions.

## Current Features

- Extract structured data from text
- Persist extraction results in PostgreSQL
- Reprocess a previous extraction by `request_id`
- List and filter persisted extractions
- Generate OpenAPI documentation
- Trace requests and log meaningful events with `x-request-id`

## Tech Stack

- **Backend:** Node.js, TypeScript, Fastify, Prisma, PostgreSQL  
- **Worker:** Python  
- **Frontend:** Next.js, React  
- **Infrastructure:** Docker Compose

## Getting Started

### 1. Start the database

```bash
docker compose up -d
```

This starts PostgreSQL on `localhost:5432` with the defaults used by the API.

### 2. Run the API

From `api/`:

```bash
npm install
npm run prisma:generate
npm run prisma:db:push
npm run dev
```

The API runs on `http://localhost:3000`.

Default local environment:

- `DATABASE_URL=postgresql://clippy:clippy@localhost:5432/clippy?schema=public`
- `PORT=3000`

### 3. Run the web app

From `web/`:

```bash
npm install
npm run dev
```

The web app runs on `http://localhost:3001` and proxies `/knowledge-base/*` requests to the API at `http://localhost:3000`.

If needed, set:

```bash
API_BASE_URL=http://localhost:3000
```

### 4. Test the extraction flow

Option A: use the UI

1. Open `http://localhost:3001`
2. Paste markdown or plain text
3. Click `Extract`

Option B: call the API directly

```bash
curl -X POST http://localhost:3000/knowledge-base/extract \
  -H "content-type: application/json" \
  -H "x-request-id: req_demo" \
  -d '{
    "request_id": "req_demo",
    "source": {
      "type": "text",
      "content": "Getting Started With Clippy\n\nClippy helps teams organize reusable knowledge into concise, searchable entries.\n\nTags: onboarding, knowledge-base, internal-tools"
    }
  }'
```

Expected response shape:

```json
{
  "request_id": "req_demo",
  "status": "ok",
  "data": {
    "title": "Getting Started With Clippy",
    "summary": "Clippy helps teams organize reusable knowledge into concise, searchable entries.",
    "tags": ["onboarding", "knowledge-base", "internal-tools"]
  }
}
```

## API Overview

Key endpoints:

- `POST /knowledge-base/extract`: extract structured data from input text and persist the result
- `GET /knowledge-base/extractions`: list persisted extractions with optional pagination and status filtering
- `GET /knowledge-base/extractions/:requestId`: fetch the latest persisted extraction for a request
- `POST /knowledge-base/extractions/:requestId/reprocess`: re-run extraction using the last stored source content

OpenAPI JSON is available at:

```text
OpenAPI spec:
- http://localhost:3000/documentation/json
```

## Development Approach

This repository follows a practical, disciplined workflow:

- TDD first: define or update tests before implementation
- Small commits: keep changes focused and reviewable
- `AGENTS.md` guided work: the human defines what and constraints; the agent defines how
- Contract-first integration: boundaries between `api`, `worker`, and `web` use explicit request/response contracts

## Monorepo Philosophy

Boundaries are intentional:

- The API does not contain worker logic
- The worker is isolated and returns structured output only
- The web consumes the API only and never calls worker code directly
- Cross-app integration should happen through validated contracts, not implicit coupling

This keeps the system easier to test, reason about, and evolve.

## Future Improvements

- Asynchronous processing for longer-running extraction jobs
- Richer extraction schemas and validation rules
- Better listing and browsing UX in the web app
- AI-assisted enhancements beyond deterministic extraction
