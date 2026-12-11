# JARVIS Student Success Hub

JARVIS is a server-side rendered budgeting and financial-literacy application for college students. Students build a nine-step monthly budget, learn the reasoning behind each category, track actual spending, set savings goals, and submit plans for advisor review.

## Submission links

- GitHub repository: `https://github.com/Awesomeness7567/jarvis-student-success-hub`
- Live Render deployment: https://jarvis-student-success-hub.onrender.com

## Technology stack

- Node.js 20+ with Express
- EJS server-side views and reusable partials
- PostgreSQL with parameterized queries
- ESM modules throughout
- bcrypt password hashing
- Session-based authentication with a PostgreSQL-backed session store
- Render deployment with production health checks

## Application architecture

The application uses a feature-oriented MVC structure:

- `src/models/` contains PostgreSQL access and data calculations for users, budgets, lessons, and health checks.
- `src/controllers/` contains request handling and response rendering.
- `routes/` contains URL declarations and applies authentication and validation middleware.
- `src/middleware/` contains authentication, CSRF, rate limiting, request validation, async error forwarding, and centralized error handling.
- `src/views/` contains the EJS server-rendered pages and reusable partials.
- `database/` contains the connection pool, schema, session store, and startup initialization.

`server.js` is intentionally limited to application bootstrap, middleware registration, dependency wiring, and route mounting.

## User roles

- `hero`: register, create and edit a personal budget, log/edit/delete personal expenses, set a savings goal, submit a budget, and view workflow history.
- `advisor`: review budgets, see operational data, and update budget workflow statuses with notes.
- `admin`: all advisor permissions, plus manage user roles and create, edit, and archive lesson content.

## Test accounts

Use the course-provided shared test password for each test account. Do not publish that password in the README submitted to GitHub.

| Role | Test email |
| --- | --- |
| Hero | hero.test@jarvis-student-success-hub.onrender.com |
| Advisor | advisor.test@jarvis-student-success-hub.onrender.com |
| Admin | admin.test@jarvis-student-success-hub.onrender.com |

## Database schema

The schema is maintained in [`database/schema.sql`](database/schema.sql). The repository includes [`docs/erd.png`](docs/erd.png), exported from pgAdmin using the connected project database.

## Local setup

1. Create a PostgreSQL database.
2. Copy `.env.example` to `.env` and set the values.
3. Install dependencies with `npm install`.
4. Start the server with `npm start` or `npm run dev`.

The application creates its tables and seeds the nine starter lessons on startup.

## Environment variables

- `DATABASE_URL`: PostgreSQL connection string.
- `SESSION_SECRET`: long random secret; required in production.
- `NODE_ENV`: set to `production` on Render.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: optional local/production bootstrap credentials for the first admin account.

Render should define `ADMIN_EMAIL` and `ADMIN_PASSWORD` as secret environment variables when the production admin account is created. Use that admin account to promote the advisor test account after registration.

## Testing

Run the automated validation and security regression tests with:

```bash
npm test
```

Manual end-to-end checklist:

1. Register a hero account and log in.
2. Complete all nine budget steps and confirm the summary is saved.
3. Submit the budget for review and verify the status/history changes.
4. Log, edit, and delete a personal expense.
5. Sign in as an advisor and move the budget through review statuses with a note.
6. Sign in as an admin and change a user role.
7. Create, edit, and archive a lesson; confirm archived lessons no longer appear in the wizard.
8. Verify `/health` and `/health/db` on the deployed Render service.

### Final manual verification — December 10, 2026

- Hero test account completed all nine budget steps, saved a budget, and submitted it for review.
- Advisor test account opened the review queue and approved the submitted budget with a review note.
- Admin test account changed a user role, restored the intended final role, and edited the charity lesson content.
- Final production account set contains exactly the hero, advisor, and admin test accounts listed above.
- Automated verification: `node --test` passed all 9 tests.

## Security practices

- SQL queries use parameterized values.
- Forms use session-bound CSRF tokens.
- Login and registration regenerate the session ID.
- Production requires `SESSION_SECRET` and secure cookies.
- User input is trimmed, length-limited, validated, and escaped through EJS output tags.
- Authorization is enforced on protected routes and resource mutations.
- Login attempts are rate-limited per IP and email combination.
- Errors shown to users do not expose database or stack-trace details.

## Known limitations and submission reminders

- The ERD export reflects the connected project database at the time of export; regenerate it if the production schema changes.
