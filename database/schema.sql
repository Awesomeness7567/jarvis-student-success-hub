CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'hero',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CHECK (role IN ('hero', 'advisor', 'admin'))
);

CREATE TABLE IF NOT EXISTS budgets (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  budget_month DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, budget_month)
);

CREATE TABLE IF NOT EXISTS budget_categories (
  id SERIAL PRIMARY KEY,
  budget_id INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  category_type VARCHAR(30) NOT NULL,
  planned_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  actual_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  CHECK (category_type IN ('income', 'fixed_expense', 'flexible_expense', 'savings')),
  CHECK (planned_amount >= 0),
  CHECK (actual_amount >= 0)
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  target_amount NUMERIC(10,2) NOT NULL,
  current_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  target_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (target_amount > 0),
  CHECK (current_amount >= 0)
);

CREATE TABLE IF NOT EXISTS user_sessions (
  sid VARCHAR(255) PRIMARY KEY,
  sess JSONB NOT NULL,
  expire TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS lessons (
  id SERIAL PRIMARY KEY,
  lesson_key VARCHAR(50) NOT NULL UNIQUE,
  concept VARCHAR(150) NOT NULL,
  briefing TEXT NOT NULL,
  lesson TEXT NOT NULL,
  hero_protocol VARCHAR(150) NOT NULL,
  takeaway TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  budget_id INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
  budget_category_id INTEGER,
  category_name VARCHAR(100) NOT NULL,
  description VARCHAR(160) NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  spent_at DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (amount > 0)
);

ALTER TABLE expenses ADD COLUMN IF NOT EXISTS budget_category_id INTEGER;
UPDATE expenses e
SET budget_category_id = bc.id
FROM budget_categories bc
WHERE e.budget_id = bc.budget_id
  AND e.category_name = bc.name
  AND e.budget_category_id IS NULL;
DO $$ BEGIN
  ALTER TABLE expenses ADD CONSTRAINT expenses_budget_category_fk
    FOREIGN KEY (budget_category_id) REFERENCES budget_categories(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS expenses_budget_category_idx ON expenses (budget_category_id);

CREATE TABLE IF NOT EXISTS budget_status_history (
  id SERIAL PRIMARY KEY,
  budget_id INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL,
  note VARCHAR(300),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (status IN ('draft', 'submitted', 'in_review', 'approved', 'needs_revision', 'archived'))
);

ALTER TABLE budgets ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'draft';
DO $$ BEGIN
  ALTER TABLE budgets ADD CONSTRAINT budgets_status_check CHECK (status IN ('draft', 'submitted', 'in_review', 'approved', 'needs_revision', 'archived'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
