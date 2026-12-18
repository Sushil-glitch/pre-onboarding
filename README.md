# OnboardPro — Call Audit & SalesPoint Pre-Onboarding Platform

Full-stack pre-onboarding training and assessment platform for **Call Audit** and **SalesPoint** teams.

## Stack
- **Backend**: Node.js, Express.js, Prisma ORM, Neon PostgreSQL, JWT, bcryptjs, Zod
- **Frontend**: React, Vite, Tailwind CSS, Lucide React, Recharts, Motion

## Quick Start

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Demo Accounts
- **Super Admin**: `superadmin.ae@gmail.com` / `superadmin@123`
- **Manager**: `manager.ae@gmail.com` / `manager@123`
- **Employee (Trainee)**: `employee.ae@gmail.com` / `employee@123`
- **HR**: `hr@company.com` / `Password@123`

## Deployment
- **Backend (Render)**: Configured via `render.yaml` (`rootDir: backend`).
- **Frontend (Vercel)**: Configured via `frontend/vercel.json` with SPA rewrites.
