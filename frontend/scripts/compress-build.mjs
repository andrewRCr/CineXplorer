// writes a zstd and a gzip copy beside each built file, for the web server to send as they are

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { constants, gzipSync, zstdCompressSync } from "node:zlib";

const built = join(import.meta.dirname, "..", "dist");

for (const entry of readdirSync(built, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  const content = readFileSync(file);
  const copies = {
    zst: zstdCompressSync(content, {
      params: { [constants.ZSTD_c_compressionLevel]: 19 },
    }),
    gz: gzipSync(content, { level: 9 }),
  };
  for (const [extension, copy] of Object.entries(copies))
    if (copy.length < content.length)
      writeFileSync(`${file}.${extension}`, copy);
}
