# Big 2 score keeper

A score keeper for the card game Big 2, for 2 to 4 players. It is a static web app that installs to an iPhone Home Screen and works offline. Scores stay on the phone.

- `docs/` is the app, served by GitHub Pages. There is no build step.
- `docs/score.js` holds the scoring rules. Run `node --test test/score.test.js` to check them.
- `tools/e2e.js` plays full games at iPhone size (needs `playwright-core` and Chrome).
- On every release, change `VERSION` in `docs/sw.js` so installed phones pick up the new copy.
