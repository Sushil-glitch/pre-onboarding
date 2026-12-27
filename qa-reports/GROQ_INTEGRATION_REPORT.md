# OnboardPro — Groq AI Integration Report

## Where Groq AI Is Used
- **File:** `backend/src/services/aiPitchService.js`
- **Endpoints:** `GET /api/v1/pitching/engine-status`, `POST /api/v1/pitching/reply`, `POST /api/v1/pitching/attempts`
- **Security:** `GROQ_API_KEY` is read strictly server-side from `process.env.GROQ_API_KEY` and **never** returned to the frontend or logged. `engine-status` only returns `{ provider, model, sandboxIsolated }`.

## Configuration & Hardening
- **Primary Model:** `process.env.GROQ_MODEL || 'llama-3.1-8b-instant'`
- **Automatic Fallback Model:** `llama-3.3-70b-versatile` (triggers on HTTP `400/404` model error)
- **Timeout:** `LLM_TIMEOUT_MS` (default `12000ms` via `AbortController`)
- **Token Limits:** `180` for spoken client replies; `650` for JSON audit scoring
- **Temperature:** `0.7` for conversational replies; `0.2` for structured scoring
- **JSON Safety:** Markdown code fences stripped via `extractJsonObject(raw)` prior to `JSON.parse()`
- **Zero-Crash Fallback:** Any error falls back cleanly to the SOP-aware rule-based engine (`mode: 'rule_based'`).

## Live vs. Mocked Verification Status
- **Mocked Tests (12/12):** `PASS` (covering valid replies, 401, 429, 400 model fallback, fenced JSON, malformed JSON, empty body, 503, network error, concurrency).
- **Live Render Status:** `BLOCKED` (partial) — `GET /api/v1/pitching/engine-status` confirms `{ provider: 'groq', model: 'llama-3.1-8b-instant' }`, while `POST /api/v1/pitching/reply` returned `200 OK` with `mode: 'rule_based'` (safe fallback). Once the local `aiPitchService.js` hardening is approved, pushed, and deployed on Render, inspect Render → Logs for `[aiPitchService] groq reply fallback:` to confirm whether the live key needs re-pasting or model switching.
