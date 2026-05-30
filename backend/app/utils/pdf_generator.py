import os
import io
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.models.models import Client, Invoice, Sample
from app.services.ledger_service import get_client_ledger
from datetime import datetime
import logging

logger = logging.getLogger("dhanapp.pdf")
TMP_DIR = "tmp/invoices"
os.makedirs(TMP_DIR, exist_ok=True)


async def generate_client_statement(client_id: int, db: AsyncSession) -> bytes:
    """Generates a PDF account statement using the double-entry ledger."""
    client = await db.get(Client, client_id)
    if not client:
        raise Exception("Client not found")

    ledger_entries = await get_client_ledger(client_id, db)

    # Compute totals from entries
    total_debit = sum(e["debit"] for e in ledger_entries)
    total_credit = sum(e["credit"] for e in ledger_entries)
    balance = total_debit - total_credit
    status_text = "DUE" if balance > 0 else "SETTLED"

    logger.info(f"Generating statement PDF for client={client_id}")

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=30, leftMargin=30, topMargin=30, bottomMargin=30)
    styles = getSampleStyleSheet()
    elements = []

    # Header
    header_style = ParagraphStyle(
        'Header', parent=styles['Heading1'], fontSize=20,
        textColor=colors.HexColor("#1e293b"), spaceAfter=10
    )
    elements.append(Paragraph("DHANAPP LAB MANAGEMENT", header_style))
    elements.append(Paragraph("Client Account Statement", styles['Heading3']))
    elements.append(Paragraph(f"Generated: {datetime.now().strftime('%d %b %Y, %I:%M %p')}", styles['Normal']))
    elements.append(Spacer(1, 20))

    # Client Info
    client_data = [
        [Paragraph("<b>CLIENT DETAILS</b>", styles['Normal']), ""],
        [f"Name: {client.name}", f"Phone: {client.phone}"],
        [f"Email: {client.email or 'N/A'}", f"Company: {client.company or 'N/A'}"],
    ]
    client_table = Table(client_data, colWidths=[250, 250])
    client_table.setStyle(TableStyle([
        ('SPAN', (0, 0), (1, 0)),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    elements.append(client_table)
    elements.append(Spacer(1, 20))

    # Ledger Table — now uses double-entry debit/credit fields
    table_data = [["Date", "Description", "Debit (₹)", "Credit (₹)", "Balance (₹)"]]

    for entry in ledger_entries:
        date_str = entry['date'].strftime('%d-%m-%Y') if hasattr(entry['date'], 'strftime') else str(entry['date'])[:10]
        debit_str = f"{entry['debit']:,.2f}" if entry['debit'] > 0 else ""
        credit_str = f"{entry['credit']:,.2f}" if entry['credit'] > 0 else ""
        balance_str = f"{entry['balance']:,.2f}"
        table_data.append([date_str, entry['description'] or "", debit_str, credit_str, balance_str])

    # Totals row
    table_data.append([
        "TOTAL", "",
        f"{total_debit:,.2f}",
        f"{total_credit:,.2f}",
        f"{balance:,.2f}",
    ])

    ledger_table = Table(table_data, colWidths=[70, 200, 80, 80, 100], repeatRows=1)
    t_styles = [
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#334155")),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (2, 0), (-1, -1), 'RIGHT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#f8fafc")),
    ]

    for i, entry in enumerate(ledger_entries):
        if entry['credit'] > 0:
            t_styles.append(('TEXTCOLOR', (3, i + 1), (3, i + 1), colors.HexColor("#16a34a")))

    ledger_table.setStyle(TableStyle(t_styles))
    elements.append(ledger_table)
    elements.append(Spacer(1, 40))

    # Footer balance
    footer_style = ParagraphStyle(
        'Footer', parent=styles['Normal'], fontSize=18,
        textColor=colors.HexColor("#0f172a"), alignment=1
    )
    elements.append(Paragraph(
        f"<b>Balance {status_text}: ₹ {balance:,.2f}</b>",
        footer_style
    ))

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    logger.info(f"Statement PDF generated for client={client_id} ({len(pdf_bytes)} bytes)")
    return pdf_bytes


from num2words import num2words

# generate_invoice_pdf removed in favor of dynamic template mapping.
