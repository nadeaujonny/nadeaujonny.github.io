-- One row per ticket, built from the event log.
CREATE OR REPLACE TABLE filled AS          -- carry the last known team forward, because some updates leave it blank
SELECT *, last_value(team IGNORE NULLS) OVER (PARTITION BY ticket ORDER BY seq) AS team_now,
       lead(logged) OVER (PARTITION BY ticket ORDER BY seq) AS next_logged
FROM events;

CREATE OR REPLACE TABLE tickets AS
WITH solved AS (SELECT ticket, arg_min(logged, seq) AS solved_at, min(seq) AS solved_seq FROM events WHERE state IN ('Resolved', 'Closed') GROUP BY ticket)
SELECT f.ticket, any_value(f.opened) AS opened, any_value(s.solved_at) AS solved_at, s.solved_seq,
       date_diff('minute', any_value(f.opened), any_value(s.solved_at)) / 60.0 AS hours,
       arg_min(f.category, f.seq) AS category, arg_min(f.symptom, f.seq) AS symptom,          -- as first logged, which is all a dispatcher would see
       arg_min(f.team_now, f.seq) FILTER (WHERE f.team_now IS NOT NULL) AS first_team,
       arg_max(f.team_now, f.seq) FILTER (WHERE f.seq <= s.solved_seq) AS solving_team,
       max(f.reassigned) AS reassigned, max(f.reopened) AS reopened
FROM filled f JOIN solved s USING (ticket)
GROUP BY f.ticket, s.solved_seq;
