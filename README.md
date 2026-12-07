Content Publishing Workflow System
A full-stack application for managing the process of creating, reviewing, and publishing content. Authors can create and submit content, while editors can review submissions and publish or reject them.
Roles
- AUTHOR: Register, log in, create content, submit it for review, and track its status.
- EDITOR: Register, log in, review submitted content, and publish or reject it.
Workflow
DRAFT → SUBMITTED → PUBLISHED or REJECTED
Key Requirement
Published content cannot be edited. The backend checks the content's stored status and rejects any edit attempt after publication.
Main Features
- JWT-based authentication.
- Role-based access for AUTHORS and EDITORS.
- Database-backed content storage and status updates.
- Author content view and editor review view.
Tech Stack
- Frontend: [Add the frontend technology used]
- Backend: Node.js and Express.js
- Database: MongoDB
- Authentication: JWT
Update the stack above to match the technologies used in the final implementation.

Database Collections
- users – stores AUTHOR and EDITOR accounts.
- contents – stores content, author details, status, and review information.
- audit_logs – optional collection for recording important actions, if implemented.
Running Locally
1. Clone this repository.
2. Install the frontend and backend dependencies.
3. Add the required environment variables in a .env file, including the database connection string and JWT secret.
4. Start the backend and frontend using the commands defined in their respective package.json files.
Project Links
- GitHub: [Add repository URL]
- Live Frontend: [Add deployment URL]
- Live Backend: [Add deployment URL]
