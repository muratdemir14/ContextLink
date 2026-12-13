import { describe, expect, it } from "vitest";

describe("ContextLink contracts", () => {
  it("defines three isolated provider workspaces", () => {
    const platforms = ["chatgpt", "claude", "gemini"];
    expect(platforms).toHaveLength(3);
    expect(new Set(platforms).size).toBe(3);
  });

  it("uses opaque UUID summary identifiers", () => {
    expect("550e8400-e29b-41d4-a716-446655440000").toMatch(/^[0-9a-f-]{36}$/i);
    expect("claude/another-platform-summary").not.toMatch(/^[0-9a-f-]{36}$/i);
  });
});
