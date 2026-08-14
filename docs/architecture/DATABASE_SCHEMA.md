# Database Schema & ERD

PostgreSQL 16 with extensions: `uuid-ossp`, `pgvector`, `pg_trgm` (fuzzy text), `btree_gin`.

All timestamps: `TIMESTAMPTZ`, default `NOW()`.  
All primary keys: `UUID`, default `gen_random_uuid()`.

---

## Entity Relationship Diagram

```mermaid
erDiagram
    organizations ||--o{ users : has
    organizations ||--o{ organization_members : has
    users ||--o{ organization_members : belongs
    organizations ||--o{ roles : defines
    roles ||--o{ role_permissions : has
    permissions ||--o{ role_permissions : granted

    organizations ||--o{ projects : owns
    organizations ||--o{ lead_searches : owns
    organizations ||--o{ lead_generation_jobs : owns
    organizations ||--o{ leads : owns
    organizations ||--o{ usage_limits : has
    organizations ||--o{ billing_records : has
    organizations ||--o{ audit_logs : generates

    projects ||--o{ lead_searches : contains
    lead_searches ||--o{ lead_generation_jobs : triggers
    lead_generation_jobs ||--o{ job_stage_runs : tracks
    lead_generation_jobs ||--o{ lead_search_results : produces

    leads ||--o{ lead_contacts : has
    leads ||--o{ lead_evidence : has
    leads ||--o{ lead_scores : has
    leads ||--o{ lead_tags : has
    leads ||--o{ lead_duplicate_links : canonical
    leads ||--o{ lead_reports : reported

    lead_sources ||--o{ lead_evidence : provides
    lead_searches ||--o{ saved_searches : template

    organizations ||--o{ exports : requests
```

---

## Multi-Tenancy Rule

**Every table below marked `[tenant]` MUST include `organization_id UUID NOT NULL REFERENCES organizations(id)` and be queried with tenant scope.**

---

## Core Tables

### organizations

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| name | VARCHAR(255) NOT NULL | |
| slug | VARCHAR(100) UNIQUE NOT NULL | URL-safe |
| plan_id | UUID FK → plans | |
| status | ENUM | active, suspended, trial |
| settings | JSONB | Default preferences |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

### users

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| email | VARCHAR(320) UNIQUE NOT NULL | |
| password_hash | VARCHAR(255) | Null if SSO-only |
| full_name | VARCHAR(255) | |
| is_active | BOOLEAN DEFAULT true | |
| is_super_admin | BOOLEAN DEFAULT false | Platform admin |
| mfa_secret | VARCHAR(255) | Encrypted, nullable |
| last_login_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

### organization_members [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| user_id | UUID FK | |
| role_id | UUID FK → roles | |
| invited_at | TIMESTAMPTZ | |
| joined_at | TIMESTAMPTZ | |
| UNIQUE(organization_id, user_id) | | |

### roles [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | Null for system roles |
| name | VARCHAR(100) | owner, admin, member, viewer |
| is_system | BOOLEAN | |

### permissions

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| code | VARCHAR(100) UNIQUE | e.g. `leads:export` |
| description | TEXT | |

### role_permissions

| role_id | UUID FK | |
| permission_id | UUID FK | |
| PRIMARY KEY (role_id, permission_id) | | |

---

## Lead Domain Tables

### projects [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| name | VARCHAR(255) | |
| description | TEXT | |
| created_by | UUID FK → users | |
| created_at | TIMESTAMPTZ | |

### lead_searches [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| project_id | UUID FK nullable | |
| name | VARCHAR(255) | |
| natural_language_query | TEXT | Original user input |
| category | VARCHAR(50) | business_prospect, freelance_project, etc. |
| structured_spec | JSONB NOT NULL | Validated LeadSearchSpec |
| filter_ast | JSONB | Composable filter tree |
| status | ENUM | draft, active, archived |
| created_by | UUID FK | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Indexes:** `(organization_id, created_at DESC)`, GIN on `structured_spec`

### lead_generation_jobs [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| lead_search_id | UUID FK | |
| idempotency_key | VARCHAR(255) | UNIQUE per org |
| status | ENUM | queued, discovering, collecting, normalizing, deduplicating, verifying, qualifying, scoring, completed, failed, partially_completed, cancelled |
| current_stage | VARCHAR(50) | |
| target_limit | INTEGER | |
| progress | JSONB | Per-stage counts |
| stage_timestamps | JSONB | |
| source_results | JSONB | Per-source status |
| error | JSONB nullable | |
| created_by | UUID FK | |
| started_at | TIMESTAMPTZ | |
| completed_at | TIMESTAMPTZ nullable | |
| created_at | TIMESTAMPTZ | |

**Indexes:** `(organization_id, status)`, `(organization_id, created_at DESC)`

### job_stage_runs [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| job_id | UUID FK | |
| stage | VARCHAR(50) | discover, normalize, etc. |
| status | ENUM | pending, running, completed, failed |
| started_at | TIMESTAMPTZ | |
| completed_at | TIMESTAMPTZ | |
| metrics | JSONB | |
| error | JSONB | |
| UNIQUE(job_id, stage) | | Idempotency |

### leads [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| canonical_lead_id | UUID FK → leads(id) | Self-ref; points to canonical |
| is_canonical | BOOLEAN DEFAULT true | |
| category | VARCHAR(50) | |
| identity | JSONB | name, title, type |
| organization_info | JSONB | company, size, industry |
| location | JSONB | country, state, city, pincode, geo |
| contact_summary | JSONB | Denormalized for list view |
| source | VARCHAR(100) | |
| source_url | TEXT | |
| source_ref | VARCHAR(255) | Adapter-specific ID |
| verification_status | ENUM | unverified, partially_verified, verified, invalid, stale, duplicate, conflicting |
| confidence_score | DECIMAL(5,4) | 0.0000–1.0000 |
| qualification_score | DECIMAL(5,4) | |
| intent_score | DECIMAL(5,4) | |
| filter_match | JSONB | Per-filter boolean map |
| metadata | JSONB | Extensible custom fields |
| embedding | vector(1536) | pgvector; nullable |
| first_seen_at | TIMESTAMPTZ | |
| last_seen_at | TIMESTAMPTZ | |
| last_verified_at | TIMESTAMPTZ | |
| discovered_at | TIMESTAMPTZ | |
| deleted_at | TIMESTAMPTZ | Soft delete |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Indexes:**
- `(organization_id, created_at DESC)` — list queries
- `(organization_id, verification_status)`
- `(organization_id, canonical_lead_id)`
- `(organization_id, category)`
- GIN on `metadata`
- GIN on `identity` using `jsonb_path_ops`
- `pg_trgm` index on `identity->>'name'` and `organization_info->>'company'`
- IVFFlat on `embedding` (create after sufficient data)

### lead_staging [tenant]

Temporary table for in-flight job processing. Partitioned or truncated per job completion.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| job_id | UUID FK | |
| source | VARCHAR(100) | |
| raw_payload | JSONB | |
| normalized_payload | JSONB | |
| processing_status | ENUM | raw, normalized, processed |
| created_at | TIMESTAMPTZ | |

**Index:** `(job_id, processing_status)`

### lead_contacts [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| lead_id | UUID FK | |
| type | ENUM | email, phone, website, linkedin, twitter, other |
| value | VARCHAR(500) | |
| normalized_value | VARCHAR(500) | Lowercase, E.164, etc. |
| is_primary | BOOLEAN | |
| verification_status | ENUM | |
| verified_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

**Indexes:** `(organization_id, normalized_value)`, `(lead_id)`

### lead_evidence [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| lead_id | UUID FK | |
| attribute | VARCHAR(100) | website, email, category, etc. |
| value | TEXT | |
| source | VARCHAR(100) | |
| source_id | UUID FK → lead_sources nullable | |
| source_url | TEXT | |
| method | VARCHAR(100) | source_api_response, dns_mx, etc. |
| raw_artifact_s3_key | TEXT nullable | |
| confidence | DECIMAL(5,4) | |
| checked_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

**Index:** `(lead_id, attribute)`

### lead_scores [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| lead_id | UUID FK | |
| job_id | UUID FK nullable | Score context |
| overall | SMALLINT | 0–100 |
| components | JSONB | Transparent breakdown |
| computed_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

**Index:** `(organization_id, overall DESC)`, `(lead_id, computed_at DESC)`

### lead_tags [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| lead_id | UUID FK | |
| tag | VARCHAR(100) | |
| created_by | UUID FK | |
| created_at | TIMESTAMPTZ | |
| UNIQUE(lead_id, tag) | | |

### lead_duplicate_links [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| lead_id | UUID FK | Duplicate lead |
| canonical_lead_id | UUID FK | Canonical lead |
| match_type | ENUM | exact_email, exact_phone, fuzzy_name, domain, manual |
| match_score | DECIMAL(5,4) | |
| created_at | TIMESTAMPTZ | |

### lead_search_results [tenant]

Junction: which leads belong to which job/search result set.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| job_id | UUID FK | |
| lead_search_id | UUID FK | |
| lead_id | UUID FK | |
| rank | INTEGER | |
| filter_match | JSONB | |
| created_at | TIMESTAMPTZ | |
| UNIQUE(job_id, lead_id) | | |

**Index:** `(job_id, rank)`

### lead_reports [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| lead_id | UUID FK | |
| reported_by | UUID FK | |
| reason | ENUM | wrong_category, wrong_location, duplicate, closed_business, invalid_contact, incorrect_info, not_relevant |
| details | TEXT | |
| status | ENUM | open, reviewed, resolved, dismissed |
| reviewed_by | UUID FK nullable | |
| created_at | TIMESTAMPTZ | |

---

## Source & System Tables

### lead_sources

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| code | VARCHAR(100) UNIQUE | google_places, user_import |
| name | VARCHAR(255) | |
| adapter_class | VARCHAR(255) | Python class path |
| supported_categories | JSONB | |
| config_schema | JSONB | Admin config fields |
| is_enabled | BOOLEAN | |
| reliability_score | DECIMAL(5,4) | Rolling metric |
| rate_limit_config | JSONB | |
| created_at | TIMESTAMPTZ | |

### lead_source_health

Time-series metrics per source (or use CloudWatch; this table for admin UI).

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| source_id | UUID FK | |
| recorded_at | TIMESTAMPTZ | |
| status | ENUM | healthy, degraded, down |
| error_rate | DECIMAL(5,4) | |
| avg_response_ms | INTEGER | |
| records_discovered | INTEGER | |
| verification_rate | DECIMAL(5,4) | |

### saved_searches [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| name | VARCHAR(255) | |
| structured_spec | JSONB | |
| created_by | UUID FK | |
| created_at | TIMESTAMPTZ | |

### exports [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| job_id | UUID FK nullable | |
| lead_search_id | UUID FK nullable | |
| format | ENUM | csv, json, xlsx |
| status | ENUM | queued, processing, completed, failed |
| s3_key | TEXT | |
| row_count | INTEGER | |
| created_by | UUID FK | |
| completed_at | TIMESTAMPTZ | |
| expires_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

---

## Billing & Usage Tables

### plans

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| code | VARCHAR(50) UNIQUE | free, starter, pro, enterprise |
| name | VARCHAR(255) | |
| limits | JSONB | leads_per_month, concurrent_jobs, etc. |
| price_monthly_cents | INTEGER | |
| stripe_price_id | VARCHAR(255) | |

### usage_limits [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| period_start | DATE | |
| period_end | DATE | |
| leads_generated | INTEGER DEFAULT 0 | |
| leads_limit | INTEGER | |
| ai_tokens_used | BIGINT DEFAULT 0 | |
| ai_tokens_limit | BIGINT | |
| exports_count | INTEGER DEFAULT 0 | |
| exports_limit | INTEGER | |
| UNIQUE(organization_id, period_start) | | |

### billing_records [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| stripe_invoice_id | VARCHAR(255) | |
| amount_cents | INTEGER | |
| status | ENUM | pending, paid, failed |
| period_start | DATE | |
| period_end | DATE | |
| created_at | TIMESTAMPTZ | |

### ai_usage_logs [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK | |
| job_id | UUID FK nullable | |
| model | VARCHAR(100) | |
| purpose | VARCHAR(100) | nl_parse, semantic_qualify |
| tokens_in | INTEGER | |
| tokens_out | INTEGER | |
| estimated_cost_usd | DECIMAL(10,6) | |
| cache_hit | BOOLEAN | |
| created_at | TIMESTAMPTZ | |

---

## Audit & Auth Tables

### audit_logs [tenant]

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organization_id | UUID FK nullable | Null for system events |
| actor_id | UUID FK nullable | |
| action | VARCHAR(100) | lead.exported, user.invited |
| resource_type | VARCHAR(100) | |
| resource_id | UUID | |
| metadata | JSONB | Before/after snapshots |
| ip_address | INET | |
| user_agent | TEXT | |
| created_at | TIMESTAMPTZ | |

**Partition by `created_at` monthly** at scale. No UPDATE/DELETE.

### refresh_tokens

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK | |
| token_hash | VARCHAR(255) | |
| expires_at | TIMESTAMPTZ | |
| revoked_at | TIMESTAMPTZ nullable | |
| created_at | TIMESTAMPTZ | |

---

## Structured Spec Schema (JSONB `structured_spec`)

Validated by Pydantic `LeadSearchSpec` / Zod `LeadSearchSpecSchema`:

```json
{
  "version": "1.0",
  "category": "freelance_project",
  "limit": 300,
  "location": {
    "countries": ["IN"],
    "states": [],
    "cities": ["Delhi"],
    "pincodes": []
  },
  "industry": [],
  "skills": ["web development"],
  "budget": {
    "min": 100000,
    "max": null,
    "currency": "INR"
  },
  "intent": "needs_service",
  "filters": {
    "op": "AND",
    "conditions": []
  },
  "freshness": {
    "max_age_days": 30
  },
  "hard_filters": ["location", "category", "budget"],
  "soft_filters": ["skills"]
}
```

---

## Deduplication Strategy

### Deterministic Keys (exact match)

Computed and stored in `leads.metadata.dedup_keys`:

```
email:{normalized_email}
phone:{e164}
domain:{registrable_domain}
source_ref:{source}:{ref}
```

### Fuzzy Keys (trigram similarity)

```
company_name_normalized + city_normalized → pg_trgm similarity > 0.85
```

### Process

1. On ingest → compute dedup keys
2. Check exact keys within `organization_id` scope
3. If no exact match → fuzzy query with `pg_trgm`
4. Match found → create `lead_duplicate_links`, set `canonical_lead_id`
5. Merge evidence onto canonical lead

---

## Partitioning Strategy (Future)

When `leads` exceeds ~10M rows:

```sql
-- Option A: Hash partition by organization_id (even distribution)
CREATE TABLE leads (...) PARTITION BY HASH (organization_id);

-- Option B: Range partition by created_at (time-series archival)
CREATE TABLE leads (...) PARTITION BY RANGE (created_at);
```

Archive partitions older than retention period to S3 (Parquet) via scheduled job.

---

## Row-Level Security (Phase 2+)

```sql
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON leads
  USING (organization_id = current_setting('app.current_org_id')::uuid);
```

Set `app.current_org_id` at connection start from JWT.

---

## Materialized Views (Dashboard)

```sql
CREATE MATERIALIZED VIEW org_lead_stats AS
SELECT
  organization_id,
  COUNT(*) FILTER (WHERE deleted_at IS NULL) AS total_leads,
  COUNT(*) FILTER (WHERE verification_status = 'verified') AS verified_leads,
  COUNT(*) FILTER (WHERE confidence_score >= 0.8) AS high_quality_leads,
  DATE_TRUNC('day', created_at) AS day
FROM leads
GROUP BY organization_id, DATE_TRUNC('day', created_at);

-- Refresh every 5 minutes via scheduled worker
```

---

## Migration Conventions

- Alembic sequential revisions
- Never destructive migrations in production without backup
- Add indexes `CONCURRENTLY` in production
- Seed data: default permissions, system roles, lead_sources registry
