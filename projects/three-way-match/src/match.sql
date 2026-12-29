-- The same three-way match as the workbook, written in SQL (SQLite). One row per invoice line.
-- Settings: price tolerance 2%, duplicate window 60 days.
with inv as (
    select rowid as row, *, replace(upper(invoice), '-', '') as clean_no, round(qty * unit_price, 2) as amount from invoices
),
got as (select po, line, sum(qty) as received from receipts group by po, line),
prior as (
    select a.row,
        max(case when b.vendor = a.vendor and b.qty = a.qty and b.unit_price = a.unit_price and b.line = a.line
                  and julianday(a.invoice_date) - julianday(b.invoice_date) <= 60
                  and (b.clean_no = a.clean_no or b.clean_no = substr(a.clean_no, 1, length(a.clean_no) - 1)) then 1 else 0 end) as repeat_of_earlier,
        sum(case when b.po = a.po and b.line = a.line then b.qty else 0 end) as billed_before
    from inv a left join inv b on b.row < a.row
    group by a.row
)
select i.row, i.invoice, i.vendor, i.amount,
    case
        when p.repeat_of_earlier = 1 then 'Possible duplicate'
        when o.po is null then 'No matching PO'
        when o.vendor <> i.vendor then 'Wrong vendor'
        when coalesce(g.received, 0) = 0 then 'Not received'
        when coalesce(p.billed_before, 0) + i.qty > g.received then 'Billed more than received'
        when i.unit_price > o.unit_price * 1.02 + 0.000001 then 'Price over PO'
        else 'Matched'
    end as status
from inv i
join prior p on p.row = i.row
left join po_lines o on o.po = i.po and o.line = i.line
left join got g on g.po = i.po and g.line = i.line
order by i.row;
