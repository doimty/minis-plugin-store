// node:fs subset scoped to the plugin root. Paths outside it behave as missing.
import { enoent, unsupported } from "./_host.js";
import { wrap } from "./_bytes.js";

const h = () => globalThis.__MINIS_PLUGIN_HOST__;
const inRoot = (path) => {
  const root = h()?.root;
  return !!root && typeof path === "string" && (path === root || path.startsWith(`${root}/`)) && !path.split("/").includes("..");
};

export function statSync(path, options) {
  const stat = inRoot(path) ? h().fsStatSync?.(path) : null;
  if (!stat) {
    if (options?.throwIfNoEntry === false) return undefined;
    throw enoent("stat", path);
  }
  return {
    size: stat.size ?? 0,
    mtimeMs: stat.mtimeMs ?? 0,
    mtime: new Date(stat.mtimeMs ?? 0),
    isFile: () => stat.kind === "file",
    isDirectory: () => stat.kind === "directory",
    isSymbolicLink: () => false,
  };
}

export const lstatSync = statSync;
export const existsSync = (path) => !!statSync(path, { throwIfNoEntry: false });

export function realpathSync(path) {
  if (!existsSync(path)) throw enoent("realpath", path);
  return path;
}
realpathSync.native = realpathSync;

export function readFileSync(path, options) {
  if (!inRoot(path)) throw enoent("open", path);
  const encoding = typeof options === "string" ? options : options?.encoding;
  const data = h().fsReadSync?.(path);
  if (data == null) throw enoent("open", path);
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return encoding ? new TextDecoder().decode(bytes) : wrap(bytes);
}

export function writeFileSync(path, data) {
  if (!inRoot(path) || !h().fsWriteSync) throw enoent("open", path);
  h().fsWriteSync(path, typeof data === "string" ? new TextEncoder().encode(data) : data);
}

export function mkdirSync(path) {
  if (!inRoot(path) || !h().fsMkdirSync) throw enoent("mkdir", path);
  h().fsMkdirSync(path);
}

export function readdirSync(path) {
  if (!inRoot(path)) throw enoent("scandir", path);
  return h().fsListSync?.(path) ?? [];
}

export function unlinkSync(path) {
  if (!inRoot(path) || !h().fsRemoveSync) throw enoent("unlink", path);
  h().fsRemoveSync(path);
}

export function renameSync(from, to) {
  if (!inRoot(from) || !inRoot(to) || !h().fsRenameSync) throw enoent("rename", from);
  h().fsRenameSync(from, to);
}

const wrapAsync = (fn) => (...args) => new Promise((resolve, reject) => { try { resolve(fn(...args)); } catch (e) { reject(e); } });

export const promises = {
  stat: wrapAsync(statSync),
  lstat: wrapAsync(statSync),
  readFile: wrapAsync(readFileSync),
  writeFile: wrapAsync(writeFileSync),
  mkdir: wrapAsync(mkdirSync),
  readdir: wrapAsync(readdirSync),
  unlink: wrapAsync(unlinkSync),
  rm: wrapAsync(unlinkSync),
  rename: wrapAsync(renameSync),
  realpath: wrapAsync(realpathSync),
  access: wrapAsync((path) => { if (!existsSync(path)) throw enoent("access", path); }),
};

export const createReadStream = () => { throw unsupported("fs.createReadStream"); };
export const createWriteStream = () => { throw unsupported("fs.createWriteStream"); };
export const constants = { F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 };

export default { statSync, lstatSync, existsSync, realpathSync, readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, renameSync, promises, createReadStream, createWriteStream, constants };
