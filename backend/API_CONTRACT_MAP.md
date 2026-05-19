# Medajal AI API Contract Map

The existing React frontend uses relative `/api` requests. The FastAPI backend keeps those paths and adds thesis-aligned aliases.

## Current Frontend Calls

| Frontend area | Endpoint | Expected shape |
|---|---|---|
| Auth | `POST /api/auth/signup` | accepts `{ name, email, password }`; returns token-compatible auth payload, though UI asks user to log in after signup |
| Auth | `POST /api/auth/login` | returns `{ token, user: { name, email } }` |
| Settings | `PUT /api/auth/profile` | accepts `{ name, email }` or `{ currentPassword, newPassword }`; returns `{ user }` |
| Dashboard/Budgets/Goals/Analytics | `GET /api/data` | returns `{ transactions, budgets, goals, resources, stats }` |
| Transactions | `POST /api/transactions` | accepts old `{ merchant, amount, date, category, note }` and thesis fields |
| Budgets | `POST /api/budgets`, `DELETE /api/budgets/{id}`, `POST /api/budgets/spend` | `budgets` are exposed as a category-keyed map through `/api/data` |
| Goals | `POST /api/goals`, `PUT /api/goals/{id}`, `DELETE /api/goals/{id}` | old fields `current` and `target` are returned |
| Bills | `GET/POST/PUT/DELETE /api/bills` | old fields `title`, `due_day`, `is_paid` are returned |
| Debts | `GET/POST/PUT/DELETE /api/debts` | old fields `title`, `total`, `remaining`, `min_payment` are returned |
| Net worth | `GET/POST/DELETE /api/net-worth` | current UI expects an array of `{ label, type, amount }` |
| TopNav | `GET /api/notifications` | always returns an array |
| AI Chat | `POST /api/chat` | returns both `{ response }` and thesis `{ reply, source, fallback }` |

## Added Thesis Aliases

- `POST /api/auth/register`, `GET /api/auth/me`
- `GET/PUT /api/user/profile`, `GET/PUT /api/settings`
- `GET /api/dashboard`, `GET /api/dashboard/summary`
- `GET /api/analytics`, `GET /api/analytics/spending`
- `GET /api/recommendations`, `POST /api/recommendations/generate`
- `GET /api/forecast`, `GET /api/forecasts`
- `GET /api/reports/monthly`, `GET /api/reports/weekly`, `GET /api/reports/export/pdf`

## Compatibility Notes

- Money is stored as positive decimals; transaction `type` distinguishes `income` from `expense`.
- Frontend `category === "Income"` is accepted as income when `type` is omitted.
- Budget `spent` is never stored; it is calculated from expense transactions.
- Net worth totals are available in dashboard payloads, while `/api/net-worth` remains array-shaped for the existing screen.
