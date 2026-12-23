---
layout: default
title: Track Master – Browser Rhythm Game
description: "Track Master: a four-lane rhythm game set on a running track, for phone and computer. 26 public-domain and CC0 recordings, three difficulty levels and two game modes. Built with JavaScript, WebGL and Web Audio, with charts made by a Python audio-analysis pipeline."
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
  <p>A rhythm game set on a running track, for a phone or a keyboard. Tiles come down four lanes in time with the music; tap the lanes or press F G H J. The songs are real recordings by musicians who released them for anyone to use, from surf rock and punk to flamenco, funk and a 1902 Joplin piano roll.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Play" text="<a href='/track-master/'>Play Track Master in your browser</a> · works on phone and PC, no install" %}
</div>

<details open>
  <summary><strong>What's in it</strong></summary>

  <div>
  <ul>
    <li><strong>26 songs</strong>, all CC0 or public domain, with every artist <a href="https://github.com/nadeaujonny/nadeaujonny.github.io/blob/main/track-master/CREDITS.md">credited and linked</a>.</li>
    <li><strong>Eight stadiums</strong>, each with its own colours and scenery. The track bends, the sun goes down as the song plays, and the crowd gets livelier with the music and your streak.</li>
    <li><strong>Two modes:</strong> Performance (the whole song, scored on accuracy, with medals) and Survival (one miss ends it, and every lap is faster).</li>
    <li><strong>Easy, Normal and Hard</strong> charts for every song, each with its own best score.</li>
    <li><strong>Timing feedback:</strong> a chart after each run shows how early or late you tap, and can correct for headphone delay.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>How it's built</strong></summary>

  <div>
  <ul>
    <li><strong>Game:</strong> plain JavaScript with no libraries. One WebGL shader draws the stadium; tiles are drawn on a canvas on top; Web Audio keeps time.</li>
    <li><strong>Finding the beat:</strong> a Python pipeline measures each recording's tempo. Most lock to an exact BPM; the live bands drift, so those are followed beat by beat.</li>
    <li><strong>Charts:</strong> the notes are transcribed from the audio, the strongest ones become tiles, lanes follow the rise and fall of the melody, and bars that repeat in the song repeat in the chart. In a check against detected note starts, 94% or more of the tiles in every song landed within 30 milliseconds.</li>
    <li><strong>Testing:</strong> a simulated player with imperfect timing plays full runs in both modes on phone and computer screen sizes.</li>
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
