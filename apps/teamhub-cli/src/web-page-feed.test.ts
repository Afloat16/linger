import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "./web-page.js";

describe("web pages with several articles", () => {
  it.each(["", "<div class=posts>"])(
    "retains the complete article feed without a main landmark (%s)",
    async (wrapper) => {
      const html = `<header>Site navigation</header><nav>Menu</nav>${wrapper}
        <article><header><h2>First story</h2></header><p>First body.</p></article>
        <article><header><h2>Second story</h2></header><p>Second body.</p></article>
        ${wrapper ? "</div>" : ""}<aside>Related links</aside><footer>Site footer</footer>`;
      const result = await htmlToMarkdown(html, "https://news.example/feed");
      expect(result.markdown).toBe(
        "## First story\n\nFirst body.\n\n## Second story\n\nSecond body.",
      );
    },
  );

  it("preserves explicit main precedence and keeps unrelated articles outside it out", async () => {
    const result = await htmlToMarkdown(
      "<aside><article>Related article</article></aside><main><h1>Feed</h1><article>First</article><article>Second</article></main>",
      "https://news.example/feed",
    );
    expect(result.markdown).toBe("# Feed\n\nFirst\n\nSecond");
  });

  it("keeps a lone article's title and nested article exactly once", async () => {
    const result = await htmlToMarkdown(
      "<div>Outside copy</div><article><header><h1>Story</h1></header><p>Body</p><article>Nested comment</article></article>",
      "https://news.example/story",
    );
    expect(result.markdown).toBe("# Story\n\nBody\n\nNested comment");
  });
});
