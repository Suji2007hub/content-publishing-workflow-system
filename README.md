# Content Publishing Workflow System

A full-stack editorial workflow for authors to write and submit content and editors to publish or reject submissions. Account and content data persist in MongoDB Atlas. The API uses JWT authentication and role-based authorization; published content is immutable through the API.

## Tech stack

- Frontend: React, Vite, CSS
- Backend: Node.js, Express
- Database: MongoDB Atlas, accessed with Mongoose
- Authentication: JWT and bcrypt password hashing

## Project structure

```text
backend/
  config/       MongoDB Atlas connection
  controllers/  HTTP request handlers
  middleware/   JWT, role checks, and error responses
  models/       Mongoose user, content, and audit schemas
  routes/       Authentication and content API routes
  services/     Authentication and transactional audit logic
  test/         Workflow regression tests
frontend/
  src/          React application and styles
```

Controllers translate HTTP requests into service/database operations. Middleware handles cross-cutting request checks, while Mongoose models define the persisted data.

## Roles and workflow

- **AUTHOR** registers/logs in, creates drafts, edits drafts or rejected work, submits content, and views own content and its status.
- **EDITOR** registers with an invitation code, logs in, reviews submitted content, publishes it, or rejects it with a reason.
- Content moves through `DRAFT → SUBMITTED → PUBLISHED` or `DRAFT → SUBMITTED → REJECTED`. Rejected work can be edited and submitted again.
- A published record cannot be edited, re-submitted, or reviewed again. The API only updates drafts/rejected content on author edits and only updates submitted content on editor decisions.

## MongoDB collections

The application uses three collections in the `content_publishing_workflow` database:

- **`users`** stores account name, unique lowercase email, password hash, role, active state, last-login time, and timestamps.
- **`contents`** stores title, body, an embedded author reference (`userId` and display name), status, submitted/published times, timestamps, the latest review, and an append-only `reviewHistory` of editor decisions.
- **`audit_logs`** stores append-only registration, successful login, content creation/edit/submission, and editor decision events. Each log records the actor, affected entity, event details, and timestamp. Business writes and their audit records are committed in the same MongoDB transaction.

Authors can read the audit timeline for their own content; editors can read timelines for content. Audit records have no API update or delete operation. Indexes support author history, the editor submission queue, and audit lookups.
An account with `active: false` cannot log in or continue using an existing JWT. Accounts can be deactivated by updating the `active` field in MongoDB; user records are not deleted.

## API endpoints

All `/api/contents` endpoints require `Authorization: Bearer <JWT>`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register with `name`, `email`, `password`, `role`; EDITOR also requires `editorInviteCode` |
| POST | `/api/auth/login` | Public | Log in with `email`, `password` |
| GET | `/api/auth/me` | JWT | Return the active account associated with the JWT |
| GET | `/health` | Public | Readiness probe; returns `200` only when MongoDB is connected, otherwise `503` |
| POST | `/api/contents` | AUTHOR | Create a draft with `title` and `body` |
| GET | `/api/contents/mine` | AUTHOR | List the signed-in author's content |
| PATCH | `/api/contents/:id` | AUTHOR | Edit a draft or rejected item |
| POST | `/api/contents/:id/submit` | AUTHOR | Submit a draft/rejected item for review |
| GET | `/api/contents/submissions` | EDITOR | List submitted content |
| POST | `/api/contents/:id/review` | EDITOR | Publish (`outcome: "PUBLISHED"`) or reject (`outcome: "REJECTED"`, with `reason`) |
| GET | `/api/contents/:id/history` | AUTHOR (own content) or EDITOR | Read the content audit timeline |

`GET /health` is intentionally public so hosting platforms can check whether the API can reach its database. It reports:

```json
{
  "status": "ok",
  "database": "connected"
}
```

with HTTP `200` when MongoDB is connected. If MongoDB is unavailable, it returns HTTP `503`:

```json
{
  "status": "unavailable",
  "database": "unavailable"
}
```

Unauthorized requests receive `401`, role violations receive `403`, and invalid workflow transitions (including published edits) receive `409`.

## Run locally with Atlas

Requirements: Node.js 20.19+ and a MongoDB Atlas cluster. The web server may run locally during development, but the database connection must use Atlas; the backend rejects non-Atlas connection strings.

1. Configure the backend:

   ```powershell
   cd backend
   Copy-Item .env.example .env
   ```

   Create an Atlas database user, allow your development IP address in Atlas Network Access, and set `MONGO_URI` to the cluster's `mongodb+srv://` connection string with the `content_publishing_workflow` database name. Set `JWT_SECRET` to a random secret of at least 32 characters and `EDITOR_REGISTRATION_CODE` to a separate random invitation code. Keep `.env` private and never commit it.

2. If you have data in an older database, run the migration before starting the updated backend. It copies users, content, and any audit logs to `content_publishing_workflow`, embeds author references, seeds review history from the latest review where needed, sets missing active flags to true, and leaves a different source database unchanged. If `MONGO_URI` already points to the canonical database, the migration updates records in place. The migration refuses to overwrite a non-empty target database.

   ```powershell
   npm.cmd run migrate:er-schema
   ```

   After migration, update the database name in `MONGO_URI` to `content_publishing_workflow`.

3. Install and start the backend:

   ```powershell
   npm install
   npm run dev
   ```

   The API starts at `http://localhost:3000` after a successful Atlas connection.

4. In another terminal, configure and start the frontend:

   ```powershell
   cd frontend
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

   Open the Vite URL shown in the terminal (typically `http://localhost:5173`).

5. Run backend tests with `cd backend; npm test`. Build the frontend with `cd frontend; npm run build`.

## Deployment

Set `MONGO_URI`, `JWT_SECRET`, `EDITOR_REGISTRATION_CODE`, `PORT` (if required by the hosting provider), and `CORS_ORIGIN` in the backend deployment environment. Set `VITE_API_URL` to the deployed backend URL when building the frontend.

- GitHub: https://github.com/Suji2007hub/content-publishing-workflow-system
- Live frontend: Not deployed yet.
- Live backend: Not deployed yet.
