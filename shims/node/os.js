// node:os: home and temp are the plugin's own sandbox root, never the user's.
const root = () => globalThis.__MINIS_PLUGIN_HOST__?.root ?? "/plugin";
export const homedir = () => root();
export const tmpdir = () => `${root()}/tmp`;
export const platform = () => "ios";
export const type = () => "Darwin";
export const arch = () => "arm64";
export const hostname = () => "minis";
export const release = () => "";
export const EOL = "\n";
export default { homedir, tmpdir, platform, type, arch, hostname, release, EOL };
