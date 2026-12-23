-- Track Master leaderboard. Safe to run more than once. Made by tools/leaderboard.py.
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
('surf','easy',224,85600),
('surf','normal',335,130000),
('surf','hard',610,240000),
('punk','easy',191,71000),
('punk','normal',375,144600),
('punk','hard',657,257400),
('rocknroll','easy',141,50400),
('rocknroll','normal',237,88800),
('rocknroll','hard',380,146000),
('megametal','easy',216,80400),
('megametal','normal',363,139200),
('megametal','hard',540,210000),
('bossfight','easy',224,83800),
('bossfight','normal',384,147800),
('bossfight','hard',636,248600),
('actiontrack','easy',186,68800),
('actiontrack','normal',330,126400),
('actiontrack','hard',470,182400),
('metalcircuit','easy',213,80400),
('metalcircuit','normal',351,135600),
('metalcircuit','hard',537,210000),
('anarchobliss','easy',178,66400),
('anarchobliss','normal',343,132400),
('anarchobliss','hard',585,229200),
('megasong','easy',208,85000),
('megasong','normal',352,142600),
('megasong','hard',651,262200),
('betterfuture','easy',86,29200),
('betterfuture','normal',149,54400),
('betterfuture','hard',269,102400),
('bossmetal','easy',60,18000),
('bossmetal','normal',110,38000),
('bossmetal','hard',145,52000),
('flamenco','easy',185,72000),
('flamenco','normal',291,114400),
('flamenco','hard',481,190400),
('country','easy',129,45600),
('country','normal',255,96000),
('country','hard',425,164000),
('dirtyshoes','easy',229,87400),
('dirtyshoes','normal',344,133400),
('dirtyshoes','hard',399,155400),
('funkedup','easy',96,33800),
('funkedup','normal',151,55800),
('funkedup','hard',271,103800),
('midnight','easy',212,78800),
('midnight','normal',367,140800),
('midnight','hard',618,241200),
('rhythmfactory','easy',191,70600),
('rhythmfactory','normal',325,124200),
('rhythmfactory','hard',555,216200),
('summerpride','easy',195,83600),
('summerpride','normal',294,123200),
('summerpride','hard',475,195600),
('swinglow','easy',220,82000),
('swinglow','normal',369,141600),
('swinglow','hard',564,219600),
('alljumpy','easy',165,60800),
('alljumpy','normal',260,98800),
('alljumpy','hard',409,158400),
('spaghetti','easy',184,73200),
('spaghetti','normal',297,118400),
('spaghetti','hard',488,194800),
('jazzyblues','easy',64,19600),
('jazzyblues','normal',101,34400),
('jazzyblues','hard',134,47600),
('gonefishin','easy',144,51600),
('gonefishin','normal',282,106800),
('gonefishin','hard',409,157600),
('applecider','easy',172,62800),
('applecider','normal',308,117200),
('applecider','hard',494,191600),
('twoleftsocks','easy',215,81000),
('twoleftsocks','normal',360,139000),
('twoleftsocks','hard',586,229400),
('bossa','easy',95,32000),
('bossa','normal',159,57600),
('bossa','hard',252,94800),
('hightech','easy',200,74000),
('hightech','normal',349,133600),
('hightech','hard',503,195200),
('picnic','easy',198,78400),
('picnic','normal',323,128400),
('picnic','hard',414,164800),
('dancetogether','easy',175,65400),
('dancetogether','normal',337,130200),
('dancetogether','hard',586,229800),
('monsterparade','easy',178,66200),
('monsterparade','normal',282,107800),
('monsterparade','hard',422,163800),
('afterparty','easy',191,74800),
('afterparty','normal',318,125600),
('afterparty','hard',464,184000),
('awake','easy',93,31200),
('awake','normal',155,56000),
('awake','hard',243,91200),
('meowsic','easy',126,44400),
('meowsic','normal',234,87600),
('meowsic','hard',382,146800),
('icecream','easy',177,67400),
('icecream','normal',318,123800),
('icecream','hard',585,230600),
('raspberryjam','easy',191,70400),
('raspberryjam','normal',362,138800),
('raspberryjam','hard',502,194800),
('partysector','easy',144,51600),
('partysector','normal',244,91600),
('partysector','hard',395,152000),
('tiki','easy',159,57800),
('tiki','normal',278,105400),
('tiki','hard',466,180600),
('cantstop','easy',70,22000),
('cantstop','normal',83,27200),
('cantstop','hard',118,41200),
('bleu','easy',197,73000),
('bleu','normal',345,132200),
('bleu','hard',566,220600),
('bearingwall','easy',224,87000),
('bearingwall','normal',373,146600),
('bearingwall','hard',610,241400),
('carchase','easy',199,74600),
('carchase','normal',334,128600),
('carchase','hard',558,218200),
('bullies','easy',167,60800),
('bullies','normal',284,107600),
('bullies','hard',443,171200),
('pirates','easy',217,81000),
('pirates','normal',362,139000),
('pirates','hard',521,202600),
('catcity','easy',187,71600),
('catcity','normal',234,90400),
('catcity','hard',301,117200),
('battletheme','easy',123,44600),
('battletheme','normal',216,81800),
('battletheme','hard',389,151000),
('therush','easy',189,69600),
('therush','normal',337,128800),
('therush','hard',542,210800),
('retrolevel1','easy',108,37200),
('retrolevel1','normal',186,68400),
('retrolevel1','hard',332,126800),
('retrolevel2','easy',107,36800),
('retrolevel2','normal',192,70800),
('retrolevel2','hard',323,123200),
('summersunday','easy',96,32400),
('summersunday','normal',187,68800),
('summersunday','hard',268,101200),
('winningrace','easy',218,81600),
('winningrace','normal',326,124800),
('winningrace','hard',634,248000),
('entertainer','easy',186,69400),
('entertainer','normal',315,121000),
('entertainer','hard',514,200600),
('mapleleaf','easy',163,61200),
('mapleleaf','normal',269,103600),
('mapleleaf','hard',465,182000),
('tigerrag','easy',174,64000),
('tigerrag','normal',304,116000),
('tigerrag','hard',537,209200),
('mountainking','easy',158,57600),
('mountainking','normal',242,91200),
('mountainking','hard',351,134800),
('bumblebee','easy',101,34600),
('bumblebee','normal',193,71400),
('bumblebee','hard',311,118600),
('thunder','easy',182,67200),
('thunder','normal',315,120400),
('thunder','hard',525,204400),
('starsstripes','easy',181,67200),
('starsstripes','normal',329,126400),
('starsstripes','hard',516,201200),
('toreador','easy',196,72600),
('toreador','normal',328,125400),
('toreador','hard',522,203000),
('hungarian','easy',168,62400),
('hungarian','normal',289,110800),
('hungarian','hard',485,189200),
('moonlight','easy',156,56400),
('moonlight','normal',308,117200),
('moonlight','hard',499,193600)
on conflict (song, diff) do update set tiles = excluded.tiles, max_points = excluded.max_points;
