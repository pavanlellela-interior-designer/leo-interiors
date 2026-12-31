import type { Client } from "./types";

const formulaPrefix = /^[\u0000-\u0020]*[=+\-@]/;

export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = formulaPrefix.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function clientsToCSV(clients: Client[]): string {
  const fields: (keyof Client)[] = [
    "name",
    "email",
    "phone",
    "whatsapp",
    "space_type",
    "property_location",
    "property_type",
    "preferred_style",
    "status",
    "source",
    "budget_estimate",
    "assigned_staff_name",
    "created_at",
    "updated_at",
    "message",
  ];
  return [
    fields.map(csvCell).join(","),
    ...clients.map((client) =>
      fields.map((field) => csvCell(client[field])).join(","),
    ),
  ].join("\r\n");
}
