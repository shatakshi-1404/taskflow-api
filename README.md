# TaskFlow API

A secure, layered REST API for task management, built for the Qubenix AI Backend Developer Internship assessment. Users register, log in with JWT, and manage their own tasks with filtering, search, sorting and pagination.

## Features
- JWT authentication (register, login, profile)
- Task CRUD plus independent status and priority updates
- Pagination, filtering (status/priority), search (title/description), sorting
- Strict per-user task isolation (cross-user access returns 404)
- Zod validation, centralized error handling, consistent JSON responses
- Helmet, CORS, rate limiting, body size limit, bcrypt hashing
- Jest + Supertest integration tests on a separate test database

## Tech Stack
Node.js, Express 4, TypeScript (strict), PostgreSQL, Prisma 5, jsonwebtoken, bcrypt, Zod, Helmet, CORS, express-rate-limit, dotenv, Jest, Supertest.

## Architecture
Request flow: `routes -> middleware (auth, validation) -> controllers -> services -> Prisma`.

| Layer | Responsibility |
|---|---|
| routes | URL mapping and middleware order |
| middleware | JWT auth, Zod validation, rate limiting, error handling |
| controllers | Thin HTTP adapters: read the request, call a service, send the response |
| services | All business logic and database access |
| schemas | Reusable Zod schemas and inferred types |
| utils | JWT, password hashing, response helpers, AppError |
| config | Validated environment variables, Prisma client |

`app.ts` builds the Express app (importable by tests); `server.ts` starts listening.

## Project Structure
```
taskflow-api/
├── prisma/            schema.prisma + migrations
├── src/
│   ├── config/        env.ts, database.ts
│   ├── controllers/   auth.controller.ts, task.controller.ts
│   ├── services/      auth.service.ts, task.service.ts
│   ├── routes/        auth.routes.ts, task.routes.ts
│   ├── middleware/    auth, validate, error, rate-limit
│   ├── schemas/       auth.schema.ts, task.schema.ts
│   ├── utils/         jwt, password, api-response, app-error, async-handler
│   ├── types/         express.d.ts
│   ├── app.ts
│   └── server.ts
├── tests/             helpers.ts, auth.test.ts, tasks.test.ts
├── .env.example / .env.test.example
└── README.md
```

## Prerequisites
- Node.js 18+ and npm
- PostgreSQL 14+ running locally

## Installation
```bash
git clone https://github.com/shatakshi-1404/taskflow-api.git
cd taskflow-api
npm install
```

## PostgreSQL Setup
Create two databases, one for development and one for tests, using your own PostgreSQL user:
```bash
psql -U <your_pg_user> -c "CREATE DATABASE taskflow;"
psql -U <your_pg_user> -c "CREATE DATABASE taskflow_test;"
```
The test database name must contain `test`. The test helpers refuse to wipe a database that does not.

## Environment Variables
```bash
cp .env.example .env
cp .env.test.example .env.test
```
Edit both files with your PostgreSQL credentials and set a strong `JWT_SECRET` (32+ characters). Generate one with:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

| Variable | Description | Default |
|---|---|---|
| NODE_ENV | development / test / production | development |
| PORT | HTTP port | 3000 |
| DATABASE_URL | PostgreSQL connection string | required |
| JWT_SECRET | JWT signing secret (min 32 chars) | required |
| JWT_EXPIRES_IN | Token lifetime | 1d |
| BCRYPT_SALT_ROUNDS | bcrypt cost | 12 |
| CORS_ORIGIN | Comma-separated allowed origins | http://localhost:3000 |
| RATE_LIMIT_WINDOW_MS | Rate-limit window | 900000 |
| RATE_LIMIT_MAX | Requests per window (all routes) | 100 |
| AUTH_RATE_LIMIT_MAX | Requests per window (register/login) | 20 |

## Prisma Migrations
```bash
npx prisma migrate dev --name init   # creates and applies the migration, generates the client
npm run migrate:deploy               # apply existing migrations (production)
```

## Development
```bash
npm run dev        # tsx watch, http://localhost:3000
npm run typecheck  # tsc --noEmit
```

## Production Build
```bash
npm run build
npm run migrate:deploy
NODE_ENV=production npm start
```

## Authentication
Call `POST /api/v1/auth/register` or `/login`, then send the returned token on protected routes:
`Authorization: Bearer <token>`

## API Endpoints

Base URL: `/api/v1`. Health check: `GET /health`.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | /auth/register | No | Register a user |
| POST | /auth/login | No | Log in |
| GET | /auth/me | Yes | Current user profile |
| POST | /tasks | Yes | Create task |
| GET | /tasks | Yes | List tasks (filters, search, sort, pagination) |
| GET | /tasks/:id | Yes | Get task |
| PUT | /tasks/:id | Yes | Update task fields |
| DELETE | /tasks/:id | Yes | Delete task |
| PATCH | /tasks/:id/status | Yes | Update status |
| PATCH | /tasks/:id/priority | Yes | Update priority |

### Query parameters for `GET /tasks`
| Param | Values | Default |
|---|---|---|
| page | integer >= 1 | 1 |
| limit | 1-100 | 10 |
| status | PENDING, IN_PROGRESS, COMPLETED | none |
| priority | LOW, MEDIUM, HIGH | none |
| search | text (title or description) | none |
| sortBy | createdAt, updatedAt, dueDate | createdAt |
| order | asc, desc | desc |

Example: `GET /api/v1/tasks?status=COMPLETED&priority=LOW&search=report&page=1&limit=10`

### Example: register
Request `POST /api/v1/auth/register`
```json
{ "name": "Shatakshi", "email": "shatakshi@example.com", "password": "Password123" }
```
Response `201`
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "b1c0...", "name": "Shatakshi", "email": "shatakshi@example.com",
      "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-08T00:00:00.000Z"
    },
    "token": "<jwt>"
  }
}
```

### Example: create task
Request `POST /api/v1/tasks`
```json
{ "title": "Submit assignment", "description": "Qubenix task", "priority": "HIGH", "dueDate": "2026-12-20T10:00:00.000Z" }
```
Response `201`
```json
{
  "success": true,
  "message": "Task created successfully",
  "data": {
    "id": "7f3a...", "title": "Submit assignment", "description": "Qubenix task",
    "status": "PENDING", "priority": "HIGH", "dueDate": "2026-12-20T10:00:00.000Z",
    "userId": "b1c0...", "createdAt": "...", "updatedAt": "..."
  }
}
```

### Example: list tasks
Response `200`
```json
{
  "success": true,
  "message": "Tasks retrieved successfully",
  "data": [ { "id": "7f3a...", "title": "Submit assignment" } ],
  "meta": { "page": 1, "limit": 10, "total": 1, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

### Example: error
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [ { "field": "email", "message": "Invalid email address" } ]
}
```

## Error Codes
| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Resource created |
| 400 | Validation failed or malformed JSON |
| 401 | Missing, invalid or expired token; wrong credentials |
| 404 | Task not found, or not owned by the caller; unknown route |
| 409 | Email already registered |
| 413 | Request body larger than 10kb |
| 429 | Rate limit exceeded |
| 500 | Internal server error (no details exposed) |

## Testing
```bash
npm test
```
This applies migrations to the test database (`.env.test`) and runs all Jest suites serially. Tests clean their own data, and the cleanup refuses to run on a non-test database.

## Security Implementation
- **Passwords:** hashed with bcrypt (configurable cost). Hashes are never returned. A dummy hash comparison on unknown emails reduces login timing leaks.
- **JWT:** HS256 only, signature and expiry verified on every request. Secret comes from the environment and must be 32+ characters.
- **Authorization:** every task query includes `userId` from the verified token (`where: { id, userId }`). Client-supplied `userId` is rejected by strict schemas. Another user's task returns 404, so its existence is not revealed.
- **Validation:** Zod schemas for body, params and query. Unknown fields are rejected.
- **Headers/CORS:** Helmet, `x-powered-by` disabled, CORS restricted to configured origins.
- **Rate limiting:** global limiter plus a stricter limiter on register and login.
- **Body limit:** JSON bodies capped at 10kb.
- **Errors:** centralized handler, generic 500 message, stack traces only logged server-side.
