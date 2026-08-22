from datetime import date as Date
from typing import Literal, Optional

from pydantic import BaseModel


class Transaction(BaseModel):
    date: Date
    description: str
    amount: float
    direction: Literal["debit", "credit"]
    is_recurring: bool = False


class SurplusBreakdown(BaseModel):
    months_covered: int
    avg_monthly_income: float
    avg_monthly_expense: float
    avg_recurring_expense: float
    avg_discretionary_expense: float
    true_monthly_surplus: float


class GoalMappingResult(BaseModel):
    suggested_monthly_allocation: float
    months_to_goal: Optional[float]
    feasible: bool


class UploadResponse(BaseModel):
    statement_id: str
    transaction_count: int
    recurring_count: int
    surplus: SurplusBreakdown
    goal_mapping: Optional[GoalMappingResult] = None
