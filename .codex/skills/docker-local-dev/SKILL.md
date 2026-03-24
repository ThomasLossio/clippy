---
name: docker-local-dev
description: Create or update the local Docker setup for development infrastructure
---

## Steps
1. Inspect current local environment files
2. Create or update docker-compose.yml
3. Keep services minimal
4. Align environment variables with application .env.example
5. Explain how to start and stop services

## Rules
- Prefer PostgreSQL as the first service
- Do not containerize everything unless explicitly requested
- Do not add Redis, queues, or extra services without need