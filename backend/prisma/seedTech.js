const prisma = require('../src/config/prisma');

async function seedTechnologyData({ creatorId }) {
  // 1. Technology Department
  const techDept = await prisma.department.upsert({
    where: { code: 'TECHNOLOGY' },
    update: {},
    create: {
      name: 'Technology',
      code: 'TECHNOLOGY',
      description: 'Software engineering, UI/UX design, QA testing, data analytics, AI/ML, and DevOps.',
    },
  });

  // 2. Setup Checklist Items (idempotent by toolName)
  const existingTools = await prisma.setupChecklistItem.findMany({ select: { toolName: true } });
  const existingToolSet = new Set(existingTools.map((t) => t.toolName));

  const setupItems = [
    { toolName: 'Visual Studio Code', description: 'Primary code editor with extensions for linting and formatting.', officialUrl: 'https://code.visualstudio.com/', specializations: null, isRequired: true, orderIndex: 1 },
    { toolName: 'Node.js & npm', description: 'JavaScript runtime and package manager for frontend and backend development.', officialUrl: 'https://nodejs.org/', specializations: ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'FULL_STACK_DEVELOPER', 'DEVOPS_ENGINEER'], isRequired: true, orderIndex: 2 },
    { toolName: 'Git', description: 'Distributed version control system for branching and commits.', officialUrl: 'https://git-scm.com/', specializations: ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'FULL_STACK_DEVELOPER', 'SOFTWARE_TESTER', 'DATA_ANALYST', 'AI_ML_DEVELOPER', 'DEVOPS_ENGINEER'], isRequired: true, orderIndex: 3 },
    { toolName: 'GitHub Account', description: 'Accept collaborator invitations, push feature branches, and open pull requests.', officialUrl: 'https://github.com/', specializations: ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'FULL_STACK_DEVELOPER', 'SOFTWARE_TESTER', 'DATA_ANALYST', 'AI_ML_DEVELOPER', 'DEVOPS_ENGINEER'], isRequired: true, orderIndex: 4 },
    { toolName: 'Postman', description: 'API testing and inspection client for REST endpoints.', officialUrl: 'https://www.postman.com/', specializations: ['BACKEND_DEVELOPER', 'FULL_STACK_DEVELOPER', 'SOFTWARE_TESTER'], isRequired: true, orderIndex: 5 },
    { toolName: 'PostgreSQL', description: 'Relational database engine used across company backend services.', officialUrl: 'https://www.postgresql.org/', specializations: ['BACKEND_DEVELOPER', 'FULL_STACK_DEVELOPER', 'DATA_ANALYST'], isRequired: false, orderIndex: 6 },
    { toolName: 'MongoDB', description: 'Document database option for specific projects.', officialUrl: 'https://www.mongodb.com/', specializations: ['BACKEND_DEVELOPER', 'FULL_STACK_DEVELOPER'], isRequired: false, orderIndex: 7 },
    { toolName: 'Figma', description: 'Collaborative UI/UX design and prototyping platform.', officialUrl: 'https://www.figma.com/', specializations: ['UI_UX_DESIGNER', 'FRONTEND_DEVELOPER'], isRequired: true, orderIndex: 8 },
    { toolName: 'Docker', description: 'Containerization tool for consistent local environments.', officialUrl: 'https://www.docker.com/', specializations: ['DEVOPS_ENGINEER', 'BACKEND_DEVELOPER'], isRequired: false, orderIndex: 9 },
    { toolName: 'Python', description: 'Runtime for data analytics, scripting, and AI/ML workflows.', officialUrl: 'https://www.python.org/', specializations: ['DATA_ANALYST', 'AI_ML_DEVELOPER', 'AI_AUTOMATION_ENGINEER'], isRequired: true, orderIndex: 10 },
    { toolName: 'n8n / Automation Workflows', description: 'Workflow automation, webhooks, and LLM agent orchestration platform.', officialUrl: 'https://n8n.io/', specializations: ['AI_AUTOMATION_ENGINEER'], isRequired: true, orderIndex: 13 },
    { toolName: 'Vercel', description: 'Frontend deployment platform (do not store secrets in repo).', officialUrl: 'https://vercel.com/', specializations: ['FRONTEND_DEVELOPER', 'FULL_STACK_DEVELOPER', 'DEVOPS_ENGINEER'], isRequired: false, orderIndex: 11 },
    { toolName: 'Render', description: 'Backend and service hosting platform.', officialUrl: 'https://render.com/', specializations: ['BACKEND_DEVELOPER', 'FULL_STACK_DEVELOPER', 'DEVOPS_ENGINEER'], isRequired: false, orderIndex: 12 },
  ];

  for (const item of setupItems) {
    if (!existingToolSet.has(item.toolName)) {
      await prisma.setupChecklistItem.create({ data: { ...item, departmentCode: 'TECHNOLOGY' } });
    }
  }

  // 3. Default Technical Learning Modules (01-15)
  const existingMods = await prisma.trainingModule.findMany({ where: { departmentId: techDept.id }, select: { title: true } });
  const existingModSet = new Set(existingMods.map((m) => m.title));

  const techModules = [
    { orderIndex: 1, title: 'Module 01 - Company Orientation', status: 'DRAFT', durationMinutes: 20, description: 'Company overview, mission, and team expectations (review before publishing).', content: 'Draft placeholder for verified company orientation content. Update via Training Modules before publishing.' },
    { orderIndex: 2, title: 'Module 02 - Technical Department Introduction', status: 'PUBLISHED', durationMinutes: 20, description: 'Roles, specializations, and collaboration workflow across Technology.', content: 'Welcome to the Technology department. All team members follow role-specific onboarding, git collaboration practices, peer reviews, and documented handoffs.' },
    { orderIndex: 3, title: 'Module 03 - Development Environment Setup', status: 'PUBLISHED', durationMinutes: 30, description: 'Installing VS Code, Node.js, Git, Postman, and local tools.', content: 'Complete your specialization-specific System Setup checklist before starting practical tasks. Never commit .env files or store personal tokens in code.' },
    { orderIndex: 4, title: 'Module 04 - Git and GitHub Collaboration', status: 'PUBLISHED', durationMinutes: 45, description: 'Branching, commits, pull requests, conflict resolution, and branch protection.', content: '1. Accept repository invitations.\n2. Clone via git clone.\n3. Create a feature branch (git checkout -b feat/your-task).\n4. Pull latest main before starting.\n5. Test locally, commit meaningfully, push branch, and open a PR.\n6. Respond to review feedback. Never push directly to protected production branches or commit secrets.' },
    { orderIndex: 5, title: 'Module 05 - Coding Standards', status: 'PUBLISHED', durationMinutes: 25, description: 'Clean naming, modular structure, linting, and code review etiquette.', content: 'Write readable, modular code. Keep functions focused, avoid dead code, handle errors explicitly, and validate all external inputs.' },
    { orderIndex: 6, title: 'Module 06 - Project Folder Structure', status: 'PUBLISHED', durationMinutes: 20, description: 'Standard separation between frontend, backend, routes, middleware, and config.', content: 'Separate presentation components, API clients, context/state, routes, validation schemas, and database configuration cleanly.' },
    { orderIndex: 7, title: 'Module 07 - Frontend Development Standards', status: 'PUBLISHED', durationMinutes: 35, description: 'Responsive layouts, accessibility, component reuse, and API state handling.', content: 'Build accessible, mobile-first interfaces. Always handle loading, empty, success, and error states. Test from 320px to 1920px.' },
    { orderIndex: 8, title: 'Module 08 - Backend and REST API Development', status: 'PUBLISHED', durationMinutes: 35, description: 'Versioned REST APIs, middleware, Zod validation, and consistent error responses.', content: 'Use consistent HTTP status codes (200/201/400/401/403/404/409/422/500), validate every request body, and enforce server-side RBAC on every protected route.' },
    { orderIndex: 9, title: 'Module 09 - Database Management', status: 'PUBLISHED', durationMinutes: 30, description: 'Relational modeling, indexes, transactions, and safe migrations.', content: 'Use normalized schemas, unique constraints, indexes, and atomic transactions for multi-step updates. Never run destructive migrations on production data.' },
    { orderIndex: 10, title: 'Module 10 - Testing and Debugging', status: 'PUBLISHED', durationMinutes: 30, description: 'Unit, integration, and E2E testing practices plus systematic debugging.', content: 'Reproduce bugs first, inspect logs and network responses, fix root causes, and add regression tests for critical workflows.' },
    { orderIndex: 11, title: 'Module 11 - Deployment and Maintenance', status: 'PUBLISHED', durationMinutes: 25, description: 'Environment variables, Vercel/Render builds, health checks, and monitoring.', content: 'Separate local, staging, and production environment variables. Verify /api/health and /api/ready after every deployment.' },
    { orderIndex: 12, title: 'Module 12 - Data Privacy and Security', status: 'PUBLISHED', durationMinutes: 25, description: 'Protecting credentials, PII, tokens, and client data.', content: 'Never share passwords, API keys, database URLs, or personal access tokens in code, screenshots, or support tickets.' },
    { orderIndex: 13, title: 'Module 13 - AI Assisted Development', status: 'PUBLISHED', durationMinutes: 30, description: 'Responsible usage of ChatGPT, Claude, Antigravity, GitHub Copilot, and Gemini.', content: 'Always understand, review, and test AI-generated code. Maintain existing architecture, avoid unnecessary edits, and never upload client secrets or private credentials to AI tools.' },
    { orderIndex: 14, title: 'Module 14 - Client Project Guidelines', status: 'DRAFT', durationMinutes: 25, description: 'Approved delivery communication and quality expectations (draft pending lead review).', content: 'Draft placeholder pending verified company-specific client guidelines.' },
    { orderIndex: 15, title: 'Module 15 - Final Project Preparation', status: 'PUBLISHED', durationMinutes: 20, description: 'Checklist for submitting your practical assignment and final review.', content: 'Verify your repository URL, live deployment URL, README instructions, and responsiveness before submitting your final assignment for review.' },
  ];

  for (const mod of techModules) {
    if (!existingModSet.has(mod.title)) {
      await prisma.trainingModule.create({
        data: {
          ...mod,
          departmentId: techDept.id,
          createdById: creatorId,
        },
      });
    }
  }

  // 4. Default Practical Assignment Templates
  const existingAssignments = await prisma.practicalAssignment.findMany({ select: { title: true } });
  const existingAssignSet = new Set(existingAssignments.map((a) => a.title));

  const templates = [
    { title: 'Frontend: Responsive Company Landing Page', specialization: 'FRONTEND_DEVELOPER', description: 'Build a responsive company landing page.', requirements: 'Semantic HTML, mobile-first layout (320px-1920px), accessible navigation, and deployed demo URL.' },
    { title: 'Backend: Employee Management REST API', specialization: 'BACKEND_DEVELOPER', description: 'Develop an employee management REST API.', requirements: 'CRUD endpoints, Zod validation, JWT auth, RBAC checks, and error handling.' },
    { title: 'Full Stack: Mini Employee Management App', specialization: 'FULL_STACK_DEVELOPER', description: 'Build a mini employee management application.', requirements: 'React frontend, Express/Node API, PostgreSQL/Prisma schema, auth, and live deployment.' },
    { title: 'UI/UX: Employee Dashboard in Figma', specialization: 'UI_UX_DESIGNER', description: 'Design an employee dashboard using Figma.', requirements: 'Design system, desktop & mobile frames, accessible contrast, and shareable Figma link.' },
    { title: 'QA: Test Sample App & Bug Report', specialization: 'SOFTWARE_TESTER', description: 'Test a sample application and prepare a bug report.', requirements: 'Test cases, severity classifications, reproduction steps, and evidence screenshots.' },
    { title: 'Data: Sample Dataset Dashboard', specialization: 'DATA_ANALYST', description: 'Analyse a sample dataset and develop a dashboard.', requirements: 'Data cleaning summary, KPI metrics, charts, and actionable findings.' },
    { title: 'AI/ML: Basic Prediction Model', specialization: 'AI_ML_DEVELOPER', description: 'Build and evaluate a basic prediction model.', requirements: 'Notebook/repo, train-test split, evaluation metrics, and short findings summary.' },
    { title: 'AI Automation: End-to-End Lead & Notification Workflow', specialization: 'AI_AUTOMATION_ENGINEER', description: 'Design an automated webhook-to-LLM workflow with retry logic and audit logging.', requirements: 'Architecture diagram, working automation export/repo, error handling, prompt guardrails, and demo walkthrough.' },
    { title: 'DevOps: Deploy Frontend & Backend App', specialization: 'DEVOPS_ENGINEER', description: 'Deploy a sample frontend and backend application.', requirements: 'Environment setup, health checks, build pipeline, and deployment documentation.' },
  ];

  for (const tpl of templates) {
    if (!existingAssignSet.has(tpl.title)) {
      await prisma.practicalAssignment.create({
        data: {
          ...tpl,
          departmentCode: 'TECHNOLOGY',
          createdById: creatorId,
        },
      });
    }
  }

  // 5. Proposed Project Library Entries (unpublished until approved)
  const existingProjects = await prisma.projectLibraryItem.findMany({ select: { name: true } });
  const existingProjSet = new Set(existingProjects.map((p) => p.name));

  const projects = [
    { name: 'AE Call Audits', category: 'Call Audit Systems', description: 'Internal call quality auditing and compliance scoring platform.', techStack: ['React', 'Node.js', 'PostgreSQL'] },
    { name: 'AE Pre-Onboarding', category: 'Learning Management Systems', description: 'Multi-department pre-onboarding training, practice, and assessment system.', techStack: ['React', 'Express', 'Prisma', 'PostgreSQL'] },
    { name: 'NEXHR', category: 'HR Management Systems', description: 'Human resources operations and employee management system.', techStack: ['React', 'Node.js', 'PostgreSQL'] },
    { name: 'AE Skilltopia', category: 'Learning Management Systems', description: 'Skill development and learning hub platform.', techStack: ['React', 'Node.js'] },
    { name: 'Sunrise Valley', category: 'Client-facing Marketing Websites', description: 'Client-facing marketing and informational web application.', techStack: ['React', 'Tailwind CSS'] },
    { name: 'PharmaCare', category: 'Pharmacy Management Systems', description: 'Pharmacy inventory and operations management system.', techStack: ['React', 'Node.js', 'PostgreSQL'] },
    { name: 'Portfolio Generator', category: 'Portfolio Generators', description: 'Automated developer portfolio builder.', techStack: ['React', 'Tailwind CSS'] },
  ];

  for (const p of projects) {
    if (!existingProjSet.has(p.name)) {
      await prisma.projectLibraryItem.create({
        data: { ...p, departmentCode: 'TECHNOLOGY', isPublished: false },
      });
    }
  }

  return techDept;
}

module.exports = { seedTechnologyData };
