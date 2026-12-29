# Track Master

A four-lane rhythm game set on a running track. Plain HTML, CSS and JavaScript with no build step and no dependencies; put the folder on any static host.

- `game.js`: timing, input, scoring, tiles, menus
- `world.js`: the stadium, drawn by a WebGL fragment shader, plus one draw call for the scenery beside the track
- `scenery.js`: trackside props, clouds and stars, painted once per stadium
- `venues.js`: colours and scenery for the sixteen stadiums
- `songs.js`: the setlist
- `songs/`: one MP3 and one chart per song
- `tools/chart.py`: turns a recording into a chart: splits off the drums (`separate.py`), finds the tune, beat and bars, and writes tiles that follow them. `tools/bench.py` scores it on made-up songs where the right answer is known
- `leaderboard.js`: the online leaderboard; on, backed by a free Supabase project (the publishable key in it is meant to be public). The database is `tools/leaderboard.sql`

Play with F G H J or by tapping the lanes. Add `?auto` to the address to watch a bot play.
