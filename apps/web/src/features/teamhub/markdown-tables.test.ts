import { expect, it } from "vitest";

import { markdownPlainText, stripMarkdownForTts } from "./markdown-plain-text";

it("keep pipes in prose above a horizontal rule", () => {
  const input = "A | B\n---\nEnd";
  expect(markdownPlainText(input)).toBe("A | B\nEnd");
  expect(stripMarkdownForTts(input)).toBe("A | B End");
});
