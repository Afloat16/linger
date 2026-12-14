import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { ArtifactFiles } from "./artifact-files.js";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => fs.rm(directory, { recursive: true, force: true })),
  );
});

describe("pending document downloads", () => {
  it.each(["downloadFile", "openWithDefaultApp", "revealInFolder"] as const)(
    "does not publish a pending response through %s",
    async (action) => {
      const root = await fs.mkdtemp(path.join(os.tmpdir(), "linger-pending-"));
      directories.push(root);
      const cancellations: ReturnType<typeof vi.spyOn>[] = [];
      const fetchFile = vi.fn(async () => {
        if (fetchFile.mock.calls.length > 6)
          return new Response("ready document");
        const response = new Response('{"status":"preparing"}', {
          status: 202,
          headers: { "retry-after": "0.001" },
        });
        cancellations.push(vi.spyOn(response.body!, "cancel"));
        return response;
      });
      const openPath = vi.fn(async () => "");
      const showItemInFolder = vi.fn();
      const host = new ArtifactFiles({
        cacheRoot: path.join(root, "cache"),
        downloadsDir: path.join(root, "downloads"),
        platform: "darwin",
        resolveServerUrl: () => "http://127.0.0.1:3000",
        fetchFile,
        openPath,
        showItemInFolder,
      });
      const request = {
        documentId: "document_pending",
        versionId: "version_pending",
        filename: "report.txt",
      };

      expect(await host[action](request)).toEqual({
        ok: false,
        code: "DOWNLOAD_FAILED",
        message: "Download pending",
      });
      expect(fetchFile).toHaveBeenCalledTimes(6);
      for (const cancel of cancellations) expect(cancel).toHaveBeenCalledOnce();
      expect(openPath).not.toHaveBeenCalled();
      expect(showItemInFolder).not.toHaveBeenCalled();
      const files = await fs.readdir(root, { recursive: true });
      expect(files.some((file) => file.endsWith("report.txt"))).toBe(false);
      expect(files.some((file) => file.endsWith(".complete.json"))).toBe(false);

      const retry = await host[action](request);
      expect(retry.ok).toBe(true);
      if (!retry.ok) throw new Error("Expected the completed retry to succeed");
      expect(await fs.readFile(retry.path, "utf8")).toBe("ready document");
      expect(fetchFile).toHaveBeenCalledTimes(7);
      host.dispose();
    },
  );

  it("accepts completed content on the final retry", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "linger-ready-"));
    directories.push(root);
    const fetchFile = vi.fn(async () =>
      fetchFile.mock.calls.length < 6
        ? new Response("preparing", {
            status: 202,
            headers: { "retry-after": "0.001" },
          })
        : new Response("ready document"),
    );
    const host = new ArtifactFiles({
      cacheRoot: path.join(root, "cache"),
      downloadsDir: path.join(root, "downloads"),
      platform: "darwin",
      resolveServerUrl: () => "http://127.0.0.1:3000",
      fetchFile,
      openPath: async () => "",
      showItemInFolder: vi.fn(),
    });
    const result = await host.downloadFile({
      documentId: "document_ready",
      filename: "report.txt",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected the final retry to succeed");
    expect(await fs.readFile(result.path, "utf8")).toBe("ready document");
    expect(fetchFile).toHaveBeenCalledTimes(6);
    host.dispose();
  });
});
