# Changelog

## 1.0.0 · 2026-12-21

First public stable release of Bracify by RHLIVERSE.

### Workspace

- Open the Airship editor from an Editorial landing page with an interactive playground, examples and a draft restore control.
- Switch between Airship and Editorial, set day or night colors, and customize accents, motion, wrapping and text size.
- Format, validate, minify and sort JSON while preserving long identifiers, escaped strings and repeated keys.
- Inspect the tree or graph, copy JSON Pointers, jump to source positions and search both code and data.
- Compare documents, preview transformations, mask selected fields and export TypeScript, CSV or JSON Lines.
- Work from files, drag and drop, the clipboard or the self-contained offline edition.

### Reliability

- Bundled the parser with its worker so large documents survive production minification. Pending results cannot be exported as the current document.
- Corrected escape diagnostics, pointer navigation, undo boundaries and duplicate-key handling.
- Improved keyboard navigation, responsive playground controls, accessible labels and shortcut contrast.
- Added automated browser and accessibility checks, a clean-build CI workflow and static hosting headers.
