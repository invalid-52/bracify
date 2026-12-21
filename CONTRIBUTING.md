# Contributing to Bracify

Start with an issue describing the use case or a minimal reproduction. Use synthetic JSON and describe what you expected to see. For sensitive reports, follow the [security policy](SECURITY.md).

## Work locally

Use Node.js 24 with npm. Fork the repository, create a branch from `main`, then run the following commands.

```sh
npm ci
npm run dev
```

Keep changes focused. Preserve the raw spelling of numbers and strings in formatting operations. Check both workspace designs and both color modes for UI changes. Add a regression test for each bug fix.

## Check a change

```sh
npm run format
npm run format:check
npm run lint
npm test
npm run build
npm run portable
npx playwright install chromium
npm run test:browser
npm run audit:ui
```

The browser tests start a local production preview and use synthetic documents. For visual changes, inspect phone, tablet and desktop widths and include representative screenshots in your pull request. Run `npm run screenshots` when the README gallery needs updating.

## Submit a pull request

Explain what changed, why it helps and how you tested it. Include any remaining limitations. Keep generated builds and personal settings out of the commit. Preserve relevant attribution when adding dependencies, fonts or illustrations.
