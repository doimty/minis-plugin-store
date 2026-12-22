# Bundle ↔ host contract (v1)

A bundle is a classic script. Evaluating it sets
`globalThis.__MINIS_PLUGIN_EXPORTS__` to the package's OpenCode 1.x exports
(named plugin functions, e.g. `ZenFreePlugin`). The host calls each function
with `{ directory, worktree }` and uses the returned hooks
(`config`, `auth`, `provider`, `chat.headers`, …).

## Globals the host provides

Web: `fetch`, `Headers`, `Request`, `Response`, `ReadableStream`,
`AbortController`, `URL`, `URLSearchParams`, `TextEncoder`, `TextDecoder`,
`atob`, `btoa`, `queueMicrotask`, `setTimeout`, `clearTimeout`
(polyfilled where iOS 15 JavaScriptCore lacks them). `process` is injected by
the bundle itself.

`globalThis.__MINIS_PLUGIN_HOST__`:

| Member | Used by | Notes |
| --- | --- | --- |
| `version` | all | `1` |
| `pluginID` | all | catalog id |
| `root` | os, fs, process | plugin sandbox root; also `os.homedir()` |
| `randomBytes(n) → Uint8Array` | crypto | sync, SecRandomCopyBytes |
| `fsStatSync(path) → {kind, size, mtimeMs} \| null` | fs | paths under `root` only |
| `fsReadSync(path) → Uint8Array \| null` | fs | |
| `fsWriteSync(path, bytes)` | fs | optional |
| `fsMkdirSync`, `fsListSync`, `fsRemoveSync`, `fsRenameSync` | fs | optional |

Hashes (`sha1`, `sha256`) are pure JS in the shim. Shims reject any path
outside `root` as missing (ENOENT), so desktop lookups (git config, `~/.config`)
quietly fall through.

## Capabilities in the index

`fetch`, `fetch.stream`, `abort`, `text.encoding`, `crypto.hash`,
`crypto.random`, `fs.scoped`. The app must refuse a plugin that needs a
capability it does not provide.
