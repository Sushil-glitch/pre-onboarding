# Deployment Guide — AE Pre-Onboarding Platform

## Architecture
- **Frontend**: Vercel (`frontend/`, framework: Vite, build: `npm run build`, output: `dist`).
- **Backend**: Render (`backend/`, build: `npm install && npx prisma generate`, start: `npx prisma db push --skip-generate && node src/server.js`).
- **Database**: Neon PostgreSQL (`DATABASE_URL` pooled + `DIRECT_URL` direct).

## Required Environment Variables

### Render (`backend/`)
- `PORT=5000`
- `NODE_ENV=production`
- `DATABASE_URL` — Neon pooled PostgreSQL URL
- `DIRECT_URL` — Neon direct PostgreSQL URL
- `JWT_SECRET` — Strong random secret
- `JWT_REFRESH_SECRET` — Strong random refresh secret
- `JWT_EXPIRES_IN=15m`
- `JWT_REFRESH_EXPIRES_IN=7d`
- `CORS_ORIGIN=https://ae-preonboarding.vercel.app`
- Optional SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

### Vercel (`frontend/`)
- `VITE_API_URL=https://your-render-service.onrender.com/api/v1`

## Health & Verification
- `GET /api/health` — Server liveness
- `GET /api/ready` — Database connectivity check
- On startup, `prisma db push --skip-generate` syncs the backward-compatible schema and `seedCore` ensures core departments (`CALL_AUDIT`, `SALESPOINT`, `TECHNOLOGY`), setup checklists, default modules, and templates exist without duplicating data.
