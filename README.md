<div align="center">
  <img src="public/art/bracify.svg" width="76" alt="Bracify curly braces" />
  <h1>Bracify</h1>
  <p><strong>JSON, made beautiful.</strong><br/>Format, inspect and transform JSON in your browser, even offline.</p>
  <p>
    <img src="https://img.shields.io/badge/version-1.0.0-c53614?style=flat-square" alt="Version 1.0.0" />
    <a href="https://github.com/invalid-52/bracify/actions/workflows/ci.yml"><img src="https://github.com/invalid-52/bracify/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status on main" /></a>
    <img src="https://img.shields.io/badge/React-19-20232a?style=flat-square&amp;logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-6-633dcc?style=flat-square&amp;logo=vite&amp;logoColor=white" alt="Vite 6" />
    <img src="https://img.shields.io/badge/CodeMirror-6-262520?style=flat-square" alt="CodeMirror 6" />
  </p>
  <p>
    <a href="https://bracify.vercel.app/"><img alt="Open Bracify" src="https://img.shields.io/badge/Open_Bracify-CE3513?style=for-the-badge&amp;logo=vercel&amp;logoColor=white" /></a>
  </p>
  <p><a href="https://bracify.vercel.app/#formatter">Open formatter</a> · <a href="#gallery">Gallery</a> · <a href="#tools">Tools</a> · <a href="#keyboard-shortcuts">Shortcuts</a> · <a href="#development">Development</a> · <a href="#privacy-and-limits">Privacy</a></p>
</div>

![Bracify's Editorial landing page with vermilion braces and the playground link](docs/screenshots/landing.jpg)

## A first session

Choose [**Try playground**](https://bracify.vercel.app/#playground) and paste the example below. Select **Sort keys**, then **Open in formatter**. The original text stays on the left and the sorted result appears on the right. The identifier keeps every digit.

```json
{
  "user_id": 9007199254740993,
  "contact": { "email": "luna@example.com" },
  "active": true
}
```

1. Choose **Tree**, search for `email` and select the result to reveal its source. **Graph** shows how the contact object connects to the rest of the record.
2. Press **Ctrl / ⌘ + K** and enter `mask email`. Review the preview, then choose **Apply changes**. The email becomes `"[hidden]"`.
3. Run `rename user_id to customer_id` and review the change. Use **Download JSON** to save your output before leaving.

## Gallery

The landing page opens first. **Open formatter** starts in Airship on a fresh visit. Use **Customize → Formatter theme** to switch designs without losing your work.

![Airship workspace with two syntax-highlighted code panes beneath a lavender pixel-art sky](docs/screenshots/airship.jpg)

| Editorial                                                                                                 | Airship at night                                                                             |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [![Ivory editor with vermilion controls](docs/screenshots/editorial.jpg)](docs/screenshots/editorial.jpg) | [![Airship workspace in night mode](docs/screenshots/night.jpg)](docs/screenshots/night.jpg) |

**Graph view** gives each nested record a card. Click a field to inspect it, follow a branch, or zoom out for context.

![Interactive graph with connected tools and settings cards](docs/screenshots/graph.jpg)

## Tools

| Tool                | What you can do                                                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playground          | Choose among four examples, format, minify, sort, restore a custom draft and transfer it to the workspace.                                                |
| Editor              | Edit syntax-highlighted JSON with folding, matching brackets, line numbers, find, undo and redo. Expand the output or enter focus mode.                   |
| Format              | Beautify with two spaces, four spaces or tabs. Minify to a single line or recursively sort object keys without reordering arrays.                         |
| Validate            | Locate syntax errors by line and column. Jump to the invalid character and see duplicate-key warnings.                                                    |
| Tree                | Expand branches, filter keys or values, copy a value or JSON Pointer, and jump back to the relevant input range.                                          |
| Graph               | Pan, zoom, page through entries and follow nested objects or arrays. Return to a parent or reset the view.                                                |
| Compare             | Find added, changed and removed values by path. Object order is ignored. Array positions and numeric spelling matter.                                     |
| Convert             | Infer a TypeScript `Payload` type. Convert arrays to JSON Lines and nonempty arrays of objects to CSV. Nested CSV values use compact JSON.                |
| Transform           | Replace literal text in keys or string values, change key casing to camelCase, snake_case or kebab-case, and detect key collisions before applying edits. |
| Mask                | Replace values under exact, case-insensitive key names at any depth. Review the preview before sharing.                                                   |
| Commands            | Search actions or run local commands such as `highlight id, status`, `go /contact/email`, `show graph`, `sort keys` and `theme night`.                    |
| Files and clipboard | Paste, upload or drop a UTF-8 file. Copy output or download JSON, CSV, JSON Lines and TypeScript files.                                                   |
| Personalization     | Choose a design, day or night mode, accent, code size, line wrapping, animations and up to 12 comma-separated highlights.                                 |

## Keyboard shortcuts

Use ⌘ on macOS in place of Ctrl.

| Keys                      | Action                                                       |
| ------------------------- | ------------------------------------------------------------ |
| Ctrl + K                  | Open or close the command palette                            |
| Ctrl + Enter              | Format                                                       |
| Ctrl + Shift + Enter      | Minify                                                       |
| Ctrl + F                  | Search the focused editor                                    |
| Ctrl + Z                  | Undo an input change                                         |
| Ctrl + Y or ⌘ + Shift + Z | Redo                                                         |
| Tab / Shift + Tab         | Indent / outdent in the input                                |
| Esc, then Tab             | Move focus out of the editor                                 |
| Alt + F                   | Toggle focus mode where the browser allows                   |
| Esc                       | Close a dialog, collapse expanded output or leave focus mode |

## Architecture

React manages the workspace and hash navigation. CodeMirror 6 renders the code panes. The parser records source positions and the original spelling of tokens, so formatting can preserve large integers, exponents and escaped strings. For inputs of 16,384 code units or more, a bundled worker handles parsing and formatting when available.

```mermaid
flowchart LR
  A[Editorial playground] --> B[React workspace]
  F[File or clipboard] --> B
  B <--> C[CodeMirror input]
  C --> D{Large input?}
  D -->|Yes| W[Web worker]
  D -->|No| E[JSON engine]
  W --> E
  E --> O[Code, tree and graph]
  E --> T[Compare, convert and transform]
  T -->|Apply preview| C
  O --> X[Copy or download]
  T --> X
```

The app uses JavaScript, React 19, Lucide icons and CSS. Vite 6 creates a static site. Node's test runner covers the JSON engine, Playwright exercises the UI and axe checks accessibility.

```text
.github/workflows/ci.yml    Clean build and quality checks
docs/screenshots/           Captures from the built application
public/                     Artwork, local fonts, licenses and social preview
scripts/portable.mjs        Single-file offline packager
src/
  Landing.jsx               Landing page, playground and FAQ
  main.jsx                  Navigation, preferences and workspace
  Editor.jsx                CodeMirror integration
  Explore.jsx               Tree, graph and source inspection
  Dialogs.jsx               Settings, commands and data tools
  commands.js               Command grammar and search
  json.js · worker.js       Parser, operations and background execution
  *.css                     Shared styles and both designs
tests/                      Unit, browser and accessibility checks
vercel.json                 Hosting, cache and response headers
vite.config.js              Build settings
```

## Development

Use Node.js 24 and npm.

```sh
git clone https://github.com/invalid-52/bracify.git
cd bracify
npm ci
npm run dev
```

Open the local URL printed by Vite. Append `#formatter` to open the workspace directly.

### Verify and build

```sh
npm run format:check
npm run lint
npm test
npm run build
npm run portable
npm run preview
```

The production site is in `dist/`. Open `release/Bracify.html` directly for the self-contained edition, including fonts, artwork and dependency notices.

Run the following checks after building. Stop the preview server first so the browser suite can use its local port.

```sh
npx playwright install chromium
npm run test:browser
npm run audit:ui
```

The browser suite uses an isolated clipboard substitute and synthetic documents. It checks 25 viewport widths from 320 to 1,920 pixels. The accessibility suite scans ten interface states. Automated checks complement manual keyboard and screen-reader testing. Use `npm run screenshots` to regenerate the gallery.

### Deploy on Vercel

Import the GitHub repository into Vercel, select **Vite**, keep the repository root and choose **main** as the production branch. The checked-in configuration runs `npm ci` and `npm run build`, then serves `dist`. Vercel handles Git deployments. GitHub Actions runs independent verification on pushes to main and pull requests.

## Privacy and limits

JSON operations run in the browser. Bracify stores appearance and indentation preferences locally when storage is available. Drafts and highlights survive switching views in the same tab. **Save your work before reloading.** Clipboard access depends on browser permissions.

| Boundary       | Behavior                                                                                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playground     | Up to 8,000 UTF-16 code units                                                                                                                             |
| Workspace      | Files up to 1 MiB, input up to 1,048,576 UTF-16 code units, 128 nesting levels and 40,000 values                                                          |
| Formatting     | Up to 2,097,152 output code units. Try minifying if indentation would exceed the limit.                                                                   |
| Duplicate keys | Retained in formatted and minified JSON. Resolve duplicates before operations that require unique paths.                                                  |
| Exploration    | Tree search returns the first 100 matches. Graph cards show eight entries per page.                                                                       |
| Comparison     | Counts all differences and shows the first 250. Very long keys are abbreviated in previews.                                                               |
| Exports        | CSV supports up to 100,000 cells. TypeScript inference reflects the supplied sample. Spreadsheet programs can change large numeric identifiers on import. |

Masking only covers the field names you specify. Review the result and the [security guidance](SECURITY.md) before sharing sensitive data.

## Releases and contributions

**[v1.0.0](https://github.com/invalid-52/bracify/releases/tag/v1.0.0)** is the first stable release. Download the **Bracify.html** attachment to use the complete toolkit offline, or get the source archive to build it yourself. See the [changelog](CHANGELOG.md) and [contribution guide](CONTRIBUTING.md).

Bracify follows the original [JSON Formatter](https://github.com/berkinyilmaz/json-formatter) project referenced in the supplied design kit. Third-party [runtime notices](public/NOTICES.txt) and [font licenses](public/fonts) accompany the app.

<div align="center">
  <img src="public/art/airship.svg" width="40" alt="" /><br/>
  Built with ♥ by <strong>RHLIVERSE</strong>
</div>
