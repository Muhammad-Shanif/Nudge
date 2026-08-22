from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from sip_math import SimulationInputs, simulate
from schemas import (
    SimulateRequest,
    SimulateResponse,
    SaveSimulationRequest,
    SavedSimulation,
)
from supabase_client import get_supabase

app = FastAPI(title="SIP Skip Simulator API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to your frontend origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"ok": True, "db_connected": get_supabase() is not None}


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


@app.post("/api/simulations", response_model=SavedSimulation)
def save_simulation(req: SaveSimulationRequest):
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Database isn't configured. Set SUPABASE_URL and SUPABASE_SERVICE_KEY.",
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

    row = {
        "label": req.label,
        "monthly_investment": req.monthly_investment,
        "annual_rate_pct": req.annual_rate_pct,
        "tenure_years": req.tenure_years,
        "pause_start_month": req.pause_start_month,
        "pause_months": req.pause_months,
        "final_gap": result["summary"]["final_gap"],
        "payload": result,
    }

    res = supabase.table("simulations").insert(row).execute()
    saved = res.data[0]
    return {
        "id": saved["id"],
        "created_at": saved["created_at"],
        "label": saved.get("label"),
        "monthly_investment": saved["monthly_investment"],
        "annual_rate_pct": saved["annual_rate_pct"],
        "tenure_years": saved["tenure_years"],
        "pause_start_month": saved["pause_start_month"],
        "pause_months": saved["pause_months"],
        "final_gap": saved["final_gap"],
    }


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
