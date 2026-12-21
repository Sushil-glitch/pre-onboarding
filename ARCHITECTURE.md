# OnboardPro — System Architecture & Workflow Reference

## 1. End-to-End Pre-Onboarding Workflow

```mermaid
flowchart LR
    S1["1. NOT_STARTED\nHR registers employee &\nallocates Dept + Trainer"] --> S2["2. TRAINING_IN_PROGRESS\nEmployee completes\nassigned modules"]
    S2 --> S3["3. PRACTICE_IN_PROGRESS\nCall Audit & SalesPoint\npractice submissions"]
    S3 --> S4["4. ASSESSMENT_PENDING\nTimed Practice & Final\ncertification exams"]
    S4 --> S5["5. UNDER_REVIEW\nTrainer evaluates &\nadds feedback"]
    S5 -->|"Needs Improvement"| S6["6. RETRAINING_REQUIRED\nAssigned module /\nreassessment"]
    S6 --> S4
    S5 -->|"Passed & Verified"| S7["7. READY_FOR_ONBOARDING\nHR / Super Admin\nfinal review"]
    S7 --> S8["8. ONBOARDING_APPROVED\nTransactional approval\n& StatusHistory log"]
```

## 2. Bulk Import & Manager Verification Flow

```mermaid
flowchart TD
    Upload["Manager / HR / Super Admin\nUploads 1 PDF/TXT/CSV or Website URL"] --> Extract["Backend extracts text\n(POST /api/v1/modules/bulk-import)"]
    Extract --> Draft["Creates TrainingModule\nstatus = DRAFT\n+ optional TrainingAssignment"]
    Draft -->|"Hidden from Trainees"| Review["Manager reviews draft\nin Training Modules"]
    Review -->|"Clicks Verify & Approve"| Publish["PATCH /api/v1/modules/:id\nstatus = PUBLISHED"]
    Publish --> Notify["In-app Notification sent\nto assigned Trainee"]
```

## 3. Assessment Security & Scoring Architecture

```mermaid
sequenceDiagram
    participant T as Trainee (React)
    participant API as Express /api/v1
    participant DB as Neon PostgreSQL

    T->>API: POST /assessments/:id/start
    API->>DB: Create AssessmentAttempt + questionSnapshot
    API-->>T: Questions WITHOUT correctOptionIndex / explanation
    loop Every answer / flag change
        T->>API: PATCH /assessments/attempts/:id/autosave
        API->>DB: Persist answers & flaggedQuestions
    end
    T->>API: POST /assessments/attempts/:id/submit
    API->>DB: Transaction: validate timer, auto-score, update status
    API-->>T: Graded score, categoryBreakdown & explanations
```

## 4. Database Entity Relationships (Core)
- **Organization & Users**: `Department` 1—N `User` (self-referencing `trainer` / `trainees` & `approvedBy`), `RefreshToken`, `ActivityLog`, `StatusHistory`, `OnboardingApproval`, `Notification`, `PlatformSetting`.
- **Learning**: `TrainingModule` 1—N `TrainingMaterial`, `TrainingAssignment`, `ModuleProgress`.
- **Practice**: `CallAuditScenario` 1—N `AuditCriterion`, `CallAuditSubmission`; `MockSalesScenario` 1—N `MockSalesSubmission`.
- **Assessments & Coaching**: `Assessment` 1—N `Question`, `AssessmentAssignment`, `AssessmentAttempt` 1—N `TrainerFeedback`; `RetrainingAssignment`.
