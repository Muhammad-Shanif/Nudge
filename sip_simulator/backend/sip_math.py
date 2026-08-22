"""
Core SIP compounding math.

Model: at the start of every month, a contribution (if any) is added to the
corpus, then the whole corpus compounds for that month at the monthly rate
derived from the annual expected return. This is the standard convention
used by most Indian SIP calculators (contribution-then-grow, monthly step).

A "paused" run is identical except that contributions are set to zero for
the months inside the pause window. The existing corpus keeps compounding
during the pause — it just stops receiving new money.
"""

from dataclasses import dataclass


@dataclass
class SimulationInputs:
    monthly_investment: float
    annual_rate_pct: float
    tenure_years: int
    pause_start_month: int  # 1-indexed month at which the pause begins
    pause_months: int       # how many consecutive months are skipped


def monthly_rate(annual_rate_pct: float) -> float:
    return (annual_rate_pct / 100.0) / 12.0


def build_series(
    monthly_investment: float,
    annual_rate_pct: float,
    total_months: int,
    pause_start_month: int = 0,
    pause_months: int = 0,
) -> list[float]:
    """Returns the month-end corpus value for every month, 1..total_months."""
    r = monthly_rate(annual_rate_pct)
    pause_end = pause_start_month + pause_months  # exclusive
    corpus = 0.0
    series: list[float] = []

    for month in range(1, total_months + 1):
        is_paused = pause_months > 0 and pause_start_month <= month < pause_end
        contribution = 0.0 if is_paused else monthly_investment
        corpus = (corpus + contribution) * (1 + r)
        series.append(round(corpus, 2))

    return series


def total_invested(
    monthly_investment: float,
    total_months: int,
    pause_start_month: int = 0,
    pause_months: int = 0,
) -> float:
    pause_end = pause_start_month + pause_months
    invested_months = 0
    for month in range(1, total_months + 1):
        is_paused = pause_months > 0 and pause_start_month <= month < pause_end
        if not is_paused:
            invested_months += 1
    return round(invested_months * monthly_investment, 2)


def simulate(inputs: SimulationInputs) -> dict:
    total_months = inputs.tenure_years * 12

    continued = build_series(
        inputs.monthly_investment, inputs.annual_rate_pct, total_months
    )
    paused = build_series(
        inputs.monthly_investment,
        inputs.annual_rate_pct,
        total_months,
        pause_start_month=inputs.pause_start_month,
        pause_months=inputs.pause_months,
    )

    gap_series = [round(c - p, 2) for c, p in zip(continued, paused)]

    final_gap = gap_series[-1] if gap_series else 0.0
    final_continued = continued[-1] if continued else 0.0
    final_paused = paused[-1] if paused else 0.0

    invested_continued = total_invested(
        inputs.monthly_investment, total_months
    )
    invested_paused = total_invested(
        inputs.monthly_investment,
        total_months,
        inputs.pause_start_month,
        inputs.pause_months,
    )

    return {
        "months": list(range(1, total_months + 1)),
        "continued": continued,
        "paused": paused,
        "gap_series": gap_series,
        "summary": {
            "final_continued": final_continued,
            "final_paused": final_paused,
            "final_gap": final_gap,
            "invested_continued": invested_continued,
            "invested_paused": invested_paused,
            "skipped_contribution": round(
                invested_continued - invested_paused, 2
            ),
            "growth_lost_to_pause": round(
                final_gap - (invested_continued - invested_paused), 2
            ),
        },
    }
