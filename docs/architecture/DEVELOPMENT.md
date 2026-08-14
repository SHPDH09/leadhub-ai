# Development & Deployment Guide

Environment variables, local development setup, and production deployment plan.

---

## Environment Variables

### API Service (`apps/api`)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `APP_ENV` | Yes | Environment name | `development`, `staging`, `production` |
| `APP_NAME` | Yes | Service identifier | `leadhub-api` |
| `DEBUG` | No | Debug mode (never true in prod) | `false` |
| `LOG_LEVEL` | No | Logging level | `INFO` |
| `API_HOST` | No | Bind host | `0.0.0.0` |
| `API_PORT` | No | Bind port | `8000` |
| `API_CORS_ORIGINS` | Yes | Comma-separated allowed origins | `http://localhost:3000` |
| `SECRET_KEY` | Yes | JWT signing key (32+ bytes) | From Secrets Manager in prod |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | JWT access TTL | `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | Refresh token TTL | `7` |
| `DATABASE_URL` | Yes | Async PostgreSQL URL | `postgresql+asyncpg://...` |
| `DATABASE_POOL_SIZE` | No | Connection pool size | `20` |
| `DATABASE_MAX_OVERFLOW` | No | Pool overflow | `10` |
| `REDIS_URL` | Yes | Redis connection | `redis://localhost:6379/0` |
| `AWS_REGION` | Yes | AWS region | `ap-south-1` |
| `AWS_ACCESS_KEY_ID` | Dev only | Local AWS creds | Use IAM role in prod |
| `AWS_SECRET_ACCESS_KEY` | Dev only | Local AWS creds | Use IAM role in prod |
| `SQS_DISCOVERY_QUEUE_URL` | Yes | Discovery queue | |
| `SQS_NORMALIZE_QUEUE_URL` | Yes | Normalize queue | |
| `SQS_DEDUPLICATE_QUEUE_URL` | Yes | Dedup queue | |
| `SQS_VERIFY_QUEUE_URL` | Yes | Verify queue | |
| `SQS_SCORE_QUEUE_URL` | Yes | Score queue | |
| `SQS_EXPORT_QUEUE_URL` | Yes | Export queue | |
| `S3_EXPORTS_BUCKET` | Yes | Export bucket name | |
| `S3_EVIDENCE_BUCKET` | Yes | Evidence bucket name | |
| `S3_RAW_INGEST_BUCKET` | Yes | Raw ingest bucket | |
| `LLM_PROVIDER` | Yes | `openai` or `anthropic` | `openai` |
| `LLM_API_KEY` | Yes | LLM API key | From Secrets Manager |
| `LLM_MODEL` | No | Default model | `gpt-4o-mini` |
| `LLM_MAX_RETRIES` | No | NL parse retries | `2` |
| `SENTRY_DSN` | Prod | Error tracking | |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | No | Tracing endpoint | |
| `RATE_LIMIT_API_PER_MINUTE` | No | Default API rate limit | `100` |
| `RATE_LIMIT_AI_PARSE_PER_HOUR` | No | NL parse limit per org | `50` |

### Web Frontend (`apps/web`)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Yes | API base URL | `http://localhost:8000` |
| `NEXT_PUBLIC_APP_URL` | Yes | Frontend URL | `http://localhost:3000` |
| `NEXTAUTH_SECRET` | Yes | Session encryption | Random 32+ bytes |
| `NEXTAUTH_URL` | Yes | Auth callback base | `http://localhost:3000` |

### Worker Services (`workers/*`)

| Variable | Required | Description |
|----------|----------|-------------|
| `APP_ENV` | Yes | Environment |
| `DATABASE_URL` | Yes | Same as API |
| `REDIS_URL` | Yes | Same as API |
| `AWS_REGION` | Yes | AWS region |
| `SQS_*_QUEUE_URL` | Yes | Relevant queue per worker |
| `S3_*_BUCKET` | Yes | S3 buckets |
| `LLM_API_KEY` | Scoring worker | For semantic qualification |
| `WORKER_CONCURRENCY` | No | Parallel task count (default: 4) |
| `WORKER_VISIBILITY_TIMEOUT` | No | SQS visibility seconds |

### Source Adapter Credentials (per source, Secrets Manager in prod)

| Variable | Source | Notes |
|----------|--------|-------|
| `GOOGLE_PLACES_API_KEY` | Google Places | Official API only |
| `LINKEDIN_API_*` | LinkedIn | If licensed API used |

### Terraform / Infra

| Variable | Description |
|----------|-------------|
| `TF_VAR_environment` | staging / production |
| `TF_VAR_domain_name` | leadhubweb.io |
| `TF_VAR_db_instance_class` | db.r6g.large |
| `TF_VAR_redis_node_type` | cache.r6g.large |

---

## Local Development Setup

### Prerequisites

- Docker & Docker Compose
- Node.js 20 LTS
- Python 3.12+
- `uv` or `poetry` for Python deps
- `make` (optional, for convenience commands)

### Quick Start

```bash
# 1. Clone and enter repo
git clone <repo-url> leadhub && cd leadhub

# 2. Copy environment templates
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
cp infra/docker/.env.example infra/docker/.env

# 3. Start infrastructure (PostgreSQL, Redis, LocalStack)
make infra-up
# OR: docker compose -f infra/docker/docker-compose.yml up -d

# 4. Run database migrations
make migrate
# OR: cd apps/api && alembic upgrade head

# 5. Seed development data (permissions, mock sources)
make seed

# 6. Start API (terminal 1)
make api-dev
# OR: cd apps/api && uvicorn app.main:app --reload --port 8000

# 7. Start workers (terminal 2)
make workers-dev

# 8. Start frontend (terminal 3)
make web-dev
# OR: cd apps/web && npm run dev
```

### Local Docker Compose Services

```yaml
# infra/docker/docker-compose.yml (conceptual)
services:
  postgres:
    image: pgvector/pgvector:pg16
    ports: ["5432:5432"]
    environment:
      POSTGRES_DB: leadhub
      POSTGRES_USER: leadhub
      POSTGRES_PASSWORD: leadhub_dev
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  localstack:
    image: localstack/localstack:latest
    ports: ["4566:4566"]
    environment:
      SERVICES: sqs,s3
    volumes:
      - ./localstack-init:/etc/localstack/init/ready.d
```

LocalStack init script creates SQS queues and S3 buckets matching production names.

### Makefile Targets (Planned)

```makefile
infra-up:      ## Start docker compose services
infra-down:    ## Stop docker compose services
migrate:       ## Run Alembic migrations
seed:          ## Seed dev data
api-dev:       ## Start FastAPI with reload
web-dev:       ## Start Next.js dev server
workers-dev:   ## Start all workers locally
test:          ## Run all tests
lint:          ## Run linters
typecheck:     ## Run mypy + tsc
```

### Running Tests Locally

```bash
# Backend
cd apps/api && pytest -v --cov=app

# Frontend
cd apps/web && npm test

# Integration (requires docker services)
make test-integration

# Filter engine unit tests
cd libs/leadhub-core && pytest tests/filters/
```

### Local Development URLs

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| API | http://localhost:8000 |
| API Docs | http://localhost:8000/docs |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |
| LocalStack | http://localhost:4566 |

---

## Production Deployment Plan

### Phase 0: AWS Account Setup

1. Create AWS Organization account (or dedicated account)
2. Configure IAM Identity Center / SSO
3. Set up Terraform state backend (S3 + DynamoDB lock)
4. Register domain `leadhubweb.io` in Route 53
5. Request ACM certificates (us-east-1 for CloudFront, regional for ALB)

### Phase 1: Foundation Infrastructure (Terraform)

Deploy order:

```
1. VPC (public + private + data subnets, NAT, IGW)
2. Security groups
3. RDS PostgreSQL (Multi-AZ, pgvector enabled)
4. ElastiCache Redis (cluster mode disabled initially)
5. S3 buckets (exports, evidence, raw-ingest)
6. SQS queues + DLQs
7. Secrets Manager (DB creds, API keys)
8. ECR repositories (api, web, workers)
9. ECS cluster
10. ALB + target groups
11. CloudFront distribution
12. WAF rules
13. CloudWatch log groups + alarms
```

### Phase 2: Application Deployment

**Container images** built in CI (GitHub Actions):

```yaml
# Build matrix
- apps/api → ECR: leadhub-api
- apps/web → ECR: leadhub-web
- workers/orchestrator → ECR: leadhub-orchestrator
- workers/discovery → ECR: leadhub-discovery
- workers/enrichment → ECR: leadhub-enrichment
- workers/scoring → ECR: leadhub-scoring
```

**ECS Services:**

| Service | Tasks (initial) | Auto-scale |
|---------|-----------------|------------|
| leadhub-api | 2 | CPU > 70% → max 10 |
| leadhub-web | 2 | CPU > 70% → max 10 |
| leadhub-orchestrator | 2 | Fixed |
| leadhub-discovery | 2 | SQS depth > 100 → max 20 |
| leadhub-enrichment | 2 | SQS depth > 200 → max 10 |
| leadhub-scoring | 1 | SQS depth > 50 → max 5 |

### Phase 3: Database Migration

```bash
# Run as ECS one-off task or CI step before deploy
alembic upgrade head
```

- Production migrations run via dedicated ECS task (not on app startup)
- Always backup RDS snapshot before migration
- Use `CREATE INDEX CONCURRENTLY` for large tables

### Phase 4: DNS & SSL

```
app.leadhubweb.io  → CloudFront → ALB → ECS (web)
api.leadhubweb.io  → ALB → ECS (api)
```

### Phase 5: Observability Setup

1. **CloudWatch** — Log groups per service, metric filters for errors
2. **Alarms:**
   - API 5xx rate > 1%
   - RDS CPU > 80%
   - SQS DLQ message count > 0
   - ECS task health check failures
3. **Sentry** — Error tracking for API + workers + frontend
4. **X-Ray** — Distributed tracing (API → SQS → worker → DB)
5. **Grafana** (optional) — Custom dashboards via CloudWatch data source

### Phase 6: CI/CD Pipeline

```mermaid
flowchart LR
    PR[Pull Request] --> CI[CI: lint, test, typecheck]
    CI --> Merge[Merge to main]
    Merge --> Build[Build Docker images]
    Build --> Push[Push to ECR]
    Push --> Staging[Deploy to Staging ECS]
    Staging --> Smoke[Smoke tests]
    Smoke --> Approval[Manual approval]
    Approval --> Prod[Deploy to Production ECS]
    Prod --> Migrate[Run migrations]
    Migrate --> Health[Health check verification]
```

**Deployment strategy:** Rolling update with circuit breaker. Blue/green via ECS CodeDeploy for zero-downtime (Phase 14).

### Phase 7: Secrets Management

| Secret | Storage |
|--------|---------|
| Database credentials | Secrets Manager (auto-rotated) |
| JWT secret key | Secrets Manager |
| LLM API keys | Secrets Manager |
| Source API keys | Secrets Manager (per-source) |
| Stripe keys | Secrets Manager |

ECS task definitions reference secrets via `valueFrom` ARN. **Never** bake secrets into images.

### Phase 8: Backup & Disaster Recovery

| Component | Strategy | RPO | RTO |
|-----------|----------|-----|-----|
| RDS | Automated daily snapshots, 7-day retention, cross-region copy | 24h | 1h |
| S3 | Versioning enabled on evidence bucket | 0 | 15min |
| Redis | Not persisted (cache only); rebuild on failover | N/A | 5min |
| SQS | Messages are transient; job state in DB is source of truth | N/A | N/A |

### Phase 9: Staging Environment

Mirror production with smaller instance sizes:

| Resource | Staging | Production |
|----------|---------|------------|
| RDS | db.t4g.medium | db.r6g.large |
| Redis | cache.t4g.micro | cache.r6g.large |
| ECS tasks | 1 each | 2+ each |
| Domain | staging.leadhubweb.io | app.leadhubweb.io |

### Phase 10: Go-Live Checklist

- [ ] All secrets in Secrets Manager (no .env in production)
- [ ] WAF rules active
- [ ] Rate limiting configured
- [ ] RDS Multi-AZ enabled
- [ ] Automated backups verified (test restore)
- [ ] Health/ready endpoints responding
- [ ] Sentry receiving events
- [ ] CloudWatch alarms → PagerDuty/Slack
- [ ] SSL certificates valid
- [ ] CORS origins restricted to production domains
- [ ] Super admin account created
- [ ] Default lead sources registered (mock + permitted APIs)
- [ ] Load test baseline: 100 concurrent API requests, 10 concurrent jobs

### Estimated AWS Cost (Initial, ap-south-1)

| Service | Monthly (approx) |
|---------|----------------|
| RDS db.r6g.large Multi-AZ | $400 |
| ElastiCache cache.r6g.large | $200 |
| ECS Fargate (8 tasks avg) | $300 |
| ALB | $25 |
| S3 + CloudFront | $50 |
| SQS | $10 |
| NAT Gateway | $45 |
| CloudWatch + X-Ray | $30 |
| **Total** | **~$1,060/month** |

Scales with usage. Discovery worker fleet is the primary variable cost driver.

---

## Security Checklist (Deployment)

- [ ] IAM roles follow least privilege
- [ ] No public RDS/Redis endpoints
- [ ] Security groups restrict to VPC CIDR
- [ ] WAF rate limiting enabled
- [ ] Audit logging enabled on all sensitive endpoints
- [ ] Dependency vulnerability scanning in CI (Dependabot/Snyk)
- [ ] Container image scanning in ECR
- [ ] TLS 1.2+ enforced on ALB and CloudFront

---

## Rollback Procedure

1. ECS: revert to previous task definition revision
2. Database: restore from pre-migration snapshot (last resort)
3. SQS: drain DLQ, replay after fix
4. DNS: CloudFront/ALB point to previous deployment (automatic with ECS rolling)

---

## Next Steps After Architecture Approval

1. Scaffold monorepo per [FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md)
2. Implement Phase 1: Docker Compose, Alembic migrations, health endpoints, CI
3. Validate local dev flow end-to-end before Phase 2
