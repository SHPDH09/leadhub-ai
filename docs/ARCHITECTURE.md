# Farmer Benefit Card — Architecture

## Overview

Monorepo SaaS application with separate React frontend and Node.js API backend, connected via PostgreSQL.

```
farmer-benefit-card/
├── backend/          # Express API + Prisma ORM
├── frontend/         # React + Vite + Tailwind
├── docker-compose.yml
└── README.md
```

## User Roles & Permissions (RBAC)

| Role | Permissions |
|------|-------------|
| `FARMER` | Own profile, benefits, notifications, documents, QR card |
| `FARMER_MITRA` | Register farmers, view assigned farmers, upload docs on behalf |
| `FPO_ADMIN` | View/manage FPO members only |
| `ADMIN` | Full admin panel access |
| `SUPER_ADMIN` | Same as ADMIN + system configuration |

## Database Schema

### Core Tables

- **users** — Authentication, role, mobile
- **farmer_profiles** — Farmer data, Farmer ID (FBC-BR-MUZ-000001)
- **farmer_crops** — Many-to-many crops (primary/secondary)
- **benefits** — Verified scheme/benefit database
- **farmer_benefit_matches** — Personalized matching results with scores
- **notifications** — In-app notification queue
- **notification_preferences** — Per-user channel preferences
- **documents** — Secure document vault metadata
- **farmer_mitras** — Agent profiles and stats
- **fpos / fpo_members** — FPO organization data
- **audit_logs** — Security audit trail

### Location Masters

- **states → districts → blocks** — Admin-configurable geography
- **crops** — Admin-configurable crop list

### Farmer ID Format

`FBC-{STATE}-{DISTRICT_CODE}-{SEQUENCE}`

Example: `FBC-BR-MUZ-000001`

## Matching Engine

Scores benefits 0–100 based on:

1. State (Bihar = BR)
2. District eligibility
3. Crop match (required if specified)
4. Farming type, irrigation, land area
5. Age, FPO membership, organic status

Relevance tiers:
- **HIGH** (≥70): 🔥 Highly Relevant
- **MEDIUM** (≥45)
- **LOW** (<45)

On benefit publish → `matchBenefitToFarmers()` → auto-notify matching farmers.

On profile update → `matchFarmerToBenefits()` → refresh matches.

## Notification Architecture

```
Admin publishes benefit
        ↓
Matching engine finds farmers
        ↓
Check notification_preferences
        ↓
Create in-app notification
        ↓
[Future] WhatsApp / SMS / Email adapters
```

## Security

- JWT authentication with role-based middleware
- Farmer-level data isolation (users only see own data)
- Rate limiting on API and auth endpoints
- Documents stored outside public URLs
- QR verification exposes only non-sensitive fields
- Audit logging on sensitive operations
- Input validation via Zod schemas

## AI Assistant

RAG-lite approach:
1. Load farmer's matched benefits from DB
2. Pass verified data as context to LLM (or template fallback)
3. Never invent schemes — fallback message if no data

## Scalability Path

| Scale | Approach |
|-------|----------|
| 100 farmers | Current setup (single server + PostgreSQL) |
| 10,000 | Add Redis for OTP/sessions, background job queue for matching |
| 1M | Read replicas, partition notifications, S3 for documents, CDN for frontend |

## Future Modules (Architecture-Ready)

- Mandi prices → `market_prices` table + cron feed
- Weather alerts → external API integration + notification service
- Marketplace → separate module with order/payment tables
- Physical PVC cards → order fulfillment workflow
