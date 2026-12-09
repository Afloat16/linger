import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { pdfTextSeparator as before } from "./round2-before-separator.ts";
import { pdfTextSeparator as after } from "./round2-after-separator.ts";

const pdfModule = import.meta.resolve("pdfjs-dist/legacy/build/pdf.mjs");
const asset = (name) => fileURLToPath(new URL(`../../${name}/`, pdfModule));
const loading = getDocument({
  data: new Uint8Array(await readFile(new URL("../round2/validation/text-boundaries.pdf", import.meta.url))),
  cMapPacked: true,
  cMapUrl: asset("cmaps"),
  standardFontDataUrl: asset("standard_fonts"),
  wasmUrl: asset("wasm"),
  disableFontFace: true,
  useSystemFonts: false,
  stopAtErrors: true,
});
const expected = [
  "Header line\nBody line", "LeftBox RightBox", "See diagram\nFigure label",
  "$1,250.00 Total", "Title\nBody text", "OpenAI", "AV",
  "Rotated words\nNext line", "m2X", "ABCD", "\u05d0\u05d1",
  "Note:\nIndented body line", "Note:\nConfidential footer",
  "$100.00\nSubtotal", "Note:\nFigure caption", "Note:\nPage body",
];
function extract(items, separator) {
  let previous;
  return items.flatMap((item) => {
    if (!("str" in item)) return [];
    const space = previous && item.str ? separator(previous, item) : "";
    if (item.str || item.hasEOL) previous = item;
    return [space, item.str, item.hasEOL ? "\n" : ""];
  }).join("").replace(/ +\n/g, "\n").trim();
}
const results = [];
try {
  const document = await loading.promise;
  assert.equal(document.numPages, expected.length);
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    const content = await page.getTextContent();
    const oldText = extract(content.items, before);
    const newText = extract(content.items, after);
    assert.equal(newText, expected[number - 1], `after page ${number}`);
    assert.equal(oldText, number <= 11 ? expected[number - 1] : expected[number - 1].replace("\n", ""), `before page ${number}`);
    const result = { page: number, before: oldText, after: newText, items: content.items, styles: content.styles };
    results.push(result);
    console.log(JSON.stringify({ page: number, before: oldText, after: newText, items: content.items.map(({ str, width, height, transform, hasEOL }) => ({ str, width, height, transform, hasEOL })) }));
    page.cleanup();
  }
} finally {
  await loading.destroy();
}
await writeFile(new URL("../round2/evidence/pdfjs-geometry.json", import.meta.url), JSON.stringify({ pdfjs: "6.2.108", kind: "actual PDF.js items and exact extracted separator functions; hosted tests verify the complete normalizer", results }, null, 2) + "\n");
