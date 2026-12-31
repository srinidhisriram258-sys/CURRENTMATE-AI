# CURRENTMATE AI

**Smart Electricity Monitoring, Bill Prediction & Savings Platform for Tamil Nadu, India.**

Built with **React + Vite + TypeScript + Tailwind CSS**, **Python FastAPI**, **SQLite**, **Recharts**, **Lucide React**, and **Framer Motion**.

---

## Key Features

- **Energy Command Center (Dashboard):** Cycle units consumed, predicted billing-cycle consumption, estimated electricity bill (`DEMO ESTIMATE`), daily average, previous bill comparison, budget progress bar, Recharts analytics, and AI insights.
- **Tamil Nadu Tariff Bill Calculator:** Versioned TNPDCL / TNERC Suo-Motu Tariff Order No. 7 of 2026 (eff. `01-07-2026`) reference slabs for **LT-IA Domestic** (bi-monthly telescopic slabs + TN Govt subsidy + 500-unit cliff alert) and **LT-V Commercial** (threshold rates, sanctioned kW fixed charges, and 5% electricity tax with statutory source & effective date). All estimates are explicitly labelled **`DEMO ESTIMATE`**.
- **AI Usage Forecast:** Transparent linear daily-average forecasting algorithm with step-by-step methodology breakdown (no invented AI accuracy claims).
- **Bill Management & OCR Verification:** Upload PDF, JPG, or PNG bills (with size limit and magic-byte validation), review & verify extracted fields, or enter bills manually.
- **AI Savings Advisor & Budget Alerts:** Detects high consumption, warns on the 500-unit domestic subsidy cliff, estimates bi-monthly savings, and tracks budget/unit thresholds.
- **Consumer Profile & Secure Auth:** Password-based authentication (PBKDF2-SHA256 + HMAC-SHA256 bearer tokens; service connection number alone is never accepted as authentication).
- **TNPDCL Provider Architecture:** Clean adapter layer supporting Manual Entry & Bill Upload today, with an unconfigured standby adapter for future authorized TNPDCL API access (no portal scraping, no CAPTCHA bypassing).

---

## Local Development (Windows PowerShell)

### 1. Backend Setup (FastAPI + SQLite)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Backend API: `http://localhost:8000`
- Interactive Swagger Docs: `http://localhost:8000/docs`

### 2. Frontend Setup (React + Vite + TypeScript)

```powershell
cd frontend
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`

### 3. Run Automated Tests & Production Build Check

```powershell
# Backend API & Tariff tests
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend TypeScript & Vite production build
cd ..\frontend
npm run build
```

---

## Production Deployment Guide

### 1. Push to GitHub

Ensure `.env`, `*.db`, `uploads/`, `.venv/`, and `node_modules/` are ignored (already configured in `.gitignore`).

```powershell
git init
git add .
git status   # Verify no .env, *.db, or private files are staged
git commit -m "Initial production-ready CURRENTMATE AI release"
git branch -M main
git remote add origin https://github.com/<your-username>/CURRENTMATE-AI.git
git push -u origin main
```

### 2. Backend Hosting (Render / Railway / Fly.io)

- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Production Start Command** (also in `backend/Procfile` and `render.yaml`):
  ```bash
  uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1
  ```
- **Health Check Path:** `/api/v1/health`
- **Required Environment Variables** (see `backend/.env.example`):
  - `APP_ENV=production`
  - `SECRET_KEY=<32+ char random secret>` (app refuses to start in production with the dev default)
  - `CORS_ORIGINS=https://your-frontend-domain.vercel.app`
  - `DATABASE_URL=sqlite:///./currentmate.db` (or `/var/data/currentmate.db` on a persistent disk)
  - `UPLOAD_DIR=./uploads` (or `/var/data/uploads`)
  - `MAX_UPLOAD_MB=10`
  - `SEED_DEMO_DATA=true`

> **Important SQLite Persistence Limitation on Ephemeral Hosting:**
> Free-tier containers (such as Render Free Web Services) use an **ephemeral filesystem**. Any data written to `currentmate.db` or `uploads/` will be reset whenever the container restarts, redeploys, or spins down due to inactivity. For persistent production storage, either:
> 1. Attach a **Persistent Disk** (e.g., mounted at `/var/data`) and set `DATABASE_URL=sqlite:////var/data/currentmate.db` and `UPLOAD_DIR=/var/data/uploads`, **or**
> 2. Upgrade `DATABASE_URL` to a managed **PostgreSQL** database.

### 3. Frontend Static Hosting (Vercel / Netlify)

- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:**
  - `VITE_API_BASE_URL=https://your-backend-domain.onrender.com/api/v1`
- SPA routing & security headers are preconfigured in `frontend/vercel.json` and `frontend/netlify.toml`.
- After deploying the frontend, copy its live `https://...` URL into the backend `CORS_ORIGINS` environment variable and restart the backend service.
