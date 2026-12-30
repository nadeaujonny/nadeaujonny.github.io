-- How concentrated the waiting is, and what a few rules would touch.
CREATE OR REPLACE TABLE by_length AS
SELECT CASE WHEN hours <= 1 THEN '1 hour or less' WHEN hours <= 24 THEN '1 hour to 1 day' WHEN hours <= 168 THEN '1 day to 1 week' WHEN hours <= 672 THEN '1 to 4 weeks' ELSE 'Over 4 weeks' END AS solved_in,
       count(*) AS tickets, count(*) / sum(count(*)) OVER () AS share_of_tickets, sum(hours) / sum(sum(hours)) OVER () AS share_of_hours, min(hours) AS shortest
FROM tickets GROUP BY 1 ORDER BY shortest;

-- Waiting on the user, per ticket. If a ticket were closed after N days of waiting (the user can reopen it), how much queue time goes away?
CREATE OR REPLACE TABLE user_wait AS
WITH w AS (SELECT ticket, sum(hours) AS h FROM gaps WHERE state = 'Awaiting User Info' GROUP BY ticket), total AS (SELECT sum(hours) AS all_hours FROM tickets)
SELECT days, count(*) FILTER (WHERE h > days * 24) AS tickets_past_limit, sum(greatest(h - days * 24, 0)) AS hours_removed, sum(greatest(h - days * 24, 0)) / any_value(all_hours) AS share_of_all_hours
FROM w, total, (VALUES (3), (5), (10), (15)) d(days) GROUP BY days ORDER BY days;

CREATE OR REPLACE TABLE by_category AS
SELECT category, count(*) AS tickets, median(hours) AS median_hours, count(*) / sum(count(*)) OVER () AS share_of_tickets, sum(hours) / sum(sum(hours)) OVER () AS share_of_hours FROM tickets GROUP BY category ORDER BY sum(hours) DESC LIMIT 10;
