import { expect, it } from "vitest";

import { markdownPlainText, stripMarkdownForTts } from "./markdown-plain-text";

it("match complete backtick runs in message previews", () => {
  const input = "a ``b```c`` d";
  expect(markdownPlainText(input)).toBe("a b```c d");
  expect(stripMarkdownForTts(input)).toBe("a b```c d");
});

it("trim one padding space around nonblank code spans", () => {
  const input = "a ` x ` and `   ` b";
  expect(markdownPlainText(input)).toBe("a x and     b");
  expect(stripMarkdownForTts(input)).toBe("a x and b");
});
