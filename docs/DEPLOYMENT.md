# Deploying the FRMJJ platform on Vercel

Checklist for the first production deployment. Local development and Docker
keep working as before (see README).

## What runs where

| Piece | Production (Vercel) | Local / Docker |
|---|---|---|
| App (Next.js 15.5) | Vercel, region `cdg1` (Paris, closest to Morocco) | `npm run dev` / Docker |
| Database (PostgreSQL) | Prisma Postgres, region Paris (`eu-west-3`) | `docker compose up -d db` |
| Athlete photos | Vercel Blob, **private** store (served only to authorised users) | `storage/uploads` folder |
| Insurance expiry alerts | Vercel Cron, daily 07:00 UTC (`vercel.json`) | `npm run cron:insurance-alerts` |

## 1. Create the project

1. Put the code in a Git repository (GitHub, GitLab or Bitbucket) and import it
   in Vercel → **Add New → Project**. Framework: Next.js (detected).
2. The build command comes from `vercel.json`: `npm run vercel-build`
   = `prisma generate && prisma migrate deploy && next build`. Database
   migrations are therefore applied automatically on every deployment.
3. Plan: Vercel's free Hobby plan is for non-commercial use only. For a
   federation's official platform, plan on **Pro**.

## 2. Connect storage (Vercel → project → Storage)

1. **Prisma Postgres** → create, region **Paris**, connect to the project.
   `DATABASE_URL` must contain the **direct** connection string
   (`postgres://…@db.prisma.io:5432/…`). If the integration names it
   differently, copy that value into a variable named `DATABASE_URL`.
2. **Blob** → create a store with **Private** access, connect it to the
   project. This sets `BLOB_READ_WRITE_TOKEN`; photo uploads then go to Blob
   automatically and are only shown to signed-in users allowed to see the
   athlete (no code to add).

## 3. Environment variables (Settings → Environment Variables, Production)

| Variable | Value |
|---|---|
| `JWT_SECRET` | 64+ random characters (`openssl rand -hex 64`). **Required** — without it (or under 32 characters) sign-in is refused. |
| `QR_SIGNING_SECRET` | 64 random characters. If ID cards/QR codes were already printed from another install, reuse **that** value, or they become invalid. |
| `CRON_SECRET` | 48+ random characters. Vercel Cron sends it automatically. |
| `NEXT_PUBLIC_APP_URL` | The public address, e.g. `https://www.frmjj.ma` — it is written inside every QR code. Set it before issuing cards. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | The federation's mail account (insurance alerts). Without `SMTP_HOST`, emails are only logged. |
| `FEDERATION_EMAIL` | Contact address shown/used by notices. |

`DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` come from step 2.
Do **not** set `UPLOAD_DIR` on Vercel.

## 4. First deployment

1. Deploy (push to the main branch or click **Deploy**). The build applies
   the migrations to the empty database.
2. Load the reference data once — season, the 7 leagues, licence counter,
   2024 African Championship — from a computer with the code, using the
   production `DATABASE_URL`:
   ```
   DATABASE_URL="<production direct URL>" npm run db:seed
   ```
   Never use `db:seed:demo` in production (it refuses to run there anyway):
   it creates demo accounts with a public password.
3. Create the federation's administrator account:
   ```
   DATABASE_URL="<production direct URL>" ADMIN_EMAIL="…" ADMIN_NAME="…" ADMIN_PASSWORD='…' npm run admin:create
   ```
   Password: 12+ characters with lower case, upper case, a digit and a symbol.
4. Optional — moving existing local data: copy the database with
   `pg_dump` / `pg_restore`, then move the photos with
   `BLOB_READ_WRITE_TOKEN="…" DATABASE_URL="…" npm run photos:to-blob`
   from the machine that holds `storage/uploads`.
5. Add the domain (Settings → Domains), then confirm `NEXT_PUBLIC_APP_URL`
   matches it and redeploy.

## 5. After deployment — quick checks

- Home page opens in fr / ar / en; `/fr/admin` asks for sign-in.
- Sign in with the admin account; five wrong passwords lock an account for 15 minutes.
- Upload an athlete photo: it shows in the athlete page; its address
  (`/api/files/b/…`) returns 404 when opened signed out or from another club.
- Download an ID card PDF (photo and logo visible) and scan its QR code with a phone.
- Vercel → project → **Cron Jobs**: run `/api/cron/insurance-alerts` once; it returns 200.

## Known limits

- Remaining `npm audit` advisories are in build/CLI tools only (Prisma CLI
  chain; PostCSS bundled inside Next.js). They need major upgrades
  (Prisma 7, Next.js 16), planned separately.
