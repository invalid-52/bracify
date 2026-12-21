# Security

## Report a problem privately

Use the **Security** tab of the Bracify repository and select **Report a vulnerability**. Include the affected version, browser, a small synthetic example and the behavior you observed. Keep private documents, account information and credentials out of reports, screenshots and public issues.

RHLIVERSE reviews reports for the latest stable release. Please allow time to reproduce and address a problem before publishing details.

## Handling data

- The parser, transformations, comparisons and converters run in the tab or a local web worker. The hosted site requests static assets from Vercel. The offline HTML bundles those assets.
- Only display and indentation preferences are saved to browser storage. Drafts, undo history and highlight terms remain in memory. Close the tab when finished on a shared device.
- Clipboard managers, browser extensions and downloaded files may retain data independently. Clear the clipboard or remove downloaded copies when appropriate.
- Masking replaces values for the names you enter. It cannot find all personal information. Review the entire output before sharing it. The original input can still be recovered with Undo in the current session.
- CSV export quotes fields and guards common formula prefixes. Inspect untrusted exports as text before opening them in spreadsheet software.

## Maintenance

Review dependency updates, retain license notices, run the automated checks and test the built application before releasing. Keep the static deployment policy in [vercel.json](vercel.json) consistent with the editor and worker. The UI requires dynamically generated styles, while script loading is restricted to the same origin.
