-- A second, narrower test. The first team has decided to pass a ticket on. Is their choice of next team right, and would history do better?
CREATE OR REPLACE TABLE passes AS
WITH moves AS (SELECT ticket, seq, logged, team_now, lag(team_now) OVER (PARTITION BY ticket ORDER BY seq) AS before FROM filled WHERE team_now IS NOT NULL),
     stays AS (SELECT *, row_number() OVER (PARTITION BY ticket ORDER BY seq) AS stop FROM moves WHERE before IS NULL OR before <> team_now)
SELECT t.*, s.team_now AS next_team FROM tickets t JOIN stays s ON s.ticket = t.ticket AND s.stop = 2 AND s.logged <= t.solved_at WHERE t.solving_team IS NOT NULL;

CREATE OR REPLACE TABLE pass_rules AS      -- learned from tickets that were passed on and solved elsewhere, before the cut-off
WITH c AS (SELECT first_team, category, symptom, solving_team, count(*) AS n FROM passes WHERE solved_at < TIMESTAMP '2016-05-01' AND solving_team <> first_team GROUP BY ALL),
     d AS (SELECT first_team, category, solving_team, sum(n) AS n FROM c GROUP BY ALL)
SELECT first_team, category, symptom, arg_max(solving_team, (n, solving_team)) AS team, max(n) / sum(n) AS share, 1 AS level FROM c WHERE symptom IS NOT NULL GROUP BY first_team, category, symptom HAVING sum(n) >= 10
UNION ALL SELECT first_team, category, NULL, arg_max(solving_team, (n, solving_team)), max(n) / sum(n), 2 FROM d GROUP BY first_team, category HAVING sum(n) >= 10;

CREATE OR REPLACE TABLE second_step AS
WITH j AS (SELECT p.*, coalesce(a.team, b.team) AS suggested, coalesce(a.share, b.share) AS share
           FROM passes p LEFT JOIN pass_rules a ON a.level = 1 AND a.first_team = p.first_team AND a.category = p.category AND a.symptom = p.symptom
                         LEFT JOIN pass_rules b ON b.level = 2 AND b.first_team = p.first_team AND b.category = p.category
           WHERE p.opened >= TIMESTAMP '2016-05-01')
SELECT cut, count(*) AS passed_on, avg((next_team = solving_team)::INT) AS people_right, avg((CASE WHEN share >= cut THEN suggested ELSE next_team END = solving_team)::INT) AS with_rule_right,
       avg((share >= cut)::INT) AS covered, avg((next_team = solving_team)::INT) FILTER (WHERE share >= cut) AS people_right_there, avg((suggested = solving_team)::INT) FILTER (WHERE share >= cut) AS rule_right_there,
       median(hours) FILTER (WHERE next_team = solving_team) AS hours_when_right, median(hours) FILTER (WHERE next_team <> solving_team) AS hours_when_wrong
FROM j, (VALUES (0.0), (.5), (.7), (.8), (.9)) c(cut) GROUP BY cut ORDER BY cut;

-- The other lever: time a ticket sat before the team that solved it first had it
CREATE OR REPLACE TABLE reach AS
WITH r AS (SELECT t.ticket, t.hours, date_diff('minute', t.opened, min(f.logged)) / 60.0 AS to_team FROM tickets t JOIN filled f ON f.ticket = t.ticket AND f.team_now = t.solving_team WHERE t.first_team <> t.solving_team GROUP BY t.ticket, t.hours, t.opened)
SELECT count(*) AS tickets, median(to_team) AS median_hours_to_reach, median(hours) AS median_hours_total, sum(to_team) / sum(hours) AS share_of_hours_before_reaching FROM r;
