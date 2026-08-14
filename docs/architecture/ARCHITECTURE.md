# LeadHub — System Architecture

**Product:** LeadHub (leadhubweb.io)  
**Version:** 0.1.0-architecture-draft  
**Date:** 2026-08-14

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Assumptions Requiring Approval](#assumptions-requiring-approval)
3. [System Architecture](#system-architecture)
4. [API Architecture](#api-architecture)
5. [AWS Architecture](#aws-architecture)
6. [Queue & Worker Architecture](#queue--worker-architecture)
7. [Lead Discovery Architecture](#lead-discovery-architecture)
8. [Verification Architecture](#verification-architecture)
9. [Scoring Architecture](#scoring-architecture)
10. [Security Architecture](#security-architecture)
11. [Scaling Strategy](#scaling-strategy)
12. [Development Phases](#development-phases)

---

## Executive Summary

LeadHub is a multi-tenant SaaS platform where users describe lead requirements in natural language. An AI **Lead Request Builder** converts requests into validated, structured search specifications. A distributed **async pipeline** discovers, normalizes, deduplicates, verifies, qualifies, and scores leads from multiple permitted sources.

**Core principle:** HTTP APIs remain lightweight. All expensive work (scraping, AI, enrichment, large searches) runs in background workers via AWS SQS.

**Data principle:** Never claim verification without evidence. Every scored attribute is traceable.

---

## Assumptions Requiring Approval

| # | Assumption | Rationale | Alternative |
|---|------------|-----------|-------------|
| A1 | **Monorepo** with separate deployable services | Shared schemas, atomic changes | Polyrepo with published packages |
| A2 | **AWS SQS** (not Celery) for production queues | Managed scaling, DLQ, visibility timeout | Celery + Redis for simpler MVP |
| A3 | **ECS Fargate** for API and workers | No EC2 management, auto-scaling | EKS for larger teams |
| A4 | **Row-level tenant isolation** via `organization_id` + app-layer enforcement | Simpler than schema-per-tenant | PostgreSQL RLS as defense-in-depth (recommended add-on) |
| A5 | **JWT access + refresh tokens** with httpOnly refresh cookie | Stateless API scaling | Session store in Redis |
| A6 | **OpenAI / Anthropic** as primary LLM (configurable) | NL → spec conversion | Self-hosted models later |
| A7 | **Cursor-based pagination** for lead lists | Stable under concurrent writes | Offset pagination (rejected for large sets) |
| A8 | **Idempotency keys** on job creation and stage handlers | Safe retries | At-least-once without dedup (rejected) |
| A9 | **Lead canonical store** with `canonical_lead_id` dedup graph | Cross-search dedup within tenant | Per-search only dedup (insufficient) |
| A10 | **pgvector** for semantic intent matching only | Hard filters always win | External vector DB (Pinecone) at scale |
| A11 | **No synchronous scraping** in API ever | Latency + compliance | Preview scrape (rejected) |
| A12 | **Billing via Stripe** (Phase 13) | Industry standard | Custom billing |

---

## System Architecture

### High-Level Flow

```mermaid
flowchart TB
    subgraph Client
        U[User Browser]
        WEB[Next.js App]
    end

    subgraph Edge
        CF[CloudFront CDN]
        ALB[Application Load Balancer]
    end

    subgraph Sync["Synchronous Path (< 500ms)"]
        API[FastAPI API]
        REDIS[(Redis / ElastiCache)]
        PG[(PostgreSQL RDS)]
    end

    subgraph Async["Asynchronous Path"]
        SQS_DISC[SQS: discovery]
        SQS_NORM[SQS: normalize]
        SQS_DEDUP[SQS: deduplicate]
        SQS_VERIFY[SQS: verify]
        SQS_SCORE[SQS: score]
        WO[Orchestrator Worker]
        WD[Discovery Workers]
        WE[Enrichment Workers]
        WS[Scoring Workers]
    end

    subgraph External
        S3[(S3: exports, evidence)]
        LLM[LLM Provider]
        SRC[Permitted Data Sources]
        SM[Secrets Manager]
    end

    U --> WEB --> CF --> ALB --> API
    API --> REDIS
    API --> PG
    API -->|enqueue job| SQS_DISC

    SQS_DISC --> WO --> WD
    WD --> SRC
    WD --> S3
    WD -->|stage complete| SQS_NORM
    SQS_NORM --> WE --> SQS_DEDUP
    SQS_DEDUP --> WE --> SQS_VERIFY
    SQS_VERIFY --> WE --> SQS_SCORE
    SQS_SCORE --> WS --> LLM
    WS --> PG
    WO --> PG
    API --> SM
```

### Layered Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Presentation (Next.js)                                      │
│  - SSR dashboard, virtualized tables, job progress polling   │
├─────────────────────────────────────────────────────────────┤
│  API Gateway Layer (FastAPI)                                 │
│  - Auth, RBAC, validation, rate limits, thin controllers     │
├─────────────────────────────────────────────────────────────┤
│  Application Services                                        │
│  - SearchService, JobService, LeadService, ExportService     │
├─────────────────────────────────────────────────────────────┤
│  Domain Core (leadhub-core lib)                              │
│  - Filter engine, dedup, scoring, NL spec builder            │
├─────────────────────────────────────────────────────────────┤
│  Infrastructure                                              │
│  - Repositories, SQS publishers, S3, Redis, LLM clients      │
└─────────────────────────────────────────────────────────────┘
```

### Multi-Tenant Isolation Model

Every tenant-owned record includes `organization_id` (UUID, indexed, NOT NULL).

**Enforcement layers (defense in depth):**

1. **Authentication** — JWT contains `user_id`, `organization_id`, `roles`
2. **Authorization** — RBAC permission checks per endpoint
3. **Repository layer** — All queries include `WHERE organization_id = :org_id`
4. **PostgreSQL RLS** (Phase 2+) — Policy: `organization_id = current_setting('app.current_org')`
5. **Audit logging** — All cross-entity access logged with actor + org

**Never** accept `organization_id` from client request body for authorization decisions.

### Core Domain Entities

| Entity | Purpose |
|--------|---------|
| `organizations` | Tenant root |
| `users` | Belongs to org(s), may have multiple org memberships |
| `roles` / `permissions` | RBAC |
| `projects` | Grouping for lead searches and exports |
| `lead_searches` | Saved search spec + NL original query |
| `lead_generation_jobs` | Async job with stage tracking |
| `leads` | Canonical lead records per org |
| `lead_sources` | Registered source adapters + config |
| `lead_evidence` | Attribute-level proof |
| `lead_scores` | Transparent score components |
| `lead_tags` | User-applied labels |
| `lead_contacts` | Email, phone, social (with verification) |
| `saved_searches` | Reusable filter templates |
| `exports` | S3-backed CSV/JSON exports |
| `usage_limits` | Plan quotas |
| `billing_records` | Usage + Stripe sync |
| `audit_logs` | Immutable audit trail |

See [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) for full ERD.

---

## API Architecture

### Design Principles

- **REST + JSON** for CRUD; **SSE or polling** for job progress (WebSocket optional Phase 10+)
- **Versioned:** `/api/v1/...`
- **OpenAPI 3.1** auto-generated from FastAPI; consumed by frontend type generator
- **Pydantic v2** request/response validation; **Zod** mirrors on frontend
- **Async endpoints** (`async def`) with async SQLAlchemy sessions
- **Idempotency-Key** header on `POST /jobs`, `POST /exports`

### Endpoint Groups

```
/api/v1
├── /auth
│   POST   /register
│   POST   /login
│   POST   /refresh
│   POST   /logout
│   POST   /password-reset
│
├── /organizations
│   GET    /me
│   PATCH  /me
│   GET    /members
│   POST   /members/invite
│
├── /projects
│   CRUD
│
├── /lead-searches
│   POST   /                    # Create search (NL or structured)
│   POST   /parse               # AI: NL → structured spec (no execution)
│   GET    /{id}
│   PATCH  /{id}
│   POST   /{id}/generate       # Create job, return job_id immediately
│
├── /jobs
│   GET    /                    # List org jobs
│   GET    /{id}                # Status, progress, stage metrics
│   GET    /{id}/events         # SSE stream of stage updates
│   POST   /{id}/cancel
│
├── /leads
│   GET    /                    # Cursor pagination, filter query params
│   GET    /{id}                # Full detail + evidence + scores
│   PATCH  /{id}/tags
│   POST   /{id}/report         # Report incorrect lead
│   DELETE /{id}                # Soft delete
│
├── /exports
│   POST   /
│   GET    /{id}
│   GET    /{id}/download       # Presigned S3 URL
│
├── /dashboard
│   GET    /summary             # Aggregated metrics (cached)
│   GET    /charts/*
│
├── /saved-searches
│   CRUD
│
└── /admin                        # Super-admin + org-admin
    ├── /organizations
    ├── /sources
    ├── /source-health
    ├── /jobs
    ├── /reports
    ├── /ai-usage
    └── /system-health
```

### Job Creation Response (Critical Path)

```http
POST /api/v1/lead-searches/{id}/generate
Idempotency-Key: 7f3a2b1c-...

→ 202 Accepted
{
  "job_id": "uuid",
  "status": "queued",
  "estimated_duration_seconds": null,
  "poll_url": "/api/v1/jobs/uuid",
  "events_url": "/api/v1/jobs/uuid/events"
}
```

### Natural Language → Structured Spec

```http
POST /api/v1/lead-searches/parse
{
  "natural_language": "Find 500 businesses in Patna that need a website",
  "category_hint": "business_prospect"  // optional
}

→ 200 OK
{
  "structured_spec": { ... },      // Validated LeadSearchSpec
  "confidence": 0.94,
  "ambiguities": [],
  "warnings": ["'needs a website' interpreted as intent=needs_website"]
}
```

**AI does NOT execute queries.** Output is strictly validated against `LeadSearchSpec` Pydantic schema. Invalid LLM output → retry with schema correction prompt (max 2 retries) → fail gracefully with user-editable partial spec.

### Filter Engine API (Internal + Preview)

Filter AST supports composable `AND`, `OR`, `NOT`:

```json
{
  "op": "AND",
  "conditions": [
    { "field": "location.city", "op": "in", "value": ["Patna"] },
    { "field": "category", "op": "eq", "value": "coaching" },
    { "field": "website_available", "op": "eq", "value": false }
  ]
}
```

Hard filters → SQL WHERE / source query params. Soft filters → ranking only.

### Error Model

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Lead generation limit reached for plan",
    "details": { "limit": 5000, "used": 5000, "resets_at": "..." },
    "request_id": "req_..."
  }
}
```

### Rate Limit Headers

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 87
X-RateLimit-Reset: 1692000000
```

---

## AWS Architecture

### Production Topology

```mermaid
flowchart TB
    subgraph Public
        R53[Route 53]
        CF[CloudFront]
        WAF[AWS WAF]
    end

    subgraph VPC
        subgraph PublicSubnets
            ALB[ALB]
            NAT[NAT Gateway]
        end
        subgraph PrivateSubnets
            ECS_API[ECS: API Service]
            ECS_WEB[ECS: Next.js SSR]
            ECS_WO[ECS: Orchestrator]
            ECS_WD[ECS: Discovery Workers]
            ECS_WE[ECS: Enrichment]
            ECS_WS[ECS: Scoring]
        end
        subgraph DataSubnets
            RDS[(RDS PostgreSQL + pgvector)]
            REDIS[(ElastiCache Redis)]
        end
    end

    SQS[SQS Queues + DLQ]
    S3[S3 Buckets]
    SM[Secrets Manager]
    CW[CloudWatch]
    XR[X-Ray]

    R53 --> CF --> WAF --> ALB
    ALB --> ECS_WEB
    ALB --> ECS_API
    ECS_API --> RDS
    ECS_API --> REDIS
    ECS_API --> SQS
    ECS_WO --> SQS
    ECS_WD --> SQS
    ECS_WD --> NAT
    ECS_API --> SM
    ECS_WD --> S3
    ECS_API --> CW
```

### AWS Services Map

| Concern | Service | Notes |
|---------|---------|-------|
| Compute (API) | ECS Fargate | Auto-scale on CPU + request count |
| Compute (Workers) | ECS Fargate | Scale on SQS `ApproximateNumberOfMessages` |
| Database | RDS PostgreSQL 16 | Multi-AZ prod; `pgvector` extension |
| Cache | ElastiCache Redis 7 | Sessions, rate limits, hot aggregates |
| Queue | SQS Standard | Per-stage queues + DLQ per queue |
| Object Storage | S3 | Exports, raw source payloads, evidence artifacts |
| Secrets | Secrets Manager | DB creds, LLM keys, source API keys |
| CDN | CloudFront | Static assets + optional API caching |
| DNS | Route 53 | `app.leadhubweb.io`, `api.leadhubweb.io` |
| WAF | AWS WAF | Rate limiting, geo block, OWASP rules |
| Logs | CloudWatch Logs | Structured JSON logs |
| Metrics | CloudWatch + custom | Queue depth, job success rate |
| Tracing | AWS X-Ray | API → DB → SQS propagation |
| Errors | Sentry (external) | Error tracking + alerting |
| Email | SES | Invites, export ready notifications |
| IAM | Least-privilege roles | Per ECS task role |

### S3 Buckets

| Bucket | Contents | Lifecycle |
|--------|----------|-----------|
| `leadhub-exports-{env}` | User CSV/JSON exports | Delete after 30 days |
| `leadhub-evidence-{env}` | Screenshots, raw API responses | 90 days → Glacier |
| `leadhub-raw-ingest-{env}` | Unprocessed source payloads | 7 days |

### Network Security

- API and workers in **private subnets**; only ALB is public
- RDS and Redis: **no public access**
- Security groups: least privilege port access
- TLS 1.2+ everywhere; ACM certificates on ALB and CloudFront

---

## Queue & Worker Architecture

### Why SQS (Production)

| Criteria | SQS | Celery + Redis |
|----------|-----|----------------|
| Managed scaling | ✅ | Manual |
| Dead-letter queues | ✅ Native | Plugin |
| Visibility timeout | ✅ Per-message | Custom |
| Operational burden | Low | Medium |
| Local dev | LocalStack | Native Redis |

**Decision:** SQS for production; **LocalStack SQS** + optional Celery shim for local dev.

### Queue Topology

```
leadhub-discovery-queue      → Discovery workers
leadhub-normalize-queue      → Enrichment workers
leadhub-deduplicate-queue    → Enrichment workers
leadhub-verify-queue         → Enrichment workers
leadhub-score-queue          → Scoring workers
leadhub-export-queue         → Export workers
leadhub-orchestrator-queue   → Stage transition coordinator

Each queue has:
  - DLQ (maxReceiveCount: 5)
  - Visibility timeout tuned per stage (5min discovery, 2min score)
```

### Job State Machine

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> discovering
    discovering --> collecting
    collecting --> normalizing
    normalizing --> deduplicating
    deduplicating --> verifying
    verifying --> qualifying
    qualifying --> scoring
    scoring --> completed

    discovering --> failed
    collecting --> failed
    normalizing --> failed
    deduplicating --> failed
    verifying --> failed
    qualifying --> failed
    scoring --> failed

    scoring --> partially_completed : some sources failed
    partially_completed --> completed : user accepts
```

### Job Record Schema (Conceptual)

```json
{
  "id": "uuid",
  "organization_id": "uuid",
  "lead_search_id": "uuid",
  "status": "verifying",
  "stage": "verify",
  "progress": {
    "discovered": 1200,
    "normalized": 1100,
    "deduplicated": 950,
    "verified": 400,
    "target_limit": 500
  },
  "stage_timestamps": { "discovering_started_at": "...", "..." },
  "idempotency_key": "...",
  "error": null,
  "source_results": [
    { "source": "google_places", "status": "success", "count": 800 },
    { "source": "user_import", "status": "failed", "error": "timeout" }
  ]
}
```

### Idempotency & Resilience

1. **Job creation** — `idempotency_key` + `organization_id` unique constraint → return existing job on replay
2. **Stage handlers** — Check `job_stage_runs` table; skip if stage already completed for this job
3. **Message dedup** — SQS `MessageDeduplicationId` where applicable; business-key dedup in DB
4. **Partial failure** — Job → `partially_completed` with per-source error breakdown
5. **Checkpointing** — Discovery writes batches to `lead_staging` table; resume from last checkpoint
6. **Poison messages** — After 5 failures → DLQ → alert → manual replay via admin

### Worker Scaling

| Worker | Scale Trigger | Max Instances (initial) |
|--------|---------------|-------------------------|
| Discovery | SQS depth > 100 | 20 |
| Enrichment | SQS depth > 200 | 10 |
| Scoring | SQS depth > 50 | 5 |
| Orchestrator | Fixed | 2 (HA) |

### AI Cost Control in Workers

```
Pipeline order (cheapest first):
1. Deterministic syntax validation     → no AI
2. Rule-based category classification  → no AI
3. Dedup (fuzzy + exact)               → no AI
4. Hard filter SQL evaluation          → no AI
5. Semantic qualification              → AI (cached by content hash)
6. Ambiguous intent resolution         → AI (batched, max N per job)
```

Track per org: `ai_requests`, `tokens_in`, `tokens_out`, `estimated_cost_usd`.

---

## Lead Discovery Architecture

### Source Adapter Pattern

```python
class LeadSourceAdapter(Protocol):
    source_id: str
    supported_categories: list[LeadCategory]
    
    async def discover(self, spec: LeadSearchSpec, ctx: DiscoveryContext) -> AsyncIterator[RawLead]
    async def fetch(self, source_ref: str) -> RawLead
    def normalize(self, raw: RawLead) -> NormalizedLead
    def validate(self, raw: RawLead) -> ValidationResult
    def get_evidence(self, raw: RawLead) -> list[Evidence]
```

**Registry** maps `source_id` → adapter class. Admin enables/disables sources per plan.

### Permitted Source Categories (Examples)

| Source Type | Examples | Compliance |
|-------------|----------|------------|
| Official APIs | Google Places API, LinkedIn Marketing API (licensed) | API ToS |
| Licensed datasets | Purchased B2B directories | License agreement |
| User import | CSV upload by tenant | User attestation |
| Public directories | Government business registries | Public record laws |
| Opt-in feeds | Partner lead feeds | Consent records |
| RSS/job boards (API) | Official job board APIs | API ToS |

**Explicitly prohibited in adapter design:**
- CAPTCHA bypass
- Paywall circumvention
- Authenticated session scraping without authorization
- Ignoring robots.txt
- Collecting unnecessary PII

### Discovery Pipeline

```mermaid
flowchart LR
    SPEC[LeadSearchSpec] --> ROUTER[Source Router]
    ROUTER --> A1[Adapter: Google Places]
    ROUTER --> A2[Adapter: User Import]
    ROUTER --> A3[Adapter: Public Directory]
    A1 --> RAW[Raw Lead Batch]
    A2 --> RAW
    A3 --> RAW
    RAW --> S3[S3 Raw Archive]
    RAW --> STAGE[lead_staging table]
```

### Source Router Logic

1. Parse `LeadSearchSpec` → determine eligible sources by category + location + plan
2. Respect per-source rate limits (Redis token bucket per source per org)
3. Fan out discovery tasks (one SQS message per source per job chunk)
4. Aggregate results into staging table

### Rate Limiting per Source

```python
# Redis key: rate:source:{source_id}:global
# Redis key: rate:source:{source_id}:org:{org_id}
# Token bucket: configurable per adapter
```

---

## Verification Architecture

### Verification Stages

| Stage | Method | AI? |
|-------|--------|-----|
| 1. Syntax validation | Regex, DNS MX, phone libphonenumber | No |
| 2. Source validation | Confirm data exists at source_url | No |
| 3. Identity validation | Cross-reference name + org + location | Rarely |
| 4. Contact validation | Format + optional SMTP ping (legal jurisdictions only) | No |
| 5. Entity validation | Business registry lookup where available | No |
| 6. Duplicate check | Exact + fuzzy match | No |
| 7. Freshness check | `last_seen_at` vs threshold | No |
| 8. Qualification check | Filter match + intent signals | Semantic AI if ambiguous |

### Verification Statuses

```
unverified → partially_verified → verified
                ↓                      ↓
             invalid              stale
                ↓
            duplicate
            conflicting
```

**User-facing labels:** Verified | Partially Verified | Unverified (never hide uncertainty)

### Evidence Model

Every verified attribute stores evidence:

```json
{
  "attribute": "website",
  "value": "example.com",
  "verification_status": "verified",
  "evidence": [
    {
      "source": "google_places",
      "source_url": "https://...",
      "raw_value": "https://example.com",
      "checked_at": "2026-08-12T10:00:00Z",
      "method": "source_api_response"
    }
  ],
  "confidence": 0.93
}
```

**Multi-source agreement:** confidence increases (weighted by source reliability score).  
**Conflict:** `verification_status = conflicting`, store all values, lower confidence, flag for review.

### Evidence Storage

- Metadata in `lead_evidence` PostgreSQL table
- Large artifacts (screenshots, HTML snapshots) in S3, referenced by URL
- Immutable append-only evidence log (no updates, only new records)

---

## Scoring Architecture

### Transparent Score Components

```
Overall Score (0-100) = weighted sum of:

  source_reliability    (0-100)  weight: 0.20
  identity_confidence   (0-100)  weight: 0.25
  freshness             (0-100)  weight: 0.15
  filter_match          (0-100)  weight: 0.25  ← hard filters must be 100 or lead excluded
  intent_signal         (0-100)  weight: 0.10
  contact_validity      (0-100)  weight: 0.05
```

Stored in `lead_scores` as JSONB components + `overall` integer.

### Filter Match Object

```json
{
  "location": true,
  "category": true,
  "budget": true,
  "technology": true,
  "hard_filters_passed": true
}
```

**Rule:** If any hard filter is `false`, lead is **excluded** from results (not just ranked low).

### Semantic Matching

- Generate embedding for lead description + intent signals
- Compare against query embedding (pgvector cosine similarity)
- Used for **ranking** and `intent_signal` score component only
- **Never overrides hard filters**

```sql
-- Ranking query (after hard filter WHERE clause)
ORDER BY filter_match_score DESC, embedding <=> query_embedding ASC
```

### Source Reliability Score

Per-source rolling metrics (admin dashboard):

```
reliability = (verified_count / total_count) * (1 - error_rate) * freshness_factor
```

Updated nightly via materialized view refresh.

---

## Security Architecture

### Authentication

- **Access token:** JWT, 15 min TTL, contains `sub`, `org_id`, `roles`, `permissions`
- **Refresh token:** Opaque, httpOnly Secure SameSite=Strict cookie, 7 days, rotated on use
- **Password:** Argon2id hashing
- **MFA:** TOTP optional (Phase 2+)

### Authorization (RBAC)

| Role | Permissions |
|------|-------------|
| `owner` | Full org access + billing |
| `admin` | User management, exports, all leads |
| `member` | Create searches, view leads, export |
| `viewer` | Read-only |
| `super_admin` | Platform admin panel (separate auth realm) |

Permissions checked via dependency injection: `require_permission("leads:export")`.

### OWASP Controls

| Threat | Mitigation |
|--------|------------|
| SQL Injection | SQLAlchemy parameterized queries; no raw SQL from user input |
| XSS | React escaping; CSP headers; sanitize rich text |
| CSRF | SameSite cookies; CSRF token on state-changing forms |
| Broken Auth | Short JWT TTL, refresh rotation, rate limit login |
| IDOR | org_id from JWT, never from request body |
| Mass Assignment | Pydantic `model_config` with explicit fields |
| Secrets exposure | Secrets Manager; never in code/logs |
| Rate limiting | Redis sliding window per IP + per org |
| Audit | Immutable `audit_logs` for sensitive actions |

### Data Protection

- **At rest:** RDS encryption (AES-256), S3 SSE-S3
- **In transit:** TLS 1.2+ everywhere
- **PII minimization:** Only collect necessary contact fields; retention policies
- **Right to deletion:** Soft delete + scheduled hard delete per GDPR-style requests

### API Security Headers

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: ...
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
```

---

## Scaling Strategy

### Initial Targets

| Metric | Target |
|--------|--------|
| Organizations | 10,000 |
| Leads | 1M+ |
| Concurrent searches | 100+ |

### Database Scaling

| Phase | Strategy |
|-------|----------|
| 0–1M leads | Single RDS instance, proper indexes |
| 1M–10M | Read replicas for reporting; connection pooling (PgBouncer) |
| 10M–100M | Table partitioning by `organization_id` hash or `created_at` range |
| 100M+ | Consider Citus/sharding; archive cold leads to S3 |

**Key indexes:** `(organization_id, created_at)`, `(organization_id, canonical_lead_id)`, GIN on `metadata`, IVFFlat on embeddings.

**Materialized views** for dashboard aggregates; refresh every 5 min via scheduled job.

### Caching Strategy

| Data | Cache | TTL |
|------|-------|-----|
| Dashboard summary | Redis | 5 min |
| Lead search spec | Redis | 1 hour |
| User permissions | Redis | 15 min |
| AI parse results | Redis | 24 hours (content hash key) |
| Source rate limit tokens | Redis | Rolling |

### Frontend Performance

- Server Components for dashboard shell
- TanStack Query with stale-while-revalidate
- Virtualized tables (`@tanstack/react-virtual`) for lead lists
- Cursor pagination (50 per page default)
- Job progress via SSE with fallback polling

### Horizontal Scaling Path

```
10K orgs     → Single region, ECS auto-scale
100K orgs    → Multi-AZ, read replicas, dedicated discovery fleet
1M+ orgs     → Multi-region read, queue sharding, lead archival
```

---

## Development Phases

Aligned with requirements. **Do not advance if current phase is unstable.**

| Phase | Scope | Exit Criteria |
|-------|-------|---------------|
| **1** | Architecture, repo structure, DB schema, env config | Migrations run; health endpoints; CI green |
| **2** | Auth, organizations, RBAC | Login flow; tenant isolation tests pass |
| **3** | Lead data model, source adapter skeleton | CRUD leads; adapter interface + mock adapter |
| **4** | NL request builder + filter engine | NL→spec tests; filter AST evaluation tests |
| **5** | Async job system | Job lifecycle E2E with LocalStack SQS |
| **6** | Discovery pipeline | Mock source produces staged leads |
| **7** | Normalization + deduplication | Fuzzy dedup tests; canonical_lead_id |
| **8** | Verification + evidence | Evidence attached; no false "verified" |
| **9** | Lead scoring | Component scores stored; hard filter exclusion |
| **10** | Search/results UI | Full user flow; virtualized table |
| **11** | AI assistant | In-app NL search builder |
| **12** | Admin panel | Source health, moderation queue |
| **13** | Billing/usage limits | Stripe integration; quota enforcement |
| **14** | Monitoring + optimization | Dashboards, alerts, load test baseline |

### Phase 1 Deliverables (Upon Approval)

- Monorepo scaffold
- Docker Compose local stack
- Alembic initial migration (all core tables)
- FastAPI skeleton with `/health`, `/ready`
- Next.js skeleton with auth placeholder
- CI pipeline (lint, typecheck, test)
- Environment variable templates

---

## Observability

### Structured Logging (JSON)

```json
{
  "timestamp": "...",
  "level": "info",
  "service": "api",
  "request_id": "...",
  "organization_id": "...",
  "user_id": "...",
  "message": "job_created",
  "job_id": "..."
}
```

### Key Metrics

- `api_request_duration_seconds` (histogram, by endpoint)
- `job_stage_duration_seconds` (by stage)
- `sqs_queue_depth` (by queue)
- `leads_discovered_total` (by source)
- `leads_verified_rate` (gauge)
- `duplicate_rate` (gauge)
- `ai_tokens_used_total` (by org)
- `source_error_rate` (by source)

### Health Endpoints

```
GET /health   → 200 if process alive
GET /ready    → 200 if DB + Redis reachable
```

---

## Next Steps

1. **Review this architecture** and [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
2. **Approve or revise** documented assumptions (§ Assumptions Requiring Approval)
3. **Confirm** Phase 1 scope
4. Upon approval → implement Phase 1
