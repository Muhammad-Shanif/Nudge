from pydantic import BaseModel, Field


class SimulateRequest(BaseModel):
    monthly_investment: float = Field(..., gt=0, example=10000)
    annual_rate_pct: float = Field(..., gt=0, le=50, example=12)
    tenure_years: int = Field(..., gt=0, le=40, example=15)
    pause_start_month: int = Field(1, ge=1, example=6)
    pause_months: int = Field(3, ge=0, le=24, example=3)


class SimulationSummary(BaseModel):
    final_continued: float
    final_paused: float
    final_gap: float
    invested_continued: float
    invested_paused: float
    skipped_contribution: float
    growth_lost_to_pause: float


class SimulateResponse(BaseModel):
    months: list[int]
    continued: list[float]
    paused: list[float]
    gap_series: list[float]
    summary: SimulationSummary


class SaveSimulationRequest(SimulateRequest):
    label: str | None = None


class SavedSimulation(BaseModel):
    id: str
    created_at: str
    label: str | None
    monthly_investment: float
    annual_rate_pct: float
    tenure_years: int
    pause_start_month: int
    pause_months: int
    final_gap: float
