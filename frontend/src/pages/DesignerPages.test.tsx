// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MeetDesigners } from "../components/MeetDesigners";
import { DesignerProfilePage } from "./DesignerProfilePage";
import { ProjectDetailPage } from "./ProjectDetailPage";
import type { PublicDesigner } from "../designers/types";
import { getPublicDesigner, getPublicDesigners } from "../designers/publicApi";

vi.mock("../designers/publicApi", () => ({
  getPublicDesigner: vi.fn(),
  getPublicDesigners: vi.fn(),
}));

afterEach(cleanup);

const profile: PublicDesigner = {
  slug: "mira-sen",
  name: "Mira Sen",
  designation: "Senior Interior Designer",
  experience_years: 8,
  specialization: "Residential interiors",
  bio: "Designs considered homes around everyday rituals.",
  philosophy: "Light and use should work as one.",
  instagram_url: "https://instagram.com/mira",
  linkedin_url: "",
  profile_photo_url: null,
  portfolio_images: [],
};

describe("public designer profiles", () => {
  it("loads real profiles into the About page directory", async () => {
    vi.mocked(getPublicDesigners).mockResolvedValue([profile]);
    render(<MemoryRouter><MeetDesigners /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Mira Sen" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Mira Sen/ })[0].getAttribute("href")).toBe("/designers/mira-sen");
  });

  it("shows the profile biography, philosophy, and configured social link", async () => {
    vi.mocked(getPublicDesigner).mockResolvedValue(profile);
    render(
      <MemoryRouter initialEntries={["/designers/mira-sen"]}>
        <Routes><Route path="/designers/:slug" element={<DesignerProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Mira Sen" })).toBeTruthy();
    expect(screen.getByText(profile.philosophy)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Instagram/ }).getAttribute("href")).toBe(profile.instagram_url);
  });

  it("attributes a public project to the personal portfolio owner", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({
        id: "portfolio-1",
        slug: "courtyard-apartment",
        title: "Courtyard apartment",
        category: "Residential",
        location: "",
        design_style: "",
        completion_year: null,
        area: null,
        duration: "",
        description: "",
        design_concept: "",
        materials: "",
        is_featured: false,
        is_published: true,
        display_order: 0,
        images: [],
        created_at: "",
        updated_at: "",
      }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }))));
    render(
      <MemoryRouter initialEntries={["/projects/courtyard-apartment"]}>
        <Routes><Route path="/projects/:slug" element={<ProjectDetailPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Pavan Lellela" })).toBeTruthy();
    expect(screen.getByText("LEO Interior Designer")).toBeTruthy();
  });
});
