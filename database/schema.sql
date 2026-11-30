CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'hero',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CHECK (role IN ('hero', 'advisor', 'admin'))
);

CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  course_code VARCHAR(20) NOT NULL UNIQUE,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  credits INTEGER NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 30,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CHECK (credits > 0),
  CHECK (capacity > 0)
);

CREATE TABLE IF NOT EXISTS class_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  plan_name VARCHAR(100) NOT NULL,
  term VARCHAR(50) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  submitted_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE CASCADE,

  CHECK (
    status IN (
      'draft',
      'submitted',
      'under_review',
      'approved',
      'rejected',
      'completed'
    )
  )
);

CREATE TABLE IF NOT EXISTS class_plan_courses (
  plan_id INTEGER NOT NULL,
  course_id INTEGER NOT NULL,

  PRIMARY KEY (plan_id, course_id),

  FOREIGN KEY (plan_id)
    REFERENCES class_plans(id)
    ON DELETE CASCADE,

  FOREIGN KEY (course_id)
    REFERENCES courses(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS plan_status_history (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL,
  changed_by INTEGER,
  old_status VARCHAR(30),
  new_status VARCHAR(30) NOT NULL,
  note TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (plan_id)
    REFERENCES class_plans(id)
    ON DELETE CASCADE,

  FOREIGN KEY (changed_by)
    REFERENCES users(id)
    ON DELETE SET NULL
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
