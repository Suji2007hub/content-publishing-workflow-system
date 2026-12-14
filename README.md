# Content Publishing Workflow System

## Project overview

Content Publishing Workflow System is a full-stack application for creating, reviewing, and publishing content. Authors write and submit stories; editors review each submission and either publish it or return it with a reason. Accounts, content, review decisions, and audit events are stored in MongoDB.

The publishing rule is enforced by the backend: published content cannot be edited, submitted again, or reviewed again. Rejected content can be edited by its author and resubmitted.

**Workflow:** `DRAFT` -> `SUBMITTED` -> `PUBLISHED` or `REJECTED` -> (author edits and resubmits rejected content)

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React, Vite, CSS, Inter, Playfair Display |
| Backend | Node.js, Express |
| Database | MongoDB Atlas with Mongoose |
| Authentication | JWT in HttpOnly cookies with persisted logout revocation |
| Password security | bcrypt password hashing |
| Backend tests | Node.js test runner |

## User roles and permissions

| Role | Permissions |
|---|---|
| **AUTHOR** | Register and log in; create drafts; view own content and status; edit drafts and rejected content; submit drafts or revised rejected content for review; view review history for own content. |
| **EDITOR** | Register with an editor invitation code and log in; view the submission queue; publish or reject submitted content; provide a reason when rejecting; view content review history. |

Authors cannot access another author's content. Editors can only make decisions on content in `SUBMITTED` status. Role checks are enforced by the backend APIs as well as the frontend dashboards.

## API endpoints

Registration and login set an HttpOnly JWT cookie; browsers send it automatically. The frontend includes credentials on API requests. Protected routes validate the cookie against the current account and the persisted revoked-token collection. `POST /api/auth/logout` revokes the active token and clears the cookie. Mutating requests with an Origin header must come from a configured `CORS_ORIGIN`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create an AUTHOR or EDITOR account with `name`, `email`, `password`, and `role`. EDITOR registration also requires `editorInviteCode`. |
| POST | `/api/auth/login` | Public | Authenticate with `email` and `password`; sets an HttpOnly JWT cookie and returns the user profile. |
| POST | `/api/auth/logout` | Public | Revoke the current cookie token and clear the authentication cookie. Safe to call without a valid session. |
| GET | `/api/auth/session` | Public | Return the signed-in user, or `{"user":null}` when no valid session exists. |
| GET | `/api/auth/me` | Any authenticated user | Return the active account associated with the cookie JWT. |
| GET | `/health` | Public | Check API readiness and MongoDB connectivity. |
| POST | `/api/contents` | AUTHOR | Create a draft with `title` and `body`. |
| GET | `/api/contents/mine` | AUTHOR | List the signed-in author's content and current statuses. |
| PATCH | `/api/contents/:id` | AUTHOR (owner) | Edit content in `DRAFT` or `REJECTED` status. Published content is rejected with `409`. |
| POST | `/api/contents/:id/submit` | AUTHOR (owner) | Submit a draft or revised rejected content for review. |
| GET | `/api/contents/submissions` | EDITOR | List content awaiting review. |
| POST | `/api/contents/:id/review` | EDITOR | Publish with `{"outcome":"PUBLISHED"}` or reject with `{"outcome":"REJECTED","reason":"..."}`. |
| GET | `/api/contents/:id/history` | AUTHOR (owner) or EDITOR | Read the content audit timeline. |

### Health response

`GET /health` is public so a health probe can check the API and database connection.

When MongoDB is connected, it returns HTTP `200`:

```json
{ "status": "ok", "database": "connected" }
```

When MongoDB is unavailable, it returns HTTP `503`:

```json
{ "status": "unavailable", "database": "unavailable" }
```

The API returns `401` for missing or invalid authentication, `403` for role violations, and `409` for invalid workflow transitions, including attempts to edit published content.

## Database schema and collections

The application uses the `content_publishing_workflow` database and persists its data in four MongoDB collections:

| Collection | Main fields and purpose |
|---|---|
| `users` | `name`, unique lowercase `email`, bcrypt `passwordHash`, `role` (`AUTHOR` or `EDITOR`), `active`, `lastLoginAt`, and timestamps. Inactive users cannot log in or use an existing JWT. |
| `contents` | `title`, `body`, embedded author (`userId`, display name), `status`, `submittedAt`, `publishedAt`, latest `review`, append-only `reviewHistory`, and timestamps. Indexes support author history and the editor submission queue. |
| `audit_logs` | Append-only events for registration, successful login, content creation/edit/submission, and editor decisions. Each event stores the actor, entity, details, and time. There is no API for updating or deleting audit events. |
| `revoked_tokens` | SHA-256 token hashes and expiration timestamps for JWTs explicitly revoked on logout. A MongoDB TTL index removes expired entries automatically. |

Content changes and their corresponding audit events are written in the same MongoDB transaction. The backend requires a MongoDB Atlas connection, which supports these transactions.

## Run locally

**Requirements:** Node.js 20.19+ and a MongoDB Atlas cluster.

### 1. Configure and run the backend

In PowerShell:

```powershell
cd backend
Copy-Item .env.example .env
```

Set these values in `backend/.env`:

- `MONGO_URI`: Atlas `mongodb+srv://` connection string using the database name `content_publishing_workflow`.
- `JWT_SECRET`: a randomly generated secret with at least 32 characters.
- `EDITOR_REGISTRATION_CODE`: a separate invitation code for editor registration.
- `PORT` and `CORS_ORIGIN`: optional server port and allowed frontend origin.
- `COOKIE_SAME_SITE`: optional cookie policy (`lax` by default; use `none` only for cross-site HTTPS deployments).

Create an Atlas database user and allow your development IP in Atlas Network Access. Keep `.env` private; it is ignored by Git and must not be committed.

Install dependencies and start the API:

```powershell
npm install
npm run dev
```

The API is available at `http://localhost:3000` after MongoDB connects.

### 2. Run the frontend

In a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open the Vite URL shown in the terminal, typically `http://localhost:5173`. Set `VITE_API_URL` in `frontend/.env` if the backend is not at `http://localhost:3000`.

### 3. Test and build

```powershell
cd backend
npm test
```

```powershell
cd frontend
npm run build
```

### Optional: migrate existing data

If an older database contains existing users, content, or audit logs, run the migration from the backend directory before starting the API:

```powershell
npm.cmd run migrate:er-schema
```

The migration copies records to `content_publishing_workflow`, adds embedded author references and review history when needed, and refuses to overwrite a non-empty target database. If the configured URI already points to the canonical database, it migrates records in place.

## Project structure

```text
backend/
  config/       MongoDB connection
  controllers/  HTTP request handlers
  middleware/   JWT authentication, role checks, and errors
  models/       Mongoose user, content, and audit schemas
  routes/       Authentication and content API routes
  services/     Authentication and transactional audit logic
  test/         Backend regression tests
frontend/
  src/          React application and styles
```

## Deployment

The backend has a Render Blueprint at [`render.yaml`](./render.yaml). Create a Blueprint in Render from the GitHub repository and select the branch containing this file. The service builds from `backend/`, runs `npm ci` and `npm start`, and uses `/health` as its health check.

When creating the Blueprint, provide the `MONGO_URI` value in Render without sharing it in chat. Render generates `JWT_SECRET` and `EDITOR_REGISTRATION_CODE`. `CORS_ORIGIN` is initially a reserved placeholder because the frontend is not deployed yet; replace it in the Render service environment with the exact deployed frontend HTTPS origin (no path or trailing slash) before connecting the frontend. The backend refuses to start in production if the origin is missing or not HTTPS.

The current Blueprint uses Render's **free** plan. Free web services can sleep after 15 minutes without traffic and take about a minute to wake, so the first request after inactivity may be delayed. Choose a paid always-on plan if consistent response times are required.

Set `VITE_API_URL` to the deployed backend's HTTPS origin when building the frontend. This is a build-time setting; rebuild/redeploy the frontend after changing it. If frontend and backend are on different sites, set backend `COOKIE_SAME_SITE=none`; both services must use HTTPS. For same-site hosts, `lax` is appropriate.

In MongoDB Atlas, allow the Render service's outbound IP ranges for its selected region in Network Access, or configure a dedicated outbound IP and allowlist it. Use a database user scoped to the application database; do not allowlist `0.0.0.0/0` for production. See [Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses).

After deployment, verify `/health` reports the database connected, then test registration, login/session restoration, logout, and content APIs from the deployed frontend. A successful production build does not verify provider environment values, Atlas network access, or browser cookie behavior.

- GitHub: https://github.com/Suji2007hub/content-publishing-workflow-system
- Live frontend: Not deployed.
- Live backend: Not deployed.
