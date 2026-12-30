-- Where the hours go between opening and solving: each gap between two updates belongs to the state the ticket was sitting in.
-- Three pairs of updates are logged out of order, so their gap is set to zero.
CREATE OR REPLACE TABLE gaps AS
SELECT f.ticket, f.seq, f.state, f.team_now, t.reassigned, greatest(0, date_diff('minute', f.logged, f.next_logged)) / 60.0 AS hours
FROM filled f JOIN tickets t USING (ticket)
WHERE f.seq < t.solved_seq
UNION ALL                                  -- the time from the call until the first update
SELECT ticket, 0, 'New', NULL, reassigned, greatest(0, date_diff('minute', opened, (SELECT logged FROM events e WHERE e.ticket = t.ticket AND e.seq = 1))) / 60.0 FROM tickets t;

CREATE OR REPLACE TABLE by_state AS
SELECT state, sum(hours) AS hours, sum(hours) / sum(sum(hours)) OVER () AS share, count(DISTINCT ticket) AS tickets FROM gaps GROUP BY state ORDER BY hours DESC;

CREATE OR REPLACE TABLE by_handoffs AS
SELECT least(reassigned, 5) AS handoffs, count(*) AS tickets, median(hours) AS median_hours, quantile_cont(hours, .9) AS p90_hours,
       sum(hours) / sum(sum(hours)) OVER () AS share_of_hours, count(*) / sum(count(*)) OVER () AS share_of_tickets
FROM tickets GROUP BY 1 ORDER BY 1;

-- Same kind of problem, passed on or not: compare inside category and symptom so hard problems are not compared with easy ones
CREATE OR REPLACE TABLE like_for_like AS
WITH pairs AS (SELECT category, symptom, count(*) FILTER (WHERE reassigned = 0) AS n0, count(*) FILTER (WHERE reassigned = 1) AS n1,
                      median(hours) FILTER (WHERE reassigned = 0) AS m0, median(hours) FILTER (WHERE reassigned = 1) AS m1
               FROM tickets WHERE symptom IS NOT NULL GROUP BY ALL)
SELECT count(*) AS problem_types, sum(n0 + n1) AS tickets, count(*) FILTER (WHERE m1 > m0) AS slower_when_passed, median(m0) AS median_kept, median(m1) AS median_passed
FROM pairs WHERE n0 >= 10 AND n1 >= 10;

-- Tickets sent back to a team that already had them (a run of the same team counts once)
CREATE OR REPLACE TABLE ping_pong AS
WITH moves AS (SELECT ticket, seq, team_now, lag(team_now) OVER (PARTITION BY ticket ORDER BY seq) AS before FROM filled WHERE team_now IS NOT NULL),
     stays AS (SELECT ticket, seq, team_now FROM moves WHERE before IS NULL OR before <> team_now),
     back AS (SELECT ticket, count(*) AS stops, count(*) - count(DISTINCT team_now) AS returns FROM stays GROUP BY ticket)
SELECT count(*) AS tickets, count(*) FILTER (WHERE stops > 1) AS moved, count(*) FILTER (WHERE returns > 0) AS came_back,
       median(hours) FILTER (WHERE stops > 1 AND returns = 0) AS median_moved_once_through, median(hours) FILTER (WHERE returns > 0) AS median_came_back
FROM back JOIN tickets USING (ticket);
