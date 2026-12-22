import fs from "./fs.js";
export const { stat, lstat, readFile, writeFile, mkdir, readdir, unlink, rm, rename, realpath, access } = fs.promises;
export default fs.promises;
