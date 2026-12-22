// Bridge to the Minis JavaScriptCore host. See docs/HOST.md.
export const host = () => {
  const h = globalThis.__MINIS_PLUGIN_HOST__;
  if (!h) throw new Error("minis: plugin host is not available");
  return h;
};

export const unsupported = (name) => {
  const error = new Error(`minis: ${name} is not supported on iOS`);
  error.code = "ERR_MINIS_UNSUPPORTED";
  return error;
};

export const enoent = (syscall, path) => {
  const error = new Error(`ENOENT: no such file or directory, ${syscall} '${path}'`);
  error.code = "ENOENT";
  error.errno = -2;
  error.syscall = syscall;
  error.path = path;
  return error;
};
