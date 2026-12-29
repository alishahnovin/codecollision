# Guardrails

These rules apply to everyone who works on this project, people and AI agents alike.

## Who may change what

**Competitors** write strategies with AI. They add or edit
`strategies/<Game>/<Name>.js` (or a `README.md` beside it) and nothing else.
They never alter game or platform code, tests or tooling.

**Maintainers** change the game and platform. A maintainer commit opts in
explicitly, once per commit, with `COLLISION_MAINTAINER=1`. An agent may only use
that when the project owner asked for the platform change. It is never a way to
get a strategy task unstuck.

## Principles

| Principle | What it means | Checked by |
| --- | --- | --- |
| Runs locally | Open the HTML files directly; no server or build | `tests/index.html` |
| No external packages | No package managers, manifests, vendored or minified libraries | `tests/principles.js` |
| No remote files | No CDN scripts, web fonts, images or network requests | `tests/principles.js`, page Content-Security-Policy |
| Handles XSS | Names, file contents and errors are shown as text, never HTML | `tests/principles.js`, `tests/security.js` |
| Stable gameplay | The same inputs give the same match; physics changes are deliberate | `tests/gameplay-golden.js` |
| Strategies stay in their lane | A strategy only reads its observation and returns `{ angle, power }` | `js/StrategyRules.js`, `tests/security.js` |

Links that a person clicks (for example to GitHub) are allowed. Anything the page
loads or sends on its own is not.

## Set up once per clone

```sh
git config core.hooksPath .githooks
```

Every commit then runs the path guard and, on exactly the staged files, the full
test suite and principle checks. A failure blocks the commit. You need Git and an
installed Chrome or Edge (set `BROWSER_BIN` if it is somewhere unusual). Nothing
is downloaded.

```sh
sh tools/check.sh                        # run everything at any time
COLLISION_MAINTAINER=1 git commit        # maintainer commit; tests still run
```

In PowerShell: `$env:COLLISION_MAINTAINER=1; git commit; Remove-Item Env:COLLISION_MAINTAINER`.

## Strategy rules

The file loader and the built-in editor reject a strategy that breaks these:

- The file is exactly one `class Name extends <Game>Strategy { ... }` (or extends
  an already loaded strategy), with no code outside it.
- Its only static member is `static strategy = CodeCollision.Register(this);`.
- No browser, network, storage, timer or engine access.
- No `eval`, `Function`, `constructor`, `prototype` or `__proto__`.
- `Math`, `Object`, `Array` and other built-ins are used directly, never changed.
- No template literals, regular expressions or string property access such as
  `object["name"]`.

Invalid results such as `NaN` or `Infinity` are replaced with safe numbers, and
power and angle keep their normal limits.

## Changing gameplay on purpose

`tests/gameplay-golden.js` records a fingerprint of seeded matches for every
game. If a maintainer intends to change physics, scoring or observations, update
the affected fingerprint in the same commit and say why in the message. Never
update it merely to make a failing test pass.

## Limits

These are guardrails, not a security sandbox or a referee.

- Strategy rules are a static check. Deliberately obfuscated code can get around
  them, and they cannot stop an infinite loop. Read strategies from people you do
  not trust before running them.
- Local hooks can be skipped (`git commit --no-verify`) and the maintainer
  variable can be set by anyone with a clone. The enforcement that others cannot
  skip is on GitHub: protect `main`, require the **checks** workflow to pass and
  require Code Owner review.
