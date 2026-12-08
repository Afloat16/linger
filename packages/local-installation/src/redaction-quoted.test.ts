import { expect, it } from "vitest";
import { lineRedactor, redact } from "./redaction.js";

it.each(["password", "api_key", "token", "client_secret"])(
  "redacts the complete escaped JSON %s value",
  (key) => {
    const secret = 'prefix"private-tail\\suffix';
    const line = JSON.stringify({ [key]: secret, status: "failed" });
    expect(redact(line)).toBe(`{"${key}":[REDACTED],"status":"failed"}`);
  },
);

it("keeps escaped single quotes inside the value being redacted", () => {
  expect(redact("password='prefix\\'private-tail' status=failed")).toBe(
    "password=[REDACTED] status=failed",
  );
});

it("does not consume a diagnostic after a quoted value ending in a backslash", () => {
  expect(
    redact(JSON.stringify({ token: "private\\", reason: "timeout" })),
  ).toBe('{"token":[REDACTED],"reason":"timeout"}');
});

it("redacts escaped credentials split across log stream writes", () => {
  const lines: string[] = [];
  const output = lineRedactor((line) => lines.push(line));
  output.write('password="prefix\\');
  output.write('"private-tail" status=failed\n');
  output.flush();
  expect(lines).toEqual(["password=[REDACTED] status=failed\n"]);
});
