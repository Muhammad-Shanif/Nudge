# SIP Skip Simulator

A SIP calculator with a "what if I paused for a while" slider. Drag it and
watch two compounding curves — keep-investing vs paused — pull apart into a
rupee gap.

- **Frontend**: React + Vite, `recharts` for the chart, `framer-motion` for
  the count-up ticker and transitions.
- **Backend**: FastAPI, does all the compounding math and validation.
- **Database**: Supabase (Postgres) — optional, only needed if you want the
  "Save this scenario" button to work.

## How it's structured

```
sip-skip-simulator/
├── backend/
│   ├── main.py            # FastAPI app: /api/simulate, /api/simulations
│   ├── sip_math.py         # the actual compounding logic
│   ├── schemas.py          # request/response models
│   ├── supabase_client.py  # lazy Supabase client (no-op if unconfigured)
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.jsx
│       ├── api.js
│       └── components/
│           ├── SIPCalculatorForm.jsx
│           ├── SkipSimulator.jsx     # the sliders
│           ├── GrowthChart.jsx       # the two-curve chart
│           └── GapTicker.jsx         # animated rupee counter
└── supabase/
    └── schema.sql
```

## Run it locally

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # fill in Supabase keys if you want saving to work
uvicorn main:app --reload --port 8000
```

The API comes up at `http://localhost:8000`. Check `/api/health` — it
reports `db_connected: false` until Supabase is configured, and everything
else (the simulator itself) works fine without a database.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env           # points VITE_API_BASE_URL at the backend
npm run dev
```

Opens at `http://localhost:5173`.

### 3. Supabase (optional — only for "Save this scenario")

1. Create a project at supabase.com.
2. Open the SQL editor and run `supabase/schema.sql`.
3. Copy the project URL and the **service_role** key (Settings → API) into
   `backend/.env` as `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`.

The service-role key stays server-side only — the frontend never talks to
Supabase directly, it always goes through the FastAPI backend.

## How the math works

Every month: add the contribution (₹0 during the pause window), then compound
the whole corpus at `annual_rate / 12`. Two runs happen side by side — one
with contributions every month, one with a gap — and the chart plots both.
The "gap" you see at the end is `continued_corpus − paused_corpus`, which the
API also breaks down into how much of that is just skipped contributions
versus compounding you missed out on (`growth_lost_to_pause`).

## Extending it

- The slider currently controls pause length (0–12 months) and pause start
  month. Wiring in a second pause window, or a "resume with a top-up" toggle,
  is just more fields on `SimulateRequest` + `sip_math.simulate`.
- `GET /api/simulations` is there for a "recent scenarios" list in the UI —
  not wired into the frontend yet, left as a next step.
