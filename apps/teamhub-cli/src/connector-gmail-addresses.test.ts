import { describe, expect, it } from "vitest";
import { decodeMail, parseAddresses } from "./connector-mail.js";

describe("Gmail recipient groups", () => {
  it("reads an undisclosed-recipient message with an empty To group", () => {
    const mail = decodeMail("gmail", {
      id: "message_group",
      payload: {
        mimeType: "text/plain",
        headers: [
          { name: "From", value: "sender@example.test" },
          { name: "To", value: "Undisclosed recipients:;" },
        ],
        body: { data: Buffer.from("Announcement").toString("base64url") },
      },
    });
    expect(mail).toMatchObject({ to: [], bodyText: "Announcement" });
  });

  it("keeps every group member and standalone mailbox in source order", () => {
    expect(
      parseAddresses(
        "Release team: Alice <alice@example.test>, Bob <bob@example.test>;, Carol <carol@example.test>, Observers: observer@example.test;",
      ),
    ).toEqual([
      { email: "alice@example.test", name: "Alice" },
      { email: "bob@example.test", name: "Bob" },
      { email: "carol@example.test", name: "Carol" },
      { email: "observer@example.test" },
    ]);
  });

  it("preserves draft Cc and Bcc members without inventing group addresses", () => {
    const draft = decodeMail(
      "gmail",
      {
        id: "draft_message",
        messageText: "Draft body",
        payload: {
          headers: [
            { name: "Cc", value: "Reviewers: reviewer@example.test;" },
            { name: "Bcc", value: "Hidden: hidden@example.test;, Empty:;" },
          ],
        },
      },
      false,
      true,
    );
    expect(draft.cc).toEqual([{ email: "reviewer@example.test" }]);
    expect(draft.bcc).toEqual([{ email: "hidden@example.test" }]);
  });

  it.each([
    "Team: broken, Bob <bob@example.test>;",
    "Team: alice@example.test",
    "<alice@example.test><bob@example.test>",
  ])("rejects the complete malformed header %j", (header) => {
    expect(() => parseAddresses(header)).toThrow(
      "An email address in the original message cannot be decoded safely.",
    );
  });
});
