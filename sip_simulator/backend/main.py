from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from sip_math import SimulationInputs, simulate
from schemas import (
    SimulateRequest,
    SimulateResponse,
    SaveSimulationRequest,
    SavedSimulation,
)

app = FastAPI(title="SIP Skip Simulator API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to your frontend origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/simulate", response_model=SimulateResponse)
def simulate_endpoint(req: SimulateRequest):
    pause_end_month = req.pause_start_month + req.pause_months
    if pause_end_month - 1 > req.tenure_years * 12:
        raise HTTPException(
            status_code=400,
            detail="Pause window extends past the SIP tenure.",
        )

    result = simulate(
        SimulationInputs(
            monthly_investment=req.monthly_investment,
            annual_rate_pct=req.annual_rate_pct,
            tenure_years=req.tenure_years,
            pause_start_month=req.pause_start_month,
            pause_months=req.pause_months,
        )
    )
    return result


@app.get("/api/simulations", response_model=list[SavedSimulation])
def list_simulations(limit: int = 20):
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Database isn't configured. Set SUPABASE_URL and SUPABASE_SERVICE_KEY.",
        )

    res = (
        supabase.table("simulations")
        .select("id, created_at, label, monthly_investment, annual_rate_pct, tenure_years, pause_start_month, pause_months, final_gap")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data
