-- Could the first dispatcher have known where a ticket would end up?
-- Learn only from tickets already solved by the cut-off, then judge only tickets opened after it.
CREATE OR REPLACE TABLE counts AS
SELECT category, symptom, solving_team, count(*) AS n FROM tickets WHERE solved_at < TIMESTAMP '2016-05-01' AND solving_team IS NOT NULL GROUP BY ALL;

CREATE OR REPLACE TABLE rules AS
WITH fine AS (SELECT category, symptom, arg_max(solving_team, (n, solving_team)) AS team, max(n) / sum(n) AS share, sum(n) AS seen FROM counts WHERE symptom IS NOT NULL GROUP BY category, symptom),
     coarse_n AS (SELECT category, solving_team, sum(n) AS n FROM counts GROUP BY ALL),
     coarse AS (SELECT category, NULL AS symptom, arg_max(solving_team, (n, solving_team)) AS team, max(n) / sum(n) AS share, sum(n) AS seen FROM coarse_n GROUP BY category)
SELECT *, 1 AS level FROM fine WHERE seen >= 10 UNION ALL SELECT *, 2 FROM coarse WHERE seen >= 10;

CREATE OR REPLACE TABLE judged AS
SELECT t.ticket, t.hours, t.reassigned, t.first_team, t.solving_team, coalesce(a.team, b.team) AS suggested, coalesce(a.share, b.share) AS share, coalesce(a.level, b.level) AS level
FROM tickets t LEFT JOIN rules a ON a.level = 1 AND a.category = t.category AND a.symptom = t.symptom LEFT JOIN rules b ON b.level = 2 AND b.category = t.category
WHERE t.opened >= TIMESTAMP '2016-05-01' AND t.first_team IS NOT NULL AND t.solving_team IS NOT NULL;

-- Use the suggestion only when past tickets agreed at least this often. Otherwise leave the ticket where it went.
CREATE OR REPLACE TABLE routing AS
SELECT cut, count(*) AS tickets, avg((first_team = solving_team)::INT) AS first_team_right,
       avg((CASE WHEN share >= cut THEN suggested ELSE first_team END = solving_team)::INT) AS with_rule_right,
       avg((share >= cut)::INT) AS covered, avg((suggested = solving_team)::INT) FILTER (WHERE share >= cut) AS right_when_used,
       avg((first_team = solving_team)::INT) FILTER (WHERE share >= cut) AS first_team_right_there,
       count(*) FILTER (WHERE share >= cut AND suggested <> first_team AND suggested = solving_team) AS fixed,
       count(*) FILTER (WHERE share >= cut AND suggested <> first_team AND first_team = solving_team) AS broken
FROM judged, (VALUES (0.0), (.5), (.6), (.7), (.8), (.9)) c(cut) GROUP BY cut ORDER BY cut;
