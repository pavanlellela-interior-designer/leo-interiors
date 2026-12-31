// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientListPage } from "./AdminPages";
import { listClients } from "./api";
import type { Client } from "./types";

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return { ...actual, listClients: vi.fn() };
});

afterEach(cleanup);

function makeClient(index: number, status: Client["status"]): Client {
  return {
    id: `client-${index}`,
    name: index === 1 ? "Asha Rao" : `Client ${index}`,
    email: `client${index}@example.test`,
    phone: null,
    whatsapp: null,
    space_type: "Apartment design",
    property_location: "Pune",
    property_type: "Apartment",
    budget_estimate: null,
    preferred_style: "Warm minimal",
    message: "",
    source: "manual",
    status,
    assigned_staff_id: null,
    assigned_staff_name: null,
    created_at: new Date(2026, 0, index).toISOString(),
    updated_at: new Date(2026, 0, index).toISOString(),
  };
}

function renderClientList() {
  return render(
    <MemoryRouter initialEntries={["/admin/clients"]}>
      <ClientListPage />
    </MemoryRouter>,
  );
}

describe("admin client list", () => {
  beforeEach(() => {
    vi.mocked(listClients).mockImplementation(async (params = {}) => {
      const all = [
        makeClient(1, "Lead"),
        makeClient(2, "Active"),
        ...Array.from({ length: 10 }, (_, index) => makeClient(index + 3, "Completed")),
      ];
      const matched = all.filter((client) =>
        (!params.status || client.status === params.status)
        && (!params.search || `${client.name} ${client.email}`.toLowerCase().includes(params.search.toLowerCase())),
      );
      const start = params.offset ?? 0;
      return {
        items: matched.slice(start, start + (params.limit ?? 10)),
        total: matched.length,
      };
    });
  });

  it("applies server search and status filters", async () => {
    renderClientList();
    expect(await screen.findByRole("link", { name: "Asha Rao" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Filter clients by status"), {
      target: { value: "Lead" },
    });
    await waitFor(() => {
      expect(listClients).toHaveBeenLastCalledWith({
        search: "",
        status: "Lead",
        sort: "newest",
        offset: 0,
        limit: 10,
      });
    });
    expect(screen.getByRole("link", { name: "Asha Rao" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Client 2" })).toBeNull();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search clients" }), {
      target: { value: "asha" },
    });
    await waitFor(() => {
      expect(listClients).toHaveBeenLastCalledWith(expect.objectContaining({ search: "asha", status: "Lead" }));
    });
  });

  it("requests the next page from the API", async () => {
    renderClientList();
    expect(await screen.findByText(/Page 1 of 2/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    await waitFor(() => {
      expect(listClients).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 10, limit: 10 }));
    });
    expect(await screen.findByText(/Page 2 of 2/)).toBeTruthy();
  });
});
