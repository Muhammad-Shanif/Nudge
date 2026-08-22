import re
from collections import defaultdict
from statistics import mean
from typing import Optional

from dateutil import parser as date_parser

from .schemas import GoalMappingResult, SurplusBreakdown, Transaction

# Column name variants seen across Indian bank statements and UPI app exports.
# Add to these lists as you test against real files.
DATE_ALIASES = ["date", "txn date", "transaction date", "value date"]
DESC_ALIASES = [
    "narration",
    "description",
    "transaction details",
    "transaction reference",
    "particulars",
    "remarks",
    "details",
    "reference",
    "name",
    "payee",
]
DEBIT_ALIASES = ["debit", "withdrawal amt", "withdrawal amt.", "withdrawal", "dr"]
CREDIT_ALIASES = ["credit", "deposit amt", "deposit amt.", "deposit", "cr"]
AMOUNT_ALIASES = ["amount"]
TYPE_ALIASES = ["type", "txn type", "cr/dr", "dr/cr", "drcr"]


def _find_col(columns: list[str], aliases: list[str]) -> Optional[str]:
    # strip BOM (\ufeff) that shows up on the first header of some exported CSVs
    cleaned = {c: c.replace("\ufeff", "").lower().strip() for c in columns if c}
    # exact match first, e.g. "Date" -> "date", or "DrCr" -> "drcr"
    for alias in aliases:
        for original, clean in cleaned.items():
            if clean == alias:
                return original
    # then word-boundary match, e.g. "Credit (INR)" contains the word "credit".
    # Word boundaries matter for short aliases like "dr"/"cr" — a plain substring
    # check would wrongly match them *inside* a combined header like "DrCr" itself,
    # silently pointing debit_col and credit_col at a text label column instead of
    # a real amount column.
    for alias in aliases:
        pattern = re.compile(rf"\b{re.escape(alias)}\b")
        for original, clean in cleaned.items():
            if pattern.search(clean):
                return original
    return None


# All recognized header vocabulary, used to locate the header row itself —
# not just to map columns once we already know which row it's on.
_HEADER_VOCAB = (
    DATE_ALIASES + DESC_ALIASES + DEBIT_ALIASES + CREDIT_ALIASES + AMOUNT_ALIASES + TYPE_ALIASES + ["balance"]
)


def _score_header_row(cells: list[str]) -> int:
    """How many cells in this row look like a transaction-statement column name."""
    cleaned = [c.replace("\ufeff", "").lower().strip() for c in cells if c]
    return sum(1 for cell in cleaned if any(alias == cell or alias in cell for alias in _HEADER_VOCAB))


def find_header_row(raw_rows: list[list[str]], max_scan: int = 15) -> Optional[int]:
    """Bank/UPI exports routinely prepend a title line, blank rows, or an account
    summary block before the real column header (e.g. 'Current & Saving Account
    Statement'). Rather than assume row 0 is always the header, scan the first
    few rows and return whichever one most looks like one — recognized by the
    same column vocabulary normalize_rows already uses. Returns None if nothing
    in the scanned window looks like a header at all.
    """
    best_idx, best_score = None, 0
    for i, row in enumerate(raw_rows[:max_scan]):
        score = _score_header_row(row)
        if score > best_score:
            best_idx, best_score = i, score
    # require at least 2 recognizable columns (date + one of desc/amount) to
    # avoid treating a random row as a header on a low-confidence guess
    return best_idx if best_score >= 2 else None


def _parse_amount(val) -> float:
    if val is None:
        return 0.0
    s = str(val).replace(",", "").replace("₹", "").strip()
    if not s or s in ("-", "—"):
        return 0.0
    try:
        return float(s)
    except ValueError:
        return 0.0


def _parse_date(raw: str):
    raw = raw.strip()
    if not raw:
        return None
    # A string starting YYYY- or YYYY/ is already unambiguous. Forcing
    # dayfirst on those makes dateutil misread e.g. "2024-04-01" as
    # 4 Jan instead of 1 Apr, so dayfirst only applies to the rest —
    # which matches Indian statement conventions (DD-MM over MM-DD).
    looks_year_first = bool(re.match(r"^\d{4}[-/]", raw))
    try:
        return date_parser.parse(raw, dayfirst=not looks_year_first).date()
    except (ValueError, TypeError, OverflowError):
        return None


def _looks_like_transaction_table(columns: list[str]) -> bool:
    return bool(
        _find_col(columns, DATE_ALIASES)
        and _find_col(columns, DESC_ALIASES)
        and (
            _find_col(columns, DEBIT_ALIASES)
            or _find_col(columns, CREDIT_ALIASES)
            or _find_col(columns, AMOUNT_ALIASES)
        )
    )


def pick_transaction_rows(tables: list[list[dict]]) -> list[dict]:
    """A statement PDF often has more than one table (account summary, then
    the transaction ledger, sometimes repeated per page). Keep only the
    table(s) that actually look like a transaction ledger and merge them."""
    matched: list[dict] = []
    seen_headers = []
    for table in tables:
        if not table:
            continue
        columns = list(table[0].keys())
        seen_headers.append(columns)
        if _looks_like_transaction_table(columns):
            matched.extend(table)

    if not matched:
        raise ValueError(
            "Could not find a transaction table in this PDF. "
            f"Tables detected: {seen_headers}"
        )
    return matched


def normalize_rows(rows: list[dict]) -> list[Transaction]:
    """Turn raw CSV/PDF-table rows into a clean transaction list.

    Handles the two common layouts:
      1. separate Debit / Credit columns (most bank statements)
      2. a single Amount column + a Type column (most UPI app exports)
    """
    if not rows:
        return []

    columns = list(rows[0].keys())
    date_col = _find_col(columns, DATE_ALIASES)
    desc_col = _find_col(columns, DESC_ALIASES)
    debit_col = _find_col(columns, DEBIT_ALIASES)
    credit_col = _find_col(columns, CREDIT_ALIASES)
    amount_col = _find_col(columns, AMOUNT_ALIASES)
    type_col = _find_col(columns, TYPE_ALIASES)

    if not date_col or not desc_col or not (debit_col or credit_col or amount_col):
        raise ValueError(
            f"Could not recognize this statement's columns (found: {columns}). "
            "Add this format's headers to the aliases in analysis.py."
        )

    txns: list[Transaction] = []
    unparsed_dates: list[str] = []
    for row in rows:
        raw_date = row.get(date_col)
        if not raw_date:
            continue
        date = _parse_date(str(raw_date))
        if date is None:
            unparsed_dates.append(str(raw_date))
            continue
        desc = (row.get(desc_col) or "").strip()

        if debit_col or credit_col:
            debit = _parse_amount(row.get(debit_col)) if debit_col else 0.0
            credit = _parse_amount(row.get(credit_col)) if credit_col else 0.0
            if debit:
                amount, direction = debit, "debit"
            elif credit:
                amount, direction = credit, "credit"
            else:
                continue
        else:
            amount = abs(_parse_amount(row.get(amount_col)))
            type_val = (row.get(type_col) or "").strip().lower() if type_col else ""
            direction = "credit" if "cr" in type_val else "debit"
            if amount == 0:
                continue

        txns.append(Transaction(date=date, description=desc, amount=amount, direction=direction))

    if not txns and rows:
        sample = unparsed_dates[:3]
        raise ValueError(
            f"Found {len(rows)} rows using columns {columns}, but none turned into "
            f"transactions. Sample date values that didn't parse: {sample or 'none — check debit/credit amounts instead'}. "
            "Add this format to _parse_date or the amount aliases in analysis.py."
        )
    return txns


def _norm_desc(desc: str) -> str:
    """Strip numbers/reference IDs so the same merchant groups together across months."""
    d = desc.upper()
    d = re.sub(r"\d+", "", d)
    d = re.sub(r"[^A-Z ]", " ", d)
    return re.sub(r"\s+", " ", d).strip()


def detect_recurring(txns: list[Transaction], amount_tolerance: float = 0.1) -> list[Transaction]:
    """Flag debits that repeat across >= 2 distinct months at a similar amount —
    the signature of rent, EMIs, SIPs, and subscriptions."""
    groups: dict[str, list[Transaction]] = defaultdict(list)
    for t in txns:
        if t.direction == "debit":
            groups[_norm_desc(t.description)].append(t)

    recurring_ids = set()
    for group in groups.values():
        months = {(t.date.year, t.date.month) for t in group}
        if len(months) < 2:
            continue
        amounts = [t.amount for t in group]
        avg = mean(amounts)
        if avg and all(abs(a - avg) / avg <= amount_tolerance for a in amounts):
            recurring_ids.update(id(t) for t in group)

    for t in txns:
        t.is_recurring = id(t) in recurring_ids
    return txns


def compute_surplus(txns: list[Transaction]) -> SurplusBreakdown:
    months = {(t.date.year, t.date.month) for t in txns}
    n_months = max(len(months), 1)

    total_income = sum(t.amount for t in txns if t.direction == "credit")
    total_expense = sum(t.amount for t in txns if t.direction == "debit")
    total_recurring = sum(t.amount for t in txns if t.direction == "debit" and t.is_recurring)

    avg_income = total_income / n_months
    avg_expense = total_expense / n_months
    avg_recurring = total_recurring / n_months

    return SurplusBreakdown(
        months_covered=n_months,
        avg_monthly_income=round(avg_income, 2),
        avg_monthly_expense=round(avg_expense, 2),
        avg_recurring_expense=round(avg_recurring, 2),
        avg_discretionary_expense=round(avg_expense - avg_recurring, 2),
        true_monthly_surplus=round(avg_income - avg_expense, 2),
    )


def map_to_goal(
    surplus: SurplusBreakdown, goal_amount: float, allocation_pct: float = 0.8
) -> GoalMappingResult:
    """Suggest a monthly amount to route to the goal and the resulting timeline.

    allocation_pct keeps a buffer rather than committing 100% of a surplus figure
    that's only ever an average.
    """
    monthly_allocation = max(surplus.true_monthly_surplus, 0) * allocation_pct
    months_to_goal = (goal_amount / monthly_allocation) if monthly_allocation > 0 else None
    return GoalMappingResult(
        suggested_monthly_allocation=round(monthly_allocation, 2),
        months_to_goal=round(months_to_goal, 1) if months_to_goal else None,
        feasible=monthly_allocation > 0,
    )
