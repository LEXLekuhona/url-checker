# URL Checker — async URL validation service

Fullstack test assignment for **3205.team**: REST API for asynchronous URL checking + React UI.

## Stack

| Layer | Tech |
| --- | --- |
| Backend | Node.js, TypeScript, **NestJS** |
| Frontend | React, TypeScript, Vite, Zustand |
| Storage | In-memory (no DB) |
| Containers | Dockerfile + docker-compose |

## Features

### Backend API

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/jobs` | Create a job from `{ "urls": [...] }` → `{ "jobId": "..." }` |
| `GET` | `/api/jobs` | List jobs with status and success/error counts |
| `GET` | `/api/jobs/:id` | Job details with per-URL status, HTTP code, errors, timings |
| `DELETE` | `/api/jobs/:id` | Cancel job; pending URLs are marked `cancelled` |

URL check logic:

- HTTP `HEAD` per URL
- Random artificial delay **0–10 s** before saving the result
- Max **5** concurrent HEAD requests **per job**
- Multiple jobs can run in parallel

### Frontend

- Create job form (one URL per line)
- Jobs list with status and stats
- Active job details with progress (`X of Y processed`)
- Polling while status is non-terminal; polling stops on job switch / new job
- Cancel button for active non-terminal jobs

## Local development

### Requirements

- Node.js 20+
- npm 10+

### Install

```bash
npm --prefix backend install
npm --prefix frontend install
```

### Run

Terminal 1 — API (`http://localhost:3001`):

```bash
npm --prefix backend run dev
```

Terminal 2 — UI (`http://localhost:5173`, proxies `/api` to the backend):

```bash
npm --prefix frontend run dev
```

Open http://localhost:5173

### Production build (without Docker)

```bash
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix backend run start:prod
```

Serve `frontend/dist` with any static server, or use Docker (below).

## Docker

```bash
docker compose up --build
```

- UI: http://localhost:8080
- API: http://localhost:3001

## Project structure

```
backend/
  src/
    main.ts                 # NestJS bootstrap
    app.module.ts
    jobs/
      jobs.module.ts
      jobs.controller.ts    # /api/jobs endpoints
      jobs.service.ts
      url-checker.service.ts  # async HEAD worker + concurrency
      job.store.ts          # in-memory store
      dto/create-job.dto.ts
      types.ts
frontend/
  src/
    api.ts          # API client
    store.ts        # Zustand global state
    components/     # CreateJobForm, JobList, JobDetails
    App.tsx
docker-compose.yml
```

## Job & URL statuses

**Job:** `pending` → `in_progress` → `completed` | `failed` | `cancelled`

**URL:** `pending` → `in_progress` → `success` | `error` | `cancelled`

## Example

```bash
curl -X POST http://localhost:3001/api/jobs \
  -H 'Content-Type: application/json' \
  -d '{"urls":["https://example.com","https://httpbin.org/status/404"]}'
```
