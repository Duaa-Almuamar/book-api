# Book API

A small REST API for managing a book collection, built with **Express 5**, **TypeScript** (ESM, strict mode) and **Zod** for validation. It uses **JWT authentication** (access + refresh tokens) and **role-based authorization** (`USER` / `ADMIN`). Passwords are hashed with **bcryptjs**. Data (books, users, refresh tokens) is kept in memory, so it resets every time the server restarts. Three sample books and one ADMIN user are created at startup.

## Setup

Requirements: Node.js 20.12 or newer (the server loads `.env` with Node's built-in `process.loadEnvFile`).

```bash
npm install
cp .env.example .env   # then edit .env: set real secrets and the admin password
npm run dev            # start with auto-reload (tsx watch) on http://localhost:3000
```

### Environment variables (`.env`)

| Variable                 | Required | Description                                                       |
| ------------------------ | -------- | ----------------------------------------------------------------- |
| `JWT_ACCESS_SECRET`      | yes      | Signs access tokens. At least 32 characters.                      |
| `JWT_REFRESH_SECRET`     | yes      | Signs refresh tokens. At least 32 characters, different from the access secret. |
| `ADMIN_EMAIL`            | yes      | Email of the ADMIN user created at startup.                       |
| `ADMIN_PASSWORD`         | yes      | Password of that ADMIN user (at least 8 characters).              |
| `JWT_ACCESS_EXPIRES_IN`  | no       | Access token lifetime, default `15m`.                             |
| `JWT_REFRESH_EXPIRES_IN` | no       | Refresh token lifetime, default `7d`.                             |
| `PORT`                   | no       | Default `3000`.                                                   |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

The server validates these at startup and exits with a clear message if one is missing or too weak. `.env` is in `.gitignore`. Only `.env.example` (placeholders) is committed.

For production:

```bash
npm run build    # compile TypeScript to dist/
npm start        # run the compiled server (node dist/server.js)
```

To use a different port, set `PORT` in `.env` or on the command line (for example `PORT=4000 npm run dev`). A value in the real environment wins over `.env`.

| Script              | What it does                         |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Runs `src/server.ts` with `tsx watch` |
| `npm run build`     | Compiles to `dist/` with `tsc`        |
| `npm start`         | Runs `dist/server.js` with Node       |
| `npm run typecheck` | Type-checks without emitting files    |

## Project structure

```
src/
├── app.ts                          # Express app: JSON parser, routes, 404 + error middleware
├── server.ts                       # Seeds the ADMIN user, then starts the HTTP server
├── config/env.ts                   # Loads .env and validates it with Zod
├── models/
│   ├── book.model.ts               # Book type
│   └── user.model.ts               # User, Role, PublicUser, AuthUser types
├── schemas/
│   ├── book.schema.ts              # Zod schemas for POST and PATCH /books
│   └── auth.schema.ts              # Zod schemas for register, login, refresh, logout
├── services/
│   ├── book.service.ts             # In-memory book storage and logic
│   ├── user.service.ts             # In-memory user storage, bcrypt hashing, admin seeding
│   ├── token.service.ts            # Signs/verifies JWTs, tracks active refresh tokens
│   └── auth.service.ts             # Register, login, refresh (rotation), logout
├── controllers/
│   ├── book.controller.ts
│   └── auth.controller.ts
├── routes/
│   ├── book.routes.ts              # /books, with authenticate + authorize per route
│   └── auth.routes.ts              # /auth
├── middlewares/
│   ├── authenticate.ts             # Verifies the Bearer access token (401), sets req.user
│   ├── authorize.ts                # Checks req.user.role against allowed roles (403)
│   ├── validate.ts                 # Validates req.body with a Zod schema (400 on failure)
│   ├── not-found.ts                # 404 for unknown routes
│   └── error-handler.ts            # Central error handler
└── utils/http-error.ts             # HttpError + NotFound / Unauthorized / Forbidden / Conflict
postman/
└── Book-API.postman_collection.json
```

## Authentication flow

1. **Register**: `POST /auth/register` with `{ email, password }`. The password is hashed with bcrypt (cost 10) and never stored or returned in plain text. New accounts always get role `USER`. A `role` field in the body is rejected.
2. **Log in**: `POST /auth/login` returns an **access token** (15 minutes) and a **refresh token** (7 days).
3. **Call the API** with the access token in the header: `Authorization: Bearer <accessToken>`.
4. **Refresh**: when the access token expires (`401 "Access token expired"`), send the refresh token to `POST /auth/refresh`. You get a new access token **and a new refresh token**. The old refresh token is revoked (rotation), so each refresh token works only once.
5. **Log out**: `POST /auth/logout` with the refresh token revokes it. The access token is not stored by the server, so it stays valid until it expires (at most 15 minutes). That's why it is kept short.

How it works:

- Access and refresh tokens are signed (HS256) with **different secrets**, and each carries a `type` claim, so one can never be used as the other.
- The access token holds the user id (`sub`) and `role`. The `authenticate` middleware verifies it, checks that the user still exists, and sets `req.user`.
- Each refresh token has a unique id (`jti`). The server keeps the ids of valid refresh tokens in memory. Refresh and logout remove the id, which is how a token is invalidated before it expires.
- Login returns the same `401 "Invalid email or password"` for an unknown email and for a wrong password, and takes about the same time for both, so it doesn't reveal which emails are registered.
- The ADMIN user is created at startup from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Nobody can register as ADMIN.

## Roles and permissions

| Endpoint             | Guest (no token) | USER  | ADMIN |
| -------------------- | ---------------- | ----- | ----- |
| `POST /auth/*`       | ✅               | ✅    | ✅    |
| `GET /books`         | 401              | ✅    | ✅    |
| `GET /books/:id`     | 401              | ✅    | ✅    |
| `POST /books`        | 401              | 403   | ✅    |
| `PATCH /books/:id`   | 401              | 403   | ✅    |
| `DELETE /books/:id`  | 401              | 403   | ✅    |

- **401 Unauthorized**: no token, a malformed header, or an invalid / expired / tampered token. The response includes a `WWW-Authenticate: Bearer` header.
- **403 Forbidden**: the token is valid but the role is not allowed. The role is checked before the body is validated, so a USER gets 403 even when the body is invalid.

## Book model

| Field       | Type    | Notes                                                    |
| ----------- | ------- | -------------------------------------------------------- |
| `id`        | string  | UUID, generated by the server                            |
| `title`     | string  | Required, 1–200 characters, whitespace is trimmed        |
| `author`    | string  | Required, 1–200 characters, whitespace is trimmed        |
| `genre`     | string  | Required, 1–200 characters, whitespace is trimmed        |
| `available` | boolean | Optional on create (defaults to `true`)                  |

## Endpoints

Base URL: `http://localhost:3000`

### Auth

| Method | Path             | Body                  | Success                         | Errors              |
| ------ | ---------------- | --------------------- | ------------------------------- | ------------------- |
| POST   | `/auth/register` | `{ email, password }` | `201` `{ user }`                | `400`, `409` email taken |
| POST   | `/auth/login`    | `{ email, password }` | `200` tokens + `user`           | `400`, `401`        |
| POST   | `/auth/refresh`  | `{ refreshToken }`    | `200` new tokens                | `400`, `401`        |
| POST   | `/auth/logout`   | `{ refreshToken }`    | `204` no body                   | `400`, `401`        |

Password rules: 8 or more characters, at most 72 bytes (bcrypt's limit). Emails are trimmed and lower-cased.

### Books (all need `Authorization: Bearer <accessToken>`)

| Method | Path         | Role         | Description        | Success       | Errors                    |
| ------ | ------------ | ------------ | ------------------ | ------------- | ------------------------- |
| GET    | `/books`     | USER, ADMIN  | List all books     | `200` array   | `401`                     |
| GET    | `/books/:id` | USER, ADMIN  | Get one book       | `200` book    | `401`, `404`              |
| POST   | `/books`     | ADMIN        | Create a book      | `201` book    | `400`, `401`, `403`       |
| PATCH  | `/books/:id` | ADMIN        | Update some fields | `200` book    | `400`, `401`, `403`, `404` |
| DELETE | `/books/:id` | ADMIN        | Delete a book      | `204` no body | `401`, `403`, `404`       |

Any other route returns `404`. Unexpected server errors return `500`.

## Example requests

### Register: POST /auth/register

```json
{ "email": "reader@example.com", "password": "password123" }
```

Response `201`:

```json
{ "user": { "id": "…", "email": "reader@example.com", "role": "USER", "createdAt": "2026-12-03T05:05:24.395Z" } }
```

### Login: POST /auth/login

Same body as register. Response `200`:

```json
{
  "tokenType": "Bearer",
  "accessToken": "eyJhbGciOiJIUzI1NiIs…",
  "accessTokenExpiresIn": "15m",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs…",
  "refreshTokenExpiresIn": "7d",
  "user": { "id": "…", "email": "reader@example.com", "role": "USER", "createdAt": "…" }
}
```

### Refresh / logout: POST /auth/refresh, POST /auth/logout

```json
{ "refreshToken": "eyJhbGciOiJIUzI1NiIs…" }
```

### With curl

```bash
# Guest: 401
curl -i http://localhost:3000/books

# Log in and use the token
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"reader@example.com","password":"password123"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).accessToken")
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/books

# As a USER, creating a book returns 403
curl -i -X POST http://localhost:3000/books -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"T","author":"A","genre":"G"}'
```

## Book request bodies

POST and PATCH need an ADMIN access token. For both, set **Body → raw → JSON** in Postman (this sends `Content-Type: application/json`).

### POST /books

```json
{
  "title": "The Name of the Wind",
  "author": "Patrick Rothfuss",
  "genre": "Fantasy",
  "available": true
}
```

`available` can be left out, in which case it defaults to `true`. The response is `201 Created`, with the new book (including its `id`) and a `Location` header.

### PATCH /books/:id

Send only the fields you want to change. At least one field is required.

```json
{
  "available": false
}
```

```json
{
  "title": "The Name of the Wind (10th Anniversary Edition)",
  "genre": "Epic Fantasy"
}
```

### Invalid body (to test validation) — POST /books

```json
{
  "title": "",
  "available": "yes",
  "isbn": "123"
}
```

Response `400 Bad Request`:

```json
{
  "error": {
    "status": 400,
    "message": "Validation failed",
    "details": [
      { "field": "title", "message": "title cannot be empty" },
      { "field": "author", "message": "author is required" },
      { "field": "genre", "message": "genre is required" },
      { "field": "available", "message": "available must be true or false" },
      { "field": "body", "message": "Unrecognized key: \"isbn\"" }
    ]
  }
}
```

## Postman collection

The file [`postman/Book-API.postman_collection.json`](postman/Book-API.postman_collection.json) has every endpoint plus test scripts.

**Import:** in Postman, click **Import** (top left), then drag in the file or choose it with **files**. It shows up as **Book API** under *Collections*.

**Set up:** open the collection, go to the **Variables** tab and set:

- `baseUrl`: `http://localhost:3000` by default
- `adminEmail` / `adminPassword`: the values from your `.env`

Then click **Save**.

**Run:** start the server, then either send requests one by one, or click **Run** on the collection to run all of them in order with the Collection Runner. Every request has tests that check the status code.

| Folder                            | What it does                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1. Auth                           | Register a new USER (fresh email each run), 409 / 400 cases, login USER, refresh, reuse of an old refresh token (401), login ADMIN |
| 2. Books                          | List, create, get, update, invalid body (400), delete, get deleted (404). Uses the last login's token (ADMIN when run in order) |
| 3. Permission tests (401 / 403)   | Guest requests (401), invalid token (401), USER can read (200) but POST / PATCH / DELETE give 403      |
| 4. Logout                         | Logout (204), then refresh with the revoked token (401)                                                |

The login requests **save tokens automatically** into collection variables: `accessToken` and `refreshToken` (last login), plus `userAccessToken` and `adminAccessToken` for the permission tests. The collection's auth is *Bearer Token* `{{accessToken}}`, so book requests pick it up. Requests that must be anonymous are set to *No Auth*.

## Error response format

Every error has the same shape:

```json
{ "error": { "status": 404, "message": "Book with id 'abc' not found" } }
```

Malformed JSON returns `400` with `"Malformed JSON in request body"`.

## Why PATCH and not PUT?

- **PUT** replaces the whole resource. The client sends the complete book, and any field left out is lost or reset.
- **PATCH** applies a partial update. The client sends only the fields that change.

This API uses PATCH because the most common update is a single field (for example, marking a book as unavailable), and the client shouldn't have to resend everything else.

## AI Usage

This project was built with help from **Claude Code** (Anthropic's AI coding assistant, model Claude Opus 5.5) in two steps.

**Step 1: the Book API.** I gave it a written spec (stack, endpoints, folder structure, validation, error handling, scripts, README contents), and it:

- installed the dependencies and set up `package.json` (ESM) and `tsconfig.json` (strict mode)
- wrote the source code in `src/` using the routes / controllers / services / schemas / middlewares structure
- wrote the Zod schemas and the custom validation error messages
- built the project and smoke-tested every endpoint with `curl`, including the 400 and 404 cases
- drafted this README

**Step 2: authentication and authorization.** I gave it a second spec (register/login, bcrypt, JWT access + refresh tokens, refresh and logout, USER/ADMIN roles, a seeded admin, secrets in `.env`, a Postman collection), and it:

- installed `bcryptjs` and `jsonwebtoken`, and added the config, user/token/auth services, auth routes and controller, and the `authenticate` / `authorize` middlewares, keeping the existing structure
- added protections beyond the spec, and explained each one: refresh-token rotation, separate secrets plus a `type` claim so the two token kinds can't be swapped, the same login error and timing for unknown emails and wrong passwords, rejecting a `role` field at registration, the 72-byte bcrypt password limit, and startup validation of `.env`
- created `.env.example` and the Postman collection, including automatic token saving and the 401 / 403 tests
- ran the type check and tested the flows with `curl` (28 checks: guest 401, USER 403 on writes, ADMIN 201/200/204, refresh, rotation, logout, expired and forged tokens)
- updated this README

I reviewed the code and the test results, and I'm responsible for the final version.
