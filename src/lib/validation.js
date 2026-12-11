export const ROLE_OPTIONS = ["hero", "advisor", "admin"];
export const BUDGET_STATUS_OPTIONS = ["draft", "submitted", "in_review", "approved", "needs_revision", "archived"];

export const cleanText = (value, max = 160) => String(value ?? "")
  .replace(/[\u0000-\u001F\u007F]/g, "")
  .trim()
  .slice(0, max);

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim().toLowerCase());

export const parseMoney = (value, { required = false, allowZero = true } = {}) => {
  if (value === "" || value === undefined || value === null) return required ? null : 0;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || (!allowZero && parsed === 0) || parsed > 99999999) return null;
  return Math.round(parsed * 100) / 100;
};

export const parsePositiveInteger = (value) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

export const isValidDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""));
