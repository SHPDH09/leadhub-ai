# LeadHub (leadhubweb.io) — Architecture Documentation

Production-grade AI-powered Lead Discovery and Lead Generation SaaS platform.

## Status

**Current phase:** Pre-implementation architecture review  
**Awaiting:** Stakeholder approval before Phase 1 implementation

## Documents

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](./architecture/ARCHITECTURE.md) | Master architecture: system design, AWS, API, queues, discovery, verification, scoring, security, scaling |
| [DATABASE_SCHEMA.md](./architecture/DATABASE_SCHEMA.md) | ERD, table definitions, indexes, partitioning strategy |
| [FOLDER_STRUCTURE.md](./architecture/FOLDER_STRUCTURE.md) | Monorepo layout for frontend, backend, workers, infra |
| [DEVELOPMENT.md](./architecture/DEVELOPMENT.md) | Environment variables, local setup, production deployment |

## Quick Reference

```
User → Next.js → FastAPI API → PostgreSQL / Redis
                              ↓
                         AWS SQS Job Queue
                              ↓
                    Worker Services (discovery → verify → score)
                              ↓
                         Lead Database → API → Frontend
```

## Assumptions Requiring Approval

See [ARCHITECTURE.md § Assumptions](./architecture/ARCHITECTURE.md#assumptions-requiring-approval) for documented architectural decisions that need stakeholder sign-off.
