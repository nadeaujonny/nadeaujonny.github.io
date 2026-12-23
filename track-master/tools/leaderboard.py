"""Writes tools/leaderboard.sql. Run it again, and run the SQL again, whenever songs or charts change."""
import json,re
rows=[]
for s in re.findall(r"id: '(\w+)'",open('songs.js').read()):
    notes=json.load(open(f'songs/{s}.json'))['notes']
    for d,t in(('easy',1),('normal',2),('hard',3)):
        n=[x for x in notes if x[3]<=t]
        rows.append((s,d,len(n),sum(100*min(4,1+i//10) for i in range(len(n)))+200*sum(x[2]>0 for x in n)))
open('tools/leaderboard.sql','w').write('''-- Track Master leaderboard. Safe to run more than once. Made by tools/leaderboard.py.
create table if not exists public.tm_charts (song text, diff text, tiles int not null, max_points int not null, primary key (song, diff));
create table if not exists public.tm_runs (
  player uuid not null, song text not null, mode text not null, diff text not null, day date not null default '2000-01-01',   -- 2000-01-01 is the all-time board
  a smallint not null, b smallint not null, n smallint not null, hits int not null, value numeric(6,1) not null, points int not null, at timestamptz not null default now(),
  primary key (player, song, mode, diff, day));
create index if not exists tm_runs_rank on public.tm_runs (song, mode, diff, day, value desc, points desc, at);

-- Nobody touches the tables directly. The two functions below are the only way in.
alter table public.tm_charts enable row level security;
alter table public.tm_runs enable row level security;
revoke all on public.tm_charts, public.tm_runs from anon, authenticated;

create or replace function public.top_runs(p_player uuid, p_song text, p_mode text, p_diff text, p_day date default null) returns json
language sql stable security definer set search_path = '' as $$
  with r as (select player, a, b, n, value, points, rank() over (order by value desc, points desc) as place
             from public.tm_runs where song = p_song and mode = p_mode and diff = p_diff and day = coalesce(p_day, '2000-01-01'))
  select json_build_object('runners', (select count(*) from r),
    'top', coalesce((select json_agg(json_build_object('place', place, 'a', a, 'b', b, 'n', n, 'value', value, 'points', points, 'you', player = p_player) order by place) from (select * from r order by place limit 10) t), '[]'::json),
    'you', (select json_build_object('place', place, 'a', a, 'b', b, 'n', n, 'value', value, 'points', points) from r where player = p_player));
$$;

create or replace function public.post_run(p_player uuid, p_a int, p_b int, p_n int, p_song text, p_mode text, p_diff text, p_hits int, p_points int, p_day date default null) returns json
language plpgsql security definer set search_path = '' as $$
declare c public.tm_charts; v numeric; pts int := 0; d date := coalesce(p_day, '2000-01-01');
begin
  select * into c from public.tm_charts where song = p_song and diff = p_diff;
  if c.song is null or p_player is null or p_mode is null or p_mode not in ('perf', 'survival') or p_hits is null or p_hits < 1 or p_points is null
     or p_a is null or p_b is null or p_n is null or p_a not between 0 and 23 or p_b not between 0 and 23 or p_n not between 1 and 99 then raise exception 'bad run'; end if;
  if p_day is not null and (p_mode <> 'perf' or p_diff <> 'normal' or abs(p_day - (now() at time zone 'utc')::date) > 1) then raise exception 'bad day'; end if;
  if p_mode = 'perf' then
    if p_hits > c.tiles or p_points < 50 * p_hits or p_points > c.max_points then raise exception 'not possible'; end if;
    v := floor(1000.0 * p_hits / c.tiles) / 10; pts := p_points;
  else
    if p_hits > 5000 then raise exception 'not possible'; end if; v := p_hits;
  end if;
  if (select count(*) from public.tm_runs where player = p_player and at > now() - interval '1 minute') >= 6 then raise exception 'slow down'; end if;
  insert into public.tm_runs as t (player, song, mode, diff, day, a, b, n, hits, value, points) values (p_player, p_song, p_mode, p_diff, d, p_a, p_b, p_n, p_hits, v, pts)
  on conflict (player, song, mode, diff, day) do update set a = excluded.a, b = excluded.b, n = excluded.n, hits = excluded.hits, value = excluded.value, points = excluded.points, at = now()
    where (excluded.value, excluded.points) > (t.value, t.points);
  return public.top_runs(p_player, p_song, p_mode, p_diff, p_day);
end $$;

revoke all on function public.top_runs(uuid, text, text, text, date), public.post_run(uuid, int, int, int, text, text, text, int, int, date) from public;
grant execute on function public.top_runs(uuid, text, text, text, date), public.post_run(uuid, int, int, int, text, text, text, int, int, date) to anon, authenticated;

insert into public.tm_charts (song, diff, tiles, max_points) values
'''+',\n'.join(f"('{a}','{b}',{c},{d})" for a,b,c,d in rows)+'\non conflict (song, diff) do update set tiles = excluded.tiles, max_points = excluded.max_points;\n')
print(len(rows),'charts')
