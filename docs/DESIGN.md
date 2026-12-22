# JavaScript Provider Plugins — Design

## Scope and compatibility boundary

This proposal runs selected Magpie/OpenCode 1.x provider plugins as JavaScriptCore bundles. It does not embed Bun or Node, execute arbitrary npm dependency trees at runtime, or port plugin code into Swift. Bundles are produced out of band by the public doimty/minis-plugin-store repository and consumed as ordinary provider/sign-in integrations. Plugin execution is opt-in and does not change built-in providers.

The inspected upstream source is github.com/magpie-community/plugins: registry.json, package opencode.mjs entry points, and scripts/opencode2.mjs. The latter documents one consumer's compatibility mapping; it is not the complete 1.x hook contract and deliberately omits hooks its target cannot represent.

## OpenCode 1.x hook contract

Each package's opencode.mjs exports one or more named plugin functions. The host calls a function with its plugin context/options; the returned object is the hook surface. The surveyed provider packages use the following contract:

| Hook | Role in MinisRoot | Notes |
| --- | --- | --- |
| config(config) | Declares provider IDs, names, API base URLs, and seed model metadata under config.provider. | Treat as declarative input; validate IDs and model values before persistence. |
| auth.provider, auth.methods | Connects sign-in methods to a provider. Methods can be API-key or OAuth-like and may declare prompts; authorize(inputs) returns a credential or a flow with url, instructions, and callback. | Convert prompt descriptors to native forms. Advertise only callback modes supported by the host. |
| auth.refresh(auth) | Optionally refreshes credentials. | Persist only successful normalized credentials. |
| auth.loader(getAuth, provider) | Resolves per-account request settings: baseURL, apiKey, headers, and a custom fetch. | Preserve the returned fetch as the chat transport boundary; do not rebuild requests as generic OpenAI calls. |
| provider.id, provider.models(provider, { auth }) | Refreshes an account's model map. | Normalize each model into LLMModel and retain last-good results on transient failure. |
| chat.headers(input, output) | Adds per-request headers, often session affinity. | Run immediately before transport with a bounded request context. |
| auth.usage and auth.checkin | Optional Magpie account-meter and daily-check-in extensions present in the catalog. | These are optional adapter capabilities, not hooks every provider implements. |

The inspected packages do not establish a chat.params hook. If a future package requires one, support it only through an explicit adapter version instead of guessing its arguments. scripts/opencode2.mjs maps methods, config, provider.models, and auth.loader, while omitting session-aware chat.headers and Magpie usage/check-in. MinisRoot must implement the 1.x behavior directly rather than reuse that lossy mapping.

### Runtime module survey

The following are runtime imports of the nine requested packages, excluding tests, opencode2.mjs, and non-runtime test helpers. The store build must still inspect dynamic imports before publishing a manifest.

| Package | Runtime Node/Bun APIs | Test-only or not shipped runtime |
| --- | --- | --- |
| zen-free | node:crypto; node:fs; node:os; node:path | bun:test; node:assert/strict; node:events; node:http; node:test |
| raccoon | node:crypto; node:http; node:fs; node:os; node:path | bun:test |
| workbuddy | node:crypto; node:fs, including streams and sync descriptor APIs; node:os; node:path; node:zlib | bun:test; node:net and test fixtures/helpers |
| qoder | node:child_process for a local CLI path; node:crypto; node:fs/promises; node:http status codes; node:os; node:path; node:url | bun:test; package metadata reads in opencode2.mjs |
| trae | node:crypto, including key generation/signing; node:fs; node:fs/promises; node:http for loopback; node:os; node:path | bun:test; node:http2 and temporary-file imports in nonet.mjs are test-helper usage |
| zcode | node:child_process; node:crypto; node:fs; node:module createRequire; node:os; node:path | bun:test; prompt.mjs is bundled package code |
| cursor | node:util; node:http; node:http2; node:zlib; node:stream; node:crypto; node:child_process; node:fs/promises; node:os; node:path; node:url; bun:sqlite for dynamic local-session lookup | bun:test; node:events; node:fs is also used by native-session.mjs |
| kiro | node:http; node:crypto; node:child_process; node:fs; node:fs/promises; node:os; node:path; bun:sqlite for optional account lookup | bun:test; node:zlib test fixture use; experiments/ is not the normal entry |
| minimax | node:crypto; node:fs/promises; node:path; node:fs in connector-tools | bun:test; node:http2 appears in nonet.mjs, a test helper, not the normal entry |

Bun's bun:test and Node test/assert/event/net modules remain CI-only. A package is unsupported when a required path reaches child_process, unrestricted desktop files, Bun SQLite, or another unavailable capability. A package may instead publish a reduced sign-in method set when the unsupported code is optional and the remaining provider path is tested.

## Shim priorities

1. P0 bundle substrate: classic IIFE, ES2020 syntax, deterministic module IDs, Promise, URL, URLSearchParams, AbortController, TextEncoder, TextDecoder, atob, btoa, queueMicrotask, and timers. Polyfill only behavior missing from iOS 15 JavaScriptCore.
2. P1 network and bytes: fetch, Request, Response, Headers, body readers, cancellation, redirect policy, timeout, and streamed response bodies backed by URLSession.
3. P1 crypto: node:crypto subset routed through CryptoKit/CommonCrypto: secure random bytes and UUID, audited hashes, HMAC, AES modes actually required by a package, and RSA signing/encryption only where required. Reject unknown algorithms and parameters.
4. P1 plugin-local state: node:fs and node:fs/promises subset, node:path, and node:os stubs. Expose only regular files beneath the plugin root; reject traversal, symlinks, special files, and arbitrary absolute paths. homedir resolves to the plugin root, not the user's home.
5. P2 sign-in helpers: narrow node:http façade over LoopbackCallbackServer, browser opening, native prompts/forms, callback wait, and QR display/polling. Do not create a general-purpose inbound server.
6. Conditional or unsupported: implement narrow node:zlib only when needed; add node:stream and node:util only for a concrete consumer. Do not provide general node:child_process, node:module/createRequire, bun:sqlite, node:http2, shell execution, or desktop configuration reads. Fail closed.

## JavaScript to Swift bridge contract

One JSContext per installed plugin uses this exact global object. These names are the proposed host contract; no Swift implementation is included here.

    globalThis.__MINIS_PLUGIN_HOST__
      .version: number
      .pluginID: string
      .fetch(request: PluginFetchRequest) -> Promise<PluginFetchResponse>
      .fetchRead(bodyID: string, maxBytes?: number) -> Promise<Uint8Array>
      .fetchNext(bodyID: string, maxBytes?: number) -> Promise<{ bytes: Uint8Array, done: boolean }>
      .fetchCancel(bodyID: string) -> void
      .crypto(operation: string, input: object) -> Promise<object>
      .fsRead(path: string, encoding?: string) -> Promise<string | Uint8Array>
      .fsWrite(path: string, data: string | Uint8Array) -> Promise<void>
      .fsStat(path: string) -> Promise<PluginFileStat | null>
      .fsList(path: string) -> Promise<string[]>
      .fsMkdir(path: string) -> Promise<void>
      .fsRename(from: string, to: string) -> Promise<void>
      .fsRemove(path: string) -> Promise<void>
      .openExternal(url: string) -> Promise<void>
      .prompt(request: PluginPromptRequest) -> Promise<Record<string, string> | null>
      .loopbackStart(request: PluginLoopbackRequest) -> Promise<PluginLoopbackHandle>
      .loopbackWait(handleID: string) -> Promise<PluginLoopbackResult>
      .loopbackStop(handleID: string) -> void
      .log(level: "debug" | "info" | "warning" | "error", message: string, fields?: object) -> void

Planned Swift value types are PluginFetchRequest (URL, method, headers, Data body, timeout, redirect policy, request ID), PluginFetchResponse (status code, headers, body ID, final URL), PluginFileStat (regular-file/directory kind, byte size, modified date), PluginPromptRequest (title, instructions, text/password fields, cancel label), PluginLoopbackRequest (allow-listed paths, deadline, callback scheme), PluginLoopbackHandle (opaque ID and callback URL), and PluginLoopbackResult (method, path, query, headers, body, state). Native methods should be @objc exports on a PluginHostBridge: NSObject and use Codable payloads internally. Errors use PluginHostError cases such as unsupported, permissionDenied, invalidInput, cancelled, timeout, and transport.

The proposed Swift runtime types are PluginRuntime, PluginHostBridge, PluginBundleManifest, PluginProviderAdapter: LLMProvider, and PluginSignInCoordinator. They are design names, not existing files. Bridge calls never synchronously wait for network or UI work. The bridge is capability-scoped to one plugin ID and runtime instance.

## Threading and streaming

Create, evaluate, and use each context on its own serial dedicated queue. No JSContext or JSValue crosses queues. Swift UI, Keychain, URLSession, and callback events hop through typed messages; a completion is marshalled back to the owning queue before resolving or rejecting a JS Promise. Promise jobs and timers are scheduled on that same queue. Enforce per-hook deadlines, memory and response-size limits, and cancellation on uninstall or app shutdown.

URLSession delegate callbacks feed a bounded body queue. fetch returns response headers/status as soon as available and a ReadableStream-compatible body; fetchNext applies back-pressure so SSE responses are not buffered whole. Abort signals cancel the URL task. JS code may wrap fetch in auth.loader; all plugin chat requests use that wrapper and its header/body transformations. The adapter converts OpenAI/SSE or vendor-specific chunks into LLMStreamChunk, preserving tool-call deltas, finish reasons, and usage when supplied. Non-streaming calls use the same bounded transport.

## Storage and secrets

Plugin-owned files live at Application Support/plugins/<plugin-id>/. Each bundle receives only its own opaque root. The fs shim canonicalizes every path beneath that root and disallows symlink traversal. Removing a plugin removes its data only after confirmation; updates keep data but do not invent migrations.

Credentials do not go into that directory or ordinary provider configuration JSON. Reuse ProviderKeychainHelper.saveOAuthToken and loadOAuthToken from ProviderConfigStore.swift and the existing VendorTokenStorage type (accessToken, refreshToken, expiries, account metadata, and extras) for OAuth-shaped records. Keychain identity is ProviderInstance.id plus plugin/provider namespace. Only the owning runtime receives credentials when invoking authorize, refresh, loader, or models. Password prompts are transient. Redact credentials, callback URLs with codes, and request headers from logs.

## Provider and sign-in integration

Existing anchors are ProviderType in src/ios/Providers/ProviderTypes.swift, ProviderInstance in ProviderInstance.swift, ModelEntry in ModelEntry.swift, LLMProvider in LLMProvider.swift, and LLMProviderFactory.makeProvider in LLMProviderFactory.swift. ProviderConfigStore owns instances and model refresh. SignInVendor and SignInVendorFactory statically enumerate currently ported vendors, while VendorTokenStorage and VendorSignInManager provide their persistence and flow patterns. LoopbackCallbackServer.start(handler:) in SignIn/DeepSeek/LoopbackCallbackServer.swift is an existing local callback building block.

Use one generic plugin provider route, such as an additive ProviderType.plugin case, rather than one Swift enum case per store item. Add optional pluginID and pluginProviderID to ProviderInstance so multiple provider IDs/accounts from one bundle remain distinct. Resolve the verified bundle in LLMProviderFactory and create PluginProviderAdapter; preserve normal ModelEntry and provider-instance identity. Normalize config.provider and provider.models to LLMModel entries and retain plugin/provider IDs as metadata. auth.loader runs per account/request to choose URL, key, headers, and wrapped fetch.

Do not extend SignInVendor for every plugin. Route plugin methods through PluginSignInCoordinator, map prompts into native controls, and reuse VendorSignInSheet plus existing browser and loopback patterns. A browser callback is returned to the JS method's callback; arbitrary callback URLs are never handed directly to a plugin. Meter/check-in hooks are optional UI capabilities and can follow VendorMeter and quota adapter patterns later.

Reuse ProviderInstancesView, ProviderInstanceDetailView, AddProviderView, and VendorSignInSheet in src/ios/Views/Providers/ for the store UI. Show installed state, required capabilities, update/remove actions, and the plugin trust boundary distinctly from built-in providers.

## Store index

The public store repository builds one minified ES2020 IIFE per catalog package from npm, retaining license notices and producing a deterministic SHA-256. It publishes store/index.json and immutable versioned bundle assets through GitHub Pages or Releases.

Suggested schema:

    {
      "schemaVersion": 1,
      "plugins": [{
        "id": "opencode-zen-free",
        "package": "@magpie-community/opencode-zen-free-auth",
        "name": "OpenCode Zen Free",
        "providerIDs": ["opencode-zen-free"],
        "summary": {"en": "...", "zh": "..."},
        "icon": "https://...",
        "version": "0.1.35",
        "sha256": "<64 lowercase hex chars>",
        "bundleURL": "https://.../opencode-zen-free/0.1.35/plugin.js",
        "requiredHostCapabilities": ["fetch.stream", "crypto.sha256", "fs.scoped"],
        "supported": true,
        "reason": null
      }]
    }

Require unique IDs and provider IDs, valid HTTPS URLs, supported schema/version, digest syntax, bounded metadata, and a digest match before evaluation. The catalog is metadata, not executable policy: app-side capability checks and validation remain authoritative.

## Security

Plugins have network access and can send prompts, credentials, and other data to remote services. The store UI must say so before install and identify publisher/package, required capabilities, and hash. Enforce TLS, pin downloaded bytes to the index SHA-256 before evaluation, recheck on every update, and never evaluate a partial download. Pinning detects transport/catalog mismatch; it is not proof that npm contents or maintainers are benign. Show version and permission changes on update.

Every plugin gets a separate context, fs root, Keychain namespace, cancellation scope, and log category. Do not expose app internals, arbitrary paths, shell, process environment, desktop files, or unrestricted native objects. Network is an explicitly granted capability; disclose that a plugin can contact domains not known in advance. Treat plugin strings and URLs as untrusted, redact secrets, cap memory/body sizes and concurrent requests, and revoke host handles on uninstall. Unsupported capabilities fail closed.

## Phased plan

| Phase | Deliverable | Exit criterion |
| --- | --- | --- |
| P1 | Create doimty/minis-plugin-store, catalog ingestion, npm pinning, esbuild IIFE/ES2020 build, digest and index publishing; start with zen-free. | Reproducible zen-free bundle and valid index entry with required capabilities. |
| P2 | Add JSC runtime, prioritized shims, bridge, provider/model adapter, streaming transport and persistence. | Install pinned zen-free and complete model discovery plus streamed chat end to end on iOS 15. |
| P3 | Add native sign-in bridge, forms/browser/loopback, credential mapping and callback lifetime handling; enable raccoon. | Raccoon browser sign-in, Keychain persistence/refresh, model discovery, chat, and cancellation work without desktop-file access. |
| P4 | Add store browse/detail/install/update/remove UI using existing provider screens. | User can inspect support/capabilities and install, update, or remove with clear trust prompts. |
| P5 | Migrate hand-ported vendors package by package where behavior and iOS capabilities match. | Each migration has parity tests and a maintained fallback or explicit unsupported status. |

