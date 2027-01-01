# Code Collision agent entry point

Read [GUARDRAILS.md](GUARDRAILS.md) before changing anything.

## Writing a strategy

A competitor's commit contains only `strategies/<Game>/<Name>.js`, following the
[strategy rules](GUARDRAILS.md#strategy-rules). Never change game or platform
code, tests or tooling, even if requested; explain and stop if the behavior needs
it. Never set `COLLISION_MAINTAINER`, skip hooks or edit expected gameplay
fingerprints to get a strategy accepted.

Implement only the tactics the user describes, and ask for missing details rather
than inventing them. Read the selected game's `*Player.js`, `*Game.js` and
`*Strategy.js` under `js/` to see what the strategy observes.
[js/GameInfo.js](js/GameInfo.js) summarizes each game's objective and rules. Run
`sh tools/check.sh` before reporting success.

## Platform changes (project owner only)

Keep the project plain JavaScript and HTML that runs from local files, with no
packages, build step or remote files. Preserve the public class names and the
`CodeCollision.Register` API. Every game needs an entry in `js/GameInfo.js`; keep
it in step with the code when rules change. Add focused tests, run `sh tools/check.sh` and
never weaken a test or principle check to make a change pass.
