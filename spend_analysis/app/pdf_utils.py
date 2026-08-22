import io
from typing import Optional

import pdfplumber
import pikepdf


class PDFPasswordError(Exception):
    """Raised when a PDF is encrypted and the supplied password is missing or wrong."""


def decrypt_pdf(file_bytes: bytes, password: Optional[str] = None) -> bytes:
    """Return decrypted PDF bytes ready for pdfplumber.

    Works for unencrypted PDFs too (password just isn't needed then).
    """
    try:
        pdf = pikepdf.open(io.BytesIO(file_bytes), password=password or "")
    except pikepdf.PasswordError as exc:
        raise PDFPasswordError(
            "This PDF is password protected — please provide the correct password."
        ) from exc

    buf = io.BytesIO()
    pdf.save(buf)
    pdf.close()
    return buf.getvalue()


def extract_tables_from_pdf(file_bytes: bytes) -> list[list[dict]]:
    """Pull every table on every page, keeping each table's rows grouped together.

    Statement PDFs often contain more than one table per page (an account
    summary block, then the transaction ledger) — callers need to pick the
    right table rather than have everything flattened into one blob. Within
    each detected table, the header isn't assumed to be row 0 either, since
    pdfplumber sometimes captures a title or blank row above it.
    """
    # imported here (not at module top) to avoid a circular import, since
    # analysis.py doesn't need to know about pdfplumber/pikepdf at all
    from .analysis import find_header_row

    tables_out: list[list[dict]] = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables():
                if not table or len(table) < 2:
                    continue
                str_rows = [[(c or "") for c in row] for row in table]
                header_idx = find_header_row(str_rows, max_scan=min(5, len(str_rows)))
                if header_idx is None:
                    continue  # nothing in this table looks like a transaction header
                header = [(h or "").replace("\ufeff", "").strip() for h in table[header_idx]]
                rows = [dict(zip(header, raw_row)) for raw_row in table[header_idx + 1 :]]
                tables_out.append(rows)
    return tables_out
