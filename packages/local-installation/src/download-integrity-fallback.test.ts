import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { requestUrlText } from "@linger/service-kit";
import { afterEach, expect, it, vi } from "vitest";
import { downloadVerified, type DownloadDiagnosticEvent } from "./download.js";

const roots: string[] = [];
const timing = { attempts: 1, retryDelayMs: 0, idleTimeoutMs: 1_000 };
const trusted = Buffer.from("trusted release archive");
const digest = createHash("sha256").update(trusted).digest("hex");

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), "linger-integrity-fallback-"));
  roots.push(root);
  return {
    root,
    options: {
      url: "https://primary.example/release.tgz",
      mirrors: ["https://mirror.example/release.tgz"],
      output: path.join(root, "release.tgz"),
      algorithm: "sha256" as const,
      digest,
      maxBytes: 1_000,
      signal: new AbortController().signal,
      resumable: true,
    },
  };
}

it("restarts on a healthy mirror after a completed transfer fails integrity", async () => {
  const { root, options } = await fixture();
  const requests: { host: string; range: string | null }[] = [];
  const events: DownloadDiagnosticEvent[] = [];
  const served = await downloadVerified(
    { ...options, onDiagnostic: (event) => events.push(event) },
    async (url, init) => {
      const host = new URL(requestUrlText(url)).host;
      requests.push({ host, range: new Headers(init?.headers).get("range") });
      return new Response(
        host === "primary.example" ? "damaged release archive" : trusted,
      );
    },
    timing,
  );
  expect(served).toBe(options.mirrors[0]);
  expect(requests).toEqual([
    { host: "primary.example", range: null },
    { host: "mirror.example", range: null },
  ]);
  expect(await readFile(options.output)).toEqual(trusted);
  expect(await readdir(root)).toEqual(["release.tgz"]);
  expect(events).toEqual([
    expect.objectContaining({
      kind: "host_switch",
      reason: "checksum mismatch",
      completed: 0,
    }),
  ]);
});

it("discards a damaged saved partial before trying the next mirror", async () => {
  const { options } = await fixture();
  await writeFile(`${options.output}.part`, Buffer.alloc(trusted.length, 120));
  const ranges: (string | null)[] = [];
  await downloadVerified(
    options,
    async (_url, init) => {
      ranges.push(new Headers(init?.headers).get("range"));
      return ranges.length === 1
        ? new Response(null, { status: 416 })
        : new Response(trusted);
    },
    timing,
  );
  expect(ranges).toEqual([`bytes=${trusted.length}-`, null]);
  expect(await readFile(options.output)).toEqual(trusted);
});

it("leaves no unverified partial when every mirror serves bad bytes", async () => {
  const { root, options } = await fixture();
  const fetcher = vi.fn(async () => new Response("damaged archive"));
  await expect(downloadVerified(options, fetcher, timing)).rejects.toThrow(
    /checksum/i,
  );
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(await readdir(root)).toEqual([]);
});
