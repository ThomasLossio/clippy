# Clippy

## Project Description

Clippy is a learning project focused on building a real end-to-end system with AI in mind. The goal is not to prototype isolated prompts, but to practice system design, contracts, persistence, UI, and iterative delivery inside a working monorepo.

The current implementation is deterministic. It does not use an LLM yet. Extraction is handled by a Python pipeline that applies explicit rules to produce structured results.

## What It Does

Clippy takes raw text or markdown and extracts a structured knowledge-base entry with a title, summary, and tags. The API validates the request, calls the worker, and persists each attempt in PostgreSQL.

The web UI lets you submit content, see loading and error feedback, inspect extraction results, browse extraction history, and reprocess previous requests from stored source content.

## Architecture

- `api/`: Fastify + TypeScript + Prisma. Owns HTTP routes, business logic, persistence, and request validation.
- `worker/`: Python deterministic extraction pipeline. Loads, normalizes, extracts, validates, and returns structured output.
- `web/`: Next.js frontend that consumes the API and presents extraction results and history.

Communication between apps is contract-based. The worker and frontend interact with the API through explicit request and response shapes rather than shared internal logic.

## Current State

- Working monorepo with API, worker, frontend, and PostgreSQL persistence
- Deterministic extraction pipeline with improved summary and tag extraction logic
- Extraction history with grouped attempts and reprocessing support
- UI feedback for loading, success, and failure states
- Test-driven development across the system, with contracts and behavior covered by automated tests

## Next Steps

- Introduce hybrid AI capabilities on top of the deterministic baseline
- Improve extraction quality, UX, and observability
- Expand the system carefully while keeping boundaries explicit and testable

## How to Run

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
