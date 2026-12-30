"""Build excel/Three_Way_Match.xlsx. Every result in it is a live formula; Python only writes the raw data and the layout."""
import csv
import datetime as dt
import pathlib

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAVY, GRAY, SOFT = "1F3864", "595959", "EAF0F8"
F = lambda **k: Font(name="Arial", size=k.pop("size", 10), **k)
FILL = lambda c: PatternFill("solid", fgColor=c)
RULE = Border(bottom=Side(style="thin", color="D9D9D9"))
MONEY, MONEY0, PCT, DATE = '$#,##0.00;($#,##0.00);"-"', '$#,##0;($#,##0);"-"', '0.0%;(0.0%);"-"', "mm/dd/yyyy"
STATUS = ["Matched", "Price over PO", "Billed more than received", "Possible duplicate", "No matching PO", "Not received", "Wrong vendor"]


def load(name):
    rows = list(csv.reader(open(ROOT / f"data/{name}.csv")))
    def conv(v):
        if len(v) == 10 and v[4] == "-" and v[7] == "-":
            return dt.date.fromisoformat(v)
        try:
            return int(v)
        except ValueError:
            try:
                return float(v)
            except ValueError:
                return v
    return [[v if h == "invoice" else conv(v) for h, v in zip(rows[0], r)] for r in rows[1:]]  # invoice numbers stay text


wb = Workbook()


def sheet(name, title, note, widths, first=False):
    ws = wb.active if first else wb.create_sheet()
    ws.title = name
    ws.sheet_view.showGridLines = False
    ws["A1"], ws["A2"] = title, note
    ws["A1"].font, ws["A2"].font = F(size=15, bold=True, color=NAVY), F(color=GRAY)
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[L(i)].width = w
    ws.page_setup.orientation, ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = "landscape", 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    return ws


def header(ws, row, names, col=1):
    for i, n in enumerate(names):
        c = ws.cell(row, col + i, n)
        c.font, c.fill, c.alignment = F(bold=True, color="FFFFFF"), FILL(NAVY), Alignment(wrap_text=True, vertical="center", horizontal="center")
    ws.row_dimensions[row].height = 30


def put(ws, row, col, value, fmt=None, **font):
    c = ws.cell(row, col, value)
    c.font, c.alignment = F(**font), Alignment(vertical="center") if fmt else Alignment(vertical="center", horizontal="left", indent=1)
    if ws.title != "Exceptions":
        c.border = RULE
    if fmt:
        c.number_format = fmt
    return c


vendors, po, rec, inv = (load(n) for n in ("vendors", "po_lines", "receipts", "invoices"))
nV, nP, nR, nI = len(vendors), len(po), len(rec), len(inv)
vE, pE, rE, iE = 5 + nV, 5 + nP, 5 + nR, 5 + nI

# ---- Dashboard (filled in last, placed first) ----
dash = sheet("Dashboard", "Invoice match: where the money is stuck", '="As of "&TEXT(Settings!$B$5,"mmmm d, yyyy")&". Everything here is a formula over the data tabs."', [30, 13, 16, 16, 4, 24, 13, 15, 15, 15], True)

# ---- Settings ----
st = sheet("Settings", "Settings", "Blue cells on yellow are the ones to change. Every tab follows them.", [34, 16, 70])
header(st, 4, ["Setting", "Value", "What it does"])
for r, (n, v, fmt, why) in enumerate([
    ("As-of date", dt.date(2026, 12, 31), DATE, "Ages invoices and decides what is due. Type today's date in live use."),
    ("Price tolerance", .02, "0.0%", "An invoice price up to this far above the PO price still passes."),
    ("Duplicate window (days)", 60, "0", "Same vendor, same line amount and near-identical invoice number inside this window is flagged."),
    ("Pay-soon window (days)", 7, "0", "Matched invoices due within this many days count as ready to pay now.")], 5):
    put(st, r, 1, n); c = put(st, r, 2, v, fmt, color="0000FF"); c.fill = FILL("FFFF99"); put(st, r, 3, why, color=GRAY)
AS, TOL, WIN, SOON = "Settings!$B$5", "Settings!$B$6", "Settings!$B$7", "Settings!$B$8"

# ---- data tabs ----
ve = sheet("Vendors", "Vendors", "Payment terms by vendor.", [12, 28, 12])
header(ve, 5, ["Vendor", "Name", "Terms (days)"])
for r, row in enumerate(vendors, 6):
    for c, v in enumerate(row, 1): put(ve, r, c, v)
ps = sheet("PO Lines", "Purchase order lines", "What was ordered and at what price. The key joins PO and line. Columns I to O work out what has arrived but has not been billed, as of the date on Settings.", [14, 10, 8, 10, 13, 10, 12, 13, 13, 12, 13, 14, 13, 11, 8])
header(ps, 5, ["Key", "PO", "Line", "Vendor", "PO date", "Qty", "Unit price", "Received", "Received by the date", "Billed by the date", "Received, not billed", "To accrue", "Last receipt", "Days since", "Rank"])
for r, row in enumerate(po, 6):
    put(ps, r, 1, f'=B{r}&"-"&C{r}')
    for c, (v, f) in enumerate(zip(row, [None, None, None, DATE, "#,##0", MONEY]), 2): put(ps, r, c, v, f)
    put(ps, r, 8, f"=SUMIFS(Receipts!$F$6:$F${rE},Receipts!$A$6:$A${rE},A{r})", "#,##0")
rs = sheet("Receipts", "Receipts", "What the dock counted in.", [14, 11, 10, 8, 13, 10])
header(rs, 5, ["Key", "Receipt", "PO", "Line", "Received", "Qty"])
for r, row in enumerate(rec, 6):
    put(rs, r, 1, f'=C{r}&"-"&D{r}')
    for c, (v, f) in enumerate(zip(row, [None, None, None, DATE, "#,##0"]), 2): put(rs, r, c, v, f)

# ---- Match ----
ms = sheet("Match", "Three-way match", "One row per invoice line: invoice against PO against receipt. Columns A to G are data; the rest are formulas.",
           [14, 10, 9, 7, 12, 9, 11, 13, 13, 11, 10, 11, 10, 14, 12, 25, 13, 12, 11, 8])
COLS = ["Invoice", "Vendor", "PO", "Line", "Invoice date", "Qty", "Unit price", "Amount", "Key", "PO price", "Received", "Billed before", "Price vs PO", "Clean number", "Repeat of earlier?", "Status", "At risk", "Due date", "Days past due", "Queue"]
header(ms, 5, COLS)
for r, row in enumerate(inv, 6):
    for c, (v, f) in enumerate(zip(row, [None, None, None, None, DATE, "#,##0", MONEY]), 1): put(ms, r, c, v, f)
    up = f"$%s$5:$%s{r-1}"
    prev = lambda col: up % (col, col)
    m = f"MATCH(I{r},'PO Lines'!$A$6:$A${pE},0)"
    put(ms, r, 8, f"=ROUND(F{r}*G{r},2)", MONEY)
    put(ms, r, 9, f'=C{r}&"-"&D{r}')
    put(ms, r, 10, f"=IFERROR(INDEX('PO Lines'!$G$6:$G${pE},{m}),\"\")", MONEY)
    put(ms, r, 11, f"=IFERROR(INDEX('PO Lines'!$H$6:$H${pE},{m}),0)", "#,##0")
    put(ms, r, 12, f"=SUMIFS({prev('F')},{prev('I')},I{r})", "#,##0;-#,##0;\"-\"")
    put(ms, r, 13, f'=IF(J{r}="","",G{r}/J{r}-1)', PCT)
    put(ms, r, 14, f'=SUBSTITUTE(UPPER(A{r}),"-","")')
    test = lambda number: f'COUNTIFS({prev("B")},B{r},{prev("D")},D{r},{prev("F")},F{r},{prev("G")},G{r},{prev("N")},{number},{prev("E")},">="&(E{r}-{WIN}))'
    put(ms, r, 15, f'=IF({test(f"N{r}")}+{test(f"LEFT(N{r},LEN(N{r})-1)")}>0,"Yes","")')
    put(ms, r, 16, f"=IF(O{r}=\"Yes\",\"Possible duplicate\",IF(J{r}=\"\",\"No matching PO\",IF(INDEX('PO Lines'!$D$6:$D${pE},{m})<>B{r},\"Wrong vendor\",IF(K{r}=0,\"Not received\",IF(L{r}+F{r}>K{r},\"Billed more than received\",IF(G{r}>J{r}*(1+{TOL})+0.000001,\"Price over PO\",\"Matched\"))))))")
    put(ms, r, 17, f'=IF(P{r}="Matched",0,IF(P{r}="Price over PO",ROUND((G{r}-J{r})*F{r},2),IF(P{r}="Billed more than received",ROUND(MIN(F{r},L{r}+F{r}-K{r})*G{r},2),H{r})))', MONEY)
    put(ms, r, 18, f"=E{r}+INDEX(Vendors!$C$6:$C${vE},MATCH(B{r},Vendors!$A$6:$A${vE},0))", DATE)
    put(ms, r, 19, f"=MAX(0,{AS}-R{r})", "#,##0;-#,##0;\"-\"")
    put(ms, r, 20, f'=IF(P{r}="Matched","",COUNTIFS($P$6:$P${iE},"<>Matched",$Q$6:$Q${iE},">"&Q{r})+COUNTIFS({prev("P")},"<>Matched",{prev("Q")},Q{r})+1)' if r > 6 else f'=IF(P{r}="Matched","",COUNTIFS($P$6:$P${iE},"<>Matched",$Q$6:$Q${iE},">"&Q{r})+1)', "0")
ms.freeze_panes, ms.auto_filter.ref = "B6", f"A5:T{iE}"
ms.conditional_formatting.add(f"P6:P{iE}", FormulaRule(formula=['$P6<>"Matched"'], fill=FILL("FDE9E7"), font=Font(color="9C1C13")))
rng = lambda c: f"Match!${c}$6:${c}${iE}"

# ---- PO Lines: received, not yet billed ----
for r in range(6, pE + 1):
    put(ps, r, 9, f'=SUMIFS(Receipts!$F$6:$F${rE},Receipts!$A$6:$A${rE},A{r},Receipts!$E$6:$E${rE},"<="&{AS})', "#,##0;-#,##0;\"-\"")
    put(ps, r, 10, f'=SUMIFS({rng("F")},{rng("I")},A{r},{rng("E")},"<="&{AS},{rng("P")},"<>Possible duplicate",{rng("P")},"<>Wrong vendor")', "#,##0;-#,##0;\"-\"")
    put(ps, r, 11, f"=MAX(0,I{r}-J{r})", "#,##0;-#,##0;\"-\"")
    put(ps, r, 12, f"=ROUND(K{r}*G{r},2)", MONEY)
    put(ps, r, 13, f'=IF(K{r}>0,SUMPRODUCT(MAX((Receipts!$A$6:$A${rE}=A{r})*(Receipts!$E$6:$E${rE}<={AS})*Receipts!$E$6:$E${rE})),"")', DATE)
    put(ps, r, 14, f'=IF(K{r}>0,{AS}-M{r},"")', "0")
    put(ps, r, 15, f'=IF(L{r}>0,COUNTIF($L$6:$L${pE},">"&L{r})+COUNTIF($L$5:$L{r - 1},L{r})+1,"")', "0")
pl = lambda c: f"'PO Lines'!${c}$6:${c}${pE}"

# ---- Accruals ----
TOP = 25
ac = sheet("Accruals", "Received, not yet billed", f'="Goods on the dock with no invoice yet, as of "&TEXT({AS},"mmmm d, yyyy")&". This is the amount to accrue at month end."', [10, 26, 11, 15, 14, 14, 14, 14, 4, 6, 9, 7, 24, 11, 11, 11, 12, 14, 13, 9])
header(ac, 5, ["Vendor", "Name", "PO lines", "To accrue", "0 to 30 days", "31 to 60 days", "61 to 90 days", "Over 90 days"])
for r in range(6, vE + 1):
    put(ac, r, 1, f"=Vendors!A{r}"); put(ac, r, 2, f"=Vendors!B{r}")
    put(ac, r, 3, f'=COUNTIFS({pl("D")},A{r},{pl("L")},">0")', '0;-0;"-"'); put(ac, r, 4, f'=SUMIFS({pl("L")},{pl("D")},A{r})', MONEY0)
    for c, (lo, hi) in enumerate(((0, 30), (31, 60), (61, 90), (91, 99999)), 5):
        put(ac, r, c, f'=SUMIFS({pl("L")},{pl("D")},A{r},{pl("N")},">={lo}",{pl("N")},"<={hi}")', MONEY0)
put(ac, vE + 1, 2, "Total", bold=True)
for c in range(3, 9): put(ac, vE + 1, c, f"=SUM({L(c)}6:{L(c)}{vE})", "0" if c == 3 else MONEY0, bold=True)
j = vE + 4
header(ac, j, ["Month-end entry", "", "", "Debit", "Credit"])
put(ac, j + 1, 1, "Inventory received, not invoiced"); put(ac, j + 1, 4, f"=D{vE + 1}", MONEY)
put(ac, j + 2, 1, "    Accrued purchases"); put(ac, j + 2, 5, f"=D{vE + 1}", MONEY)
put(ac, j + 3, 1, "Reverse on the first day of the next month. Each line clears by itself when its invoice is entered on Match.", color=GRAY)
for r in (j, j + 1, j + 2): ac.merge_cells(start_row=r, start_column=1, end_row=r, end_column=3)
ac.merge_cells(start_row=j + 3, start_column=1, end_row=j + 3, end_column=8)
header(ac, 5, ["#", "PO", "Line", "Vendor", "Received", "Billed", "Open qty", "PO price", "To accrue", "Last receipt", "Days"], 10)
for k in range(1, TOP + 1):
    r, m = 5 + k, f"MATCH({k},{pl('O')},0)"
    put(ac, r, 10, f'=IF({k}<=COUNTIF({pl("L")},">0"),{k},"")', "0")
    for c, (col, f) in enumerate((("B", None), ("C", None), (None, None), ("I", "#,##0"), ("J", '#,##0;-#,##0;"-"'), ("K", "#,##0"), ("G", MONEY), ("L", MONEY), ("M", DATE), ("N", "0")), 11):
        inner = f"INDEX({pl(col)},{m})" if col else f"INDEX(Vendors!$B$6:$B${vE},MATCH(INDEX({pl('D')},{m}),Vendors!$A$6:$A${vE},0))"
        put(ac, r, c, f'=IF($J{r}="","",{inner})', f)
put(ac, 6 + TOP, 10, f'=IF(COUNTIF({pl("L")},">0")>{TOP},"Showing the largest {TOP} of "&COUNTIF({pl("L")},">0")&" lines. The rest are on PO Lines.","")', color=GRAY)

# ---- Exceptions queue ----
SIZE = 120
ex = sheet("Exceptions", "Exceptions to work, biggest dollars first", f'="Showing "&MIN({SIZE},COUNTIF({rng("P")},"<>Matched"))&" of "&COUNTIF({rng("P")},"<>Matched")&" open exceptions. The list re-sorts itself when the data or settings change."', [6, 14, 24, 10, 7, 12, 13, 25, 13, 68, 12])
header(ex, 5, ["#", "Invoice", "Vendor", "PO", "Line", "Invoice date", "Amount", "Problem", "At risk", "What to do", "Days past due"])
at = lambda c, r: f'INDEX({rng(c)},MATCH($A{r},{rng("T")},0))'
DO = {"Price over PO": "Ask purchasing which price is right. Short-pay or get a corrected invoice.", "Billed more than received": "Check the dock count. Pay for what arrived, dispute the rest.", "Possible duplicate": "Compare with the earlier invoice. Do not pay twice.",
      "No matching PO": "Send back to the vendor or requester for a valid PO number.", "Not received": "Hold until receiving confirms the goods.", "Wrong vendor": "Check the vendor on the PO before paying anyone."}
for i, (k, v) in enumerate(DO.items(), 12):
    put(st, i, 1, k); put(st, i, 3, v)
header(st, 11, ["Problem", "", "What to do (shown in the queue)"])
for r in range(6, 6 + SIZE):
    put(ex, r, 1, f'=IF(ROW()-5<=COUNTIF({rng("P")},"<>Matched"),ROW()-5,"")')
    for c, (src, fmt) in enumerate([("A", None), (None, None), ("C", None), ("D", None), ("E", DATE), ("H", MONEY), ("P", None), ("Q", MONEY)], 2):
        if src: put(ex, r, c, f'=IF($A{r}="","",{at(src, r)})' if src != "C" else f'=IF($A{r}="","",IF({at("C", r)}="","none",{at("C", r)}))', fmt)
    put(ex, r, 3, f'=IF($A{r}="","",INDEX(Vendors!$B$6:$B${vE},MATCH({at("B", r)},Vendors!$A$6:$A${vE},0)))')
    put(ex, r, 10, f'=IF($A{r}="","",VLOOKUP(H{r},Settings!$A$12:$C$17,3,FALSE))')
    put(ex, r, 11, f'=IF($A{r}="","",{at("S", r)})', "#,##0;-#,##0;\"-\"")
ex.freeze_panes = "C6"
ex.conditional_formatting.add(f"A6:K{5 + SIZE}", FormulaRule(formula=['$A6<>""'], border=RULE))

# ---- Vendor review ----
vr = sheet("Vendor Review", "Vendor review", "The match looks at one invoice at a time. This tab looks at the pattern, which is where small steady overbilling shows up.", [10, 26, 11, 15, 12, 12, 15, 17, 16, 28])
header(vr, 5, ["Vendor", "Name", "Invoices", "Billed", "Exceptions", "Exception rate", "At risk", "Average price vs PO", "Passed over PO price", "Flag"])
for r in range(6, vE + 1):
    put(vr, r, 1, f"=Vendors!A{r}"); put(vr, r, 2, f"=Vendors!B{r}")
    put(vr, r, 3, f"=COUNTIFS({rng('B')},A{r})", "0"); put(vr, r, 4, f"=SUMIFS({rng('H')},{rng('B')},A{r})", MONEY0)
    put(vr, r, 5, f'=COUNTIFS({rng("B")},A{r},{rng("P")},"<>Matched")', '0;-0;"-"'); put(vr, r, 6, f"=IF(C{r}=0,0,E{r}/C{r})", PCT); put(vr, r, 7, f"=SUMIFS({rng('Q')},{rng('B')},A{r})", MONEY)
    put(vr, r, 8, f'=IFERROR(AVERAGEIFS({rng("M")},{rng("B")},A{r}),0)', PCT)
    put(vr, r, 9, f'=SUMPRODUCT(({rng("B")}=A{r})*({rng("P")}="Matched")*({rng("F")}*{rng("G")}-IF(ISNUMBER({rng("J")}),{rng("J")},0)*{rng("F")}))', MONEY)
    put(vr, r, 10, f'=IF(H{r}>{TOL},"Bills above PO price",IF(AND(H{r}>{TOL}/4,I{r}>0),"Small steady overbilling",""))')
put(vr, vE + 1, 2, "Total", bold=True)
for c, f in ((3, "0"), (4, MONEY0), (5, "0"), (7, MONEY), (9, MONEY)): put(vr, vE + 1, c, f"=SUM({L(c)}6:{L(c)}{vE})", f, bold=True)
vr.conditional_formatting.add(f"J6:J{vE}", FormulaRule(formula=['$J6<>""'], fill=FILL("FFF2CC"), font=Font(color="7F6000")))

# ---- AP aging ----
ag = sheet("AP Aging", "AP aging: matched and on hold", "Open invoices by days past due. Matched can be paid; on hold needs an answer first.", [26, 16, 14, 14, 14, 14, 16])
BUCK = [("Not yet due", 0, 0), ("1 to 30 days", 1, 30), ("31 to 60 days", 31, 60), ("61 to 90 days", 61, 90), ("Over 90 days", 91, 99999)]
header(ag, 5, ["", *[b[0] for b in BUCK], "Total"])
for r, (label, op) in enumerate((("Matched, ready to pay", "Matched"), ("On hold", "<>Matched")), 6):
    put(ag, r, 1, label)
    for c, (_, lo, hi) in enumerate(BUCK, 2):
        put(ag, r, c, f'=SUMIFS({rng("H")},{rng("P")},"{op}",{rng("S")},">={lo}",{rng("S")},"<={hi}")', MONEY0)
    put(ag, r, 7, f"=SUM(B{r}:F{r})", MONEY0, bold=True)
put(ag, 8, 1, "Total", bold=True)
for c in range(2, 8): put(ag, 8, c, f"=SUM({L(c)}6:{L(c)}7)", MONEY0, bold=True)
put(ag, 10, 1, "Matched and due soon"); put(ag, 10, 2, f'=SUMIFS({rng("H")},{rng("P")},"Matched",{rng("R")},">"&{AS},{rng("R")},"<="&({AS}+{SOON}))', MONEY0)

# ---- Checks ----
ck = sheet("Checks", "Control checks", "Each line should read OK. If one does not, stop before paying from this file.", [52, 18, 18, 12])
header(ck, 5, ["Check", "This side", "Other side", "Result"])
for r, (n, a, b, f) in enumerate([
    ("Every invoice row has a status", f'=COUNTA({rng("A")})', f"=SUM(Dashboard!B6:B{5 + len(STATUS)})", "0"),
    ("Dashboard amounts equal the invoice file", f"=SUM({rng('H')})", f"=SUM(Dashboard!C6:C{5 + len(STATUS)})", MONEY),
    ("AP aging equals the invoice file", f"=SUM({rng('H')})", "='AP Aging'!G8", MONEY),
    ("Vendor review equals the invoice file", f"=SUM({rng('H')})", f"='Vendor Review'!D{vE + 1}", MONEY),
    ("All receipts belong to a PO line", f"=SUM(Receipts!F6:F{rE})", f"=SUM('PO Lines'!H6:H{pE})", "#,##0"),
    ("PO keys are unique", f"=COUNTA('PO Lines'!A6:A{pE})", f"=SUMPRODUCT(1/COUNTIF('PO Lines'!A6:A{pE},'PO Lines'!A6:A{pE}))", "0"),
    ("Queue lists every exception once", f'=COUNTIF({rng("P")},"<>Matched")', f"=MAX({rng('T')})", "0"),
    ("Accrual by vendor equals accrual by PO line", f"=Accruals!D{vE + 1}", f"=SUM('PO Lines'!L6:L{pE})", MONEY),
    ("Accrual by age equals the accrual", f"=SUM(Accruals!E{vE + 1}:H{vE + 1})", f"=Accruals!D{vE + 1}", MONEY),
    ("Nothing is accrued beyond what was received", f"=SUMPRODUCT(('PO Lines'!K6:K{pE}>'PO Lines'!I6:I{pE})*1)", "=0", "0")], 6):
    put(ck, r, 1, n); put(ck, r, 2, a, f); put(ck, r, 3, b, f); put(ck, r, 4, f'=IF(ABS(B{r}-C{r})<0.005,"OK","CHECK")', bold=True)
ck.conditional_formatting.add("D6:D15", CellIsRule(operator="equal", formula=['"OK"'], fill=FILL("E2F0D9"), font=Font(color="375623", bold=True)))
ck.conditional_formatting.add("D6:D15", CellIsRule(operator="equal", formula=['"CHECK"'], fill=FILL("F8CBAD"), font=Font(color="9C1C13", bold=True)))

# ---- How to use ----
sop = sheet("How to Use", "How to use this workbook", "A weekly procedure for matching invoices before payment. The company, vendors and invoices are made up.", [6, 112])
for r, t in enumerate(["Paste new rows at the bottom of PO Lines, Receipts and Match (columns A to G), then copy the formula columns down. Keep invoices in date order, because a repeat is judged against the rows above it.",
    "Set the as-of date on Settings. Leave the price tolerance alone unless the controller changes the policy.", "Open Checks. Every line should read OK before you go on.",
    "Work Exceptions from the top. The first column of advice says who to ask. The list re-sorts itself, so keep notes in the invoice record, not beside the row.",
    "Fix problems at the source: a corrected invoice, a late receipt or a PO change. The row clears by itself. Never type over a formula to clear it.",
    "Once a month, read Vendor Review. A vendor can pass every single match and still bill a little high every time.", "At month end, set the as-of date to the last day of the month and book the entry on Accruals. It covers goods received with no invoice yet.", "Pay only from invoices with the status Matched."], 5):
    put(sop, r, 1, r - 4, bold=True, color=NAVY); put(sop, r, 2, t).alignment = Alignment(wrap_text=True, vertical="top"); sop.row_dimensions[r].height = 32

# ---- Dashboard body ----
header(dash, 5, ["Status", "Invoices", "Invoice amount", "At risk"])
for r, s in enumerate(STATUS, 6):
    put(dash, r, 1, s); put(dash, r, 2, f'=COUNTIF({rng("P")},A{r})', '0;-0;"-"'); put(dash, r, 3, f'=SUMIFS({rng("H")},{rng("P")},A{r})', MONEY0); put(dash, r, 4, f'=SUMIFS({rng("Q")},{rng("P")},A{r})', MONEY0)
e = 6 + len(STATUS)
put(dash, e, 1, "Total", bold=True)
for c, f in ((2, "0"), (3, MONEY0), (4, MONEY0)): put(dash, e, c, f"=SUM({L(c)}6:{L(c)}{e - 1})", f, bold=True)
header(dash, 5, ["What to know", "", "", "", ""], 6)
facts = [(f'=TEXT(B6/B{e},"0%")&" of invoices matched on the first pass. "&(B{e}-B6)&" need a person."'),
         f'=TEXT(D{e},"$#,##0")&" is in question: billed twice, over the PO price, or without a matching order or receipt."',
         f'=INDEX(\'Vendor Review\'!$B$6:$B${vE},MATCH(MAX(\'Vendor Review\'!$E$6:$E${vE}),\'Vendor Review\'!$E$6:$E${vE},0))&" has the most exceptions: "&MAX(\'Vendor Review\'!$E$6:$E${vE})&" of the "&(B{e}-B6)&"."',
         f'=INDEX(\'Vendor Review\'!$B$6:$B${vE},MATCH(MAX(\'Vendor Review\'!$I$6:$I${vE}),\'Vendor Review\'!$I$6:$I${vE},0))&" passed the price check but billed "&TEXT(MAX(\'Vendor Review\'!$I$6:$I${vE}),"$#,##0")&" over PO prices in total."',
         f'=TEXT(\'AP Aging\'!B10,"$#,##0")&" is matched and due in the next "&{SOON}&" days."',
         f'=TEXT(Accruals!D{vE + 1},"$#,##0")&" of goods have arrived with no invoice yet, on "&Accruals!C{vE + 1}&" PO lines. That is the month-end accrual."',
         f'=IF(COUNTIF(Checks!D6:D15,"OK")=10,"All 10 control checks pass.","A control check failed. See the Checks tab.")']
for r, t in enumerate(facts, 6):
    dash.merge_cells(start_row=r, start_column=6, end_row=r, end_column=10)
    c = dash.cell(r, 6, t); c.font = F(); c.alignment = Alignment(wrap_text=True, vertical="center"); dash.row_dimensions[r].height = 30
ch = BarChart(); ch.type, ch.style, ch.title, ch.legend = "bar", 10, "Dollars at risk by problem", None
ch.add_data(Reference(dash, min_col=4, min_row=7, max_row=e - 1)); ch.set_categories(Reference(dash, min_col=1, min_row=7, max_row=e - 1))
ch.series[0].graphicalProperties.solidFill = NAVY; ch.gapWidth, ch.height, ch.width = 60, 8, 13.2
ch.x_axis.scaling.orientation, ch.roundedCorners, ch.title.overlay, ch.x_axis.delete, ch.y_axis.delete, ch.y_axis.majorGridlines, ch.y_axis.number_format = "maxMin", False, False, False, False, None, "$#,##0"
dash.add_chart(ch, f"A{e + 2}")
header(dash, e + 2, ["If the tolerance were", "Price flags", "Overbilling let through"], 6)
base = f"({rng('O')}<>\"Yes\")*ISNUMBER({rng('J')})*({rng('K')}>0)*({rng('L')}+{rng('F')}<={rng('K')})"
over = f"({rng('G')}-IF(ISNUMBER({rng('J')}),{rng('J')},0))*{rng('F')}"
for k, t in enumerate((0, .01, .02, .03, .05, .1), e + 3):
    put(dash, k, 6, t, "0%", color="0000FF")
    lim = f"({rng('G')}>IF(ISNUMBER({rng('J')}),{rng('J')},0)*(1+F{k})+0.000001)"
    put(dash, k, 7, f"=SUMPRODUCT({base}*{lim})", "0"); put(dash, k, 8, f"=SUMPRODUCT({base}*(1-{lim})*{over})", MONEY0)
for ws in wb:
    ws.sheet_properties.tabColor = {"Dashboard": NAVY, "Exceptions": "C00000", "Settings": "FFC000"}.get(ws.title, "A6A6A6")
wb._sheets = [wb[n] for n in ("Dashboard", "Exceptions", "Vendor Review", "AP Aging", "Accruals", "Match", "PO Lines", "Receipts", "Vendors", "Settings", "Checks", "How to Use")]
(ROOT / "excel").mkdir(exist_ok=True)
wb.save(ROOT / "excel/Three_Way_Match.xlsx")
