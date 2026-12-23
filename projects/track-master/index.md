---
layout: default
title: Track Master – Browser Rhythm Game
description: "Track Master: a four-lane rhythm game set on a running track, for phone and computer. 60 public-domain and CC0 recordings, three difficulty levels and three game modes. Built with JavaScript, WebGL and Web Audio, with charts made by a Python audio-analysis pipeline."
image: /assets/track-master.png
stack:
  - JavaScript
  - Web Audio
  - WebGL
  - Canvas
  - Python
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Track Master – Browser Rhythm Game</h1>

<blockquote>
  <p>A rhythm game set on a running track, for a phone or a keyboard. Tiles come down four lanes in time with the music; tap the lanes or press F G H J. The songs are real recordings by musicians who released them for anyone to use, from surf rock and punk to flamenco, funk, a circus march and a 1902 Joplin piano roll.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Play" text="<a href='/track-master/'>Play Track Master in your browser</a> · works on phone and PC, no install" %}
</div>

<div>
<video controls playsinline preload="metadata" poster="/assets/track-master/poster.jpg" width="1280" height="720" style="width:100%;height:auto;border-radius:6px;display:block" aria-label="26 seconds of Track Master gameplay across four stadiums"><source src="/assets/track-master/gameplay.mp4" type="video/mp4"></video>
<p><small>Four songs, four stadiums. The game's demo bot is playing, so every hit is perfect.</small></p>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/assets/track-master/menu.jpg" alt="The song menu: a race bib with the chosen song, over a desert stadium" width="1280" height="720" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/assets/track-master/shot1.jpg" alt="Playing Thunder and Blazes at the fairground pier" width="1280" height="720" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/assets/track-master/shot3.jpg" alt="Playing Gone Fishin at the coral reef" width="1280" height="720" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>
</div>

<details open>
  <summary><strong>What's in it</strong></summary>

  <div>
  <ul>
    <li><strong>60 songs</strong>, all CC0 or public domain, with every artist <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/blob/main/track-master/CREDITS.md">credited and linked</a>.</li>
    <li><strong>Twelve stadiums</strong>, from a harbour to a moon base to a coral reef. The track is a real oval, so you see each bend coming, the sun goes down as the song plays, and the crowd gets livelier with the music and your streak.</li>
    <li><strong>Three modes:</strong> Performance (the whole song, scored on accuracy, with medals), Survival (one miss ends it, and every lap is faster) and Practice (slowed down, with any quarter of the song on repeat).</li>
    <li><strong>Easy, Normal and Hard</strong> charts for every song, each with its own best score.</li>
    <li><strong>Today's race:</strong> one song a day, the same for everyone, with a count of how many days in a row you've run it.</li>
    <li><strong>Twelve trophies</strong> to chase, from finishing a song to a medal on all 60.</li>
    <li><strong>Timing feedback:</strong> a chart after each run shows how early or late you tap, and can correct for headphone delay.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>How it's built</strong></summary>

  <div>
  <ul>
    <li><strong>Game:</strong> plain JavaScript with no libraries. One WebGL shader draws the stadium and works out, for every pixel, where it sits on the oval; tiles are drawn on a canvas on top; Web Audio keeps time.</li>
    <li><strong>Finding the beat:</strong> a Python pipeline measures each recording's tempo. Most lock to an exact BPM; the live bands drift, so those are followed beat by beat.</li>
    <li><strong>Charts:</strong> the notes are transcribed from the audio, the strongest ones become tiles, lanes follow the rise and fall of the melody, and bars that repeat in the song repeat in the chart. In a check against detected note starts, more than 90% of the tiles in every song landed within 30 milliseconds.</li>
    <li><strong>Testing:</strong> every song is run start to finish at every difficulty by a bot before release, and a simulated player with imperfect timing plays full runs on phone and computer screen sizes.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Designed the game and directed the build; code written with Claude (Anthropic). Music by the credited artists.</td></tr>
      <tr><th scope="row">Status</th><td>Live since December 2026. Next: an online leaderboard.</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>
  </div>
</details>
