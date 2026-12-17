import { expect, it } from "vitest";
import type { TeamHubDocumentPlacementNode } from "@/features/teamhub/teamhub-types";
import { isFolderMoveCycle } from "./my-documents-tree-helpers";

function folder(id: string, parent_id?: string): TeamHubDocumentPlacementNode {
  return {
    id,
    name: id,
    parent_id,
    node_kind: "folder",
    sort_key: id,
    created_at: "2026-01-01",
  } as TeamHubDocumentPlacementNode;
}
it("rejects a move into a pre-existing cycle outside the source", () => {
  const items = [folder("a", "b"), folder("b", "a"), folder("other")];
  expect(isFolderMoveCycle("other", "b", items)).toBe(true);
  expect(isFolderMoveCycle("a", "other", items)).toBe(false);
});
