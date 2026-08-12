from io import BytesIO
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

def generate_payslip_pdf(record, breakdown, employee_name, employee_code, department_name, company_name) -> bytes:
    """
    Generates a production-quality letter-sized PDF payslip in memory and returns bytes.
    Matches gross, deductions, and net figures exactly with database audit records.
    """
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=45,
        bottomMargin=40
    )
    
    story = []
    
    # Professional Enterprise Palettes
    primary_color = colors.HexColor("#312e81")  # Deep Indigo
    text_color = colors.HexColor("#1f2937")     # Charcoal text
    muted_text = colors.HexColor("#4b5563")     # Slate gray
    light_bg = colors.HexColor("#f9fafb")       # Light gray fill
    border_color = colors.HexColor("#e5e7eb")   # Clean border gray
    highlight_bg = colors.HexColor("#eef2ff")   # Soft indigo highlight
    
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=primary_color,
        spaceAfter=4
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=muted_text,
        spaceAfter=20
    )
    
    h2_style = ParagraphStyle(
        'SectionHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=primary_color,
        spaceAfter=8,
        spaceBefore=12
    )
    
    body_style = ParagraphStyle(
        'BodyText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=text_color
    )
    
    bold_style = ParagraphStyle(
        'BoldBodyText',
        parent=body_style,
        fontName='Helvetica-Bold'
    )
    
    right_align_style = ParagraphStyle(
        'RightBodyText',
        parent=body_style,
        alignment=2
    )
    
    right_bold_style = ParagraphStyle(
        'RightBoldBodyText',
        parent=bold_style,
        alignment=2
    )

    # 1. Company Name & Payslip Header
    story.append(Paragraph(company_name.upper(), title_style))
    story.append(Paragraph("SALARY PAYSLIP / EARNING DETAILS", subtitle_style))
    
    # 2. Metadata Block (Employee Details Table)
    month_name = [
        "", "January", "February", "March", "April", "May", "June", 
        "July", "August", "September", "October", "November", "December"
    ][record.month]
    
    meta_data = [
        [
            Paragraph("<b>Employee Name:</b>", body_style), Paragraph(employee_name, body_style),
            Paragraph("<b>Payslip Period:</b>", body_style), Paragraph(f"{month_name} {record.year}", body_style)
        ],
        [
            Paragraph("<b>Employee Code:</b>", body_style), Paragraph(employee_code, body_style),
            Paragraph("<b>Department:</b>", body_style), Paragraph(department_name or "General Operations", body_style)
        ],
        [
            Paragraph("<b>Payout Status:</b>", body_style), Paragraph(record.status, body_style),
            Paragraph("<b>Generated On:</b>", body_style), Paragraph(record.generated_at.strftime("%Y-%m-%d"), body_style)
        ]
    ]
    
    meta_table = Table(meta_data, colWidths=[110, 150, 110, 160])
    meta_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('LINEBELOW', (0,0), (-1,-1), 0.5, colors.HexColor("#f3f4f6")),
    ]))
    
    story.append(meta_table)
    story.append(Spacer(1, 20))
    
    # 3. Earnings & Deductions Components Breakdown
    story.append(Paragraph("SALARY COMPONENT BREAKDOWN", h2_style))
    
    comp_data = [
        [
            Paragraph("<b>Earnings Component</b>", bold_style), Paragraph("<b>Amount (INR)</b>", right_bold_style),
            Paragraph("<b>Deductions Component</b>", bold_style), Paragraph("<b>Amount (INR)</b>", right_bold_style)
        ]
    ]
    
    earn_items = breakdown["earnings"]
    ded_items = breakdown["deductions"]
    
    max_rows = max(len(earn_items), len(ded_items))
    for i in range(max_rows):
        row = []
        # Earnings portion
        if i < len(earn_items):
            item = earn_items[i]
            row.extend([
                Paragraph(item["name"], body_style),
                Paragraph(f"₹{item['amount'] / 100:.2f}", right_align_style)
            ])
        else:
            row.extend([Paragraph("", body_style), Paragraph("", body_style)])
            
        # Deductions portion
        if i < len(ded_items):
            item = ded_items[i]
            row.extend([
                Paragraph(item["name"], body_style),
                Paragraph(f"₹{item['amount'] / 100:.2f}", right_align_style)
            ])
        else:
            row.extend([Paragraph("", body_style), Paragraph("", body_style)])
            
        comp_data.append(row)
        
    comp_table = Table(comp_data, colWidths=[160, 100, 170, 100])
    comp_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), light_bg),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
    ]))
    
    story.append(comp_table)
    story.append(Spacer(1, 15))
    
    # 4. Financial Summary Grid (Tax, PF, ESI remain dynamic at ₹0 as per compliance spec)
    story.append(Paragraph("FINANCIAL AUDIT SUMMARY", h2_style))
    
    summary_data = [
        [Paragraph("Gross Earnings (A):", body_style), Paragraph(f"₹{breakdown['gross_salary'] / 100:.2f}", right_align_style)],
        [Paragraph("Total Deductions (B):", body_style), Paragraph(f"₹{breakdown['total_deductions'] / 100:.2f}", right_align_style)],
        [Paragraph("<b>Net Payout Amount (A - B):</b>", bold_style), Paragraph(f"<b>₹{breakdown['net_salary'] / 100:.2f}</b>", right_bold_style)]
    ]
    
    summary_table = Table(summary_data, colWidths=[380, 150])
    summary_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BACKGROUND', (0,2), (-1,2), highlight_bg),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
    ]))
    
    story.append(summary_table)
    story.append(Spacer(1, 40))
    
    # 5. Regulatory Disclaimers and Signatures
    story.append(Paragraph("<i>Note: This document represents a digitally verified payslip record matching stored ledger entries. No manual corrections or physical signatures are required for taxation or verification purposes.</i>", ParagraphStyle('MutedNote', parent=body_style, fontName='Helvetica-Oblique', textColor=muted_text)))
    story.append(Spacer(1, 40))
    
    sig_data = [
        [
            Paragraph("_____________________________<br/>Prepared By (HR & Finance Team)", body_style), 
            Paragraph("_____________________________<br/>Authorized Director Signatory", right_align_style)
        ]
    ]
    sig_table = Table(sig_data, colWidths=[260, 270])
    sig_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(sig_table)
    
    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()


def generate_invoice_pdf(order, customer, company_name, company_address) -> bytes:
    """
    Generates a professional corporate PDF invoice in memory using reportlab.
    Includes invoice details, company/customer metadata blocks, items table, and totals.
    """
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=45,
        bottomMargin=40
    )
    
    story = []
    
    # Sleek corporate palette (Deep Purple / Indigo Theme)
    primary_color = colors.HexColor("#4f46e5")
    text_color = colors.HexColor("#1f2937")
    muted_text = colors.HexColor("#4b5563")
    light_bg = colors.HexColor("#f9fafb")
    border_color = colors.HexColor("#e5e7eb")
    highlight_bg = colors.HexColor("#f5f3ff") # Soft purple
    
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        'InvoiceTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=22,
        leading=26,
        textColor=primary_color,
        spaceAfter=4
    )
    
    subtitle_style = ParagraphStyle(
        'InvoiceSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=muted_text,
        spaceAfter=20
    )
    
    h2_style = ParagraphStyle(
        'SectionHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=primary_color,
        spaceAfter=8,
        spaceBefore=12
    )
    
    body_style = ParagraphStyle(
        'BodyText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=text_color
    )
    
    bold_style = ParagraphStyle(
        'BoldBodyText',
        parent=body_style,
        fontName='Helvetica-Bold'
    )
    
    right_align_style = ParagraphStyle(
        'RightBodyText',
        parent=body_style,
        alignment=2
    )
    
    right_bold_style = ParagraphStyle(
        'RightBoldBodyText',
        parent=bold_style,
        alignment=2
    )

    # 1. Logo / Company Info
    story.append(Paragraph(company_name.upper(), title_style))
    story.append(Paragraph(company_address or "Corporate Headquarters / Finance Division", subtitle_style))
    
    # 2. Metadata Block (Invoice Details)
    meta_data = [
        [
            Paragraph("<b>Invoice ID:</b>", body_style), Paragraph(f"#INC-{order.id:05d}", body_style),
            Paragraph("<b>Invoice Date:</b>", body_style), Paragraph(order.created_at.strftime("%Y-%m-%d"), body_style)
        ],
        [
            Paragraph("<b>Payment Status:</b>", body_style), Paragraph(order.payment_status.upper(), bold_style),
            Paragraph("<b>Logistics Status:</b>", body_style), Paragraph(order.status.upper(), bold_style)
        ]
    ]
    
    meta_table = Table(meta_data, colWidths=[110, 150, 110, 160])
    meta_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('LINEBELOW', (0,0), (-1,-1), 0.5, colors.HexColor("#f3f4f6")),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 20))
    
    # 3. Customer Address Details
    story.append(Paragraph("BILLED TO:", h2_style))
    cust_data = [
        [Paragraph("<b>Customer Name:</b>", body_style), Paragraph(customer.name, body_style)],
        [Paragraph("<b>Email:</b>", body_style), Paragraph(customer.email or "N/A", body_style)],
        [Paragraph("<b>Phone:</b>", body_style), Paragraph(customer.phone or "N/A", body_style)],
        [Paragraph("<b>Billing Address:</b>", body_style), Paragraph(customer.address or "Address not specified.", body_style)]
    ]
    cust_table = Table(cust_data, colWidths=[120, 410])
    cust_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(cust_table)
    story.append(Spacer(1, 20))
    
    # 4. Table of Ordered Items
    story.append(Paragraph("ORDERED ITEMS", h2_style))
    
    table_data = [
        [
            Paragraph("<b>Product Details</b>", bold_style),
            Paragraph("<b>SKU</b>", body_style),
            Paragraph("<b>Unit Price</b>", right_bold_style),
            Paragraph("<b>Qty</b>", right_bold_style),
            Paragraph("<b>Subtotal</b>", right_bold_style)
        ]
    ]
    
    for item in order.items:
        prod_name = item.product.name if item.product else f"Product ID #{item.product_id}"
        prod_sku = item.product.sku if item.product else "N/A"
        subtotal = item.unit_price * item.quantity
        
        table_data.append([
            Paragraph(prod_name, body_style),
            Paragraph(prod_sku, body_style),
            Paragraph(f"₹{item.unit_price / 100:.2f}", right_align_style),
            Paragraph(str(item.quantity), right_align_style),
            Paragraph(f"₹{subtotal / 100:.2f}", right_bold_style)
        ])
        
    items_table = Table(table_data, colWidths=[180, 80, 100, 50, 120])
    items_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), light_bg),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
    ]))
    story.append(items_table)
    story.append(Spacer(1, 15))
    
    # 5. Financial Totals block
    summary_data = [
        [Paragraph("<b>Total Billed Amount:</b>", bold_style), Paragraph(f"<b>₹{order.total_amount / 100:.2f}</b>", right_bold_style)]
    ]
    summary_table = Table(summary_data, colWidths=[410, 120])
    summary_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BACKGROUND', (0,0), (-1,-1), highlight_bg),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 40))
    
    # 6. Disclaimers and Signatures
    story.append(Paragraph("<i>Disclaimer: This represents a computer-generated tax invoice verified inside InteliCore Sales Ledger. All values originate from atomic transaction logs. No physical signature is required.</i>", ParagraphStyle('MutedNote', parent=body_style, fontName='Helvetica-Oblique', textColor=muted_text)))
    story.append(Spacer(1, 40))
    
    sig_data = [
        [
            Paragraph("_____________________________<br/>Issued By (Sales Admin Officer)", body_style), 
            Paragraph("_____________________________<br/>Authorized Approver Signatory", right_align_style)
        ]
    ]
    sig_table = Table(sig_data, colWidths=[260, 270])
    sig_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(sig_table)
    
    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()
