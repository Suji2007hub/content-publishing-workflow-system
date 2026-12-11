# Content Publishing Workflow System

## Project overview

The Content Publishing Workflow System is a full-stack application for creating, reviewing, and publishing written content.

Authors create drafts and submit them for review. Editors review submissions and either publish them or return them to the author with a reason. Accounts, content, workflow status, and audit history are stored in MongoDB.

**Important rule:** once content is published, it is locked. The backend rejects edit attempts and other invalid workflow changes; the frontend also hides editing actions for published content.

## Tech stack used

| Area | Technology |
|---|---|
| Frontend | React, Vite, CSS |
| Backend | Node.js, Express |
| Database | MongoDB Atlas with Mongoose |
| Authentication | JWT |
| Password security | bcrypt password hashing |

## User roles and permissions

| Role | Permissions |
|---|---|
| **AUTHOR** | Register and log in; create drafts; view their own content and its current status; edit drafts and rejected content; submit content for review; view review history for their own content. |
| **EDITOR** | Register with the editor invitation code and log in; view the review queue; publish submissions or reject them with a reason; view content review history. |

An editor invitation code is required to register an `EDITOR` account. Configure it as `EDITOR_REGISTRATION_CODE` in the backend environment.

## Content workflow and immutability

```text
DRAFT -> SUBMITTED -> PUBLISHED
                   -> REJECTED -> edit and resubmit
```

- Authors may edit content in `DRAFT` or `REJECTED` status.
- Editors may review only content in `SUBMITTED` status.
- Rejections require a reason and return the content to the author.
- Published content cannot be edited, resubmitted, or reviewed again. The backend enforces this rule against the database state and returns `409 Conflict` for invalid transitions.

## API endpoints

The backend runs at `http://localhost:3000` by default. All `/api/contents` endpoints require a JWT in the `Authorization: Bearer <token>` header. `/api/auth/me` also requires a JWT. Registration, login, and the health endpoint are public.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Create an account with `name`, `email`, `password`, and `role`. Editor registration also requires `editorInviteCode`. |
| `POST` | `/api/auth/login` | Public | Log in with `email` and `password`; returns a JWT and user profile. |
| `GET` | `/api/auth/me` | Any signed-in user | Return the active user associated with the JWT. |
| `GET` | `/health` | Public | Report API and MongoDB readiness. |
| `POST` | `/api/contents` | AUTHOR | Create a draft using `title` and `body`. |
| `GET` | `/api/contents/mine` | AUTHOR | List the signed-in author's content and current statuses. |
| `PATCH` | `/api/contents/:id` | AUTHOR (owner) | Edit a draft or rejected item. Published content is locked. |
| `POST` | `/api/contents/:id/submit` | AUTHOR (owner) | Submit a draft or rejected item for review. |
| `GET` | `/api/contents/submissions` | EDITOR | List submitted content, oldest submission first. |
| `POST` | `/api/contents/:id/review` | EDITOR | Publish with `outcome: "PUBLISHED"` or reject with `outcome: "REJECTED"` and a `reason`. |
| `GET` | `/api/contents/:id/history` | AUTHOR (owner) or EDITOR | Read the content's audit history. |

`GET /health` returns HTTP `200` when MongoDB is connected:

```json
{
  "status": "ok",
  "database": "connected"
}
```

It returns HTTP `503` when MongoDB is unavailable:

```json
{
  "status": "unavailable",
  "database": "unavailable"
}
```

The API returns `401` for missing or invalid authentication, `403` for role violations, and `409` for invalid workflow transitions.

## Database schema / collections

The application stores data in the `content_publishing_workflow` MongoDB database.

### `users`

- `name`, unique lowercase `email`, and `passwordHash`
- `role`: `AUTHOR` or `EDITOR`
- `active`, `lastLoginAt`, and creation/update timestamps

Passwords are hashed and are not returned by user APIs. Inactive users cannot log in or continue using an existing JWT.

### `contents`

- `title`, `body`, and embedded `author` (`userId`, display `name`)
- `status`: `DRAFT`, `SUBMITTED`, `PUBLISHED`, or `REJECTED`
- `submittedAt`, `publishedAt`, and creation/update timestamps
- `review`: latest editor decision, including outcome, editor, reason, and time
- `reviewHistory`: list of editor decisions

Indexes support author content lists and the editor submission queue.

### `audit_logs`

Append-only records of account registration, successful login, content creation/edits/submissions, and editor decisions. Each record includes the actor, affected entity, event details, and timestamp. Business changes and their audit records are written in the same MongoDB transaction.

## Run locally

### Requirements

- Node.js 20.19 or later
- A MongoDB Atlas cluster (the backend requires an Atlas `mongodb+srv://` connection string so MongoDB transactions are available)

### 1. Configure the backend

From the project directory, create the backend environment file:

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend\.env` and set:

- `MONGO_URI`: your Atlas connection string, using the `content_publishing_workflow` database name
- `JWT_SECRET`: a random secret of at least 32 characters
- `EDITOR_REGISTRATION_CODE`: a separate invitation code for editor registration
- `CORS_ORIGIN`: frontend origin, normally `http://localhost:5173`

Create an Atlas database user and allow your development IP address in Atlas Network Access. Keep `.env` private; it is ignored by Git and must not be committed.

### 2. Install and start the backend

In the `backend` directory:

```powershell
npm install
npm run dev
```

The API starts at `http://localhost:3000` after it connects to Atlas.

### 3. Install and start the frontend

Open another terminal and run:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The frontend uses `VITE_API_URL` from `frontend\.env`; it defaults to `http://localhost:3000`.

### Existing database migration

For an older database that needs the current schema, run this from the `backend` directory before starting the API:

```powershell
npm.cmd run migrate:er-schema
```

The migration copies data to `content_publishing_workflow` when needed, leaves a different source database unchanged, and refuses to overwrite a non-empty target database. Skip this step for a new database.

### Tests and production build

Run the backend tests from `backend\`:

```powershell
npm test
```

Build the frontend from `frontend\`:

```powershell
npm run build
```

## Project structure

```text
backend/
  config/       MongoDB connection
  controllers/  API request handlers
  middleware/   JWT authentication, role checks, error handling
  models/       User, content, and audit-log schemas
  routes/       Authentication and content API routes
  services/     User and transactional audit operations
  test/         Backend regression tests
frontend/
  src/          React application and styles
```

## Deployment

Deployment is not configured yet.

- GitHub repository: https://github.com/Suji2007hub/content-publishing-workflow-system
- Live frontend: Not deployed
- Live backend: Not deployed
