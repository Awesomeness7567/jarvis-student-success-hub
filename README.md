# JARVIS Student Success Hub

JARVIS is a server-side rendered budgeting and financial-literacy application for college students. It walks a student through a nine-step monthly budget, teaches the reasoning behind each category, tracks actual expenses, and supports an advisor/admin review workflow.

## Technology

- Node.js 20+ with Express
- EJS server-side views and reusable partials
- PostgreSQL with parameterized queries
- ESM modules throughout
- Session authentication with bcrypt password hashing
- Render deployment configuration in `render.yaml`

## Core user experiences

- `hero`: create and manage a personal budget, submit it for review, log/edit/delete personal expenses, and view workflow history.
- `advisor`: review submitted budgets and update workflow status.
- `admin`: manage users and roles, review budgets, and edit JARVIS lesson content stored in PostgreSQL.

## Database schema

The schema is maintained in `database/schema.sql`. The relationship overview is available at [`docs/erd.svg`](docs/erd.svg). Export a fresh ERD from pgAdmin after connecting to the production database before final submission if your instructor requires the pgAdmin-generated image specifically.

## Local setup

1. Create a PostgreSQL database.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `SESSION_SECRET`.
3. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` locally to seed an admin account on startup.
4. Install dependencies with `npm install`.
5. Start with `npm start` or `npm run dev`.

The application creates its tables and seeds the nine educational lessons on startup.

## Production deployment

Render should provide `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` as environment variables. The production database pool uses SSL and sessions are persisted in the `user_sessions` table rather than the in-memory session store.

## Testing checklist

- Register a standard account and create a budget.
- Submit the budget for review.
- Log an expense, edit it, delete it, and confirm planned-vs-actual totals update.
- Promote a test account to `advisor` or `admin` using the admin dashboard.
- Update a budget status as an advisor/admin and confirm the student sees the status history.
- Edit a lesson as an admin and confirm the updated lesson appears in the wizard.
- Verify `/health` and `/health/db` on the deployed Render service.

## Known limitations

- The ERD included in the repository is a maintained schema overview; replace it with the pgAdmin export required by the course submission instructions.
- A production live URL and test-account emails should be added before submission.
- Automated test coverage should be added if the course requires test files in addition to the manual checklist above.
