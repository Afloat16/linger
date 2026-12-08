import { describe, expect, it } from "vitest";
import { decodeMail } from "./connector-mail.js";

const textPart = (mimeType: string, text: string) => ({
  mimeType,
  body: { data: Buffer.from(text).toString("base64url") },
});

describe("Gmail multipart bodies", () => {
  it.each(["text/plain", "text/html"])(
    "preserves sequential %s sections around an attachment",
    (mimeType) => {
      const mail = decodeMail("gmail", {
        id: "message_mixed",
        payload: {
          mimeType: "multipart/mixed",
          parts: [
            textPart(mimeType, "Opening section"),
            {
              ...textPart("text/plain", "Attachment content"),
              filename: "notes.txt",
            },
            textPart(mimeType, "Closing section"),
          ],
        },
      });
      expect(mail[mimeType === "text/html" ? "bodyHtml" : "bodyText"]).toBe(
        "Opening section\n\nClosing section",
      );
      expect(mail.attachments).toEqual([
        { name: "notes.txt", mimeType: "text/plain", isInline: false },
      ]);
    },
  );

  it("combines nested mixed and alternative containers in document order", () => {
    const mail = decodeMail("gmail", {
      id: "message_nested",
      payload: {
        mimeType: "multipart/mixed",
        parts: [
          {
            mimeType: "multipart/alternative",
            parts: [
              textPart("text/plain", "Plain opening"),
              textPart("text/html", "<p>HTML opening</p>"),
            ],
          },
          {
            mimeType: "multipart/mixed",
            parts: [
              {
                mimeType: "multipart/alternative",
                parts: [
                  textPart("text/plain", "Plain closing"),
                  textPart("text/html", "<p>HTML closing</p>"),
                ],
              },
              textPart("text/plain", "Final note"),
            ],
          },
        ],
      },
    });
    expect(mail.bodyText).toBe("Plain opening\n\nPlain closing\n\nFinal note");
    expect(mail.bodyHtml).toBe("<p>HTML opening</p>\n\n<p>HTML closing</p>");
  });

  it("keeps the last supported alternative of each body type", () => {
    const mail = decodeMail("gmail", {
      id: "message_alternatives",
      payload: {
        mimeType: "multipart/alternative",
        parts: [
          textPart("text/plain", "Plain version"),
          textPart("text/html", "<p>Early HTML version</p>"),
          textPart("text/html", "<p>Preferred HTML version</p>"),
        ],
      },
    });
    expect(mail.bodyText).toBe("Plain version");
    expect(mail.bodyHtml).toBe("<p>Preferred HTML version</p>");
  });
});
