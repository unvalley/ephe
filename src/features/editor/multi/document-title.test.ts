import { describe, expect, it } from "vitest";
import { getDocumentTitle } from "./document-title";

describe("getDocumentTitle", () => {
  it("returns null for a blank document", () => {
    expect(getDocumentTitle("")).toBeNull();
    expect(getDocumentTitle("\n  \n\t\n")).toBeNull();
  });

  it("strips heading markers", () => {
    expect(getDocumentTitle("# Today\n\nbody")).toBe("Today");
    expect(getDocumentTitle("### Notes")).toBe("Notes");
  });

  it("skips leading blank lines", () => {
    expect(getDocumentTitle("\n\n  Ideas for the dock")).toBe("Ideas for the dock");
  });

  it("strips list, task, ordered and quote markers", () => {
    expect(getDocumentTitle("- [ ] Review PR")).toBe("Review PR");
    expect(getDocumentTitle("* [x] Morning run")).toBe("Morning run");
    expect(getDocumentTitle("1. First")).toBe("First");
    expect(getDocumentTitle("> - quoted item")).toBe("quoted item");
  });

  it("skips a line that is only Markdown syntax", () => {
    expect(getDocumentTitle("#\n- \nReal title")).toBe("Real title");
  });

  it("keeps a hash that is not a heading marker", () => {
    expect(getDocumentTitle("#hashtag")).toBe("#hashtag");
  });
});
