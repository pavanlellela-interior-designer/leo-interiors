import { describe, expect, it } from "vitest";
import { parseContact } from "./contact";

describe("parseContact", () => {
  it("accepts email addresses and formatted phone numbers", () => {
    expect(parseContact("studio@example.com")).toEqual({
      email: "studio@example.com",
      phone: null,
    });
    expect(parseContact("+91 (98765) 43210")).toEqual({
      email: null,
      phone: "+91 (98765) 43210",
    });
  });

  it("rejects short numbers, malformed emails, and overlong phone values", () => {
    expect(parseContact("123456789")).toBeNull();
    expect(parseContact("contact@invalid")).toBeNull();
    expect(parseContact(`${"9".repeat(41)}`)).toBeNull();
    expect(parseContact("bad@1234567890")).toBeNull();
  });
});
