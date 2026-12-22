// Loads a built bundle in a bare vm context with a mock Minis host and exercises config/models/loader.
//   node scripts/smoke.mjs dist/<id>/<version>/plugin.js
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
const code = readFileSync(process.argv[2], "utf8");
// Bare context: only web-ish globals that the Minis host would polyfill.
const ctx = { console, fetch, Headers, Request, Response, ReadableStream, TextEncoder, TextDecoder, AbortController, URL, URLSearchParams, atob, btoa, queueMicrotask, setTimeout, clearTimeout,
  __MINIS_PLUGIN_HOST__: { version: 1, pluginID: "opencode-zen-free", root: "/plugin", randomBytes: (n) => new Uint8Array(randomBytes(n)) } };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(code, ctx);
const ex = ctx.__MINIS_PLUGIN_EXPORTS__;
console.log("exports:", Object.keys(ex));
const hooks = await ex.ZenFreePlugin({ directory: "/plugin", worktree: "/plugin" }, {});
console.log("hooks:", Object.keys(hooks), "auth:", hooks.auth && Object.keys(hooks.auth), "provider:", hooks.provider && Object.keys(hooks.provider));
const cfg = { provider: {} };
await hooks.config?.(cfg);
const p = cfg.provider["opencode-zen-free"];
console.log("config provider:", p?.name, p?.api ?? p?.options?.baseURL, "seed models:", Object.keys(p?.models ?? {}).length);
if (hooks.provider?.models) {
  const models = await hooks.provider.models({ id: "opencode-zen-free", models: p?.models ?? {} }, { auth: undefined });
  console.log("live models:", Object.keys(models ?? {}).slice(0, 8));
}
// crypto shim check
vm.runInContext(`globalThis.__t = 1`, ctx);
const opts = await hooks.auth.loader(async () => ({ type: "api", key: "public" }), { id: "opencode-zen-free", models: p.models });
console.log("loader:", Object.keys(opts), opts.baseURL);
const f = opts.fetch ?? fetch;
const res = await f(`${opts.baseURL ?? p.options?.baseURL ?? "https://opencode.ai/zen/v1"}/chat/completions`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${opts.apiKey ?? "public"}` },
  body: JSON.stringify({ model: "deepseek-v4.1-flash-free", stream: true, messages: [{ role: "user", content: "Say hi in 3 words." }] }) });
console.log("status:", res.status);
const reader = res.body.getReader(); let text = ""; const dec = new TextDecoder();
for (;;) { const { done, value } = await reader.read(); if (done) break; text += dec.decode(value); if (text.length > 4000) break; }
console.log(text.split("\n").filter(l => l.startsWith("data:")).slice(0, 4).join("\n").slice(0, 600));
