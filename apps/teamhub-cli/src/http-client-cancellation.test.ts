import { afterEach, describe, expect, it, vi } from "vitest";
import { createTeamHubClient } from "./http-client.js";

const config = {
  url: "https://teamhub.example",
  token: "th_agent_fixture",
  identityKey: "identity",
  scope: { kind: "room" as const, id: "room_one" },
};

afterEach(() => vi.restoreAllMocks());

describe("typed TeamHub request cancellation", () => {
  it("rejects a read whose caller has already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = createTeamHubClient(config, {
      fetch: async (_url, options) => {
        options?.signal?.throwIfAborted();
        return Response.json({ files: [] });
      },
    });
    await expect(
      client.api.GET("/api/agent/v1/files", { signal: controller.signal }),
    ).rejects.toMatchObject({ code: "connection_failed" });
  });

  it("stops an in-flight read when the caller aborts", async () => {
    const controller = new AbortController();
    const client = createTeamHubClient(config, {
      fetch: async (_url, options) => {
        controller.abort();
        options?.signal?.throwIfAborted();
        return Response.json({ files: [] });
      },
    });
    await expect(
      client.api.GET("/api/agent/v1/files", { signal: controller.signal }),
    ).rejects.toMatchObject({ code: "connection_failed" });
  });

  it("retains the transport deadline when the request has a caller signal", async () => {
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    const client = createTeamHubClient(config, {
      fetch: async (_url, options) => {
        deadline.abort();
        options?.signal?.throwIfAborted();
        return Response.json({ files: [] });
      },
    });
    await expect(
      client.api.GET("/api/agent/v1/files", {
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: "connection_failed" });
  });
});
