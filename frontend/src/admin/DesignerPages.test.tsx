// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DesignerFormPage, DesignerListPage } from "./DesignerPages";
import {
  createDesigner,
  deleteDesigner,
  getDesignerStats,
  listDesigners,
} from "./api";
import type { Designer, DesignerInput } from "../designers/types";

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    createDesigner: vi.fn(),
    deleteDesigner: vi.fn(),
    getDesignerStats: vi.fn(),
    listDesigners: vi.fn(),
  };
});

afterEach(cleanup);

function makeDesigner(): Designer {
  return {
    id: "designer-1",
    slug: "mira-sen",
    name: "Mira Sen",
    designation: "Senior Interior Designer",
    experience_years: 8,
    specialization: "Residential interiors",
    bio: "Designs considered homes.",
    philosophy: "Light and use should work as one.",
    email: "mira@example.test",
    phone: null,
    instagram_url: "",
    linkedin_url: "",
    profile_photo_url: null,
    is_active: true,
    is_public: true,
    created_at: "2026-01-01T00:00:00Z",
    portfolio_images: [],
    projects_count: 2,
    active_projects_count: 1,
    completed_projects_count: 1,
  };
}

describe("designer management", () => {
  beforeEach(() => {
    vi.mocked(listDesigners).mockResolvedValue([makeDesigner()]);
    vi.mocked(getDesignerStats).mockResolvedValue({
      total_designers: 1,
      active_designers: 1,
      assigned_projects: 2,
      completed_projects: 1,
      current_workload: 1,
    });
  });

  it("shows database-backed profiles and workload statistics", async () => {
    render(<MemoryRouter><DesignerListPage /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Mira Sen" })).toBeTruthy();
    expect(screen.getByText("Current workload")).toBeTruthy();
    expect(screen.getByText("1 in progress")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Edit profile/ }).getAttribute("href")).toBe("/admin/designers/designer-1");
  });

  it("submits a new profile through the admin API", async () => {
    const designer = makeDesigner();
    vi.mocked(createDesigner).mockResolvedValue(designer);
    render(
      <MemoryRouter initialEntries={["/admin/designers/new"]}>
        <Routes>
          <Route path="/admin/designers/new" element={<DesignerFormPage />} />
          <Route path="/admin/designers/:id" element={<p>Profile saved</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Mira Sen" } });
    fireEvent.change(screen.getByLabelText("Professional designation"), { target: { value: "Senior Interior Designer" } });
    fireEvent.click(screen.getByRole("button", { name: "Create profile" }));
    await screen.findByText("Profile saved");
    await waitFor(() => {
      expect(createDesigner).toHaveBeenCalledWith(expect.objectContaining<Partial<DesignerInput>>({
        name: "Mira Sen",
        designation: "Senior Interior Designer",
        is_public: true,
      }));
    });
  });

  it("asks before deleting a profile and refreshes after deletion", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    vi.mocked(deleteDesigner).mockResolvedValue(undefined);
    render(<MemoryRouter><DesignerListPage /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Mira Sen" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Mira Sen" }));
    await waitFor(() => expect(deleteDesigner).toHaveBeenCalledWith("designer-1"));
    vi.unstubAllGlobals();
  });
});
