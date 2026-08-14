# Farmer Benefit Card (किसान लाभ कार्ड)

**Register Once. Get Relevant Benefits & Farming Information Automatically.**

A production-ready, mobile-first SaaS platform for farmers in Bihar, India. This is a **private farmer-support platform** — NOT a government website or government-issued identity card.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (Vite)                     │
│  Hindi-first UI │ Mobile-first │ Role-based routing          │
└─────────────────────────┬───────────────────────────────────┘
                          │ REST API
┌─────────────────────────▼───────────────────────────────────┐
│              Node.js + Express + TypeScript                  │
│  Auth (OTP/JWT) │ RBAC │ Matching Engine │ AI Assistant      │
└─────────────────────────┬───────────────────────────────────┘
                          │ Prisma ORM
┌─────────────────────────▼───────────────────────────────────┐
│                    PostgreSQL Database                       │
└─────────────────────────────────────────────────────────────┘
```

### User Roles & Permissions

| Role | Access |
|------|--------|
| FARMER | Registration, profile, benefits, notifications, documents, QR card |
| FARMER_MITRA | Register/update farmers, view assigned farmers |
| FPO_ADMIN | Manage FPO members, view statistics |
| ADMIN / SUPER_ADMIN | Full admin panel, benefit management, broadcasts |

### Core Services

- **Matching Engine** — Scores benefits against farmer profile (location, crop, land, farming type, etc.)
- **Notification Service** — In-app notifications with WhatsApp/SMS-ready architecture
- **AI Assistant** — RAG over verified benefit data (OpenAI optional)
- **Benefit Expiry Job** — Auto-expires benefits past deadline

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS 4, i18next (Hindi/English)
- **Backend:** Node.js, Express, TypeScript, Prisma
- **Database:** PostgreSQL 16
- **Auth:** Mobile OTP + JWT
- **Storage:** Local filesystem (S3-ready abstraction)

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 16

### Setup

```bash
# Install dependencies
npm install

# Configure database (edit backend/.env if needed)
cp backend/.env.example backend/.env

# Start PostgreSQL (or use docker-compose)
docker-compose up -d

# Run migrations and seed
npm run db:setup

# Start development servers
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

### Dev Login Credentials

| Role | Mobile | OTP (dev) |
|------|--------|-----------|
| Admin | 9999999999 | 123456 |
| Farmer Mitra | 8888888888 | 123456 |
| Farmer | Any valid 10-digit | 123456 |

## Database Schema

Key tables: `users`, `farmer_profiles`, `farmer_crops`, `benefits`, `farmer_benefit_matches`, `notifications`, `documents`, `farmer_mitras`, `fpos`, `audit_logs`, plus location masters (`states`, `districts`, `blocks`, `crops`).

## MVP Features

- ✅ Farmer registration with Farmer ID (FBC-BR-MUZ-000001)
- ✅ QR digital card with secure verification page
- ✅ Personalized benefit matching engine
- ✅ Admin benefit management with auto-matching on publish
- ✅ In-app notification center
- ✅ Document vault with secure upload
- ✅ Farmer Mitra panel
- ✅ FPO dashboard
- ✅ Admin dashboard with metrics
- ✅ AI assistant (Hindi/English + voice input)
- ✅ Hindi-first mobile UI

## Pilot Configuration

- **State:** Bihar (BR)
- **Districts:** Muzaffarpur (MUZ), Vaishali (VAI)
- **Crops:** Litchi, Vegetables (+ more via admin)

## Environment Variables

See `backend/.env.example` for all configuration options.

## License

Private — All rights reserved.
