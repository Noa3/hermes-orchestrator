/**
 * Hermes Visual Orchestrator — dashboard bundle, scaffold.
 *
 * The host treats a dashboard plugin as `{ manifest.json, dist/index.js }` and loads `entry`
 * (default `dist/index.js`) into the dashboard SPA. The orchestrator pane itself is a later step;
 * until then this module ships empty on purpose, because the tab is declared `hidden: true` in
 * `manifest.json` (`tab.hidden` registers the plugin without adding a tab), so nothing references an
 * entry that does not exist. A missing file here would be a 404 in the browser console; this file is
 * the honest way of saying "no dashboard code has been built yet".
 *
 * No side effects, no network calls, nothing registered.
 */
export default { id: 'hermes-orchestrator', scaffold: true };
