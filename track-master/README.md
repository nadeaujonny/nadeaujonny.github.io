# Track Master

A four-lane rhythm game set on a running track. Plain HTML, CSS and JavaScript with no build step and no dependencies; put the folder on any static host.

- `game.js`: timing, input, scoring, tiles, menus
- `world.js`: the stadium, drawn by one WebGL fragment shader
- `venues.js`: colours and scenery for the twelve stadiums
- `songs.js`: the setlist
- `songs/`: one MP3 and one chart per song
- `tools/chart.py`: turns a recording into a chart (needs librosa, basic-pitch and ffmpeg)
- `leaderboard.js`: the online leaderboard; off until it has a Supabase address and publishable key. The database is `tools/leaderboard.sql`

Play with F G H J or by tapping the lanes. Add `?auto` to the address to watch a bot play.
