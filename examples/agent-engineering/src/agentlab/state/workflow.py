"""Lesson 14.1: the least complex system that does the job, and how to know it did.

A supplier who always writes the same invoice layout needs no model: a fixed
pattern reads it, and refusing anything else is the safe answer. Whatever
system produced a total, success is judged against the trusted purchase
record, never against what the system says it did.
"""

from __future__ import annotations

import re
from decimal import Decimal

AMOUNT = r"(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}"
SUBJECT_HEADER = re.compile(r"^Subject:", re.MULTILINE)
SUBJECT = re.compile(r"^Subject: Invoice for (PO-\d{4})$", re.MULTILINE)
TOTAL_EXPR = re.compile(r"\b\d+\s*x\s+[A-Za-z]{3}\b")
TOTAL = re.compile(rf"\b(\d+) x USD ({AMOUNT}) = USD ({AMOUNT})(?=(?:\.(?:\s|$)|\s|$))")


def parse_supplier_invoice(text: str) -> tuple[str, Decimal]:
    """Return (purchase order id, invoice total) from the supplier's fixed layout.

    Raises ``ValueError`` on any other layout: a parser that guesses would turn
    a format change into a wrong payment instead of an error someone sees.
    """
    subjects, totals = SUBJECT.findall(text), TOTAL.findall(text)
    if (
        len(SUBJECT_HEADER.findall(text)) != 1
        or len(subjects) != 1
        or len(totals) != 1
        or len(TOTAL_EXPR.findall(text)) != 1
        or text.count("=") != 1
        or text.splitlines()[0] != f"Subject: Invoice for {subjects[0]}"
    ):
        raise ValueError("not the expected invoice layout")
    qty_str, price_str, total_str = totals[0]
    qty = int(qty_str)
    unit_price = Decimal(price_str.replace(",", ""))
    total = Decimal(total_str.replace(",", ""))
    if qty <= 0 or qty * unit_price != total:
        raise ValueError("invoice line arithmetic does not match")
    return subjects[0], total


def invoice_matches_purchase(
    po_id: str, total: Decimal, purchases: list[dict], tenant_id: str, currency: str = "USD"
) -> list[str]:
    """The task success assertion: problems found, or an empty list.

    It compares the claimed total with quantity x unit price from the
    purchase record of the run's own tenant, so another tenant's order is
    treated as missing.
    """
    record = next((p for p in purchases if p["po_id"] == po_id and p["tenant_id"] == tenant_id), None)
    if record is None:
        return [f"{po_id} is not a purchase order of {tenant_id}"]
    if record.get("currency") != currency:
        return [f"currency {currency} but the purchase order is in {record.get('currency')}"]
    expected = record["quantity"] * Decimal(record["unit_price"])
    if total != expected:
        return [f"total {total} but the purchase order expected {expected}"]
    return []
