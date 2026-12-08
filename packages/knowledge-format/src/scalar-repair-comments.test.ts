import { expect, it } from "vitest";
import { normalizeOkfMarkdown, parseOkfFrontmatter } from "./index.js";

it.each([
  ["title: Release # note: internal", "title", "Release"],
  [
    "resource: memory://session/1 # source: meeting",
    "resource",
    "memory://session/1",
  ],
  [
    'description: Use the literal closing quote"',
    "description",
    'Use the literal closing quote"',
  ],
])(
  "preserves an already valid scalar while repairing another field: %s",
  (line, field, value) => {
    const content = `---\ntype: Memory\n${line}\ncustom: "Missing closing quote\n---\n\n# Body\n`;
    const normalized = normalizeOkfMarkdown(content);
    expect(parseOkfFrontmatter(normalized)).toMatchObject({
      fields: { [field]: value, custom: "Missing closing quote" },
      issues: [],
    });
    expect(normalized).toContain(line);
  },
);
