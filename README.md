# PromptPilot

PromptPilot is a React frontend with an Express API backed by PostgreSQL. Users can create an account, verify their email, sign in with an OTP, reset a forgotten password, and maintain a refresh session. The app also saves generated conversations to the signed-in user's account so they can return to them later.

## Features

- Responsive login and registration pages
- Email and password validation
- Registration and login OTP verification
- Forgot-password flow
- Prompt-based target AI recommendations for Gemini, Claude, Copilot, ChatGPT, and MUSE
- Natural-language prompt enhancement that preserves the user's brief and adds task-specific guidance
- Account-scoped recent conversation history
- Continue, favorite, and delete saved conversations
- Private mode to keep a conversation out of account history
- Configurable history retention, history download, and clear-history controls
- Password hashing with bcrypt
- JWT access tokens and HTTP-only refresh cookies
- CSRF and origin protection
- Login and OTP rate limiting
- PostgreSQL storage through Drizzle ORM
- OTP delivery through a local mailbox log, SMTP, or Resend

## Conversation History & Privacy

When Prompt history is enabled, generated conversations are saved to the signed-in account and can be reopened from **Recent Conversations**. New accounts have history enabled by default, but users can opt out during registration or turn it off later in Settings. All history requests are authenticated and scoped to the current account.

- Use **Private conversation** in the composer to keep that conversation out of account history. Previously saved conversations are not removed by Private mode.
- Favorite a conversation to exempt it from automatic expiry. Other conversations expire after the retention period selected in Settings.
- Delete individual conversations, clear all history (including favorites), or download history as a `.txt` file from Settings.
- Turning Prompt history off stops new saves; it does not clear conversations already saved.

The conversation-history table is added by the `0003_Prompt_conversation_log` migration. Apply database migrations before running the updated app:

```bash
npm run db:migrate
```

## Target AI Recommendations

The New Prompt screen starts with no target selected and recommends Gemini, Claude, Copilot, ChatGPT, or MUSE after the user pauses typing. A local weighted pattern matcher considers task, output, domain, and modality cues, and the displayed reason lists the matched cues. While the prompt is being edited, the recommendation waits and no agent is selected. Very short prompts without a task signal ask for more detail; otherwise, ChatGPT is the general-purpose fallback when no specialized cues match. Users can select another target once analysis is complete. This is a heuristic recommendation only—not an objective provider benchmark—and it does not send prompts to, or invoke, those providers.

## Natural-language Prompt Output

Generating a prompt keeps the user's brief intact, then adds plain-language guidance suited to the detected task type: Coding, Research, or Image. The result avoids rigid sections such as "ROLE" or "OBJECTIVE" and asks the selected AI not to invent details that were not provided. If essential information is missing, the prompt asks the AI to clarify rather than guess.

Prompt enhancement currently runs locally using task-specific guidance; it does not call an external AI provider to rewrite the brief. The generated prompt can be copied or saved as a text file.

## Tech Stack

- Frontend: React 19, TypeScript, Vite
- Backend: Node.js, Express 5, TypeScript
- Database: PostgreSQL, Drizzle ORM
- Authentication: JWT, bcrypt, HTTP-only cookies
- Email/OTP: Nodemailer, Resend, or file-based development delivery

## Project Structure

```text
src/                   React frontend
src/assets/components/ Login, registration, dashboard, settings, and conversation UI
auth_server/src/       Express authentication server
auth_server/src/routes Authentication API routes
auth_server/src/services
                       Authentication, OTP, token, and conversation-history services
auth_server/src/db/    Database schema and migration setup
auth_server/drizzle/   Generated SQL migrations
```

## Prerequisites

Install or have access to the following before starting:

- **Node.js 20 or newer** and **npm** (npm is included with the Node.js installer). The frontend and backend packages are installed from the project root.
- **PostgreSQL**, with its server running and a database/user you can access. The backend needs this connection for accounts, authentication, and saved conversations.
- **A modern web browser** to use the app.
- **Ports 5173 and 5001 available** for the Vite frontend and Express API during local development.

Check that Node.js, npm, and PostgreSQL's command-line client are available:

```bash
node --version
npm --version
psql --version
```

No separate global React, Vite, TypeScript, or Drizzle installation is needed; `npm install` installs the project dependencies locally. Local prompt recommendations and prompt enhancement run in the app and do not require an AI-provider API key. For local OTP testing, the default file delivery provider does not require an email account or SMTP server.

## Installation

1. Clone the repository and enter the project directory:

```bash
git clone https://github.com/JamesKingz/Ai.git
cd Ai
```

2. Install the dependencies:

```bash
npm install
```

3. Start PostgreSQL, then create a database named `PromptPilot`. Run this SQL in `psql` or a PostgreSQL GUI such as pgAdmin:

```sql
CREATE DATABASE PromptPilot;
```

4. Create the backend environment file:

```bash
cp auth_server/.env.example auth_server/.env
```

Update `DATABASE_URL` in `auth_server/.env` with the username, password, host, port, and database name for your PostgreSQL server. For example:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/PromptPilot
```

For a local development setup, replace the example JWT and OTP secrets with strong random values:

```env
JWT_SECRET=replace-with-at-least-32-random-characters
JWT_REFRESH_SECRET=replace-with-a-different-at-least-32-random-characters
OTP_HMAC_SECRET=replace-with-a-third-at-least-32-random-secret
CSRF_SECRET=replace-with-a-fourth-at-least-32-random-secret
```

All four values should be different.

The backend reads configuration from `auth_server/.env`. Make sure PostgreSQL is running and this connection string is correct before applying migrations or starting the backend.

## OTP Email Configuration

The default development provider is `file`. It writes OTP messages to:

```text
auth_server/.otp-mailbox.log
```

OTP codes are not printed in the server terminal. The file provider is rejected in production; configure SMTP or Resend before deploying.

For SMTP delivery, set:

```env
OTP_EMAIL_PROVIDER=smtp
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_FROM_EMAIL=no-reply@localhost
SMTP_FROM_NAME=PromptPilot
```

For Resend delivery, set:

```env
OTP_EMAIL_PROVIDER=resend
RESEND_API_KEY=re_xxxxxxxxx
RESEND_FROM_EMAIL=no-reply@example.com
RESEND_FROM_NAME=PromptPilot
```

Do not use the file provider in production.

## Database Setup

With PostgreSQL running and `DATABASE_URL` configured, apply the existing migrations from the repository root:

```bash
npm run db:migrate
```

Drizzle can also generate migrations or open the database browser:

```bash
npm run db:generate
npm run db:push
npm run db:studio
```

Use `db:push` carefully outside local development because it can alter the database schema.

## Running the Project

For local HTTP development, make sure these settings are present in `auth_server/.env`:

```env
FRONTEND_URL=http://localhost:5173
ALLOWED_ORIGINS=http://localhost:5173
COOKIE_SECURE=false
COOKIE_SAMESITE=strict
```

Run both development servers at the same time, each in its own terminal, from the repository root. Start the backend first:

```bash
npm run dev:server
```

The development API will run at `http://localhost:5001`. Keep this terminal open while using the app.

In a second terminal, start the frontend:

```bash
npm run dev
```

Open `http://localhost:5173`.

The Vite development server proxies `/api` requests to the Express server over HTTP. Both development servers bind to loopback and are not exposed to your LAN. For local account verification, the default `OTP_EMAIL_PROVIDER=file` writes messages to `auth_server/.otp-mailbox.log`; use the code in that file when the app asks for an OTP.

## Available Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the React frontend |
| `npm run dev:server` | Start the backend with file watching |
| `npm run build` | Type-check and build the frontend |
| `npm run build:server` | Compile the backend |
| `npm run start:server` | Run the compiled backend |
| `npm run lint` | Run ESLint |
| `npm run test:agent-recommendations` | Test prompt-based AI target recommendations |
| `npm run test:prompt-builder` | Test natural-language prompt enhancement |
| `npm run preview` | Preview the production frontend build |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:generate` | Generate migrations from the schema |
| `npm run db:push` | Push schema changes directly to PostgreSQL |
| `npm run db:studio` | Open Drizzle Studio |

## API Endpoints

The authentication server exposes the following main endpoints:

- `GET /api/health` - Check server status
- `GET /api/auth/csrf` - Create a CSRF security session
- `POST /api/auth/register` - Start account registration
- `POST /api/auth/verify-registration` - Verify a registration OTP
- `POST /api/auth/login` - Start login verification
- `POST /api/auth/verify-login` - Verify a login OTP
- `POST /api/auth/resend-otp` - Resend an OTP
- `POST /api/auth/forgot-password` - Request a password reset
- `POST /api/auth/reset-password` - Complete a password reset
- `GET /api/auth/me` - Get the authenticated user
- `POST /api/auth/refresh` - Refresh an access token
- `POST /api/auth/logout` - Revoke the refresh session
- `PATCH /api/auth/account/history` - Update history and retention preferences
- `GET /api/auth/conversations` - List the authenticated user's conversations
- `POST /api/auth/conversations` - Save a conversation
- `PATCH /api/auth/conversations/:conversationId` - Append a prompt and response
- `PATCH /api/auth/conversations/:conversationId/favorite` - Update favorite status
- `DELETE /api/auth/conversations/:conversationId` - Delete one conversation
- `DELETE /api/auth/conversations` - Clear the authenticated user's history

## Production Notes

- Set `NODE_ENV=production`.
- Configure a production PostgreSQL database.
- Use long, unique values for every secret.
- Set `COOKIE_SECURE=true` and `COOKIE_SAMESITE=strict`; production startup rejects weaker cookie settings.
- Configure `FRONTEND_URL`, `ALLOWED_ORIGINS`, SMTP, or Resend.
- Do not use the file OTP provider in production.
- Build and serve the frontend and backend using your preferred deployment platform.
