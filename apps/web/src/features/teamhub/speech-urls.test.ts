import { expect, it } from "vitest";

import { markdownPlainText, stripMarkdownForTts } from "./markdown-plain-text";

it("stop spoken URLs at CJK prose punctuation", () => {
  const input = "See https://example.org/a\u3002\u7ee7\u7eed";
  expect(markdownPlainText(input)).toBe(
    "See https://example.org/a\u3002\u7ee7\u7eed",
  );
  expect(stripMarkdownForTts(input)).toBe("See example.org\u3002\u7ee7\u7eed");
});
