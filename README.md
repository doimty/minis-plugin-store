# minis-plugin-store

Magpie / OpenCode 1.x provider plugins, bundled from npm into single-file
JavaScriptCore bundles for [Minis](https://github.com/doimty/MinisRoot).

- `catalog.json` — the plugins the store ships, each pinned to an exact npm version.
- `scripts/build.mjs` — downloads each pinned tarball, checks its npm integrity,
  bundles it with esbuild (IIFE, ES2020, `node:*` → `shims/node`), and writes
  `dist/<id>/<version>/plugin.js` plus `store/index.json`.
- `store/index.json` — the catalog Minis reads. Each entry carries the bundle's
  SHA-256; the app refuses to evaluate a download whose digest differs.
- Bundles are published as release assets tagged `<id>-v<version>`.

```sh
npm ci
npm run build          # rebuild bundles and index
npm run check          # rebuild and verify digests match store/index.json
node scripts/smoke.mjs dist/opencode-zen-free/0.1.35/plugin.js
```

Builds are reproducible: same catalog + same esbuild version → same digests.

## Security

Plugins can reach the network and see your prompts and credentials. The digest
proves the bytes match this index, not that the upstream package is benign.
Unsupported Node/Bun modules (child_process, http2, bun:sqlite, …) are not
shimmed; a plugin that needs them is listed with `supported: false`.

See [docs/HOST.md](docs/HOST.md) for the host contract a bundle expects.
