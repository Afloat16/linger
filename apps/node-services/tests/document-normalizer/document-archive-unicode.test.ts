import JSZip from "jszip";
import { describe, expect, it } from "vitest";

import { listSafeZipFiles } from "../../src/document-normalizer/document-archive-extract.js";

async function legacyZip(filename: string): Promise<Uint8Array> {
  const archive = new JSZip();
  archive.file(filename, "A readable document", { createFolders: false });
  return archive.generateAsync({
    type: "uint8array",
    encodeFileName: (name) =>
      name.replaceAll("é", "e").replaceAll("../", "safe/"),
  });
}

describe("ZIP Unicode path metadata", () => {
  it("imports a legacy filename with a valid Unicode path extra field", async () => {
    const files = await listSafeZipFiles(await legacyZip("café.md"));
    expect(files).toEqual([
      {
        filename: "café.md",
        bytes: new TextEncoder().encode("A readable document"),
      },
    ]);
  });

  it("falls back to the original filename when the Unicode path checksum differs", async () => {
    const source = await legacyZip("café.md");
    const view = new DataView(
      source.buffer,
      source.byteOffset,
      source.byteLength,
    );
    const central = Buffer.from(source).indexOf(
      Buffer.from([0x50, 0x4b, 0x01, 0x02]),
    );
    const extra = central + 46 + view.getUint16(central + 28, true);
    expect(view.getUint16(extra, true)).toBe(0x7075);
    view.setUint32(extra + 5, view.getUint32(extra + 5, true) ^ 1, true);
    const files = await listSafeZipFiles(source);
    expect(files[0]?.filename).toBe("cafe.md");
  });

  it("applies path validation to the effective Unicode filename", async () => {
    await expect(
      listSafeZipFiles(await legacyZip("../café.md")),
    ).rejects.toMatchObject({
      code: "DOCUMENT_SOURCE_INVALID",
    });
  });
});
