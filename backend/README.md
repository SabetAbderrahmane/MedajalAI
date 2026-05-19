# Medajal AI Backend

FastAPI + PostgreSQL backend for the Medajal AI thesis demo.

## Setup

```bash
cd backend
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1

# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python scripts/seed_demo.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Demo login:

```text
demo@medajal.ai
password123
```

## Frontend

Run the React UI from the repository root:

```bash
npm install
npm run frontend
```

Vite proxies `/api` to `http://127.0.0.1:8000`, so the existing frontend fetch calls remain unchanged.

## Tests

```bash
cd backend
pytest
```

Tests use an isolated SQLite database for speed, while the app runtime remains PostgreSQL through `DATABASE_URL`.

## Production Safety

- Real `.env` files are ignored by Git.
- `APP_ENV=production` requires a strong `JWT_SECRET`.
- AI integration defaults to `AI_PROVIDER=none`, which uses deterministic local fallback advice.
- The backend sends only summarized financial context to external AI providers.
