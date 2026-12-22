// Global `process` stand-in injected into every bundle.
export const process = {
  platform: "ios",
  arch: "arm64",
  env: {},
  versions: {},
  version: "v0.0.0-minis",
  argv: [],
  cwd: () => globalThis.__MINIS_PLUGIN_HOST__?.root ?? "/plugin",
  nextTick: (fn, ...args) => queueMicrotask(() => fn(...args)),
  on() { return process; },
  off() { return process; },
  emitWarning() {},
};
