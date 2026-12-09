import { readFile } from "node:fs/promises";

import { expect, it } from "vitest";

import { normalizeDocumentContent } from "../../src/document-normalizer/document-normalizer-core.js";
import { PDF_MEDIA_TYPE } from "../../src/document-normalizer/document-normalizer.js";

// ReportLab SimpleDocTemplate with BodyText Paragraphs separated by Spacer(0, 12):
// Product: ABC-<b>123</b>; Visit <b>Open</b>AI;
// Separate <b>words</b> remain separate. Its page header uses two drawString calls
// for "Positioned" and "words" with a 30 pt gap and no literal space.
// No mocked PDF.js text items.
it("preserves words and word separators across PDF font changes", async () => {
  const source = await readFile(
    new URL("./fixtures/inline-styles.pdf", import.meta.url),
  );
  const markdown = await normalizeDocumentContent({
    filename: "inline-styles.pdf",
    mediaType: PDF_MEDIA_TYPE,
    source,
  });

  expect(new TextDecoder().decode(markdown)).toBe(
    "Positioned words\nProduct: ABC-123\nVisit OpenAI\nSeparate words remain separate.\n",
  );
});
