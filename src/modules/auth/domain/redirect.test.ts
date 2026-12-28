import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps paths on our own site", () => {
    expect(safeNextPath("/")).toBe("/");
    expect(safeNextPath("/accounts?x=1")).toBe("/accounts?x=1");
    expect(safeNextPath("/accounts#top")).toBe("/accounts#top");
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["an empty string", ""],
    ["a relative path", "accounts"],
    ["a protocol-relative URL", "//evil.com"],
    ["a backslash URL", "/\\evil.com"],
    ["an absolute URL", "https://evil.com"],
    ["a hidden tab", "/\t/evil.com"],
    ["a hidden new line", "/\n/evil.com"],
    ["a hidden carriage return", "/\r\\evil.com"],
    ["a dot before the slashes", "/.//evil.com"],
    ["a step back before the slashes", "/x/..//evil.com"],
    ["an address that can't be read", "//["],
  ])("falls back to / for %s", (_name, value) => {
    expect(safeNextPath(value)).toBe("/");
  });
});
