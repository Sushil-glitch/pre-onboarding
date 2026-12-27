# OnboardPro — Bug Fix Report

## Bugs Found & Fixed in This Audit

### BUG-01 — No Timeout on Groq / OpenAI `fetch()` Calls
- **Severity:** P1 — High
- **Module:** Groq AI (`backend/src/services/aiPitchService.js`)
- **Steps to Reproduce:** Simulate a stalled/hanging Groq API response during `POST /api/v1/pitching/reply` or `POST /api/v1/pitching/attempts`.
- **Expected Result:** Request aborts after a bounded timeout and falls back gracefully to the SOP-aware rule engine without hanging the client UI.
- **Actual Result:** `fetch()` had no `AbortController` timeout, allowing indefinite hangs until Axios client timeout (35s).
- **Root Cause:** Missing `AbortController` signal in `callOpenAiCompatible()`.
- **Files Modified:** `backend/src/services/aiPitchService.js`
- **Fix Implemented:** Added `LLM_TIMEOUT_MS` (default `12000ms`) with `AbortController` and `clearTimeout()` in `finally`.
- **Retest Result:** `FIXED AND RETESTED` (syntax + 12 Groq failure tests PASS).

### BUG-02 — Missing `max_tokens` Cap on LLM Requests
- **Severity:** P1 — High
- **Module:** Groq AI (`backend/src/services/aiPitchService.js`)
- **Steps to Reproduce:** Trigger reply/scoring requests with an unbounded LLM prompt.
- **Expected Result:** Spoken phone replies stay concise (`max_tokens: 180`) and structured JSON scoring stays bounded (`max_tokens: 650`).
- **Actual Result:** No `max_tokens` field was included in the request payload.
- **Root Cause:** Omitted from `fetch()` request body.
- **Files Modified:** `backend/src/services/aiPitchService.js`
- **Fix Implemented:** Added `max_tokens: jsonMode ? 650 : 180`.
- **Retest Result:** `FIXED AND RETESTED` (PASS).

### BUG-03 — Markdown Code-Fenced JSON Crash & No Model Fallback
- **Severity:** P1 — High
- **Module:** Groq AI (`backend/src/services/aiPitchService.js`)
- **Steps to Reproduce:** Return `` ```json { ... } ``` `` from LLM scoring or HTTP `400/404` `model_decommissioned` for `llama-3.1-8b-instant`.
- **Expected Result:** Code fences stripped before `JSON.parse()`; decommissioned Groq model automatically retries once with `llama-3.3-70b-versatile`.
- **Actual Result:** Direct `JSON.parse(raw)` failed on fenced JSON, and model errors immediately dropped to `rule_based`.
- **Root Cause:** No JSON fence sanitizer and no fallback model retry.
- **Files Modified:** `backend/src/services/aiPitchService.js`
- **Fix Implemented:** Added `extractJsonObject(raw)` and 1-shot retry with `GROQ_FALLBACK_MODEL = 'llama-3.3-70b-versatile'`.
- **Retest Result:** `FIXED AND RETESTED` (verified by Groq mock tests #6 and #7 — both PASS).
