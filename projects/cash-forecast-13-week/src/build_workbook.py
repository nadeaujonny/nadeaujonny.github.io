"""Build excel/Cash_Forecast_13_Week.xlsx. Every result in it is a live formula; Python only writes the inputs and the layout.
Run: python3 src/build_workbook.py"""
import csv
import datetime as dt
import pathlib

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference, Series
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAVY, GRAY, BLUE = "1F3864", "595959", "0000FF"
MONEY, PCT, DATE, INT = '$#,##0;($#,##0);"-"', '0%;-0%;"-"', "mmm d", '#,##0;-#,##0;"-"'
W0, WEEKS = 3, 13                        # weeks sit in columns C to O, the total in P
WK = [L(W0 + w) for w in range(WEEKS)]
SCEN = [("Base", 0, 0, 0), ("Customers pay 10 days slower", 10, 0, 0), ("New sales down 20%", 0, -.2, 0), ("Slower customers, bills stretched 7 days", 10, 0, 7)]
SALES = [205000, 212000, 220000, 228000, 236000, 240000, 244000, 248000, 250000, 252000, 255000, 258000, 260000]
COLLECT = [0, 0, 0, 0, .08, .10, .13, .25, .18, .18, .04, .02, 0]      # matches how late the sample customers pay
PAY = [0, 0, 0, .15, .55, .30, 0, 0, 0, 0, 0, 0, 0]
RECUR = [("Payroll", 78000, "Every 2 weeks", 1, None), ("Rent", 27500, "Monthly", None, 1), ("Payroll taxes and benefits", 21400, "Monthly", None, 15), ("Loan payment", 14200, "Monthly", None, 20),
         ("Insurance", 9300, "Monthly", None, 5), ("Utilities and other", 6800, "Weekly", 1, None), ("Sales tax", 38500, "Monthly", None, 20), ("Equipment deposit", 95000, "Once", 6, None)]
INPUT = dict(start=dt.date(2027, 1, 4), cash=180000, minimum=150000, limit=350000, drawn=60000, rate=.085, overdue=10, cogs=.62, wait_share=.5)
# where things are, so the check script reads the same cells
I = dict(start="B4", cash="B5", minimum="B6", limit="B7", drawn="B8", rate="B9", overdue="B10", cogs="B11", wait_share="B12", scenario="B13", number="B14", scen=18, sales=25, lag=28, collect=29, pay=30, recur=34)
AR0, AP0, NREC = 6, 6, len(RECUR)
W_REC, W_SCEN0, W_SCEN_H = 5, 5 + NREC + 3, 36       # Workings: scheduled payments, then one block per scenario
S0, S_H = 4, 20                                     # Scenarios: first block and block height
LINES = ["Cash at the start of the week", "Collected on open invoices", "Collected on new sales", "Total collected", "Paid on open bills", "Paid for new purchases", "Payroll, rent and other scheduled payments", "Interest on the credit line",
         "Total paid", "Net cash for the week", "Cash before using the credit line", "Borrowed on the credit line", "Repaid on the credit line", "Cash at the end of the week", "Credit line balance", "Room left on the credit line", "Short of the minimum"]
ROW = {name: k + 2 for k, name in enumerate(LINES)}  # offset inside a scenario block

F = lambda **k: Font(name="Arial", size=k.pop("size", 10), **k)
FILL = lambda c: PatternFill("solid", fgColor=c)
RULE, TOP = Border(bottom=Side(style="thin", color="D9D9D9")), Border(top=Side(style="thin", color="7F7F7F"))
read = lambda name: list(csv.reader(open(ROOT / f"data/{name}.csv")))[1:]
day = dt.date.fromisoformat


def build():
    wb = Workbook()

    def sheet(name, title, note, widths, first=False):
        ws = wb.active if first else wb.create_sheet()
        ws.title, ws.sheet_view.showGridLines = name, False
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

    def put(ws, ref, value, fmt=None, inp=False, bold=False, color=None):
        c = ws[ref]
        c.value, c.font = value, F(bold=bold, color=BLUE if inp else color)
        if fmt:
            c.number_format = fmt
        if inp:
            c.fill = FILL("FFF2CC")
        return c

    def weeks_header(ws, row, label="", total=True):
        header(ws, row, [label, ""] + [f"Week {w + 1}" for w in range(WEEKS)] + (["13 weeks"] if total else []))

    # ---------- Read me ----------
    ws = sheet("Read me", "13-week cash forecast", "Made-up company and numbers. Built by Jonathan Nadeau with Claude.", [110], first=True)
    for r, (t, b) in enumerate([("What this answers", True), ("Week by week for the next 13 weeks: how much cash comes in, how much goes out, when the bank balance gets tight, and how much of the credit line that takes.", False), ("", False),
                                ("How to use it", True), ("1. Inputs: yellow cells with blue text are the only cells to type in. Start there.", False), ("2. Open invoices and Open bills: paste your own lists over the sample rows. Yellow columns only.", False),
                                ("3. Forecast: the answer for the scenario picked on Inputs.", False), ("4. Compare: all four scenarios side by side.", False), ("5. Actuals: type what really happened as each week closes to see how far off the forecast was.", False),
                                ("6. Checks: every row should say OK. If one does not, the forecast is not adding up.", False), ("", False), ("Colors", True), ("Blue text on yellow: a number you type. Black: a formula. Green: a number carried from another sheet.", False), ("", False),
                                ("How each number is worked out", True), ("Open invoices: each is expected on its due date plus the number of days that customer usually pays late. Invoices already past that are expected within the days set on Inputs. Disputed invoices are left out.", False),
                                ("New sales: collected over the following weeks in the shares set on Inputs. A scenario can push that later.", False), ("Open bills: paid in the week they fall due. Overdue bills are paid in week 1. A scenario can stretch the ones marked as able to wait. Bills on hold are left out.", False),
                                ("New purchases: cost of goods on each week's sales, paid in the shares set on Inputs.", False), ("Credit line: borrows only what is needed to stay at the minimum, up to the limit, and repays as soon as there is cash above the minimum. Interest is charged on the balance at the start of each week.", False),
                                ("", False), ("Limits", True), ("Weekly buckets, so timing inside a week is not shown. Customers are assumed to pay as late as they usually do, no later. There is no tax, no currency and no inventory build in the model.", False)], 4):
        ws.cell(r, 1, t).font = F(bold=b, color=NAVY if b else None, size=11 if b else 10)
        ws.cell(r, 1).alignment = Alignment(wrap_text=True, vertical="top")

    # ---------- Inputs ----------
    ws = sheet("Inputs", "Inputs", "Type only in the yellow cells.", [44, 16, 16] + [11] * 13)
    for ref, label, key, fmt, note in [("4", "Week 1 starts on (a Monday)", "start", "mmm d, yyyy", ""), ("5", "Cash in the bank at the start", "cash", MONEY, ""), ("6", "Least cash to keep on hand", "minimum", MONEY, ""), ("7", "Credit line limit", "limit", MONEY, ""),
                                       ("8", "Credit line balance at the start", "drawn", MONEY, ""), ("9", "Credit line interest rate, a year", "rate", "0.0%", ""), ("10", "Overdue invoices: assume paid within this many days", "overdue", "0", ""),
                                       ("11", "Cost of goods as a share of sales", "cogs", "0%", ""), ("12", "Share of new purchases that can wait in a stretch", "wait_share", "0%", "")]:
        put(ws, "A" + ref, label); put(ws, "B" + ref, INPUT[key], fmt, inp=True)
    put(ws, "A13", "Scenario to show on Forecast", bold=True); put(ws, I["scenario"], SCEN[0][0], inp=True, bold=True)
    put(ws, "A14", "Scenario number", color=GRAY); put(ws, I["number"], f"=MATCH({I['scenario']},A{I['scen']}:A{I['scen'] + 3},0)", "0", color=GRAY)
    dv = DataValidation(type="list", formula1=f"=$A${I['scen']}:$A${I['scen'] + 3}", allow_blank=False); ws.add_data_validation(dv); dv.add(I["scenario"])
    ws.merge_cells("B13:E13")
    header(ws, I["scen"] - 1, ["Scenario", "Extra days customers take", "Change in new sales", "Days to stretch bills that can wait"])
    for k, (name, d, chg, st) in enumerate(SCEN):
        r = I["scen"] + k
        put(ws, f"A{r}", name, inp=True); put(ws, f"B{r}", d, "0", inp=True); put(ws, f"C{r}", chg, '0%;-0%;0%', inp=True); put(ws, f"D{r}", st, "0", inp=True)
    ws.column_dimensions["D"].width = 16
    weeks_header(ws, I["sales"] - 1, "New sales", total=False)
    put(ws, f"A{I['sales']}", "New sales invoiced in the week, base case")
    for w in range(WEEKS):
        put(ws, f"{WK[w]}{I['sales']}", SALES[w], MONEY, inp=True)
    header(ws, I["lag"] - 1, ["Timing", ""] + [""] * 13)
    put(ws, f"A{I['lag']}", "Weeks after the sale or purchase", color=GRAY)
    put(ws, f"A{I['collect']}", "Share of a week's sales collected"); put(ws, f"A{I['pay']}", "Share of a week's purchases paid")
    for w in range(WEEKS):
        put(ws, f"{WK[w]}{I['lag']}", w, "0", color=GRAY); put(ws, f"{WK[w]}{I['collect']}", COLLECT[w], PCT, inp=True); put(ws, f"{WK[w]}{I['pay']}", PAY[w], PCT, inp=True)
    put(ws, f"B{I['collect']}", f"=SUM(C{I['collect']}:O{I['collect']})", "0%"); put(ws, f"B{I['pay']}", f"=SUM(C{I['pay']}:O{I['pay']})", "0%")
    put(ws, f"A{I['pay'] + 1}", "Column B is the total. Sales collected can be under 100%: the rest is never collected. Purchases paid should be 100%.", color=GRAY)
    header(ws, I["recur"] - 1, ["Scheduled payment", "Amount", "How often", "First week", "Day of the month"])
    how = DataValidation(type="list", formula1='"Weekly,Every 2 weeks,Monthly,Once"', allow_blank=True); ws.add_data_validation(how)
    for k, (name, amt, often, first, dom) in enumerate(RECUR):
        r = I["recur"] + k
        put(ws, f"A{r}", name, inp=True); put(ws, f"B{r}", amt, MONEY, inp=True); put(ws, f"C{r}", often, inp=True); put(ws, f"D{r}", first, "0", inp=True); put(ws, f"E{r}", dom, "0", inp=True); how.add(f"C{r}")
    put(ws, f"A{I['recur'] + NREC}", "Weekly, every 2 weeks and once use First week. Monthly uses Day of the month (1 to 28).", color=GRAY)
    ws.freeze_panes = "B4"

    # ---------- Open invoices ----------
    ar, cust = read("open_invoices"), read("customers")
    ARE = AR0 + len(ar) - 1
    ws = sheet("Open invoices", "Open invoices", "What customers owe today, and the week each invoice is expected to be paid. Week 14 means after the forecast ends. Week 0 means left out.", [26, 11, 12, 12, 13, 9, 11, 13, 9, 9, 9, 9, 3, 26, 12])
    header(ws, AR0 - 1, ["Customer", "Invoice", "Invoice date", "Due date", "Amount", "Disputed (Y)", "Usual days late", "Expected, base", "Week: scenario 1", "Week: scenario 2", "Week: scenario 3", "Week: scenario 4", "", "Customer", "Usual days late"])
    for k, (c, n, sent, due, amt, disp) in enumerate(ar):
        r = AR0 + k
        put(ws, f"A{r}", c, inp=True); put(ws, f"B{r}", n, inp=True); put(ws, f"C{r}", day(sent), "mmm d, yyyy", inp=True); put(ws, f"D{r}", day(due), "mmm d, yyyy", inp=True); put(ws, f"E{r}", float(amt), '#,##0.00', inp=True); put(ws, f"F{r}", disp or None, inp=True)
        put(ws, f"G{r}", f"=IFERROR(INDEX($O${AR0}:$O${AR0 + 29},MATCH(A{r},$N${AR0}:$N${AR0 + 29},0)),0)", "0")
        put(ws, f"H{r}", f"=IF(D{r}+G{r}<Inputs!$B$4,Inputs!$B$4+Inputs!$B$10,D{r}+G{r})", "mmm d, yyyy")
        for s in range(4):
            put(ws, f"{L(9 + s)}{r}", f'=IF($F{r}="Y",0,MIN(14,INT(($H{r}+Inputs!$B${I["scen"] + s}-Inputs!$B$4)/7)+1))', "0")
    for k, (c, late) in enumerate(cust):
        put(ws, f"N{AR0 + k}", c, inp=True); put(ws, f"O{AR0 + k}", int(late), "0", inp=True)
    ws.freeze_panes = f"A{AR0}"

    # ---------- Open bills ----------
    ap = read("open_bills")
    APE = AP0 + len(ap) - 1
    ws = sheet("Open bills", "Open bills", "What the company owes today, and the week each bill is paid. Week 14 means after the forecast ends. Week 0 means on hold.", [24, 13, 12, 13, 10, 10, 13, 9, 9, 9, 9])
    header(ws, AP0 - 1, ["Vendor", "Bill", "Due date", "Amount", "Can wait (Y)", "On hold (Y)", "Pay date, base", "Week: scenario 1", "Week: scenario 2", "Week: scenario 3", "Week: scenario 4"])
    for k, (v, n, due, amt, wait, hold) in enumerate(ap):
        r = AP0 + k
        put(ws, f"A{r}", v, inp=True); put(ws, f"B{r}", n, inp=True); put(ws, f"C{r}", day(due), "mmm d, yyyy", inp=True); put(ws, f"D{r}", float(amt), '#,##0.00', inp=True); put(ws, f"E{r}", wait or None, inp=True); put(ws, f"F{r}", hold or None, inp=True)
        put(ws, f"G{r}", f"=MAX(C{r},Inputs!$B$4)", "mmm d, yyyy")
        for s in range(4):
            put(ws, f"{L(8 + s)}{r}", f'=IF($F{r}="Y",0,MIN(14,INT(($G{r}+IF($E{r}="Y",Inputs!$D${I["scen"] + s},0)-Inputs!$B$4)/7)+1))', "0")
    ws.freeze_panes = f"A{AP0}"

    # ---------- Workings ----------
    ws = sheet("Workings", "Workings", "The steps behind the forecast. Nothing to type here.", [44, 12] + [12] * 14)
    weeks_header(ws, W_REC - 1, "Scheduled payments")
    for k in range(NREC):
        r, i = W_REC + k, I["recur"] + k
        put(ws, f"A{r}", f"=Inputs!A{i}", color="008000")
        for w in range(WEEKS):
            n, a, f1, d = w + 1, f"Inputs!$B${i}", f"Inputs!$D${i}", f"Inputs!$E${i}"
            mon = f"Inputs!$B$4+{7 * w}"
            hit = lambda base: f"AND(DATE(YEAR({base}),MONTH({base}),{d})>={mon},DATE(YEAR({base}),MONTH({base}),{d})<={mon}+6)"
            put(ws, f"{WK[w]}{r}", f'=IF(Inputs!$C${i}="Weekly",IF({n}>={f1},{a},0),IF(Inputs!$C${i}="Every 2 weeks",IF(AND({n}>={f1},MOD({n}-{f1},2)=0),{a},0),IF(Inputs!$C${i}="Once",IF({n}={f1},{a},0),IF(Inputs!$C${i}="Monthly",IF(OR({hit(mon)},{hit(mon + "+6")}),{a},0),0))))', MONEY)
        put(ws, f"P{r}", f"=SUM(C{r}:O{r})", MONEY)
    rt = W_REC + NREC
    put(ws, f"A{rt}", "Total scheduled payments", bold=True)
    for col in WK + ["P"]:
        put(ws, f"{col}{rt}", f"=SUM({col}{W_REC}:{col}{rt - 1})", MONEY, bold=True); ws[f"{col}{rt}"].border = TOP
    for s in range(4):
        b, sr = W_SCEN0 + s * W_SCEN_H, I["scen"] + s
        weeks_header(ws, b, f"=\"Scenario {s + 1}: \"&Inputs!A{sr}")
        put(ws, f"A{b + 1}", "New sales"); put(ws, f"A{b + 2}", "New purchases (cost of goods on those sales)")
        put(ws, f"A{b + 3}", "Share of sales collected, by weeks after"); put(ws, f"A{b + 4}", "Share of purchases paid, by weeks after")
        for w in range(WEEKS):
            c = WK[w]
            put(ws, f"{c}{b + 1}", f"=Inputs!{c}${I['sales']}*(1+Inputs!$C${sr})", MONEY); put(ws, f"{c}{b + 2}", f"={c}{b + 1}*Inputs!$B$11", MONEY)
            for line, src, days, share in ((b + 3, I["collect"], f"Inputs!$B${sr}", "1"), (b + 4, I["pay"], f"Inputs!$D${sr}", "Inputs!$B$12")):
                n, f = f"INT({days}/7)", f"({days}/7-INT({days}/7))"
                at = lambda k: f"IF({w}-{n}-{k}>=0,INDEX(Inputs!$C${src}:$O${src},{w}-{n}-{k}+1),0)"
                moved = f"((1-{f})*{at(0)}+{f}*{at(1)})"
                put(ws, f"{c}{line}", f"={moved}" if share == "1" else f"=(1-{share})*Inputs!{c}${src}+{share}*{moved}", "0.0%")
        for line in (1, 2):
            put(ws, f"P{b + line}", f"=SUM(C{b + line}:O{b + line})", MONEY)
        for t, (title, amount, curve) in enumerate((("Cash collected, by the week of the sale", b + 1, b + 3), ("Cash paid, by the week of the purchase", b + 2, b + 4))):
            t0 = b + 6 + t * 15
            put(ws, f"A{t0 - 1}", title, bold=True, color=NAVY)
            for sw in range(WEEKS):
                r = t0 + sw
                put(ws, f"A{r}", f"From week {sw + 1}", color=GRAY)
                for w in range(WEEKS):
                    put(ws, f"{WK[w]}{r}", f"=${WK[sw]}${amount}*{WK[w - sw]}${curve}" if w >= sw else 0, MONEY)
                put(ws, f"P{r}", f"=SUM(C{r}:O{r})", MONEY)
            put(ws, f"A{t0 + 13}", "Total", bold=True)
            for col in WK + ["P"]:
                put(ws, f"{col}{t0 + 13}", f"=SUM({col}{t0}:{col}{t0 + 12})", MONEY, bold=True); ws[f"{col}{t0 + 13}"].border = TOP
    ws.freeze_panes = "C4"

    # ---------- Scenarios ----------
    ws = sheet("Scenarios", "All four scenarios", "The same forecast worked four ways. The Forecast sheet shows the one picked on Inputs.", [44, 3] + [13] * 14)
    for s in range(4):
        b, wb_, sr = S0 + s * S_H, W_SCEN0 + s * W_SCEN_H, I["scen"] + s
        weeks_header(ws, b, f"=\"Scenario {s + 1}: \"&Inputs!A{sr}")
        put(ws, f"A{b + 1}", "Week starting", color=GRAY)
        R = {k: b + v for k, v in ROW.items()}
        for name, r in R.items():
            put(ws, f"A{r}", name, bold=name in ("Total collected", "Total paid", "Net cash for the week", "Cash at the end of the week"))
        for w in range(WEEKS):
            c, p = WK[w], WK[w - 1] if w else None
            g = lambda name: f"{c}{R[name]}"
            put(ws, f"{c}{b + 1}", f"=Inputs!$B$4+{7 * w}", DATE, color=GRAY)
            f = {"Cash at the start of the week": "=Inputs!$B$5" if not w else f"={p}{R['Cash at the end of the week']}",
                 "Collected on open invoices": f"=SUMIFS('Open invoices'!$E${AR0}:$E${ARE},'Open invoices'!${L(9 + s)}${AR0}:${L(9 + s)}${ARE},{w + 1})",
                 "Collected on new sales": f"=Workings!{c}{wb_ + 6 + 13}", "Total collected": f"={g('Collected on open invoices')}+{g('Collected on new sales')}",
                 "Paid on open bills": f"=SUMIFS('Open bills'!$D${AP0}:$D${APE},'Open bills'!${L(8 + s)}${AP0}:${L(8 + s)}${APE},{w + 1})",
                 "Paid for new purchases": f"=Workings!{c}{wb_ + 21 + 13}", "Payroll, rent and other scheduled payments": f"=Workings!{c}{rt}",
                 "Interest on the credit line": ("=Inputs!$B$8" if not w else f"={p}{R['Credit line balance']}") + "*Inputs!$B$9*7/365",
                 "Total paid": f"=SUM({c}{R['Paid on open bills']}:{c}{R['Interest on the credit line']})", "Net cash for the week": f"={g('Total collected')}-{g('Total paid')}",
                 "Cash before using the credit line": f"={g('Cash at the start of the week')}+{g('Net cash for the week')}",
                 "Borrowed on the credit line": f"=MAX(0,MIN(Inputs!$B$6-{g('Cash before using the credit line')},Inputs!$B$7-" + ("Inputs!$B$8" if not w else f"{p}{R['Credit line balance']}") + "))",
                 "Repaid on the credit line": "=MAX(0,MIN(" + ("Inputs!$B$8" if not w else f"{p}{R['Credit line balance']}") + f",{g('Cash before using the credit line')}-Inputs!$B$6))",
                 "Cash at the end of the week": f"={g('Cash before using the credit line')}+{g('Borrowed on the credit line')}-{g('Repaid on the credit line')}",
                 "Credit line balance": ("=Inputs!$B$8" if not w else f"={p}{R['Credit line balance']}") + f"+{g('Borrowed on the credit line')}-{g('Repaid on the credit line')}",
                 "Room left on the credit line": f"=Inputs!$B$7-{g('Credit line balance')}", "Short of the minimum": f"=MAX(0,Inputs!$B$6-{g('Cash at the end of the week')})"}
            for name, formula in f.items():
                put(ws, f"{c}{R[name]}", formula, MONEY, bold=name in ("Total collected", "Total paid", "Net cash for the week", "Cash at the end of the week"), color="008000" if formula.startswith(("=Workings", "=Inputs!$B$5")) else None)
        for name in ("Collected on open invoices", "Collected on new sales", "Total collected", "Paid on open bills", "Paid for new purchases", "Payroll, rent and other scheduled payments", "Interest on the credit line", "Total paid", "Net cash for the week", "Borrowed on the credit line", "Repaid on the credit line"):
            put(ws, f"P{R[name]}", f"=SUM(C{R[name]}:O{R[name]})", MONEY, bold=True)
        for name in ("Total collected", "Total paid", "Cash at the end of the week"):
            for col in WK + ["P"]:
                ws[f"{col}{R[name]}"].border = TOP
    ws.freeze_panes = "C4"

    # ---------- Forecast ----------
    ws = sheet("Forecast", "13-week cash forecast", "", [44, 3] + [12.5] * 14)
    wb.move_sheet("Forecast", -(len(wb.sheetnames) - 2))
    ws["A2"] = '="Scenario: "&Inputs!B13&".  Week 1 starts "&TEXT(Inputs!B4,"mmmm d, yyyy")&"."'
    pick = lambda col, off: "=CHOOSE(Inputs!$B$14," + ",".join(f"Scenarios!{col}{S0 + s * S_H + off}" for s in range(4)) + ")"
    for k, (label, ref) in enumerate([("Lowest cash at a week's end", None), ("In week", None), ("Most borrowed on the credit line", None), ("Weeks short of the minimum", None), ("Largest shortfall", None), ("Cash at the end of week 13", None)]):
        put(ws, f"A{4 + k}", label)
    FR = {name: 13 + k for k, name in enumerate(LINES[:6])}                       # rows on the Forecast sheet
    FR.update({f"rec{k}": 19 + k for k in range(NREC)})
    FR.update({name: 19 + NREC + k for k, name in enumerate(LINES[7:])})
    end, bal, short = FR["Cash at the end of the week"], FR["Credit line balance"], FR["Short of the minimum"]
    put(ws, "C4", f"=MIN(C{end}:O{end})", MONEY, bold=True); put(ws, "C5", f"=MATCH(C4,C{end}:O{end},0)", "0", bold=True); put(ws, "C6", f"=MAX(C{bal}:O{bal})", MONEY, bold=True)
    put(ws, "C7", f'=COUNTIF(C{short}:O{short},">0.005")', "0", bold=True); put(ws, "C8", f"=MAX(C{short}:O{short})", MONEY, bold=True); put(ws, "C9", f"=O{end}", MONEY, bold=True)
    put(ws, "E4", f'=IF(C7>0,"The credit line runs out. Cash falls below the minimum in "&C7&IF(C7=1," week."," weeks."),IF(C6>0,"The credit line covers it. The most borrowed is "&TEXT(C6,"$#,##0")&".","Cash stays above the minimum without the credit line."))', bold=True, color=NAVY)
    weeks_header(ws, 11, "")
    put(ws, "A12", "Week starting", color=GRAY)
    for w in range(WEEKS):
        put(ws, f"{WK[w]}12", pick(WK[w], 1), DATE, color=GRAY)
    strong = ("Total collected", "Total paid", "Net cash for the week", "Cash at the end of the week")
    for name in LINES:
        if name == "Payroll, rent and other scheduled payments":
            for k in range(NREC):
                r = FR[f"rec{k}"]
                put(ws, f"A{r}", f"=Workings!A{W_REC + k}")
                for col in WK + ["P"]:
                    put(ws, f"{col}{r}", f"=Workings!{col}{W_REC + k}", MONEY, color="008000")
            continue
        r = FR[name]
        put(ws, f"A{r}", name, bold=name in strong)
        for col in WK + (["P"] if name not in ("Cash at the start of the week", "Cash before using the credit line", "Cash at the end of the week", "Credit line balance", "Room left on the credit line", "Short of the minimum") else []):
            put(ws, f"{col}{r}", pick(col, ROW[name]), MONEY, bold=name in strong, color="008000")
            if name in ("Total collected", "Total paid", "Cash at the end of the week"):
                ws[f"{col}{r}"].border = TOP
    mn = short + 1
    put(ws, f"A{mn}", "Least cash to keep on hand", color=GRAY)
    for col in WK:
        put(ws, f"{col}{mn}", "=Inputs!$B$6", MONEY, color=GRAY)
    red = F(color="C00000", bold=True)
    ws.conditional_formatting.add(f"C{end}:O{end}", CellIsRule(operator="lessThan", formula=["Inputs!$B$6-0.005"], font=red, fill=FILL("FCE4D6")))
    ws.conditional_formatting.add(f"C{short}:O{short}", CellIsRule(operator="greaterThan", formula=["0.005"], font=red, fill=FILL("FCE4D6")))
    ch = LineChart()
    ch.title, ch.height, ch.width, ch.roundedCorners = "Cash at the end of each week", 8.5, 30, False
    for r, title in ((end, "Cash at the end of the week"), (mn, "Least cash to keep on hand"), (bal, "Credit line balance")):
        one = Series(Reference(ws, min_col=3, max_col=15, min_row=r), title=title)
        one.smooth = False
        ch.series.append(one)
    ch.set_categories(Reference(ws, min_col=3, max_col=15, min_row=11))
    ch.series[0].graphicalProperties.line.solidFill, ch.series[0].graphicalProperties.line.width = "1F3864", 28000
    ch.series[1].graphicalProperties.line.solidFill, ch.series[1].graphicalProperties.line.dashStyle = "C00000", "dash"
    ch.series[2].graphicalProperties.line.solidFill = "BF8F00"
    ch.y_axis.number_format, ch.y_axis.delete, ch.x_axis.delete, ch.legend.position, ch.legend.overlay = '$#,##0', False, False, "b", False
    ch.title.overlay = False
    ws.add_chart(ch, f"A{mn + 2}")
    ws.freeze_panes = "C13"

    # ---------- Compare ----------
    ws = sheet("Compare", "The four scenarios side by side", "Each row reads from the Scenarios sheet.", [44, 18, 10, 18, 12, 16, 18, 16])
    wb.move_sheet("Compare", -(len(wb.sheetnames) - 3))
    header(ws, 4, ["Scenario", "Lowest cash at a week's end", "In week", "Most borrowed on the credit line", "Weeks short of the minimum", "Largest shortfall", "Cash at the end of week 13", "Interest paid"])
    ws.row_dimensions[4].height = 44
    for s in range(4):
        r, b = 5 + s, S0 + s * S_H
        rng = lambda name: f"Scenarios!$C${b + ROW[name]}:$O${b + ROW[name]}"
        put(ws, f"A{r}", f"=Inputs!A{I['scen'] + s}", bold=True); put(ws, f"B{r}", f"=MIN({rng('Cash at the end of the week')})", MONEY); put(ws, f"C{r}", f"=MATCH(B{r},{rng('Cash at the end of the week')},0)", "0")
        put(ws, f"D{r}", f"=MAX({rng('Credit line balance')})", MONEY); put(ws, f"E{r}", f'=COUNTIF({rng("Short of the minimum")},">0.005")', "0"); put(ws, f"F{r}", f"=MAX({rng('Short of the minimum')})", MONEY)
        put(ws, f"G{r}", f"=Scenarios!$O${b + ROW['Cash at the end of the week']}", MONEY); put(ws, f"H{r}", f"=Scenarios!$P${b + ROW['Interest on the credit line']}", MONEY)
        for col in "ABCDEFGH":
            ws[f"{col}{r}"].border = RULE
    ws.conditional_formatting.add("E5:F8", CellIsRule(operator="greaterThan", formula=["0.005"], font=red, fill=FILL("FCE4D6")))
    bar = BarChart()
    bar.type, bar.title, bar.height, bar.width, bar.roundedCorners = "bar", "Most borrowed on the credit line, by scenario", 7.5, 22, False
    bar.add_data(Reference(ws, min_col=4, min_row=4, max_row=8), titles_from_data=True); bar.set_categories(Reference(ws, min_col=1, min_row=5, max_row=8))
    bar.legend, bar.y_axis.number_format, bar.y_axis.delete, bar.x_axis.delete = None, '$#,##0', False, False
    bar.title.overlay = False
    ws.add_chart(bar, "A11")

    # ---------- Actuals ----------
    ws = sheet("Actuals", "Forecast against what happened", "Type the real totals as each week closes. The sample has two weeks filled in.", [44, 3] + [12.5] * 14)
    weeks_header(ws, 4, "")
    base = S0
    rows = [("Collected: forecast, base case", f"Scenarios!{{c}}{base + ROW['Total collected']}"), ("Collected: actual", None), ("Difference", None), ("Paid: forecast, base case", f"Scenarios!{{c}}{base + ROW['Total paid']}"), ("Paid: actual", None), ("Difference", None), ("Net cash: better or worse than forecast", None)]
    sample = {6: [214900, 287300], 9: [361900, 163400]}
    for k, (label, src) in enumerate(rows):
        r = 5 + k
        put(ws, f"A{r}", label, bold=k == 6)
        for w in range(WEEKS):
            c = WK[w]
            if src:
                put(ws, f"{c}{r}", "=" + src.format(c=c), MONEY, color="008000")
            elif r in sample:
                put(ws, f"{c}{r}", sample[r][w] if w < 2 else None, MONEY, inp=True)
            elif k in (2, 5):
                put(ws, f"{c}{r}", f'=IF({c}{r - 1}="","",{c}{r - 1}-{c}{r - 2})', '$#,##0;($#,##0);0')
            else:
                put(ws, f"{c}{r}", f'=IF(OR({c}6="",{c}9=""),"",{c}7-{c}10)', '$#,##0;($#,##0);0', bold=True)
        if k in (2, 5, 6):
            put(ws, f"P{r}", f"=SUM(C{r}:O{r})", '$#,##0;($#,##0);0', bold=True)
    put(ws, "A13", "Weeks closed"); put(ws, "C13", "=COUNT(C6:O6)", "0")
    put(ws, "A14", "Collections came in at this share of forecast"); put(ws, "C14", '=IF(C13=0,"",SUM(C6:O6)/SUMPRODUCT(C5:O5,--(C6:O6<>"")))', "0.0%")
    put(ws, "A15", "Payments came in at this share of forecast"); put(ws, "C15", '=IF(C13=0,"",SUM(C9:O9)/SUMPRODUCT(C8:O8,--(C9:O9<>"")))', "0.0%")

    # ---------- Checks ----------
    ws = sheet("Checks", "Checks", "Every row should say OK.", [70, 18, 18, 10])
    header(ws, 4, ["Check", "One side", "Other side", "Result"])
    checks = []
    for s in range(4):
        b, wb_ = S0 + s * S_H, W_SCEN0 + s * W_SCEN_H
        col_ar, col_ap = f"'Open invoices'!${L(9 + s)}${AR0}:${L(9 + s)}${ARE}", f"'Open bills'!${L(8 + s)}${AP0}:${L(8 + s)}${APE}"
        amt_ar, amt_ap = f"'Open invoices'!$E${AR0}:$E${ARE}", f"'Open bills'!$D${AP0}:$D${APE}"
        checks += [(f"Scenario {s + 1}: open invoices = collected in 13 weeks + later + disputed", f"=SUM({amt_ar})", f"=Scenarios!P{b + ROW['Collected on open invoices']}+SUMIFS({amt_ar},{col_ar},14)+SUMIFS({amt_ar},{col_ar},0)"),
                   (f"Scenario {s + 1}: open bills = paid in 13 weeks + later + on hold", f"=SUM({amt_ap})", f"=Scenarios!P{b + ROW['Paid on open bills']}+SUMIFS({amt_ap},{col_ap},14)+SUMIFS({amt_ap},{col_ap},0)"),
                   (f"Scenario {s + 1}: cash at the end = start + collected - paid + borrowed - repaid", f"=Scenarios!O{b + ROW['Cash at the end of the week']}",
                    f"=Inputs!B5+Scenarios!P{b + ROW['Total collected']}-Scenarios!P{b + ROW['Total paid']}+Scenarios!P{b + ROW['Borrowed on the credit line']}-Scenarios!P{b + ROW['Repaid on the credit line']}"),
                   (f"Scenario {s + 1}: credit line at the end = start + borrowed - repaid", f"=Scenarios!O{b + ROW['Credit line balance']}", f"=Inputs!B8+Scenarios!P{b + ROW['Borrowed on the credit line']}-Scenarios!P{b + ROW['Repaid on the credit line']}"),
                   (f"Scenario {s + 1}: credit line never over its limit (largest balance against the limit)", f"=MAX(MAX(Scenarios!C{b + ROW['Credit line balance']}:O{b + ROW['Credit line balance']}),Inputs!B7)", "=Inputs!B7"),
                   (f"Scenario {s + 1}: collections on new sales never exceed the sales", f"=MIN(Workings!P{wb_ + 6 + 13},Workings!P{wb_ + 1})", f"=Workings!P{wb_ + 6 + 13}")]
    checks += [("Scheduled payments on Forecast = schedule on Workings", f"=SUM(Forecast!P{FR['rec0']}:P{FR[f'rec{NREC - 1}']})", f"=Workings!P{rt}"), ("Share of purchases paid adds to 100%", f"=Inputs!B{I['pay']}", "=1"),
               ("Share of sales collected is 100% or less (larger of the share and 100%)", f"=MAX(Inputs!B{I['collect']},1)", "=1"), ("Week 1 starts on a Monday (2 = Monday)", "=WEEKDAY(Inputs!B4)", "=2")]
    for k, (label, a, b) in enumerate(checks):
        r = 5 + k
        put(ws, f"A{r}", label); put(ws, f"B{r}", a, '#,##0.00'); put(ws, f"C{r}", b, '#,##0.00'); put(ws, f"D{r}", f'=IF(ABS(B{r}-C{r})<0.005,"OK","CHECK")', bold=True)
        for col in "ABCD":
            ws[f"{col}{r}"].border = RULE
    last = 5 + len(checks)
    put(ws, f"A{last + 1}", "All checks", bold=True); put(ws, f"D{last + 1}", f'=IF(COUNTIF(D5:D{last - 1},"OK")={len(checks)},"OK","CHECK")', bold=True)
    ws.conditional_formatting.add(f"D5:D{last + 1}", CellIsRule(operator="equal", formula=['"CHECK"'], font=red, fill=FILL("FCE4D6")))
    for w in wb.worksheets:
        for row in w.iter_rows():
            for c in row:
                if c.value is not None and c.font.name != "Arial":
                    c.font = F()
    out = ROOT / "excel/Cash_Forecast_13_Week.xlsx"
    wb.save(out)
    return out, dict(FR=FR, ARE=ARE, APE=APE, checks=len(checks))


if __name__ == "__main__":
    out, info = build()
    print("saved", out.name, info["checks"], "checks")
