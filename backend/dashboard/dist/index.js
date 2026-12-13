/**
 * Hermes Visual Orchestrator — dashboard bundle. Registers nothing, on purpose.
 *
 * A dashboard plugin is `{ manifest.json, entry }`, and the host defaults `entry` to `dist/index.js`
 * (hermes_cli/web_server_dashboard.py:625) and reads the declared `slots` beside it (:605-607).
 * Our manifest declares `"slots": []` and `tab.hidden: true`, whose documented meaning is
 * "register component/slots without adding a tab" (:596, applied at :602-603). The orchestrator UI
 * is the Desktop plugin (`desktop/dist/plugin.js`, contributing `routes` + `sidebar.nav`), not a
 * second bundle implementing the same page twice.
 *
 * This file exists for exactly one reason: the host may still fetch `entry`, and a missing file is a
 * console 404 in the user's dashboard. It is not a placeholder waiting for a page — it must stay free
 * of components, fetches and side effects. `tests/test_package.py` refuses a visible tab whose bundle
 * is missing, and refuses a bundle here that declares itself a scaffold.
 *
 * If a real webapp page is ever built, it lands here and `tab.hidden` is dropped in the same commit
 * (tools/gen_manifest.py renders both from one flag), and the Desktop pane keeps working alone.
 */
export default { id: 'hermes-orchestrator', registers: [] };
