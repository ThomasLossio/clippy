# API Guidelines

## Scope

This file applies only to `api/`.

The API is responsible for:
- HTTP transport
- business logic
- persistence

Do not move worker responsibilities into the API.

---

## Development Workflow

Always follow this order:

1. Understand the requirement
2. Define or update tests first
3. Implement the minimal solution
4. Refactor if needed
5. Validate behavior
6. Commit

Do not skip steps.

---

## TDD Rules

- Write tests before implementation
- Start with at least one failing test
- Do not change tests only to force a pass
- Tests define the expected API behavior

For API work, prefer testing:
- service behavior
- route contracts
- validation and error handling

---

## Architecture

- Use Fastify + TypeScript + Prisma
- Keep route handlers thin
- Put business rules in services
- Keep persistence concerns separated from HTTP concerns
- Prefer small, focused modules

Routes should:
- parse input
- validate input with Zod
- call services
- map service results to HTTP responses

Routes should not:
- contain business rules
- build Prisma queries inline when avoidable
- duplicate validation or transformation logic

Services should:
- be reusable
- contain business logic
- be easy to test independently from Fastify

---

## Prisma Rules

- Prisma access must be controlled
- Centralize Prisma usage behind clear boundaries
- Avoid spreading raw Prisma calls across unrelated files
- Keep queries explicit and readable
- Validate schema and migrations against the local Dockerized PostgreSQL database

When changing persistence:
- update the Prisma schema intentionally
- run or create migrations as needed
- verify the change against the local database

Do not:
- hardcode connection strings
- bypass Prisma structure with ad hoc database access
- mix transport logic into persistence code

---

## Environment

- Keep API environment variables in `api/.env`
- Maintain `api/.env.example` as the contract for local setup
- `DATABASE_URL` must match the Docker Compose PostgreSQL defaults
- Validate environment variables at startup
- Never hardcode secrets

Use Zod for:
- route input validation
- environment variable validation

---

## Local Development

- Use Docker Compose for local PostgreSQL
- Application code should run locally unless explicitly requested otherwise
- Keep local infrastructure minimal
- Do not add extra services without a clear requirement

`api/.env.example` should stay aligned with the Compose database settings.

---

## Definition of Done

API work is only done when:
- tests exist and pass
- service boundaries are clear
- Prisma changes are validated
- behavior is verified
- the change is committed
