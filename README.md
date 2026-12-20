# FRMJJ Platform — Fédération Royale Marocaine de Ju-Jitsu

Modern, domain-driven platform for the Royal Moroccan Federation of Ju-Jitsu,
replacing the legacy site at http://frmjj.ma/. Built as a **modular monolith**:
one Next.js app, one PostgreSQL database, business logic cleanly separated from
routing and presentation.

## Stack

| Concern        | Choice                                                        |
| -------------- | ------------------------------------------------------------- |
| Framework      | Next.js 15 (App Router, RSC) + TypeScript                     |
| API            | tRPC v11 (end-to-end typed) over Next route handlers          |
| Database / ORM | PostgreSQL + Prisma                                           |
| i18n           | next-intl — locale-prefixed routes `/fr` `/ar` `/en` + RTL    |
| Auth / RBAC    | JWT (httpOnly cookie) + capability-based permissions          |
| UI             | Tailwind CSS v4, Radix primitives, lucide-react, sonner       |
| PDF / QR       | @react-pdf/renderer, qrcode (signed verification tokens)      |
| Automation     | Cron endpoints + standalone scripts, optional n8n             |
| Deployment     | Docker (multi-stage) + docker-compose (web + Postgres + n8n)  |

## Project structure

```
frmjj/
├─ prisma/
│  ├─ schema.prisma         # all 5 modules + RBAC, sectioned by domain
│  └─ seed.ts               # reference data (season, 7 leagues); --demo adds sample data
├─ messages/                # next-intl catalogues: fr.json, ar.json, en.json
├─ public/logos/
│  ├─ federation/           # federation + JJIF/JJAU/UNAJJ logos (served statically)
│  └─ leagues/<slug>.png    # per-league logos
├─ scripts/cron/            # standalone schedulable jobs
├─ src/
│  ├─ i18n/                 # routing, request config, navigation helpers
│  ├─ middleware.ts         # locale negotiation + auth gate on /admin, /club
│  ├─ config/logos.ts       # asset paths + national brand palette
│  ├─ lib/                  # db, auth, rbac, qr, email, brackets, utils, trpc-client
│  ├─ server/
│  │  ├─ trpc.ts            # context + public/protected/permission procedures
│  │  └─ routers/           # auth, leagues, content, athletes, grading,
│  │                        #   insurance, tournaments, idCards
│  ├─ components/           # shared UI (site-header, locale-switcher, ...)
│  └─ app/
│     ├─ [locale]/          # localized site: home, leagues/[slug], verify/[token],
│     │                     #   login, admin, club
│     └─ api/
│        ├─ trpc/[trpc]/    # tRPC fetch handler
│        └─ cron/...        # automation endpoints (secret-protected)
└─ Dockerfile, docker-compose.yml
```

## Modules

1. **CMS & Portals** — `Post`/`Page`/`ContentBlock` with per-locale translation
   rows. `Post.leagueId = null` ⇒ federation-global; set ⇒ a league's portal
   (`/[locale]/leagues/[slug]`).
2. **Athlete & Grading Core** — `Athlete` master profile, `ClubAffiliation`
   timeline, `BeltPromotion` (club-submit → federation-approve), `DanExam`
   (black-belt dossier + jury), `IdCard` (signed QR + PDF).
3. **Insurance & Licensing** — `Insurance` rows per athlete/season form an
   immutable ledger; real-time `ACTIVE`/`EXPIRED` status; 30-day expiry alerts.
4. **Tournament Engine** — `Tournament` (`REGIONAL`/`NATIONAL`/`THRONE_CUP`),
   `Division` (weight × belt × gender × age), bracket generation
   (`src/lib/brackets.ts`), `Referee`/`Tatami`/`OfficialAssignment`,
   `MatchScore` digital scoring.
5. **RBAC & Portals** — roles `SUPER_ADMIN`, `FEDERATION_ADMIN`, `LEAGUE_ADMIN`,
   `CLUB_ADMIN`, `REFEREE`. Capabilities in `src/lib/rbac.ts`; scoping
   (own club/league) enforced in tRPC procedures.

## Internationalization

`localePrefix: "always"` → every page lives under `/fr`, `/ar`, or `/en`.
The `[locale]` layout sets `<html lang dir>`; Arabic renders RTL with the
Cairo font stack (`src/app/globals.css`). Editorial content is translated via
`*Translation` rows; UI strings via `messages/*.json`.

## Getting started

```bash
cp .env.example .env          # fill DATABASE_URL, JWT_SECRET, QR_SIGNING_SECRET
npm install                   # runs prisma generate
docker compose up -d db       # or point DATABASE_URL at your own Postgres
npm run db:migrate            # create schema
npm run db:seed:demo          # reference data + demo accounts/sample data (dev only)
npm run dev                   # http://localhost:3000  → redirects to /fr
```

Seeded logins: `admin@frmjj.ma` (super admin) and `president@demo.ma`
(club admin) — both `ChangeMe!2026`.

### Full stack via Docker

```bash
docker compose up --build               # web + postgres
docker compose --profile automation up   # + n8n on :5678
```

## Automation (30-day insurance alerts)

Logic lives in `src/lib/insurance-alerts.ts` and is invoked two ways:

- **HTTP** — `POST /api/cron/insurance-alerts` with header
  `x-cron-secret: $CRON_SECRET` (schedule from n8n / Vercel Cron).
- **CLI** — `npm run cron:insurance-alerts` (host crontab / container scheduler).

It emails athlete + club for coverage expiring within 30 days, stamps
`expiryAlertSentAt` to avoid duplicates, and sweeps past-due rows to `EXPIRED`.

## Conventions

- Business logic in `src/lib` and `src/server/routers`; pages stay thin.
- Every mutating tRPC procedure declares a permission and re-checks resource
  scope (`canAccessClub` / `canAccessLeague`).
- Static assets are referenced through `src/config/logos.ts`, never hard-coded.
```
