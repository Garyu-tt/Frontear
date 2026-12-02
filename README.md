# Frontear

Independent, plugin-based UI engine. No application domain, mandatory framework or backend.

## R02 retained DOM / R01 microkernel

- Platform-neutral ES module kernel: synchronous plugin ABI 1, service registry, declared service dependencies, activation and disposal.
- Optional scene v1 plugin: serializable tree, stable node IDs, validation.
- Optional DOM renderer: safe text rendering, CSS styling, semantic elements and action dispatch. No HTML injection.
- Browser demo: serve the repository via `python3 -m http.server 8000` and open `/demo/`.
- Run `npm test` with Node.js 22+ (no npm dependencies).

## Architecture rules

The kernel must not import plugins, DOM, application code or third-party UI frameworks. Plugins use named, versioned services; no implicit global state. Install dependencies first, remove dependents first. Plugins are trusted code in the same process, not security sandboxes. Activation is synchronous; plugins must undo their own side effects if activation throws before returning a disposer. A disposer must be retry-safe. Failed disposal retains registry entries, but cannot undo arbitrary plugin side effects.

Scene documents and styles are trusted in R01. The DOM plugin uses textContent and an explicit tag mapping; no arbitrary HTML. Untrusted scene import and resource/CSS policies are future work. R02 reconciles children by stable ID and kind within the same parent. Unchanged elements and text nodes are retained, sibling order and styles are updated, and detached callbacks are revoked. Focus is retained for unchanged elements and restored when possible on reorder. A node moved to a different parent or changing kind is recreated. The renderer owns the host subtree; external mutation and reentrant updates are unsupported. Invalid scene/DOM kinds are rejected before writes; arbitrary DOM exceptions are not transactional. Rendering still traverses the full scene, not a dirty-node scheduler. CSS styles are trusted. Browser acceptance runs against Chrome in CI. No claim of Canvas/GPU parity, animation, layout portability or production readiness.

Future plugins: layout, input, typography, accessibility, animation, Canvas/GPU, editor. Add contracts only when an actual implementation requires them. Existing experiments are preserved and are not dependencies.

## Debt policy

No domain logic in engine packages, no duplicated core abstractions, no placeholder implementations presented as complete, no framework lock-in. Each new service needs tests, a documented lifecycle and a real consumer. Changes to stable contracts require versioning and migration tests.
