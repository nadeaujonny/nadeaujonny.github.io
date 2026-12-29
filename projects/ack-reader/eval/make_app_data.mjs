// Bundles the messages, orders, recorded readings and results for the page. Run after score.mjs.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
fs.writeFileSync(new URL('../app/data.js', import.meta.url), `// Made-up emails and orders, the recorded AI readings, and test results. Written by eval/make_app_data.mjs.\nexport const messages = ${JSON.stringify(J('./messages.json'))};\nexport const pos = ${JSON.stringify(J('./pos.json'))};\nexport const readings = ${JSON.stringify(J('./claude_readings.json'))};\nexport const results = ${JSON.stringify(J('./results.json'))};\n`);
