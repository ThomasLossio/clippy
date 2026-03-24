# Worker Guidelines

## Scope

This file applies only to `worker/`.

The worker is responsible for AI processing and extraction pipelines.

Do not move API transport or persistence responsibilities into the worker.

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
- Tests define the expected worker behavior

For worker changes, prefer testing:
- pipeline stage behavior
- extraction output shape
- validation failures
- fixture-based end-to-end flows

---

## Pipeline Rules

The worker pipeline should follow these stages:
- load
- normalize
- extract
- validate
- output

Keep each stage focused and composable.

Prefer:
- small functions with one responsibility
- explicit stage boundaries
- deterministic transformations where possible
- reusable pipeline components

Avoid:
- collapsing multiple stages into one large function
- hidden side effects between stages
- mixing orchestration and extraction logic in the same place

---

## Structured Outputs

- Always return structured data
- Never return only free text
- Define output contracts clearly
- Validate extracted data before producing final output
- Make failure states explicit and machine-readable

If extraction is uncertain, return structured errors or structured validation results rather than loose text.

---

## Fixture-Based Testing

- Prefer fixtures for documents, payloads, and expected outputs
- Keep fixtures small, realistic, and easy to inspect
- Use fixtures to lock down extraction behavior and regressions
- Separate raw input fixtures from expected normalized or extracted outputs

Tests should make it easy to answer:
- what input was processed
- which stage failed
- what structured output was expected

Do not hide important expectations inside large inline test bodies when a fixture would make the contract clearer.

---

## Environment

- Keep worker environment variables in `worker/.env`
- Maintain `worker/.env.example` as the contract for local setup when needed
- Never hardcode secrets

---

## Local Development

- Use Docker only for local infrastructure when needed
- Run worker code locally unless explicitly requested otherwise
- Do not introduce extra services without a clear requirement

---

## Definition of Done

Worker work is only done when:
- tests exist and pass
- fixtures cover the expected behavior
- outputs are structured and validated
- pipeline responsibilities are clear
- behavior is verified
- the change is committed
