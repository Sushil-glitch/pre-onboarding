# OnboardPro — Call Audit & SalesPoint Pre-Onboarding Platform

A full-stack pre-onboarding training, practice, assessment, and approval platform for **Call Audit** and **SalesPoint** teams.

---

## Architecture & Workflow Flow Diagram

```mermaid
flowchart TD
    Home["Public Homepage (/)"] -->|"Click Sign In"| Login["Common Login (/login)"]
    Login -->|"POST /api/v1/auth/login"| Auth["JWT + HttpOnly Refresh Token + RBAC"]

    Auth -->|"SUPER_ADMIN"| SA["Super Admin (/super-admin/dashboard)"]
    Auth -->|"HR"| HR["HR (/hr/dashboard)"]
    Auth -->|"TRAINER_MANAGER"| TR["Trainer / Manager (/trainer/dashboard)"]
    Auth -->|"TRAINEE"| EE["Trainee / Employee (/trainee/dashboard)"]

    HR -->|"Register & Allocate Dept/Trainer"| Emp["Employees & Onboarding"]
    TR -->|"Create / Bulk Import PDF & Web -> Verify & Approve"| Mod["Training Modules"]
    TR -->|"Create Scenarios & Quizzes"| Prac["Call Audit & SalesPoint Practice"]
    TR -->|"Assign Practice & Final Exams"| Assess["Assessment Centre (Server Timer + Auto-Score)"]

    Emp --> EE
    Mod -->|"Complete Modules"| EE
    Prac -->|"Submit Audit / Sales Pitch"| EE
    Assess -->|"Submit Attempt (No Pre-Submit Answer Key)"| EE

    EE -->|"Trainer Evaluates, Feedback & Retraining"| Review["Under Review / Retraining Required"]
    Review -->|"HR / Super Admin Final Decision"| Approve["Onboarding Approved"]
```

---

## Tech Stack
- **Frontend (`frontend/`)**: React 19, Vite 6, React Router v7, Tailwind CSS v4, Axios (with JWT refresh interceptor), Lucide React, Recharts, Motion (`motion/react`).
- **Backend (`backend/`)**: Node.js, Express.js (`/api/v1`), Prisma ORM, Neon PostgreSQL, JWT + HttpOnly Refresh Tokens, bcryptjs, Zod, Helmet, CORS, `express-rate-limit`, Multer, Swagger UI (`/api/docs`), Nodemailer (optional SMTP).
- **Deployment**: Vercel (`frontend/vercel.json`), Render (`render.yaml`), Neon PostgreSQL.

---

## Project Structure

```text
pre-onboarding website/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Normalized PostgreSQL schema & enums
│   │   └── seed.js                # Core departments, settings & role accounts
│   ├── src/
│   │   ├── config/                # Env & Prisma client
│   │   ├── middleware/            # JWT auth, RBAC, Zod validate, rateLimit, Multer upload, errorHandler
│   │   ├── routes/                # auth, users, departments, modules, callAudits, mockSales,
│   │   │                          # assessments, feedback, retraining, analytics, notifications, settings, uploads
│   │   ├── utils/                 # AppError, audit/status history logger, notifications
│   │   ├── app.js                 # Express app, CORS, Helmet, Swagger, /api/v1 router
│   │   └── server.js              # HTTP server entry point
│   ├── tests/api.test.js          # Module-by-module integration tests
│   ├── API_DOCS.md                # API v1 endpoint reference
│   ├── postman_collection.json    # Postman collection
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.js          # Axios client + 401 refresh-token retry
│   │   ├── context/               # AuthContext (role redirect) & ToastContext
│   │   ├── components/            # Layout (collapsible sidebar, role switcher, notifications), Badge, Loader
│   │   └── pages/                 # HomePage, LoginPage, UnauthorizedPage (403), DashboardPage,
│   │                              # EmployeesPage, DepartmentsPage, ModulesPage, CallAuditsPage,
│   │                              # MockSalesPage, AssessmentsPage, AttemptsPage, FeedbackRetrainingPage
│   ├── vercel.json                # SPA rewrite rules
│   └── .env.example
├── ARCHITECTURE.md                # Detailed system & workflow reference
├── render.yaml                    # Render deployment blueprint
└── README.md
```

---

## Role Permissions & Dashboards

| Role | Dashboard Route | Key Capabilities |
|---|---|---|
| **Super Admin** (`SUPER_ADMIN`) | `/super-admin/dashboard` | Full user/role/department management, platform settings, training, assessments, analytics, final approvals |
| **HR** (`HR`) | `/hr/dashboard` | Employee registration, department & trainer allocation, CSV export, progress monitoring, final onboarding approval |
| **Trainer / Manager** (`TRAINER_MANAGER`) | `/trainer/dashboard` | Create/bulk-import/approve modules, Call Audit & SalesPoint scenarios, assessments, manual evaluation, feedback, retraining |
| **Trainee** (`TRAINEE`) | `/trainee/dashboard` | Assigned modules, Call Audit & SalesPoint practice, timed Practice & Final assessments, attempt history, feedback, notifications |

---

## Local Setup

### 1. Backend
```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, DIRECT_URL, JWT_SECRET, JWT_REFRESH_SECRET
npm install
npx prisma generate
npx prisma db push
node prisma/seed.js
npm test
npm run dev
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
# Set VITE_API_URL=http://localhost:5000/api/v1
npm install
npm run dev
```

---

## Seeded Accounts
- **Super Admin**: `superadmin.ae@gmail.com` / `superadmin@123`
- **HR**: `hr.ae@gmail.com` / `hr@123`
- **Call Audit Trainer**: `manager.ae@gmail.com` / `manager@123`
- **SalesPoint Trainer**: `trainer.sales.ae@gmail.com` / `trainer@123`
- **Employee (Trainee)**: `employee.ae@gmail.com` / `employee@123`

---

## Deployment
- **Backend (Render)**: Root directory `backend`, build `npm install && npx prisma generate`, start `npm start`, health check `/api/ready`.
- **Frontend (Vercel)**: Root directory `frontend`, framework `Vite`, env `VITE_API_URL=https://your-render-service.onrender.com/api/v1`.
