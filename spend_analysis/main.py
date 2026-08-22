import csv
import io
import os
import uuid
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .analysis import (
    compute_surplus,
    detect_recurring,
    find_header_row,
    map_to_goal,
    normalize_rows,
    pick_transaction_rows,
)
from .database import get_supabase
from .pdf_utils import PDFPasswordError, decrypt_pdf, extract_tables_from_pdf
from .schemas import UploadResponse

app = FastAPI(title="Statement -> Surplus -> Goal")

# Comma-separated list in .env, e.g. FRONTEND_ORIGINS=http://localhost:3000,https://your-demo.vercel.app
_raw_env = os.environ.get("FRONTEND_ORIGINS")
_origins = os.getenv("FRONTEND_ORIGINS", "http://localhost:3000").split(",")
print(f"[startup] raw FRONTEND_ORIGINS env var: {_raw_env!r}")
print(f"[startup] CORS allow_origins now set to: {_origins!r}")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/upload", response_model=UploadResponse)
async def upload_statement(
    file: UploadFile = File(...),
    password: Optional[str] = Form(None),
    goal_amount: Optional[float] = Form(None),
    goal_name: Optional[str] = Form(None),
    user_id: Optional[str] = Form(None),
):
    raw = await file.read()
    name = (file.filename or "").lower()

    if name.endswith(".pdf"):
        try:
            decrypted = decrypt_pdf(raw, password)
        except PDFPasswordError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        tables = extract_tables_from_pdf(decrypted)
        try:
            rows = pick_transaction_rows(tables)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
    elif name.endswith(".csv"):
        text = raw.decode("utf-8-sig", errors="ignore")
        raw_rows = list(csv.reader(io.StringIO(text)))
        header_idx = find_header_row(raw_rows)
        if header_idx is None:
            raise HTTPException(
                status_code=422,
                detail="Could not locate a header row with recognizable transaction "
                "columns anywhere in the first 15 rows of this CSV.",
            )
        header = [h.strip() for h in raw_rows[header_idx]]
        rows = [
            dict(zip(header, r))
            for r in raw_rows[header_idx + 1 :]
            if any(cell.strip() for cell in r)
        ]
    else:
        raise HTTPException(status_code=400, detail="Upload a .pdf or .csv statement.")

    try:
        txns = normalize_rows(rows)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if not txns:
        raise HTTPException(status_code=422, detail="No transactions could be parsed from this file.")

    txns = detect_recurring(txns)
    surplus = compute_surplus(txns)

    goal_mapping = None
    if goal_amount:
        goal_mapping = map_to_goal(surplus, goal_amount)

    statement_id = str(uuid.uuid4())

    # Persist only the derived, structured data — the raw statement bytes are
    # never written to storage or the database. See pdf_utils/analysis for the
    # in-memory parsing that happens before this point.
    supabase = get_supabase()
    supabase.table("statements").insert(
        {
            "id": statement_id,
            "user_id": user_id,
            "months_covered": surplus.months_covered,
            "true_monthly_surplus": surplus.true_monthly_surplus,
        }
    ).execute()

    supabase.table("transactions").insert(
        [
            {
                "statement_id": statement_id,
                "date": t.date.isoformat(),
                "description": t.description,
                "amount": t.amount,
                "direction": t.direction,
                "is_recurring": t.is_recurring,
            }
            for t in txns
        ]
    ).execute()

    if goal_amount and goal_name and goal_mapping:
        supabase.table("goals").insert(
            {
                "statement_id": statement_id,
                "user_id": user_id,
                "name": goal_name,
                "target_amount": goal_amount,
                "suggested_monthly_allocation": goal_mapping.suggested_monthly_allocation,
                "months_to_goal": goal_mapping.months_to_goal,
            }
        ).execute()

    return UploadResponse(
        statement_id=statement_id,
        transaction_count=len(txns),
        recurring_count=sum(1 for t in txns if t.is_recurring),
        surplus=surplus,
        goal_mapping=goal_mapping,
    )
