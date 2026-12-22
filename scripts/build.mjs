// Builds one JavaScriptCore bundle per catalog plugin and writes store/index.json.
//   node scripts/build.mjs           build into dist/ and rewrite store/index.json
//   node scripts/build.mjs --check   rebuild and fail if any digest differs from store/index.json
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "doimty/minis-plugin-store";
const SHIMS = join(ROOT, "shims/node");
const CHECK = process.argv.includes("--check");

// node:* module -> shim file and the host capability it needs.
const SHIMMED = {
  crypto: { file: "crypto.js", caps: ["crypto.hash", "crypto.random"] },
  fs: { file: "fs.js", caps: ["fs.scoped"] },
  "fs/promises": { file: "fs-promises.js", caps: ["fs.scoped"] },
  os: { file: "os.js", caps: [] },
  path: { file: "path.js", caps: [] },
};

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

function npm(args, cwd) {
  return execFileSync("npm", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
}

function fetchPackage(spec, work) {
  const meta = JSON.parse(npm(["view", spec, "--json", "dist", "version", "name", "license", "main"], work));
  const file = npm(["pack", spec, "--silent"], work).split("\n").pop();
  const tarball = readFileSync(join(work, file));
  const [algo, expected] = meta.dist.integrity.split("-");
  const actual = createHash(algo).update(tarball).digest("base64");
  if (actual !== expected) throw new Error(`${spec}: tarball integrity mismatch`);
  execFileSync("tar", ["xzf", file], { cwd: work });
  return { meta, dir: join(work, "package") };
}

function scanSources(dir) {
  const text = [];
  const walk = (d) => {
    for (const name of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, name.name);
      if (name.isDirectory()) { if (name.name !== "node_modules") walk(p); }
      else if (/\.(m?js|cjs)$/.test(name.name)) text.push(readFileSync(p, "utf8"));
    }
  };
  walk(dir);
  return text.join("\n");
}

async function bundle(plugin, dir, pkg) {
  const used = new Set();
  const missing = new Set();
  const entry = join(dir, pkg.main ?? "opencode.mjs");

  const nodeShims = {
    name: "minis-node-shims",
    setup(b) {
      b.onResolve({ filter: /^(node:|bun:)/ }, (args) => {
        const name = args.path.replace(/^node:/, "");
        const shim = SHIMMED[name];
        if (shim) { used.add(name); return { path: join(SHIMS, shim.file) }; }
        missing.add(args.path);
        return { path: args.path, namespace: "minis-unsupported" };
      });
      b.onLoad({ filter: /.*/, namespace: "minis-unsupported" }, (args) => ({
        contents: `const fail = () => { throw new Error("minis: ${args.path} is not supported on iOS"); };\n` +
          `export default new Proxy({}, { get: (_, key) => key === "__esModule" ? false : fail });\n`,
        loader: "js",
      }));
    },
  };

  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "iife",
    globalName: "__minisPlugin",
    platform: "neutral",
    mainFields: ["module", "main"],
    target: "es2020",
    minify: true,
    legalComments: "none",
    charset: "utf8",
    logLevel: "silent",
    inject: [join(SHIMS, "process.js")],
    plugins: [nodeShims],
    metafile: true,
  });

  const bodyText = result.outputFiles[0].text;
  const license = existsSync(join(dir, "LICENSE")) ? readFileSync(join(dir, "LICENSE"), "utf8").trim() : `License: ${pkg.license ?? "unknown"}`;
  const header = `/*! ${plugin.package}@${plugin.version} bundled for Minis by ${REPO}\n${license.replace(/\*\//g, "* /")}\n*/\n`;
  const footer = `\nglobalThis.__MINIS_PLUGIN_EXPORTS__=__minisPlugin;\n`;
  return { code: header + bodyText + footer, used, missing };
}

function capabilities(used, sources) {
  const caps = new Set();
  for (const name of used) for (const c of SHIMMED[name].caps) caps.add(c);
  if (/\bfetch\s*\(/.test(sources)) caps.add("fetch");
  if (/\bReadableStream\b|\.getReader\s*\(/.test(sources)) caps.add("fetch.stream");
  if (/\bTextDecoder\b|\bTextEncoder\b/.test(sources)) caps.add("text.encoding");
  if (/\bAbortController\b|\bAbortSignal\b/.test(sources)) caps.add("abort");
  return [...caps].sort();
}

const catalog = JSON.parse(readFileSync(join(ROOT, "catalog.json"), "utf8"));
const previous = existsSync(join(ROOT, "store/index.json")) ? JSON.parse(readFileSync(join(ROOT, "store/index.json"), "utf8")) : { plugins: [] };
const ids = new Set();
const providerIDs = new Set();
const entries = [];
let failed = false;

for (const plugin of catalog.plugins) {
  if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(plugin.id) || ids.has(plugin.id)) throw new Error(`bad or duplicate id: ${plugin.id}`);
  ids.add(plugin.id);
  for (const p of plugin.providerIDs) {
    if (providerIDs.has(p)) throw new Error(`duplicate provider id: ${p}`);
    providerIDs.add(p);
  }
  if (!/^\d+\.\d+\.\d+$/.test(plugin.version)) throw new Error(`${plugin.id}: version must be an exact x.y.z pin`);

  const work = mkdtempSync(join(tmpdir(), "minis-store-"));
  try {
    const { meta, dir } = fetchPackage(`${plugin.package}@${plugin.version}`, work);
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const sources = scanSources(dir);
    const { code, used, missing } = await bundle(plugin, dir, pkg);
    const digest = sha256(code);
    const supported = missing.size === 0;
    const entry = {
      id: plugin.id,
      package: plugin.package,
      name: plugin.name,
      providerIDs: plugin.providerIDs,
      summary: plugin.summary,
      icon: pkg.magpie?.icon ?? null,
      license: meta.license ?? pkg.license ?? null,
      version: plugin.version,
      npmIntegrity: meta.dist.integrity,
      sha256: digest,
      size: Buffer.byteLength(code),
      bundleURL: `https://github.com/${REPO}/releases/download/${plugin.id}-v${plugin.version}/plugin.js`,
      requiredHostCapabilities: capabilities(used, sources),
      supported,
      reason: supported ? null : `needs ${[...missing].sort().join(", ")}`,
    };

    if (CHECK) {
      const old = previous.plugins.find((p) => p.id === plugin.id);
      if (!old || old.sha256 !== digest) { console.error(`✗ ${plugin.id}: ${old?.sha256 ?? "missing"} != ${digest}`); failed = true; }
      else console.log(`✓ ${plugin.id} ${digest}`);
    } else {
      const out = join(ROOT, "dist", plugin.id, plugin.version);
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, "plugin.js"), code);
      console.log(`${plugin.id}@${plugin.version} ${entry.size} B ${digest} ${supported ? "supported" : entry.reason}`);
      console.log(`  caps: ${entry.requiredHostCapabilities.join(", ")}  → ${relative(ROOT, join(out, "plugin.js"))}`);
    }
    entries.push(entry);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (CHECK) process.exit(failed ? 1 : 0);
writeFileSync(join(ROOT, "store/index.json"), json({ schemaVersion: 1, plugins: entries }));
