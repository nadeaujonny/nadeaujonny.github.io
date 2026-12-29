# Acknowledgment Reader

Supplier emails turned into purchase order updates by an AI reader, with code that checks each reading against the email and the order before anything is applied.

- Live demo: https://nadeaujonny.github.io/projects/ack-reader/app/
- Write-up: https://nadeaujonny.github.io/projects/ack-reader/

## Layout

- `app/core.js`: the prompt, the checks and the pattern-matching baseline
- `app/app.js`, `app/index.html`: the demo page (it calls no AI; the readings are recorded)
- `eval/make_messages.py`: makes the emails, the orders and the answers. A seed argument writes a fresh set to `eval/fresh/`
- `eval/claude_readings.json`: Claude's reading of each email, one try
- `eval/score.mjs`: scores both readers, damages correct readings on purpose, and tests the checks on fresh emails

```
node --test tests/core.test.mjs
for s in 11 12 13 14 15 16 17 18 19 20; do python3 eval/make_messages.py $s; done
node eval/score.mjs && node eval/make_app_data.mjs
```
