# Email Templates Reference — OnboardPro

All 13 templates share a clean, warm, mobile-responsive 600px table layout with inline CSS, plain-text fallback, strict HTML escaping, `DD-MM-YYYY` dates in `Asia/Kolkata`, **no broken logo `<img>` tags**, and **no Employee ID rows**.

| Template Key | Trigger | Recipient |
|---|---|---|
| `WELCOME` | Admin invites employee (`sendInvite: true`) | Employee |
| `TRAINING_ASSIGNED` | Module assigned | Employee |
| `ASSESSMENT_ASSIGNED` | Assessment assigned | Employee |
| `ASSESSMENT_PASSED` | Score ≥ passing threshold | Employee |
| `ASSESSMENT_FAILED` | Score < threshold, attempts remaining | Employee |
| `ATTEMPTS_EXHAUSTED` | Final attempt failed | Employee |
| `HR_REVIEW_REQUIRED` | Final attempt failed | HR & Assigned Lead |
| `ASSIGNMENT_APPROVED` | Practical assignment approved | Employee |
| `CHANGES_REQUIRED` | Assignment changes requested | Employee |
| `DEADLINE_REMINDER` | Pending deadline reminder | Employee |
| `ADDITIONAL_TRAINING` | Retraining assigned | Employee |
| `ONBOARDING_COMPLETED` | Final `ONBOARDING_APPROVED` | Employee |
| `CERTIFICATE_AVAILABLE` | Completion certificate issued | Employee |
