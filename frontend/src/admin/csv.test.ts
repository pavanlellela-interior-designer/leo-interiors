import { describe, expect, it } from "vitest";
import { clientsToCSV, csvCell } from "./csv";
import type { Client } from "./types";

describe("CSV export escaping", () => {
  it("quotes fields and doubles embedded quotes", () => {
    expect(csvCell('A "good" room, please')).toBe('"A ""good"" room, please"');
  });

  it.each(["=2+2", " +SUM(A1:A2)", "-1+2", "@cmd"])(
    "neutralizes formula-leading value %s",
    (value) => {
      expect(csvCell(value)).toBe(`"'${value}"`);
    },
  );

  it("exports sensitive client values as escaped CSV cells", () => {
    const client = {
      id: "c1",
      name: "=HYPERLINK(\"https://example.test\")",
      email: null,
      phone: "+919876543210",
      whatsapp: null,
      space_type: "Home",
      property_location: "",
      property_type: "",
      preferred_style: "",
      message: "Asked for a call",
      budget_estimate: null,
      source: "manual",
      status: "Lead",
      assigned_staff_id: null,
      assigned_staff_name: null,
      created_at: "2026-12-31T12:00:00.000Z",
      updated_at: "2026-12-31T12:00:00.000Z",
    } satisfies Client;

    const csv = clientsToCSV([client]);
    expect(csv).toContain('"\'=HYPERLINK(""https://example.test"")"');
    expect(csv).toContain("\"'+919876543210\"");
    expect(csv.split("\r\n")).toHaveLength(2);
  });
});
