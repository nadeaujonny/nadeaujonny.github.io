"""Build excel/Margin_Bridge.xlsx. Every result in it is a live formula; Python only writes the raw data and the layout."""
import csv
import pathlib

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAVY, GRAY = "1F3864", "595959"
F = lambda **k: Font(name="Arial", size=k.pop("size", 10), **k)
FILL = lambda c: PatternFill("solid", fgColor=c)
RULE = Border(bottom=Side(style="thin", color="D9D9D9"))
MONEY, MONEY0, PCT, INT = '$#,##0.00;($#,##0.00);"-"', '$#,##0;($#,##0);"-"', '0.0%;(0.0%);"-"', '#,##0;(#,##0);"-"'
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

rows = list(csv.DictReader(open(ROOT / "data/sales.csv")))
num = lambda v: "" if v == "" else float(v) if "." in v else int(v)
N = len(rows)
E = 5 + N  # last data row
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


def put(ws, row, col, value, fmt=None, rule=True, **font):
    c = ws.cell(row, col, value)
    c.font, c.alignment = F(**font), Alignment(vertical="center") if fmt else Alignment(vertical="center", horizontal="left", indent=1)
    if rule:
        c.border = RULE
    if fmt:
        c.number_format = fmt
    return c


sm = sheet("Summary", "Budget to actual gross margin: what moved it", '="Made-up company. Period: "&Settings!$C$5&" to "&Settings!$C$6&". Change it on the Settings tab."', [24, 15, 15, 14, 12, 3, 22, 14, 14, 14, 14, 14, 14, 14, 14], True)

# ---- Settings ----
st = sheet("Settings", "Settings", "Blue cells on yellow are the ones to change. Every tab follows them.", [34, 14, 14, 72])
header(st, 4, ["Setting", "Value", "", "What it does"])
for r, (n, v, fmt, why) in enumerate([
    ("First month", 10, "0", "1 to 12. The first month of the period on every tab."),
    ("Last month", 12, "0", "1 to 12. Use the same number as the first month to look at one month."),
    ("Worth explaining, dollars", 2500, "$#,##0", "A product and channel gets a note only if its margin moved by at least this much,"),
    ("Worth explaining, percent", .05, "0%", "and by at least this share of its budget."),
    ("Discount cap to test", .25, "0%", "The Discounts tab shows what margin would have been if no sale went past this discount.")], 5):
    put(st, r, 1, n)
    c = put(st, r, 2, v, fmt, color="0000FF"); c.fill = FILL("FFFF99")
    put(st, r, 3, "")
    put(st, r, 4, why, color=GRAY)
for r in (5, 6):  # month name beside the number
    st.cell(r, 3).value = f"=INDEX($F$5:$F$16,B{r})"
for i, m in enumerate(MONTHS, 5):
    st.cell(i, 6, m).font = F(color="BFBFBF")
dv = DataValidation(type="whole", operator="between", formula1="1", formula2="12", showErrorMessage=True, error="Use a month number from 1 to 12")
st.add_data_validation(dv); dv.add("B5:B6")
M1, M2, FLOOR, SHARE, CAP = (f"Settings!$B${r}" for r in range(5, 10))

# ---- Data ----
da = sheet("Data", "Data: budget and actual by month, product and channel", "Columns A to M are data. The rest are formulas. Budget and actual sit in one row, so each cause is worked out on the same product, channel and month.",
           [7, 9, 18, 11, 18, 9, 10, 10, 10, 9, 10, 10, 10, 9, 12, 12, 12, 12, 11, 12, 11, 11, 11, 11, 11, 24])
header(da, 5, ["Month", "SKU", "Product", "Category", "Channel", "Budget units", "Budget list", "Budget discount", "Budget cost", "Actual units", "Actual list", "Actual discount", "Actual cost",
               "Kind", "Budget sales", "Actual sales", "Budget margin", "Actual margin", "In period", "Units effect", "List price", "Discount", "Cost", "New items", "Dropped items", "Line"])
FM = [None, None, None, None, None, "#,##0", MONEY, "0.0%", MONEY, "#,##0", MONEY, "0.0%", MONEY]
for r, row in enumerate(rows, 6):
    for c, (k, f) in enumerate(zip(row, FM), 1):
        v = row[k] if k in ("sku", "product", "category", "channel") else num(row[k])
        put(da, r, c, None if v == "" else v, f)
    put(da, r, 14, f'=IF(F{r}=0,IF(J{r}=0,"None","New"),IF(J{r}=0,"Dropped","Both"))')
    put(da, r, 15, f"=F{r}*G{r}*(1-H{r})", MONEY); put(da, r, 16, f"=J{r}*K{r}*(1-L{r})", MONEY)
    put(da, r, 17, f"=O{r}-F{r}*I{r}", MONEY); put(da, r, 18, f"=P{r}-J{r}*M{r}", MONEY)
    put(da, r, 19, f"=IF(AND(A{r}>={M1},A{r}<={M2}),1,0)", "0")
    b = f'IF(N{r}="Both",'
    put(da, r, 20, f"={b}(J{r}-F{r})*Q{r}/F{r},0)", MONEY)
    put(da, r, 21, f"={b}(K{r}-G{r})*(1-H{r})*J{r},0)", MONEY)
    put(da, r, 22, f"={b}-K{r}*(L{r}-H{r})*J{r},0)", MONEY)
    put(da, r, 23, f"={b}-(M{r}-I{r})*J{r},0)", MONEY)
    put(da, r, 24, f'=IF(N{r}="New",R{r},0)', MONEY); put(da, r, 25, f'=IF(N{r}="Dropped",-Q{r},0)', MONEY)
    put(da, r, 26, f'=B{r}&"|"&E{r}')
da.freeze_panes, da.auto_filter.ref = "F6", f"A5:Z{E}"
rng = lambda c: f"Data!${c}$6:${c}${E}"
# company-wide unit growth in the period, on products sold in both budget and actual
GROW = "Settings!$B$12"
put(st, 11, 1, "Worked out from the data", bold=True, rule=False)
put(st, 12, 1, "Unit growth, whole company")
put(st, 12, 2, f'=IFERROR(SUMIFS({rng("J")},{rng("S")},1,{rng("N")},"Both")/SUMIFS({rng("F")},{rng("S")},1,{rng("N")},"Both")-1,0)', "0.0%")
put(st, 12, 4, "Volume effect uses this. Selling more or less than this in one product or channel counts as mix.", color=GRAY)

CAUSE = ["Volume", "Mix", "List price", "Discount", "Cost", "New items", "Dropped items"]
WHAT = ["Selling more units overall", "Selling more or less of the better earners", "List prices above or below budget", "Bigger or smaller discounts than budget", "Unit costs above or below budget", "Products with no budget", "Budgeted products no longer sold"]


def effects(ws, r, first, crit):
    """Write budget margin, the seven causes and actual margin across one row, for the rows of Data that meet crit."""
    s = lambda col, extra="": f"SUMIFS({rng(col)},{rng('S')},1{crit}{extra})"
    both = f',{rng("N")},"Both"'
    cells = [f"={s('Q')}", f"={GROW}*{s('Q', both)}", f"={s('T')}-{L(first + 1)}{r}", *(f"={s(c)}" for c in "UVWXY"), f"={s('R')}"]
    for i, f in enumerate(cells):
        put(ws, r, first + i, f, MONEY0)


# ---- Lines ----
keys = sorted({(r["sku"], r["product"], r["category"], r["channel"]) for r in rows})
ln = sheet("By Line", "Every product and channel", "One row per product and channel. The order column ranks the lines that pass both limits on Settings, biggest move first.", [9, 18, 12, 18, 24, 13, 12, 12, 12, 12, 12, 12, 12, 13, 12, 10, 10, 14, 13])
header(ln, 5, ["SKU", "Product", "Category", "Channel", "Line", "Budget margin", *CAUSE, "Actual margin", "Change", "Change %", "Explain?", "Biggest cause", "Order"])
K = 5 + len(keys)
for r, k in enumerate(keys, 6):
    for c, v in enumerate(k, 1): put(ln, r, c, v)
    put(ln, r, 5, f'=A{r}&"|"&D{r}'); effects(ln, r, 6, f',{rng("Z")},$E{r}')
    put(ln, r, 15, f"=N{r}-F{r}", MONEY0); put(ln, r, 16, f"=IF(F{r}=0,IF(N{r}=0,0,1),O{r}/F{r})", PCT)
    put(ln, r, 17, f'=IF(AND(ABS(O{r})>={FLOOR},ABS(P{r})>={SHARE}),"Yes","")')
    # the cause that did most to push the line the way it went
    put(ln, r, 18, f"=INDEX($G$5:$M$5,IF(O{r}<0,MATCH(MIN(G{r}:M{r}),G{r}:M{r},0),MATCH(MAX(G{r}:M{r}),G{r}:M{r},0)))")
    put(ln, r, 19, f'=IF(Q{r}="Yes",SUMPRODUCT(($Q$6:$Q${K}="Yes")*(ABS($O$6:$O${K})>ABS(O{r})))+COUNTIFS($Q$5:$Q{r-1},"Yes",$O$5:$O{r-1},O{r})+1,"")', "0")
ln.freeze_panes, ln.auto_filter.ref = "F6", f"A5:S{K}"
lr = lambda c: f"'By Line'!${c}$6:${c}${K}"

# ---- What to explain ----
SIZE = len(keys)
ex = sheet("Explain", "Lines worth explaining, biggest first", f'=COUNTIF({lr("Q")},"Yes")&" of {len(keys)} lines moved enough to need a note. Together they net to "&TEXT(SUMIFS({lr("O")},{lr("Q")},"Yes"),"$#,##0;-$#,##0")&", against a total change of "&TEXT(Summary!D8,"$#,##0;-$#,##0")&"."', [6, 18, 18, 14, 14, 13, 15, 106])
header(ex, 5, ["#", "Product", "Channel", "Budget margin", "Actual margin", "Change", "Biggest cause", "Draft note"])
at = lambda c, r: f'INDEX({lr(c)},MATCH($A{r},{lr("S")},0))'
TXT = lambda x: f'TEXT(ABS({x}),"$#,##0")'
for r in range(6, 6 + SIZE):
    put(ex, r, 1, f'=IF(ROW()-5<=COUNTIF({lr("Q")},"Yes"),ROW()-5,"")', rule=False)
    for c, (src, fmt) in enumerate([("B", None), ("D", None), ("F", MONEY0), ("N", MONEY0), ("O", MONEY0), ("R", None)], 2):
        put(ex, r, c, f'=IF($A{r}="","",{at(src, r)})', fmt, rule=False)
    cause = f"INDEX({lr('G')}:{lr('M')},MATCH($A{r},{lr('S')},0),MATCH(G{r},'By Line'!$G$5:$M$5,0))"
    put(ex, r, 8, f'=IF($A{r}="","","Margin is "&{TXT(f"F{r}")}&IF(F{r}<0," under"," over")&" budget. The biggest part is "&LOWER(G{r})&", at "&IF({cause}<0,"minus ","plus ")&{TXT(cause)}&". "&INDEX(Settings!$D$16:$D$22,MATCH(G{r},Settings!$A$16:$A$22,0)))', rule=False)
ex.freeze_panes = "A6"
ex.conditional_formatting.add(f"A6:H{5 + SIZE}", FormulaRule(formula=['$A6<>""'], border=RULE))
header(st, 15, ["Cause", "", "", "Question to ask (used in the draft notes)"])
for r, (n, q) in enumerate(zip(CAUSE, ["Did the whole company grow, or is this one order?", "Ask sales what drove it, and whether it will last.", "Check that the new list price reached every order.", "Ask who approved the deeper discount, and until when.", "Ask purchasing if the cost increase can be passed on.", "Add a budget for this product.", "Take the product out of the next forecast."]), 16):
    put(st, r, 1, n); put(st, r, 4, q)

# ---- Monthly ----
mo = sheet("Monthly", "Month by month", "Always shows all 12 months. Volume and mix are shown together, because where one stops and the other starts depends on the period chosen.", [16, *[13] * 9])
header(mo, 5, ["Month", "Budget sales", "Actual sales", "Budget margin", "Volume and mix", "List price", "Discount", "Cost", "New and dropped", "Actual margin", "Margin % budget", "Margin % actual"])
for c in "KL": mo.column_dimensions[c].width = 13
for i, m in enumerate(MONTHS):
    r = 6 + i
    put(mo, r, 1, m)
    for c, f in enumerate(["O", "P", "Q", "T", "U", "V", "W", "X", "R"], 2):
        x = f"SUMIFS({rng(f)},{rng('A')},{i + 1})"
        put(mo, r, c, f"={x}" + (f"+SUMIFS({rng('Y')},{rng('A')},{i + 1})" if f == "X" else ""), MONEY0)
    put(mo, r, 11, f"=IF(B{r}=0,0,D{r}/B{r})", "0.0%"); put(mo, r, 12, f"=IF(C{r}=0,0,J{r}/C{r})", "0.0%")
put(mo, 18, 1, "Year", bold=True)
for c in range(2, 11): put(mo, 18, c, f"=SUM({L(c)}6:{L(c)}17)", MONEY0, bold=True)
put(mo, 18, 11, "=D18/B18", "0.0%", bold=True); put(mo, 18, 12, "=J18/C18", "0.0%", bold=True)
mo.conditional_formatting.add("A6:L17", FormulaRule(formula=[f"AND(ROW()-5>={M1},ROW()-5<={M2})"], fill=FILL("EAF0F8")))
ch = LineChart(); ch.title = "Gross margin %: budget and actual"
ch.add_data(Reference(mo, min_col=11, max_col=12, min_row=5, max_row=17), titles_from_data=True); ch.set_categories(Reference(mo, min_col=1, min_row=6, max_row=17))
for x, c in zip(ch.series, ("A6A6A6", NAVY)):
    x.graphicalProperties.line.solidFill, x.graphicalProperties.line.width, x.smooth = c, 28000, False
ch.height, ch.width, ch.legend.position, ch.y_axis.number_format = 8, 24, "b", "0%"
ch.roundedCorners, ch.title.overlay, ch.legend.overlay, ch.x_axis.delete, ch.y_axis.delete = False, False, False, False, False
mo.add_chart(ch, "A21")

# ---- Discounts ----
di = sheet("Discounts", "Discounts: where they went past budget, and what a cap would do", f'="Testing a cap of "&TEXT({CAP},"0%")&". Units are held as sold, so read the last column before acting on it."', [14, 20, 14, 14, 14, 16, 16, 20])
header(di, 5, ["Category", "Channel", "Budget discount", "Actual discount", "Actual sales", "Margin lost to deeper discounts", "Margin back with the cap", "Units you could lose before the cap costs money"])
di.row_dimensions[5].height = 46
cats, chans = sorted({k[2] for k in keys}), sorted({k[3] for k in keys})
r = 6
for a in cats:
    for b in chans:
        put(di, r, 1, a); put(di, r, 2, b)
        w = f'({rng("S")}=1)*({rng("D")}=A{r})*({rng("E")}=B{r})*({rng("N")}="Both")'
        put(di, r, 3, f'=IFERROR(SUMPRODUCT({w}*{rng("H")}*{rng("G")}*{rng("F")})/SUMPRODUCT({w}*{rng("G")}*{rng("F")}),0)', "0.0%")
        put(di, r, 4, f'=IFERROR(SUMPRODUCT({w}*{rng("L")}*{rng("K")}*{rng("J")})/SUMPRODUCT({w}*{rng("K")}*{rng("J")}),0)', "0.0%")
        put(di, r, 5, f'=SUMIFS({rng("P")},{rng("S")},1,{rng("D")},A{r},{rng("E")},B{r})', MONEY0)
        put(di, r, 6, f'=SUMIFS({rng("V")},{rng("S")},1,{rng("D")},A{r},{rng("E")},B{r})', MONEY0)
        put(di, r, 7, f'=SUMPRODUCT(({rng("S")}=1)*({rng("D")}=A{r})*({rng("E")}=B{r})*({rng("L")}>{CAP})*({rng("L")}-{CAP})*{rng("K")}*{rng("J")})', MONEY0)
        put(di, r, 8, f'=IF(G{r}<0.005,"",G{r}/(SUMIFS({rng("R")},{rng("S")},1,{rng("D")},A{r},{rng("E")},B{r},{rng("L")},">"&{CAP})+G{r}))', "0%")
        r += 1
DE = r - 1
put(di, r, 1, "Total", bold=True); put(di, r, 2, "")
for c in (5, 6, 7): put(di, r, c, f"=SUM({L(c)}6:{L(c)}{DE})", MONEY0, bold=True)
di.conditional_formatting.add(f"D6:D{DE}", FormulaRule(formula=["$D6>$C6+0.02"], fill=FILL("FDE9E7"), font=Font(color="9C1C13", bold=True)))

# ---- Summary ----
header(sm, 5, ["", "Budget", "Actual", "Change", "Change %"])
for r, (n, b, a) in enumerate((("Units", "F", "J"), ("Sales", "O", "P"), ("Gross margin", "Q", "R")), 6):
    fm = INT if r == 6 else MONEY0
    put(sm, r, 1, n, bold=r == 8); put(sm, r, 2, f"=SUMIFS({rng(b)},{rng('S')},1)", fm); put(sm, r, 3, f"=SUMIFS({rng(a)},{rng('S')},1)", fm)
    put(sm, r, 4, f"=C{r}-B{r}", fm); put(sm, r, 5, f"=IF(B{r}=0,0,D{r}/B{r})", PCT)
put(sm, 9, 1, "Margin % of sales"); put(sm, 9, 2, "=IF(B7=0,0,B8/B7)", "0.0%"); put(sm, 9, 3, "=IF(C7=0,0,C8/C7)", "0.0%"); put(sm, 9, 4, "=(C9-B9)*100", '0.0" pts";-0.0" pts"'); put(sm, 9, 5, "")
header(sm, 11, ["Why gross margin moved", "Effect", "Running total", "Gain", "Loss"])
put(sm, 12, 1, "Budget margin", bold=True); put(sm, 12, 2, "=B8", MONEY0, bold=True); put(sm, 12, 3, "=B12", MONEY0)
s = lambda col, extra="": f"SUMIFS({rng(col)},{rng('S')},1{extra})"
fx = [f"={GROW}*{s('Q', ',' + rng('N') + ',' + chr(34) + 'Both' + chr(34))}", f"={s('T')}-B13", *(f"={s(c)}" for c in "UVWXY")]
for r, (n, f) in enumerate(zip(CAUSE, fx), 13):
    put(sm, r, 1, n); put(sm, r, 2, f, MONEY0); put(sm, r, 3, f"=C{r-1}+B{r}", MONEY0); put(sm, r, 4, f"=MAX(B{r},0)", MONEY0, color="A6A6A6"); put(sm, r, 5, f"=MIN(B{r},0)", MONEY0, color="A6A6A6")
put(sm, 20, 1, "Actual margin", bold=True); put(sm, 20, 2, "=C8", MONEY0, bold=True); put(sm, 20, 3, "=C19", MONEY0)
header(sm, 5, ["What to know", *[""] * 6], 7)
worst = "MATCH(MIN(B13:B19),B13:B19,0)"
usd = lambda x: f'TEXT(ABS({x}),"$#,##0")'
facts = [f'="Sales were "&TEXT(ABS(E7),"0.0%")&IF(D7<0," under"," over")&" budget, a difference of "&{usd("D7")}&". Gross margin was "&{usd("D8")}&IF(D8<0," under."," over.")',
         f'="The biggest drag was "&LOWER(INDEX(A13:A19,{worst}))&", at "&{usd("MIN(B13:B19)")}&". The biggest help was "&LOWER(INDEX(A13:A19,MATCH(MAX(B13:B19),B13:B19,0)))&", at "&{usd("MAX(B13:B19)")}&"."',
         f'=IF(MIN(Discounts!F6:F{DE})>-1,"No area gave deeper discounts than budget.","Discounts: "&INDEX(Discounts!A6:A{DE},MATCH(MIN(Discounts!F6:F{DE}),Discounts!F6:F{DE},0))&" sold through "&LOWER(INDEX(Discounts!B6:B{DE},MATCH(MIN(Discounts!F6:F{DE}),Discounts!F6:F{DE},0)))&" averaged "&TEXT(INDEX(Discounts!D6:D{DE},MATCH(MIN(Discounts!F6:F{DE}),Discounts!F6:F{DE},0)),"0%")&" off against "&TEXT(INDEX(Discounts!C6:C{DE},MATCH(MIN(Discounts!F6:F{DE}),Discounts!F6:F{DE},0)),"0%")&" in the budget, and cost "&{usd(f"MIN(Discounts!F6:F{DE})")}&".")',
         '=IF(COUNTIF(Checks!D6:D12,"OK")=7,"All 7 control checks pass.","A control check failed. See the Checks tab.")']
for r, t in enumerate(facts, 6):
    sm.merge_cells(start_row=r, start_column=7, end_row=r, end_column=13)
    c = sm.cell(r, 7, t); c.font, c.alignment = F(), Alignment(wrap_text=True, vertical="center"); sm.row_dimensions[r].height = 30
for top, name, col, vals in ((23, "Category", "D", cats), (30, "Channel", "E", chans)):
    header(sm, top, [name, "Budget margin", "Actual margin", "Change", "Change %"]); header(sm, top, CAUSE, 7)
    for r, v in enumerate(vals, top + 1):
        put(sm, r, 1, v)
        cr = f",{rng(col)},$A{r}"
        put(sm, r, 2, f"={s('Q', cr)}", MONEY0); put(sm, r, 3, f"={s('R', cr)}", MONEY0); put(sm, r, 4, f"=C{r}-B{r}", MONEY0); put(sm, r, 5, f"=IF(B{r}=0,0,D{r}/B{r})", PCT)
        put(sm, r, 7, f"={GROW}*{s('Q', cr + ',' + rng('N') + ',' + chr(34) + 'Both' + chr(34))}", MONEY0); put(sm, r, 8, f"={s('T', cr)}-G{r}", MONEY0)
        for i, c in enumerate("UVWXY", 9): put(sm, r, i, f"={s(c, cr)}", MONEY0)
sm.conditional_formatting.add("G24:M33", CellIsRule(operator="lessThan", formula=["-0.5"], font=Font(color="9C1C13")))
sm.conditional_formatting.add("B13:B19", CellIsRule(operator="lessThan", formula=["-0.5"], font=Font(color="9C1C13", bold=True)))
ch = BarChart(); ch.type, ch.grouping, ch.overlap, ch.gapWidth, ch.title, ch.legend = "bar", "clustered", 100, 45, "What helped and what hurt gross margin", None
ch.add_data(Reference(sm, min_col=4, max_col=5, min_row=13, max_row=19)); ch.set_categories(Reference(sm, min_col=1, min_row=13, max_row=19))
ch.series[0].graphicalProperties.solidFill, ch.series[1].graphicalProperties.solidFill = "2E7D32", "C0392B"
ch.x_axis.scaling.orientation, ch.x_axis.tickLblPos, ch.y_axis.number_format, ch.y_axis.majorGridlines = "maxMin", "low", '$#,##0;-$#,##0', None
ch.roundedCorners, ch.title.overlay, ch.x_axis.delete, ch.y_axis.delete, ch.height, ch.width = False, False, False, False, 6.4, 19
sm.add_chart(ch, "G11")
for r in range(12, 20): sm.row_dimensions[r].height = 18

# ---- Checks ----
ck = sheet("Checks", "Control checks", "Each line should read OK. If one does not, the bridge is missing something.", [58, 18, 18, 12])
header(ck, 5, ["Check", "This side", "Other side", "Result"])
for r, (n, a, b) in enumerate([
    ("Budget margin plus every cause equals actual margin", "=Summary!C19", "=Summary!C8"),
    ("Categories add up to the total change", "=SUM(Summary!D24:D27)", "=Summary!D8"),
    ("Channels add up to the total change", "=SUM(Summary!D31:D33)", "=Summary!D8"),
    ("Causes by category add up to the total change", "=SUM(Summary!G24:M27)", "=Summary!D8"),
    ("Lines add up to the total change", f"=SUM({lr('O')})", "=Summary!D8"),
    ("Twelve months add up to the data", "=Monthly!J18", f"=SUM({rng('R')})"),
    ("Each month, product and channel appears once", f"=COUNTA({rng('A')})", f"=SUMPRODUCT(1/COUNTIFS({rng('A')},{rng('A')},{rng('Z')},{rng('Z')}))")], 6):
    put(ck, r, 1, n); put(ck, r, 2, a, "#,##0.00"); put(ck, r, 3, b, "#,##0.00"); put(ck, r, 4, f'=IF(ABS(B{r}-C{r})<0.01,"OK","CHECK")', bold=True)
ck.conditional_formatting.add("D6:D12", CellIsRule(operator="equal", formula=['"OK"'], fill=FILL("E2F0D9"), font=Font(color="375623", bold=True)))
ck.conditional_formatting.add("D6:D12", CellIsRule(operator="equal", formula=['"CHECK"'], fill=FILL("F8CBAD"), font=Font(color="9C1C13", bold=True)))

# ---- How to use ----
sop = sheet("How to Use", "How to use this workbook", "A month-end routine. The company, products and numbers are made up.", [6, 112])
for r, t in enumerate(["Paste the month's rows at the bottom of Data (columns A to M), then copy the formula columns down.", "Set the first and last month on Settings.", "Open Checks. Every line should read OK before you send anything.",
    "Read Summary from the top: how far off, then why, then where.", "Work down Explain. The draft note says what moved. The reason has to come from the person who knows, so ask the question at the end of each note.",
    "Use Discounts when the discount bar is red. The last column says how many units you could lose before a cap stops paying for itself."], 5):
    put(sop, r, 1, r - 4, bold=True, color=NAVY); put(sop, r, 2, t).alignment = Alignment(wrap_text=True, vertical="top"); sop.row_dimensions[r].height = 30
header(sop, 13, ["", "What each cause means"])
for r, (a, b, f) in enumerate(zip(CAUSE, WHAT, ["company unit growth x budget margin", "(actual units - budget units) x budget margin per unit, less volume", "(actual list - budget list) x (1 - budget discount) x actual units", "actual list x (budget discount - actual discount) x actual units", "(budget cost - actual cost) x actual units", "all of their actual margin", "all of their budget margin, taken away"]), 14):
    put(sop, r, 1, ""); put(sop, r, 2, f"{a}: {b[0].lower() + b[1:]}. Formula: {f}.")

for ws in wb:
    ws.sheet_properties.tabColor = {"Summary": NAVY, "Explain": "C00000", "Settings": "FFC000"}.get(ws.title, "A6A6A6")
wb._sheets = [wb[n] for n in ("Summary", "Explain", "Discounts", "Monthly", "By Line", "Data", "Settings", "Checks", "How to Use")]
wb.save(ROOT / "excel/Margin_Bridge.xlsx")
