import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { IMessageStateStore } from "./imessage-state.js";
import { tempDirectory } from "./test-support.js";

describe("iMessage state persistence failures", () => {
  it.each(["update", "resetTarget", "clear"] as const)(
    "keeps the last committed state when %s fails",
    (operation) => {
      const directory = tempDirectory();
      const file = path.join(directory, "state.json");
      const backup = path.join(directory, "saved.json");
      const store = new IMessageStateStore(file);
      const original = {
        rowid: 5,
        roomSeq: 2,
        replyChatId: 7,
        roomId: "room",
        inFlightSeq: null,
      };
      store.update(original);
      renameSync(file, backup);
      mkdirSync(file);

      expect(() =>
        operation === "update"
          ? store.update({ rowid: 6, inFlightSeq: 3 })
          : store[operation](),
      ).toThrow();
      expect(store.get()).toEqual(original);
      expect(readdirSync(directory).sort()).toEqual([
        "saved.json",
        "state.json",
      ]);

      rmSync(file, { recursive: true });
      renameSync(backup, file);
      store.update({ rowid: 6, roomSeq: 3 });
      expect(new IMessageStateStore(file).get()).toEqual({
        ...original,
        rowid: 6,
        roomSeq: 3,
      });
    },
  );
});
