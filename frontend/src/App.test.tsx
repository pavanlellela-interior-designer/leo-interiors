// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { PortfolioProject, StudioProfile, StudioService } from "./content/publicApi";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    },
  });
}

const profile: StudioProfile = {
  owner_name: "Pavan Lellela",
  brand_name: "LEO Interior Designer",
  tagline: "Designing Spaces. Defining Lifestyles.",
  hero_headline: "Transforming Spaces Into Experiences.",
  hero_description: "Personal interior design portfolio.",
  biography: "Personal biography.",
  experience: "[Add your professional experience]",
  philosophy: "[Add your design philosophy]",
  skills: [],
  design_approach: "[Add your design approach]",
  location: "",
  phone: "",
  email: "",
  whatsapp: "",
  instagram_url: "",
  linkedin_url: "",
  photo_url: null,
  updated_at: "",
};

const services: StudioService[] = [
  { id: "service-one", title: "Residential Interior Design", description: "", points: [], image_url: "", display_order: 0, is_active: true },
  { id: "service-two", title: "Space Planning", description: "", points: [], image_url: "", display_order: 1, is_active: true },
];

const projects: PortfolioProject[] = [
  {
    id: "project-one",
    slug: "monsoon-villa",
    title: "Monsoon villa",
    category: "Villa",
    location: "",
    design_style: "",
    completion_year: null,
    area: null,
    duration: "",
    description: "Published project description.",
    design_concept: "Published design concept.",
    materials: "",
    is_featured: false,
    is_published: true,
    display_order: 0,
    images: [],
    created_at: "",
    updated_at: "",
  },
  {
    id: "project-two",
    slug: "quiet-bedroom",
    title: "Quiet bedroom",
    category: "Bedroom",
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
    display_order: 1,
    images: [],
    created_at: "",
    updated_at: "",
  },
  {
    id: "project-sample",
    slug: "sample-warm-living-room",
    title: "Sample concept — Warm Minimal Living Room",
    category: "Living Room",
    location: "Sample location · Hyderabad",
    design_style: "Warm contemporary",
    completion_year: null,
    area: 1450,
    duration: "Sample timeline · 10 weeks",
    description: "Fictional portfolio demonstration only; this is not a completed client project.",
    design_concept: "Illustrative sample concept.",
    materials: "Oak veneer and textured linen",
    is_featured: true,
    is_published: true,
    display_order: 2,
    images: [
      {
        id: "sample-image-one",
        file_name: "sample-01-cover.jpg",
        content_type: "image/jpeg",
        size_bytes: 10,
        display_order: 0,
        created_at: "",
        download_url: "/api/public/portfolio/sample-warm-living-room/images/sample-image-one",
      },
      {
        id: "sample-image-two",
        file_name: "sample-01-gallery.jpg",
        content_type: "image/jpeg",
        size_bytes: 10,
        display_order: 1,
        created_at: "",
        download_url: "/api/public/portfolio/sample-warm-living-room/images/sample-image-two",
      },
    ],
    created_at: "",
    updated_at: "",
  },
];

function installApiMock() {
  vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/auth/me")) {
      return Promise.resolve(new Response(JSON.stringify({ detail: "Authentication required." }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }));
    }
    let result: unknown = {};
    if (url.endsWith("/public/profile")) result = profile;
    else if (url.endsWith("/public/services")) result = services;
    else if (url.endsWith("/public/portfolio")) result = projects;
    else if (url.endsWith("/public/portfolio/monsoon-villa")) result = projects[0];
    else if (url.endsWith("/public/portfolio/quiet-bedroom")) result = projects[1];
    else if (url.endsWith("/public/portfolio/sample-warm-living-room")) result = projects[2];
    return Promise.resolve(new Response(JSON.stringify(result), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));
  }));
}

describe("admin route protection", () => {
  it("redirects an unauthenticated visitor from client management to sign in", async () => {
    installApiMock();
    render(
      <MemoryRouter initialEntries={["/admin/clients"]}>
        <App />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Admin sign in" })).toBeTruthy();
    });
    expect(screen.queryByRole("heading", { name: "Clients" })).toBeNull();
  });
});

describe("personal public pages", () => {
  it("filters published projects and opens the selected project detail route", async () => {
    installApiMock();
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Selected projects by Pavan Lellela." })).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Villa" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Villa" }));
    await user.click(screen.getByRole("link", { name: "View Monsoon villa project" }));

    expect(await screen.findByRole("heading", { name: "Monsoon villa" })).toBeTruthy();
    expect(screen.getByText("Designed by")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pavan Lellela" })).toBeTruthy();
    expect(screen.getByText("Published design concept.")).toBeTruthy();
  });

  it("routes an editable service into the contact enquiry form", async () => {
    installApiMock();
    render(
      <MemoryRouter initialEntries={["/contact?service=Space%20Planning"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Tell me what you’re planning." })).toBeTruthy();
    await waitFor(() => {
      expect((screen.getByLabelText("Service you’re interested in") as HTMLSelectElement).value).toBe("Space Planning");
    });
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.getByLabelText("Phone number")).toBeTruthy();
    expect(screen.getByLabelText("Project budget")).toBeTruthy();
  });

  it("labels sample concepts and opens their project images in a navigable lightbox", async () => {
    installApiMock();
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <App />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("link", { name: "View Warm Minimal Living Room project" }));
    expect(await screen.findByRole("heading", { name: "Warm Minimal Living Room" })).toBeTruthy();
    expect(screen.getByText(/fictional portfolio content, not a completed client project/i)).toBeTruthy();
    expect(screen.queryByText("Designed by")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Open image 1 of 2: Warm Minimal Living Room" }));
    const dialog = screen.getByRole("dialog", { name: "Warm Minimal Living Room image viewer" });
    expect((dialog as HTMLDialogElement).open).toBe(true);

    await user.click(screen.getByRole("button", { name: "Next image" }));
    expect(screen.getByRole("img", { name: /image 2 of 2/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Close image viewer" }));
    await waitFor(() => expect((dialog as HTMLDialogElement).open).toBe(false));
  });
});
