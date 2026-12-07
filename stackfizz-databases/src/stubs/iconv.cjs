// Replaces iconv-lite (480 KB) in dist/mysql.js. mysql2 only reaches it for charsets Node's Buffer
// doesn't know; our connections are always utf8mb4, so that's rare.
// ponytail: decoding uses TextDecoder (ICU covers cp1250-1258, gbk, big5, shift_jis, euc-kr…), unknown
// labels fall back to UTF-8; encoding is UTF-8 only. Restore iconv-lite if a non-UTF-8 connection is needed.
/* global exports, Buffer, TextDecoder */
"use strict";
function decoder(label) {
  try {
    return new TextDecoder(label);
  } catch {
    return new TextDecoder("utf-8");
  }
}
exports.getDecoder = (encoding) => {
  const d = decoder(encoding);
  return { write: (buf) => d.decode(buf, { stream: true }), end: () => d.decode() };
};
exports.getEncoder = () => ({ write: (s) => Buffer.from(s, "utf8"), end: () => undefined });
exports.encodingExists = () => true;
