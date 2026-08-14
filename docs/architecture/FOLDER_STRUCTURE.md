# Folder Structure

Monorepo layout optimized for independent deployable services, shared contracts, and infrastructure-as-code.

```
leadhub/
├── README.md
├── .github/
│   └── workflows/
│       ├── ci-frontend.yml
│       ├── ci-backend.yml
│       ├── ci-workers.yml
│       └── deploy-staging.yml
│
├── docs/
│   └── architecture/              # This documentation set
│
├── packages/
│   └── shared-contracts/            # OpenAPI specs, shared Zod/Pydantic JSON schemas
│       ├── openapi/
│       │   └── leadhub-api-v1.yaml
│       └── schemas/
│           ├── lead_search_spec.json
│           ├── filter_ast.json
│           └── lead_score_components.json
│
├── apps/
│   ├── web/                       # Next.js frontend (App Router)
│   │   ├── src/
│   │   │   ├── app/               # Routes: dashboard, searches, leads, admin
│   │   │   ├── components/        # shadcn/ui + domain components
│   │   │   ├── features/          # Feature modules (searches, leads, jobs, auth)
│   │   │   ├── hooks/
│   │   │   ├── lib/               # API client, auth, utils
│   │   │   ├── stores/
│   │   │   └── types/             # Zod-inferred TypeScript types
│   │   ├── public/
│   │   ├── tailwind.config.ts
│   │   ├── next.config.ts
│   │   └── package.json
│   │
│   └── api/                       # FastAPI application (thin HTTP layer)
│       ├── app/
│       │   ├── main.py
│       │   ├── core/              # Config, security, dependencies, middleware
│       │   ├── api/
│       │   │   └── v1/
│       │   │       ├── router.py
│       │   │       └── endpoints/ # auth, orgs, searches, jobs, leads, admin
│       │   ├── services/          # Business logic (no I/O in endpoints)
│       │   ├── repositories/      # SQLAlchemy data access
│       │   ├── schemas/           # Pydantic request/response models
│       │   ├── models/            # SQLAlchemy ORM models
│       │   └── db/
│       │       ├── session.py
│       │       └── migrations/    # Alembic
│       ├── tests/
│       ├── alembic.ini
│       ├── pyproject.toml
│       └── Dockerfile
│
├── workers/                       # Background job processors (separate deployables)
│   ├── orchestrator/              # Job state machine, stage dispatch
│   │   ├── app/
│   │   │   ├── consumer.py        # SQS long-poll consumer
│   │   │   ├── stages/            # discover, normalize, dedupe, verify, score
│   │   │   └── handlers/
│   │   └── Dockerfile
│   │
│   ├── discovery/                 # Source adapter execution (horizontally scaled)
│   │   ├── app/
│   │   │   ├── adapters/          # One module per permitted source
│   │   │   │   ├── base.py
│   │   │   │   ├── registry.py
│   │   │   │   ├── google_places/
│   │   │   │   ├── user_import/
│   │   │   │   └── public_directory/
│   │   │   └── runner.py
│   │   └── Dockerfile
│   │
│   ├── enrichment/                # Normalization, dedup, light verification
│   └── scoring/                   # Qualification + scoring (AI only when needed)
│
├── libs/                          # Shared Python libraries
│   ├── leadhub-core/              # Domain models, filter engine, scoring formulas
│   │   ├── leadhub_core/
│   │   │   ├── filters/
│   │   │   ├── dedup/
│   │   │   ├── verification/
│   │   │   ├── scoring/
│   │   │   └── nlp/               # NL → structured spec (LLM wrapper)
│   │   └── pyproject.toml
│   │
│   └── leadhub-observability/     # Logging, tracing, metrics helpers
│
├── infra/
│   ├── terraform/                 # AWS infrastructure (or CDK alternative)
│   │   ├── modules/
│   │   │   ├── vpc/
│   │   │   ├── rds/
│   │   │   ├── elasticache/
│   │   │   ├── sqs/
│   │   │   ├── s3/
│   │   │   ├── ecs/
│   │   │   ├── alb/
│   │   │   └── secrets/
│   │   ├── environments/
│   │   │   ├── staging/
│   │   │   └── production/
│   │   └── README.md
│   │
│   └── docker/
│       ├── docker-compose.yml     # Local dev: postgres, redis, localstack
│       └── docker-compose.test.yml
│
├── scripts/
│   ├── seed_dev_data.py
│   ├── run_migrations.sh
│   └── generate_openapi.sh
│
└── Makefile                       # Common dev commands
```

## Service Boundaries

| Service | Responsibility | Sync HTTP? |
|---------|----------------|------------|
| `apps/web` | UI, SSR, client state | Yes (to API) |
| `apps/api` | Auth, CRUD, job creation, read APIs | Yes |
| `workers/orchestrator` | Job stage transitions, idempotency | No |
| `workers/discovery` | Source adapter execution | No |
| `workers/enrichment` | Normalize, dedupe, basic verify | No |
| `workers/scoring` | Qualify, score, semantic match | No |

## Design Rationale

- **Monorepo** — Shared schemas between Zod (frontend) and Pydantic (backend) via JSON Schema in `packages/shared-contracts`.
- **Separate worker images** — Discovery workers scale independently from API; blast radius isolation.
- **`libs/leadhub-core`** — Filter engine, dedup, scoring are pure domain logic testable without HTTP/DB.
- **No scraping logic in API** — API only enqueues work and serves results.
