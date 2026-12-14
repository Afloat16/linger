// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineGlobalProperty } from "@/test/global-properties";

import {
  appendRoomComposerHistory,
  clearRoomDrafts,
  readRoomComposerDraft,
  readRoomComposerHistory,
  subscribeRoomComposerDrafts,
  writeRoomComposerDraft,
} from "./room-drafts";

const firstRoom = {
  accountId: "account-1",
  roomId: "room-1",
  tenantId: "tenant-1",
};

describe("Room drafts", () => {
  beforeEach(() => {
    defineGlobalProperty(window, "localStorage", {
      configurable: true,
      value: createTestStorage(),
    });
    clearRoomDrafts();
  });

  afterEach(() => vi.restoreAllMocks());

  it("keeps failed writes scoped in memory instead of restoring stale stored drafts", () => {
    writeRoomComposerDraft(firstRoom, textDraft("previously saved"));
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const scopes = [
      firstRoom,
      { ...firstRoom, accountId: "account-2" },
      { ...firstRoom, tenantId: "tenant-2" },
      { ...firstRoom, roomId: "room-2" },
      { ...firstRoom, threadId: "message-1" },
    ];

    scopes.forEach((scope, index) => {
      writeRoomComposerDraft(scope, textDraft(`unsent ${index}`));
    });

    scopes.forEach((scope, index) => {
      expect(readRoomComposerDraft(scope)).toEqual(
        textDraft(`unsent ${index}`),
      );
    });
  });

  it("keeps immutable draft snapshots and resumes stored reads after a successful write", () => {
    const storage = window.localStorage;
    const full = vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const draft = {
      ...textDraft("unsent"),
      documentReferences: [{ documentId: "document-1", token: "@Report" }],
    };
    writeRoomComposerDraft(firstRoom, draft);
    draft.body = "changed outside the writer";
    draft.documentReferences[0]!.token = "@Changed";
    const restored = readRoomComposerDraft(firstRoom);
    expect(restored.body).toBe("unsent");
    expect(restored.documentReferences[0]!.token).toBe("@Report");
    restored.body = "changed outside the reader";
    expect(readRoomComposerDraft(firstRoom).body).toBe("unsent");

    full.mockRestore();
    writeRoomComposerDraft(firstRoom, textDraft("saved again"));
    const key = "linger.room-composer-draft:account-1:tenant-1:room-1";
    const saved = JSON.parse(storage.getItem(key)!) as Record<string, unknown>;
    storage.setItem(key, JSON.stringify({ ...saved, body: "another tab" }));
    expect(readRoomComposerDraft(firstRoom).body).toBe("another tab");
  });

  it("keeps a deletion tombstone when removing a saved draft fails", () => {
    writeRoomComposerDraft(firstRoom, textDraft("already sent"));
    const remove = vi
      .spyOn(window.localStorage, "removeItem")
      .mockImplementation(() => {
        throw new DOMException("Unavailable", "SecurityError");
      });

    writeRoomComposerDraft(firstRoom, textDraft(""));
    expect(readRoomComposerDraft(firstRoom)).toEqual(textDraft(""));
    remove.mockRestore();
    expect(readRoomComposerDraft(firstRoom)).toEqual(textDraft(""));
    writeRoomComposerDraft(firstRoom, textDraft(""));
    expect(window.localStorage.length).toBe(0);
  });

  it("clears fallback drafts and retries failed sign-out cleanup before reading old data", () => {
    writeRoomComposerDraft(firstRoom, textDraft("saved draft"));
    appendRoomComposerHistory(firstRoom, historyEntry("saved message"));
    const storage = window.localStorage;
    const full = vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    writeRoomComposerDraft(firstRoom, textDraft("newer draft"));
    const remove = vi.spyOn(storage, "removeItem").mockImplementation(() => {
      throw new DOMException("Unavailable", "SecurityError");
    });

    clearRoomDrafts();
    expect(readRoomComposerDraft(firstRoom)).toEqual(textDraft(""));
    expect(readRoomComposerHistory(firstRoom)).toEqual([]);
    full.mockRestore();
    remove.mockRestore();
    expect(readRoomComposerDraft(firstRoom)).toEqual(textDraft(""));
    expect(readRoomComposerHistory(firstRoom)).toEqual([]);
    expect(storage.length).toBe(0);
  });

  it.each(["blocked", "missing"])(
    "keeps drafts and notifies clears when storage is %s",
    (mode) => {
      const storage = window.localStorage;
      writeRoomComposerDraft(firstRoom, textDraft("stored before restriction"));
      defineGlobalProperty(
        window,
        "localStorage",
        mode === "blocked"
          ? {
              configurable: true,
              get() {
                throw new DOMException("Unavailable", "SecurityError");
              },
            }
          : {
              configurable: true,
              value: undefined,
            },
      );
      const listener = vi.fn();
      const stop = subscribeRoomComposerDrafts(listener);
      try {
        writeRoomComposerDraft(firstRoom, textDraft("available in this tab"));
        expect(readRoomComposerDraft(firstRoom).body).toBe(
          "available in this tab",
        );
        clearRoomDrafts();
        expect(readRoomComposerDraft(firstRoom)).toEqual(textDraft(""));
        expect(listener).toHaveBeenCalledTimes(2);
        defineGlobalProperty(window, "localStorage", {
          configurable: true,
          value: storage,
        });
        expect(readRoomComposerDraft(firstRoom)).toEqual(textDraft(""));
      } finally {
        stop();
      }
    },
  );

  it("isolates drafts by Account, Tenant, Room, and optional Thread", () => {
    writeRoomComposerDraft(firstRoom, textDraft("first Room"));
    writeRoomComposerDraft(
      { ...firstRoom, accountId: "account-2" },
      textDraft("other Account"),
    );
    writeRoomComposerDraft(
      { ...firstRoom, roomId: "room-2" },
      textDraft("other Room"),
    );
    writeRoomComposerDraft(
      { ...firstRoom, threadId: "message-1" },
      textDraft("Thread reply"),
    );

    expect(readRoomComposerDraft(firstRoom).body).toBe("first Room");
    expect(
      readRoomComposerDraft({ ...firstRoom, accountId: "account-2" }).body,
    ).toBe("other Account");
    expect(readRoomComposerDraft({ ...firstRoom, roomId: "room-2" }).body).toBe(
      "other Room",
    );
    expect(
      readRoomComposerDraft({ ...firstRoom, threadId: "message-1" }).body,
    ).toBe("Thread reply");
  });

  it("tells subscribers about every write and clear", () => {
    const listener = vi.fn();
    const stop = subscribeRoomComposerDrafts(listener);
    writeRoomComposerDraft(firstRoom, {
      ...readRoomComposerDraft(firstRoom),
      body: "hello",
    });
    clearRoomDrafts();
    stop();
    writeRoomComposerDraft(firstRoom, {
      ...readRoomComposerDraft(firstRoom),
      body: "after",
    });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("clears only Room drafts and sent history during local sign-out", () => {
    writeRoomComposerDraft(firstRoom, textDraft("private draft"));
    appendRoomComposerHistory(firstRoom, historyEntry("private message"));
    window.localStorage.setItem("unrelated", "keep");

    clearRoomDrafts();

    expect(readRoomComposerDraft(firstRoom).body).toBe("");
    expect(readRoomComposerHistory(firstRoom)).toEqual([]);
    expect(window.localStorage.getItem("unrelated")).toBe("keep");
  });

  it("keeps the last 50 sent messages per Room and Thread without repeating the latest", () => {
    const thread = { ...firstRoom, threadId: "message-1" };
    for (let index = 1; index <= 51; index += 1) {
      appendRoomComposerHistory(firstRoom, historyEntry(`message ${index}`));
    }
    appendRoomComposerHistory(firstRoom, historyEntry("message 51"));
    appendRoomComposerHistory(firstRoom, historyEntry("  "));
    appendRoomComposerHistory(thread, historyEntry("Thread reply"));

    const bodies = readRoomComposerHistory(firstRoom).map(({ body }) => body);
    expect(bodies).toHaveLength(50);
    expect(bodies[0]).toBe("message 2");
    expect(bodies.at(-1)).toBe("message 51");
    expect(readRoomComposerHistory(thread)).toEqual([
      historyEntry("Thread reply"),
    ]);
    expect(readRoomComposerHistory({ ...firstRoom, roomId: "room-2" })).toEqual(
      [],
    );
  });

  it("leaves long messages out of history and drops older entries when storage is full", () => {
    appendRoomComposerHistory(firstRoom, historyEntry("x".repeat(2_001)));
    expect(readRoomComposerHistory(firstRoom)).toEqual([]);

    for (let index = 1; index <= 8; index += 1) {
      appendRoomComposerHistory(firstRoom, historyEntry(`message ${index}`));
    }
    const storage = window.localStorage;
    const setItem = storage.setItem.bind(storage);
    const full = vi
      .spyOn(storage, "setItem")
      .mockImplementation((key, value) => {
        // Room for only a handful of entries is left.
        if (value.length > 400) {
          throw new DOMException("Quota exceeded", "QuotaExceededError");
        }
        setItem(key, value);
      });

    appendRoomComposerHistory(firstRoom, historyEntry("newest"));
    full.mockRestore();

    const bodies = readRoomComposerHistory(firstRoom).map(({ body }) => body);
    expect(bodies.at(-1)).toBe("newest");
    expect(bodies.length).toBeLessThan(9);
  });

  it("round-trips structured Composer references", () => {
    const draft = {
      documentContexts: [],
      body: "@Codex /review-changes inspect @Launch_plan",
      documentReferences: [
        {
          documentId: "document-plan",
          token: "@Launch_plan",
        },
      ],
      mentions: [
        {
          display_name: "Codex",
          id: "actor-codex",
          kind: "agent" as const,
          tenant_id: "tenant-1",
        },
      ],
      skillReferences: [
        {
          manifestVersion: "1.0.0",
          skillId: "skill-review",
          target: "actor-codex",
          token: "/review-changes",
        },
      ],
    };

    writeRoomComposerDraft(firstRoom, draft);

    expect(readRoomComposerDraft(firstRoom)).toEqual(draft);
  });

  it("persists immutable Document Version context without requiring message text", () => {
    const draft = {
      documentContexts: [
        {
          documentId: "document-report",
          documentVersionId: "version-report-v1",
          filename: "report.md",
          sourceRoomId: "room-source",
          sourceRoomName: "Source Room",
          versionNumber: 1,
        },
      ],
      body: "",
      documentReferences: [],
      mentions: [],
      skillReferences: [],
    };

    writeRoomComposerDraft(firstRoom, draft);

    expect(readRoomComposerDraft(firstRoom)).toEqual(draft);
  });

  it("keeps selected voice excerpts without text and discards malformed restored selections", () => {
    const voiceMaterials = [
      {
        id: "selection-1",
        documentId: "document-plan",
        title: "Plan",
        quote: "Selected source paragraph",
      },
    ];
    const draft = { ...readRoomComposerDraft(firstRoom), voiceMaterials };
    writeRoomComposerDraft(firstRoom, draft);
    expect(readRoomComposerDraft(firstRoom).voiceMaterials).toEqual(
      voiceMaterials,
    );
    expect(
      readRoomComposerDraft({ ...firstRoom, roomId: "other" }).voiceMaterials,
    ).toBeUndefined();
    writeRoomComposerDraft(firstRoom, {
      ...draft,
      voiceMaterials: [{ ...voiceMaterials[0]!, quote: "x".repeat(10_001) }],
    });
    expect(readRoomComposerDraft(firstRoom).voiceMaterials).toEqual([]);
  });

  it("keeps a Message excerpt and rejects a selection with two or no sources", () => {
    const message = {
      id: "selection-2",
      messageId: "message_abc",
      title: "AnotherMe",
      quote: "Selected chat sentence",
    };
    const draft = { ...readRoomComposerDraft(firstRoom) };
    writeRoomComposerDraft(firstRoom, { ...draft, voiceMaterials: [message] });
    expect(readRoomComposerDraft(firstRoom).voiceMaterials).toEqual([message]);
    for (const invalid of [
      { ...message, documentId: "document-plan" },
      { ...message, messageId: undefined },
      { ...message, versionId: "version-1" },
    ]) {
      writeRoomComposerDraft(firstRoom, {
        ...draft,
        voiceMaterials: [invalid],
      });
      expect(readRoomComposerDraft(firstRoom).voiceMaterials).toEqual([]);
    }
  });

  it("keeps draft text opaque, including JSON-shaped text with a format marker", () => {
    const protocolShapedText =
      '{"format":"linger-composer-draft-v1","body":"must stay JSON"}';
    writeRoomComposerDraft(firstRoom, textDraft(protocolShapedText));

    expect(readRoomComposerDraft(firstRoom)).toEqual(
      textDraft(protocolShapedText),
    );
  });

  it("filters malformed structured references and removes an empty structured draft", () => {
    window.localStorage.setItem(
      "linger.room-composer-draft:account-1:tenant-1:room-1",
      JSON.stringify({
        artifactContexts: [
          {
            artifactId: "legacy-artifact",
            artifactVersionId: "legacy-version",
            filename: "legacy.md",
            sourceRoomId: "room-source",
            sourceRoomName: "Source Room",
            versionNumber: 1,
          },
        ],
        body: "Keep valid data only",
        documentReferences: [
          { documentId: "document-plan", token: "@Launch_plan" },
          { documentId: 42, token: "@Broken" },
        ],
        format: "linger-composer-draft-v3",
        mentions: [{ display_name: "Broken" }],
        skillReferences: [{ skillId: "missing-fields" }],
      }),
    );

    expect(readRoomComposerDraft(firstRoom)).toEqual({
      documentContexts: [],
      body: "Keep valid data only",
      documentReferences: [
        { documentId: "document-plan", token: "@Launch_plan" },
      ],
      mentions: [],
      skillReferences: [],
    });

    writeRoomComposerDraft(firstRoom, {
      documentContexts: [],
      body: "",
      documentReferences: [],
      mentions: [],
      skillReferences: [],
    });
    expect(
      window.localStorage.getItem(
        "linger.room-composer-draft:account-1:tenant-1:room-1",
      ),
    ).toBeNull();
  });
});

function textDraft(body: string) {
  return {
    documentContexts: [],
    body,
    documentReferences: [],
    mentions: [],
    skillReferences: [],
  };
}

function historyEntry(body: string) {
  return { body, documentReferences: [], mentions: [], skillReferences: [] };
}

function createTestStorage(): Storage {
  const values = new Map<string, string>();
  return {
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}
