# Admin & Department Lead Guide — AE Pre-Onboarding Platform

## Departments
1. **SalesPoint (`SALESPOINT`)** — Caller training, mock sales scenarios, assessments, and evaluations.
2. **Call Audit (`CALL_AUDIT`)** — Quality assurance checklists, recorded call audits, assessments, and reviews.
3. **Technology (`TECHNOLOGY`)** — Dedicated dashboard, Technical Profile, System Setup Checklist, 15 default modules (including Git & GitHub Collaboration and AI-Assisted Development), Practical Assignments, Company Project Library, Resource Center, Support Tickets, and Certificates.

## Creating & Inviting Employees
1. Go to **Employees & Onboarding** → **Add Employee**.
2. Enter Employee ID, Full Name, Work Email, Role, Department, and (for Technology) **Specialization** and **Reporting Manager**.
3. Keep **Send secure invite token** enabled. The backend generates an expiring single-use invite token (72h) and emails it if SMTP is configured, or displays it to the admin once if SMTP is not yet configured.
4. The employee clicks **Have an invite token?** on `/login`, enters the token, sets their password, and activates their account.

## Reviewing & Approving Onboarding
- **Department Leads / Trainers**: Review Call Audits, Mock Sales, Practical Assignments, and pending descriptive assessment attempts; mark trainees `READY_FOR_ONBOARDING`.
- **HR & Super Admin**: Grant final `ONBOARDING_APPROVED` on `/employees`, then click **Certificate** to generate the employee's downloadable/printable completion certificate.
