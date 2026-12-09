# Content Publishing Workflow System

A full-stack editorial workflow for authors to write and submit content and editors to publish or reject submissions. Content and account data are persisted in MongoDB. The API uses JWT authentication and role-based authorization; published content is immutable through the API.

## Tech stack

- Frontend: React, Vite, CSS
- Backend: Node.js, Express
- Database: MongoDB Atlas, accessed with Mongoose
- Authentication: JWT and bcrypt password hashing

## Project structure

```text
backend/
  config/       MongoDB connection
  controllers/  HTTP request handlers
  middleware/   JWT, role checks, and error responses
  models/       Mongoose user and content schemas
  routes/       Authentication and content API routes
  services/     User registration and login logic
  test/         Workflow regression tests
frontend/
  src/          React application and styles
```

Controllers translate HTTP requests into service/database operations. Middleware handles cross-cutting request checks, while Mongoose models define the persisted data.

## Roles and workflow

- **AUTHOR** registers/logs in, creates drafts, edits drafts or rejected work, submits content, and views own content and its status.
- **EDITOR** registers/logs in, reviews submitted content, publishes it, or rejects it with a reason.
- Content moves through `DRAFT → SUBMITTED → PUBLISHED` or `DRAFT → SUBMITTED → REJECTED`. Rejected work can be edited and submitted again.
- A published record cannot be edited, re-submitted, or reviewed again. The API only updates drafts/rejected content on author edits and only updates submitted content on editor decisions.

## Data model

### `users` collection

`_id`, `name`, `email` (unique, lowercase), `passwordHash`, `role` (`AUTHOR` or `EDITOR`), `lastLoginAt`, `createdAt`, and `updatedAt`.

### `contents` collection

`_id`, `title`, `body`, `author` (User reference), `status`, `submittedAt`, `publishedAt`, optional embedded `review` (`outcome`, `reviewedBy`, `reason`, `reviewedAt`), `createdAt`, and `updatedAt`.

Indexes support author history and the editor submission queue.

The application uses two MongoDB collections: `users` and `contents`. Review details are embedded in each content document; the optional `audit_logs` collection from the design is not needed for the required workflow and is not currently created.

## API endpoints

All `/api/contents` endpoints require `Authorization: Bearer <JWT>`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register with `name`, `email`, `password`, `role` |
| POST | `/api/auth/login` | Public | Log in with `email`, `password` |
| GET | `/health` | Public | Backend health check |
| POST | `/api/contents` | AUTHOR | Create a draft with `title` and `body` |
| GET | `/api/contents/mine` | AUTHOR | List the signed-in author's content |
| PATCH | `/api/contents/:id` | AUTHOR | Edit a draft or rejected item |
| POST | `/api/contents/:id/submit` | AUTHOR | Submit a draft/rejected item for review |
| GET | `/api/contents/submissions` | EDITOR | List submitted content |
| POST | `/api/contents/:id/review` | EDITOR | Publish (`outcome: "PUBLISHED"`) or reject (`outcome: "REJECTED"`, with `reason`) |

Unauthorized requests receive `401`, role violations receive `403`, and invalid workflow transitions (including published edits) receive `409`.

## Run locally

Requirements: Node.js 20.19+ and a MongoDB Atlas cluster. The web server may run locally during development, but the database connection must use Atlas.

1. Configure the backend:

   ```powershell
   cd backend
   Copy-Item .env.example .env
   ```

   Create an Atlas database user, allow your development IP address in Atlas Network Access, and set `MONGO_URI` to the cluster's `mongodb+srv://` connection string. Set `JWT_SECRET` to a random secret of at least 32 characters. Keep `.env` private and never commit it.

2. Install and start the backend:

   ```powershell
   npm install
   npm run dev
   ```

   The API starts at `http://localhost:3000` after a successful database connection.

3. In another terminal, configure and start the frontend:

   ```powershell
   cd frontend
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

   Open the Vite URL shown in the terminal (typically `http://localhost:5173`).

4. Run backend tests with `cd backend; npm test`. Build the frontend with `cd frontend; npm run build`.

## Deployment

Set `MONGO_URI`, `JWT_SECRET`, `PORT` (if required by the hosting provider), and `CORS_ORIGIN` in the backend deployment environment. Set `VITE_API_URL` to the deployed backend URL when building the frontend. A live deployment URL is not available until the application is deployed.
