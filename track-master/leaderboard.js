// Online leaderboard. Leave url empty and the game simply runs without one.
// The key is Supabase's publishable key: it is meant to be public, and can only call the two functions in tools/leaderboard.sql.
const BOARD = { url: 'https://zwdohcdxcoipxxbgmgnb.supabase.co', key: 'sb_publishable_7hF3L7fyuJPWXNvsD__4ew_jcbRG-rN' };

// Runner names are dealt, never typed, so the board can't be used to write anything on the site.
const FIRST = ['Quick', 'Sleepy', 'Mighty', 'Lucky', 'Sneaky', 'Dusty', 'Brave', 'Bouncy', 'Cosmic', 'Gentle', 'Rusty', 'Sunny', 'Turbo', 'Wobbly', 'Zippy', 'Grumpy', 'Lanky', 'Merry', 'Nimble', 'Quiet', 'Salty', 'Spicy', 'Stormy', 'Tiny'];
const SECOND = ['Otter', 'Badger', 'Heron', 'Gecko', 'Moose', 'Ferret', 'Walrus', 'Pigeon', 'Lizard', 'Puffin', 'Tortoise', 'Hare', 'Llama', 'Magpie', 'Beetle', 'Coyote', 'Donkey', 'Falcon', 'Goose', 'Iguana', 'Jackal', 'Lobster', 'Narwhal', 'Yak'];

const Board = (() => {
  const keep = { get(k) { try { return JSON.parse(localStorage.getItem('trackmaster2.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('trackmaster2.' + k, JSON.stringify(v)); } catch (e) {} } };
  const pick = n => Math.floor(Math.random() * n);
  const deal = () => ({ a: pick(FIRST.length), b: pick(SECOND.length), n: 1 + pick(99) });
  // `id` is a random number that only this browser and the database know. It is how your best score gets replaced by a better one.
  let me = keep.get('runner'); if (!me || !me.id) me = { id: crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16)), ...deal(), join: false };
  const save = () => keep.set('runner', me);
  const name = r => `${FIRST[r.a] || 'Mystery'} ${SECOND[r.b] || 'Runner'} ${r.n}`;
  async function ask(fn, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
    try { const r = await fetch(`${BOARD.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: BOARD.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal }); if (!r.ok) throw new Error(fn + ' ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  return {
    on: !!BOARD.url, name, get me() { return me; },
    join() { me.join = true; save(); }, redeal() { Object.assign(me, deal()); save(); },
    top: (song, mode, diff, day) => ask('top_runs', { p_player: me.id, p_song: song, p_mode: mode, p_diff: diff, p_day: day || null }),
    post: (song, mode, diff, hits, points, day) => ask('post_run', { p_player: me.id, p_a: me.a, p_b: me.b, p_n: me.n, p_song: song, p_mode: mode, p_diff: diff, p_hits: hits, p_points: points, p_day: day || null }),
  };
})();
