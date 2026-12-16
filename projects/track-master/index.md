---
layout: default
title: Track Master – Browser Rhythm Game
description: "Track Master: a four-lane rhythm game for phone and computer with 36 original and public-domain songs, three difficulty levels and two game modes. Built with JavaScript, Web Audio and an offline music pipeline."
stack:
  - JavaScript
  - Web Audio
  - Canvas
  - Node.js
  - Python
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Track Master – Browser Rhythm Game</h1>

<blockquote>
  <p>A four-lane rhythm game in the style of tile-tapping music games that runs in any browser, on a phone or a computer. Tiles fly down a 3D highway in time with the music; tap the lanes or press F G H J. Every song was composed for the game or arranged from public-domain classics, and every chart is generated from the music itself, so the notes land on the beat.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Play" text="<a href='/track-master/'>Play Track Master in your browser</a> · works on phone and PC, no install" %}
</div>

<details open>
  <summary><strong>What's in it</strong></summary>

  <div>
  <ul>
    <li><strong>36 songs</strong> across synth, rock, lo-fi, boom-bap, house, jazz, orchestral, trap, 8-bit, classics remixed (Beethoven, Grieg, Mozart, Joplin, Bach) and holiday songs.</li>
    <li><strong>Easy, Normal and Hard</strong> charts for every song, each with its own best score.</li>
    <li><strong>Two modes:</strong> Performance (one fixed tempo, play for score) and Survival (each lap runs faster and the chart gets denser every 64 beats).</li>
    <li><strong>Taps and holds</strong>, a score multiplier, Perfect and Good timing feedback, and best scores saved on the device.</li>
    <li><strong>Phone-friendly:</strong> touch lanes, a light-effects mode for smooth play on phones, and a full-effects mode for computers.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>How it's built</strong></summary>

  <div>
  <ul>
    <li><strong>Game:</strong> one static page in JavaScript with a canvas renderer and Web Audio for sample-accurate timing; no server code.</li>
    <li><strong>Music pipeline:</strong> songs are written as code (melody, chords, drums), rendered offline to audio in a headless browser, normalised and encoded with Python and ffmpeg.</li>
    <li><strong>Charts:</strong> generated from each song's own note events, with separate Easy, Normal and Hard versions; a sync check confirms every song lines up to within a few milliseconds.</li>
    <li><strong>Testing:</strong> a built-in bot plays the songs on phone and computer screen sizes to catch missed notes and errors before release.</li>
  </ul>
  </div>
</details>
<details>
  <summary><strong>Tech Stack &amp; Status</strong></summary>

  <div>
  <table>
    <tbody>
      <tr><th scope="row">My role</th><td>Designed the game and directed the build; code and music written with Claude (Anthropic).</td></tr>
      <tr><th scope="row">Status</th><td>Live since December 2026. Next: an online leaderboard.</td></tr>
      <tr><th scope="row">Budget</th><td>$0</td></tr>
    </tbody>
  </table>
  </div>
</details>
