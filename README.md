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

The schema is maintained in [`database/schema.sql`](database/schema.sql). The repository includes [`docs/erd.svg`](docs/erd.svg) as a maintained relationship overview. Before submission, replace it with a fresh pgAdmin ERD export from the production database so it satisfies the course requirement exactly.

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

- Replace the ERD overview with a pgAdmin-generated ERD before submitting.
- Confirm that the three test accounts exist in the production database before submitting.
- Ensure the GitHub repository contains at least 20 substantial commits for the project submission.
- Run the database migration on the deployed database after adding the `budget_category_id` expense relationship.
