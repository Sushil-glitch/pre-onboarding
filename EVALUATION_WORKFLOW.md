# Evaluation & Pass/Fail Workflow — OnboardPro

## Default Thresholds (Configurable in `/email-management`)
- **Individual assessment passing score**: `70%`
- **Overall onboarding passing score**: `75%`
- **Maximum assessment attempts**: `2`

## Department Evaluation Criteria Weights (100% each)
- **SalesPoint Callers**: Communication Skills (20%), Product Knowledge (15%), Calling Techniques (15%), Objection Handling (15%), Mock Call Performance (25%), Professional Behaviour (10%).
- **Call Auditors**: Call Evaluation Accuracy (25%), Compliance Knowledge (20%), Error Identification (20%), Audit Scorecard Preparation (15%), Feedback Quality (10%), Documentation (10%).
- **Technology Team**: Technical Assessment (20%), Practical Assignment (35%), Code Quality (15%), GitHub Collaboration (10%), Problem-Solving Skills (10%), Communication (5%), Timely Completion (5%).

## Pass / Fail Rules
- `score >= passingScore` → `PASSED` → sends `ASSESSMENT_PASSED`.
- `score < passingScore` and attempts remain → `NOT_PASSED` → sends `ASSESSMENT_FAILED` (never exposes correct answers).
- `score < passingScore` and final attempt exhausted → `UNDER_REVIEW` → sends `ATTEMPTS_EXHAUSTED` (employee) + `HR_REVIEW_REQUIRED` (HR & Lead). Never sends both `ASSESSMENT_FAILED` and `ATTEMPTS_EXHAUSTED` for the same attempt.
