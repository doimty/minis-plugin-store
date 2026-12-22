// node:path (POSIX only).
export const sep = "/";
export const delimiter = ":";

export function normalize(path) {
  const absolute = path.startsWith("/");
  const parts = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") { if (parts.length && parts[parts.length - 1] !== "..") parts.pop(); else if (!absolute) parts.push(".."); continue; }
    parts.push(part);
  }
  const joined = parts.join("/");
  return absolute ? `/${joined}` : joined || ".";
}

export const join = (...parts) => normalize(parts.filter((p) => p !== "").join("/") || ".");
export const isAbsolute = (path) => path.startsWith("/");

export function resolve(...parts) {
  let out = "";
  for (let i = parts.length - 1; i >= 0 && !out.startsWith("/"); i--) out = parts[i] + (out ? `/${out}` : "");
  if (!out.startsWith("/")) out = `/${out}`;
  return normalize(out);
}

export function dirname(path) {
  const n = normalize(path);
  const i = n.lastIndexOf("/");
  if (i < 0) return ".";
  return i === 0 ? "/" : n.slice(0, i);
}

export function basename(path, ext) {
  const base = normalize(path).split("/").pop() ?? "";
  return ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base;
}

export function extname(path) {
  const base = basename(path);
  const i = base.lastIndexOf(".");
  return i > 0 ? base.slice(i) : "";
}

export function relative(from, to) {
  const a = resolve(from).split("/").filter(Boolean);
  const b = resolve(to).split("/").filter(Boolean);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => ".."), ...b.slice(i)].join("/");
}

const path = { sep, delimiter, normalize, join, isAbsolute, resolve, dirname, basename, extname, relative };
path.posix = path;
export const posix = path;
export default path;
