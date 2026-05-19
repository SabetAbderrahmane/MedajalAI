# Medajal AI

React frontend plus a FastAPI/PostgreSQL backend for the Medajal AI thesis demo.

## Run Locally

Start the backend:

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python scripts/seed_demo.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend from the repository root:

```bash
npm install
npm run frontend
```

The Vite dev server proxies `/api` to `http://127.0.0.1:8000`.

Demo login after seeding:

```text
demo@medajal.ai
password123
```

The old Express/MySQL backend is legacy only. Use `backend/` for the thesis defense.
