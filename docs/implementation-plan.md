# MVP Implementation Plan

## Backend
- [x] Bootstrap Fastify + TypeScript server with environment-driven config and AES-GCM encryption helpers
- [x] Persist members, faction config, travel cache, snapshots, and sessions using a SQLite file (sql.js runtime)
- [x] Integrate Torn API calls for user validation, chain, ranked war, roster, and attacks data
- [x] Implement scheduled pollers (2s/5s cadences) storing snapshots and broadcasting SSE updates
- [x] Expose REST endpoints for clock-in, session validation, snapshots, admin config, and SSE streaming
- [x] Add authenticated endpoint to honour "Delete my data" requests

## Frontend
- [x] Scaffold Vite + React + TypeScript app with Tailwind CSS and heroicons
- [x] Implement clock-in flow with encrypted session token storage and error handling
- [x] Build responsive dashboard panels (chain, energy, ranked war, attacks) with live updates via SSE
- [x] Create roster quick-view filters (hospital, abroad recovery, travel watch, online) with timers and badges
- [ ] Add user preferences (theme toggle, sound cues) and admin-only screens (pending)

## Operations & Docs
- [x] Provide `.env.example` and optional local-only faction API key seeding from `docs/faction-api-key.local.txt`
- [x] Document plan status with live checklist (this file)
- [ ] Prepare run scripts / documentation for concurrent dev workflows (pending)
