# Clippy Monorepo

## Philosophy

This project follows a spec-driven and test-driven workflow.

The human defines:
- what should be built
- the constraints
- the architecture

The agent defines:
- how to implement

Never invert this responsibility.

---

## Development Workflow

Always follow this order:

1. Understand the requirement
2. Define or update tests (TDD)
3. Implement the minimal solution to pass tests
4. Refactor if needed
5. Validate behavior
6. Commit

Do not skip steps.

---

## TDD Rules

- Tests must be written before implementation
- Never implement without at least one failing test
- Do not modify tests just to make them pass
- Tests define the contract

---

## Code Quality

- Prefer small, focused functions
- Avoid large files (>300 lines)
- Keep separation of concerns
- No business logic in route handlers
- Services must be reusable

---

## Refactoring

- Refactor continuously
- Remove duplication (DRY)
- Simplify before adding complexity
- Do not accumulate technical debt

---

## Version Control

- Every change must result in a commit
- Commits must be small and isolated
- Commit messages must be clear:

  - feat:
  - fix:
  - refactor:
  - chore:
  - test:

- Never commit unrelated changes
- Never push automatically

---

## Code Review Mindset

Before committing, review:

- Does this code follow project patterns?
- Is the responsibility clear?
- Is anything duplicated?
- Is it testable?
- Would I understand this in 3 months?

---

## Monorepo Structure

- api/: HTTP layer + business logic + persistence
- worker/: AI processing and extraction pipelines
- web/ → frontend (Next.js)

Do not mix responsibilities.

---

## API Rules

- Fastify + TypeScript + Prisma
- Routes must be thin
- Services contain business logic
- Prisma access must be controlled

---

## Worker Rules

- Python pipeline:
  - load
  - normalize
  - extract
  - validate
  - output

- Always return structured data
- Never return only free text

---

## Environment

- Each app has its own .env
- Never hardcode secrets

---

## Local Development Environment

- Use Docker for local infrastructure when possible
- Prefer docker-compose for PostgreSQL and supporting services
- Application code may run locally outside containers unless explicitly requested
- Keep environment variables aligned with docker-compose defaults
- Do not introduce unnecessary services

---

## Constraints

- Do not introduce unnecessary dependencies
- Do not restructure the project without reason
- Do not implement multiple features at once

---

## Expected Behavior From Agent

- Think before writing code
- Prefer minimal working solutions
- Ask for clarification if requirements are unclear
- Always explain changes

---

## Definition of Done

A task is only complete when:

- tests exist and pass
- code is readable
- behavior is validated
- commit is created

## Boundaries

- API must not contain worker logic
- Worker must not depend on API
- Web must consume API only (never call worker directly)
- All cross-boundary communication must use explicit contracts

## Contracts

- All integrations between apps must use explicit request/response contracts
- Contracts must be validated at boundaries
- Contracts must be tested (unit or integration)

## Development Philosophy

- Prefer simple, synchronous solutions first
- Avoid premature infrastructure (queues, async jobs, etc)
- Keep systems deterministic and testable
- Introduce complexity only when required by real use

## Observability

- All operations must be traceable via request_id
- Log meaningful events without leaking sensitive data