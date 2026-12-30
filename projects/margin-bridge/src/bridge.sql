-- Budget margin to actual margin, split into causes. Parameters: :first and :last month, :by ('total', 'category', 'channel', 'month' or 'line').
WITH r AS (
  SELECT CASE :by WHEN 'category' THEN category WHEN 'channel' THEN channel WHEN 'month' THEN printf('%02d', month) WHEN 'line' THEN sku || '|' || channel ELSE 'Total' END AS grp,
         budget_units AS bu, actual_units AS au,
         budget_units * COALESCE(budget_list * (1 - budget_discount), 0) AS b_sales, actual_units * COALESCE(actual_list * (1 - actual_discount), 0) AS a_sales,
         budget_units * COALESCE(budget_list * (1 - budget_discount) - budget_cost, 0) AS b_margin,
         actual_units * COALESCE(actual_list * (1 - actual_discount) - actual_cost, 0) AS a_margin,
         CASE WHEN budget_units = 0 THEN 'new' WHEN actual_units = 0 THEN 'dropped' ELSE 'both' END AS kind,
         budget_list * (1 - budget_discount) - budget_cost AS b_unit,
         (actual_list - budget_list) * (1 - budget_discount) * actual_units AS list_price,
         -actual_list * (actual_discount - budget_discount) * actual_units AS discount,
         -(actual_cost - budget_cost) * actual_units AS cost
  FROM sales WHERE month BETWEEN :first AND :last),
growth AS (SELECT 1.0 * SUM(au) / SUM(bu) - 1 AS g FROM r WHERE kind = 'both'),   -- how much the whole company grew in units
g AS (
  SELECT grp, SUM(b_sales) AS budget_sales, SUM(a_sales) AS actual_sales, SUM(b_margin) AS budget_margin, SUM(a_margin) AS actual_margin,
         SUM(CASE kind WHEN 'both' THEN b_margin ELSE 0 END) * (SELECT g FROM growth) AS volume,
         SUM(CASE kind WHEN 'both' THEN (au - bu) * b_unit ELSE 0 END) AS units,
         SUM(CASE kind WHEN 'both' THEN list_price ELSE 0 END) AS list_price, SUM(CASE kind WHEN 'both' THEN discount ELSE 0 END) AS discount, SUM(CASE kind WHEN 'both' THEN cost ELSE 0 END) AS cost,
         SUM(CASE kind WHEN 'new' THEN a_margin ELSE 0 END) AS new_items, SUM(CASE kind WHEN 'dropped' THEN -b_margin ELSE 0 END) AS dropped_items
  FROM r GROUP BY grp)
SELECT grp, budget_sales, actual_sales, budget_margin, volume, units - volume AS mix, list_price, discount, cost, new_items, dropped_items, actual_margin FROM g ORDER BY grp;
