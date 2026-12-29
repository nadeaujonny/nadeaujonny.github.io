# Tests

- `core.test.mjs`: the calculation engine, with no browser needed. Run `node --test tests/core.test.mjs` from the project folder (Node 20 or newer).
- `dom.test.mjs`: clicks through every screen in a simulated browser (jsdom): editing, imports, printing paths and saved data. Run `npm install jsdom` once, then `node --test tests/dom.test.mjs`.
