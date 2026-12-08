import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "./web-page.js";

describe("direct web content selection", () => {
  it.each([
    "<main hidden>Hidden template</main><main><p>Visible text</p></main>",
    '<main aria-hidden="true">Hidden template</main><main><p>Visible text</p></main>',
    "<div hidden><article>Hidden template</article></div><main><p>Visible text</p></main>",
    '<div aria-hidden="true"><article>Hidden template</article></div><article><p>Visible text</p></article>',
  ])("selects readable content outside hidden landmarks", async (html) => {
    const page = await htmlToMarkdown(html, "https://docs.example/page");
    expect(page.markdown).toBe("Visible text");
  });

  it("keeps a visible article ahead of its surrounding main", async () => {
    const page = await htmlToMarkdown(
      '<main><p>Other content</p><article aria-hidden="false"><p>Article text</p></article></main>',
      "https://docs.example/page",
    );
    expect(page.markdown).toBe("Article text");
  });
});
