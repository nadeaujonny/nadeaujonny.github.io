-- Received, not yet billed, by PO line, as of a date. The same rule as the workbook, written in SQL (SQLite).
-- :as_of is the month-end date. `status` holds the result of match.sql, one row per invoice line.
with got as (select po, line, sum(qty) as received, max(received) as last_receipt from receipts where received <= :as_of group by po, line),
billed as (
    select i.po, i.line, sum(i.qty) as billed
    from (select rowid as row, * from invoices) i join status s on s.row = i.row
    where i.invoice_date <= :as_of and s.status not in ('Possible duplicate', 'Wrong vendor')     -- those are not real bills for this line
    group by i.po, i.line
)
select o.po, o.line, o.vendor, coalesce(g.received, 0) as received, coalesce(b.billed, 0) as billed,
    max(0, coalesce(g.received, 0) - coalesce(b.billed, 0)) as open_qty,
    round(max(0, coalesce(g.received, 0) - coalesce(b.billed, 0)) * o.unit_price, 2) as accrual,
    case when coalesce(g.received, 0) > coalesce(b.billed, 0) then cast(julianday(:as_of) - julianday(g.last_receipt) as integer) end as days
from po_lines o
left join got g on g.po = o.po and g.line = o.line
left join billed b on b.po = o.po and b.line = o.line
order by o.rowid;
