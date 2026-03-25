# Frontend (Web) - AGENTS.md

## Objective
Build a minimal, clean UI to interact with the knowledge-base extraction API.

## Stack
- Next.js (App Router)
- TypeScript
- Fetch API (no heavy client libraries initially)

## Architecture
- Keep UI simple and component-based
- Separate API calls into a small client layer
- Do not mix UI logic with API logic

## Features (initial)
- Submit markdown/text for extraction
- Display extraction result (title, summary, tags)
- List previous extractions

## Constraints
- Do not overengineer UI
- Do not introduce state libraries yet
- Keep styling minimal
- Do not duplicate API validation logic

## Workflow
- Use small, focused commits
- Prefer incremental UI development
- Validate integration with real API

## Testing
- Minimal at first; focus on behavior