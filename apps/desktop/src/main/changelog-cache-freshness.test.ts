import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import type { DesktopChangelogFeed } from "../shared/api.js";
import { ChangelogClient } from "./changelog.js";
import { DEFAULT_FEED_URL } from "./update-manifest.js";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

function feed(version: string, headline = version): DesktopChangelogFeed {
  const locale = {
    headline,
    highlights: [
      {
        icon: "wrench" as const,
        title: "Reliability",
        summary: "Improved reliability.",
      },
    ],
    fixes: [],
  };
  return {
    schema: 1,
    generatedAt: "2026-12-01T00:00:00Z",
    releases: [{ version, publishedAt: "2026-12-01", en: locale, zh: locale }],
  };
}

async function cachePath(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "linger-changelog-cache-"));
  directories.push(dir);
  return path.join(dir, "changelog.json");
}

describe("changelog cache freshness", () => {
  it.each([false, true])(
    "retains a newer cache when remote feeds lag (bundled: %s)",
    async (bundled) => {
      const cacheFile = await cachePath();
      const cached = feed("1.2.0");
      const original = JSON.stringify(cached);
      await writeFile(cacheFile, original);
      const fetcher = vi.fn(
        async () => new Response(JSON.stringify(feed("1.1.0"))),
      );
      const client = new ChangelogClient({
        cacheFile,
        bundled: bundled ? feed("1.0.0") : undefined,
        fetch: fetcher,
      });

      expect(
        await client.getChangelog({
          feedUrl: DEFAULT_FEED_URL,
          channel: "stable",
        }),
      ).toEqual(cached);
      expect(await readFile(cacheFile, "utf8")).toBe(original);
      expect(fetcher).toHaveBeenCalledTimes(2);
    },
  );

  it("tries the fallback feed when the primary is older than the cache", async () => {
    const cacheFile = await cachePath();
    await writeFile(cacheFile, JSON.stringify(feed("1.2.0")));
    const latest = feed("1.3.0");
    const fetcher = vi.fn(
      async (input: string | URL | Request) =>
        new Response(
          JSON.stringify(
            input.toString().includes("channel-stable")
              ? feed("1.1.0")
              : latest,
          ),
        ),
    );
    const client = new ChangelogClient({
      cacheFile,
      bundled: feed("1.0.0"),
      fetch: fetcher,
    });

    expect(
      await client.getChangelog({
        feedUrl: DEFAULT_FEED_URL,
        channel: "stable",
      }),
    ).toEqual(latest);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(await readFile(cacheFile, "utf8"))).toEqual(latest);
  });

  it("refreshes corrected notes for the same release without a fallback request", async () => {
    const cacheFile = await cachePath();
    await writeFile(cacheFile, JSON.stringify(feed("1.2.0", "Old notes")));
    const corrected = feed("1.2.0", "Corrected notes");
    const fetcher = vi.fn(async () => new Response(JSON.stringify(corrected)));
    const client = new ChangelogClient({ cacheFile, fetch: fetcher });

    expect(
      await client.getChangelog({
        feedUrl: DEFAULT_FEED_URL,
        channel: "stable",
      }),
    ).toEqual(corrected);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(JSON.parse(await readFile(cacheFile, "utf8"))).toEqual(corrected);
  });
});
