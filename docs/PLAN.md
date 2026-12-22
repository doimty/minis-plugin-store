# Implementation plan

Goal: Minis installs Magpie / OpenCode 1.x provider plugins from this store and
runs them in JavaScriptCore on iOS 15+, without porting each vendor to Swift.

Read first: [DESIGN.md](DESIGN.md) (architecture, security, Swift anchors),
[HOST.md](HOST.md) (the exact globals a bundle expects), [compat.md](compat.md)
(which of the 66 catalog packages can work).

Two codebases:
- **this repo** (public): catalog, build pipeline, shims, index, bundle releases.
- **MinisRoot** (private, `doimty/MinisRoot`): the JSC host, provider adapter,
  sign-in bridge, store UI. Swift file anchors are in DESIGN.md.

Ground rules for MinisRoot work: iOS 15 deployment target (gate newer APIs with
`#available`), reuse Minis's own UI components, commit titles
`区域: 摘要 [T-标签] [skip ci]`, one branch per phase, never force push.

---

## P1 — Store pipeline ✅ done (cc71d7d)

- `catalog.json` pins exact npm versions; `scripts/build.mjs` checks npm
  integrity, bundles with esbuild 0.25.12 (IIFE, ES2020, minified), maps
  `node:*` to `shims/node`, marks plugins needing unshimmed modules
  `supported: false`, writes `store/index.json` with SHA-256 and capabilities.
- `npm run check` rebuilds and verifies digests (reproducible).
- Zen Free 0.1.35 released as `opencode-zen-free-v0.1.35/plugin.js`
  (48,922 B, sha256 `f7d79387…a553c`).
- `scripts/smoke.mjs` loads a bundle in a bare `vm` context with a mock host:
  exports, hooks, `config`, live `provider.models` all work. Chat was not
  verified (opencode.ai answered 429 to the public credential from our IP).

Open P1 follow-ups (small, can be done by anyone):
- [ ] `scripts/smoke.mjs`: retry chat across free models, print first SSE deltas.
- [ ] Add a second plugin to the catalog to prove the pipeline generalises
      (suggest `@magpie-community/opencode-raccoon-auth`, needed for P3).
- [ ] Optional: GitHub Actions workflow running `npm run check` on PRs
      (ask Dome before enabling Actions).

## P2 — JSC host in MinisRoot (Zen Free end to end)

Branch `feat/js-plugin-host` off MinisRoot `main`.

1. **Runtime** `PluginRuntime`: one `JSContext` per installed plugin on its own
   serial `DispatchQueue`; nothing JS crosses queues. Evaluate the bundle, read
   `__MINIS_PLUGIN_EXPORTS__`, call each exported plugin function with
   `{ directory: root, worktree: root }`, keep the returned hooks.
2. **Web polyfills** (only what iOS 15 JSC lacks): `fetch`/`Headers`/`Request`/
   `Response`, `ReadableStream` (+ `getReader`), `AbortController`/`AbortSignal`,
   `TextEncoder`/`TextDecoder` (utf-8, `fatal`, `ignoreBOM`, `stream: true`),
   `URL`/`URLSearchParams`, `atob`/`btoa`, `queueMicrotask`, `setTimeout`/
   `clearTimeout`, `structuredClone` only if a plugin needs it. A small JS prelude
   is fine; network and timers must be native.
3. **`__MINIS_PLUGIN_HOST__`** exactly as HOST.md: `version`, `pluginID`, `root`,
   sync `randomBytes` (SecRandomCopyBytes), sync scoped fs (`fsStatSync`,
   `fsReadSync`, `fsWriteSync`, `fsMkdirSync`, `fsListSync`, `fsRemoveSync`,
   `fsRenameSync`). Root = `Application Support/plugins/<id>/`; reject `..`,
   symlinks and anything outside root. Sync is allowed only for local fs/random;
   network and UI are always async.
4. **fetch** over `URLSession` with a delegate: resolve the `Response` on headers,
   stream the body chunk by chunk with back-pressure (no whole-body buffering for
   SSE), abort cancels the task, per-request timeout, response size cap.
5. **Install/verify**: download `bundleURL`, check SHA-256 against
   `store/index.json` before evaluating, store under the plugin root, refuse if
   `requiredHostCapabilities` has anything the host does not provide.
6. **Provider adapter** `PluginProviderAdapter: LLMProvider` behind a single
   additive `ProviderType.plugin` with `pluginID` / `pluginProviderID` on
   `ProviderInstance`. `config` → provider name/base URL/seed models;
   `provider.models` → `ModelEntry`s (keep last good list on failure);
   `auth.loader` per request → `baseURL`, `apiKey`, headers, wrapped `fetch`;
   `chat.headers` before each request. Chat requests go through the plugin's
   wrapped fetch; parse OpenAI-style SSE into `LLMStreamChunk` (text, tool-call
   deltas, finish reason, usage).
7. **Limits**: per-hook deadline, memory/response caps, cancel everything on
   uninstall / app background kill.

Exit: on an iOS 15 device, install Zen Free from the index (debug entry point is
fine), see its live model list, stream a chat reply with tool calls, cancel
mid-stream.

## P3 — Sign-in bridge (小浣熊 / Raccoon)

- Map `auth.methods` (API key / OAuth-like with prompts) to native forms via a
  `PluginSignInCoordinator`, reusing `VendorSignInSheet`.
- Host additions (extend HOST.md + shims): `openExternal(url)`,
  `prompt(request)`, narrow `node:http` façade over `LoopbackCallbackServer`
  (`loopbackStart/Wait/Stop`, allow-listed paths, deadline), device-code/QR
  polling. No general server.
- Credentials in Keychain via existing `ProviderKeychainHelper` /
  `VendorTokenStorage`, namespaced by instance + plugin; `auth.refresh` saves
  only successful results; redact secrets in logs.
- Add raccoon to the store catalog (P1 follow-up) and to `SHIMMED` as needed.

Exit: Raccoon browser sign-in, token persists across launches and refreshes,
models + chat work, cancel works, no desktop file access.

## P4 — Store UI

- Fetch `store/index.json`
  (`https://raw.githubusercontent.com/doimty/minis-plugin-store/main/store/index.json`).
- Browse / detail / install / update / remove inside the existing provider
  screens (`AddProviderView`, `ProviderInstancesView`,
  `ProviderInstanceDetailView`).
- Detail shows publisher/package, version, license, required capabilities,
  digest, and a clear "this plugin can reach the network and see your prompts"
  warning before install; on update show version + capability changes.
- `supported: false` entries visible but not installable, with `reason`.

Exit: a user installs, updates, and removes Zen Free and Raccoon from the UI.

## P5 — Replace hand ports

Hand-ported vendors in MinisRoot (CodeArts, OrcaTerm, Qoder, Raccoon, Trae,
WorkBuddy, ZCode, …) move one at a time to store plugins when the plugin path
reaches parity. Each migration: parity test (sign-in, models, chat, tool calls),
migrate stored instances, keep the Swift port until the plugin is verified, then
remove it. Packages compat.md marks Impossible stay out.

---

## Status

| Phase | State |
| --- | --- |
| P1 | done (this repo, cc71d7d) |
| P2 | not started — needs an implementer with MinisRoot access |
| P3–P5 | not started |
