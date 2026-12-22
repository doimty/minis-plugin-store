// Minimal Buffer-like byte view: enough for toString("hex"|"base64"|"utf8").
const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));

export function toHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += HEX[bytes[i]];
  return out;
}

export function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function utf8(text) {
  return new TextEncoder().encode(String(text));
}

export function wrap(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  Object.defineProperty(view, "toString", {
    value(encoding = "utf8") {
      if (encoding === "hex") return toHex(view);
      if (encoding === "base64") return toBase64(view);
      if (encoding === "base64url") return toBase64(view).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      return new TextDecoder().decode(view);
    },
  });
  return view;
}
