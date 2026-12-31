// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { PublicSite } from "./PublicSite";
import type { EnquiryPayload } from "./PublicSite";
import type { PortfolioProject, StudioService } from "../content/publicApi";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const services: StudioService[] = [
  { id: "service-one", title: "Residential Interior Design", description: "", points: [], image_url: "", display_order: 0, is_active: true },
  { id: "service-two", title: "Space Planning", description: "", points: [], image_url: "", display_order: 1, is_active: true },
  { id: "service-three", title: "Bedroom Design", description: "", points: [], image_url: "/images/bedroom.png", display_order: 2, is_active: true },
];

const projects: PortfolioProject[] = [
  {
    id: "project-one",
    slug: "courtyard-apartment",
    title: "Courtyard apartment",
    category: "Living",
    location: "",
    design_style: "",
    completion_year: null,
    area: null,
    duration: "",
    description: "",
    design_concept: "",
    materials: "",
    is_featured: true,
    is_published: true,
    display_order: 0,
    images: [{
      id: "image-one",
      file_name: "courtyard.jpg",
      content_type: "image/jpeg",
      size_bytes: 10,
      display_order: 0,
      created_at: "",
      download_url: "/api/public/portfolio/courtyard-apartment/images/image-one",
    }],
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
    is_featured: true,
    is_published: true,
    display_order: 1,
    images: [],
    created_at: "",
    updated_at: "",
  },
];

function installPublicApiMock() {
  vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    const result = url.endsWith("/public/services") ? services : projects;
    return Promise.resolve(new Response(JSON.stringify(result), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));
  }));
}

function renderSite(onSubmitEnquiry = vi.fn<(payload: EnquiryPayload) => Promise<void>>()) {
  installPublicApiMock();
  return render(
    <MemoryRouter>
      <PublicSite onSubmitEnquiry={onSubmitEnquiry} />
    </MemoryRouter>,
  );
}

describe("personal public site interactions", () => {
  it("recalculates the estimator when scope, finish, and area change", async () => {
    const user = userEvent.setup();
    renderSite();

    expect(screen.getByText("₹19.6 lakh–₹28.0 lakh")).toBeTruthy();
    await user.selectOptions(screen.getByLabelText("Scope"), "0");
    await user.selectOptions(screen.getByLabelText("Finish level"), "1");
    expect(screen.getByText("₹1.6 lakh–₹2.7 lakh")).toBeTruthy();

    fireEvent.change(screen.getByRole("slider", { name: /Carpet area/i }), {
      target: { value: "300" },
    });
    expect(screen.getByText("300 sq ft")).toBeTruthy();
    expect(screen.getByText("₹0.4 lakh–₹0.6 lakh")).toBeTruthy();
  });

  it("filters only portfolio records returned by the backend", async () => {
    const user = userEvent.setup();
    renderSite();

    expect(await screen.findByRole("link", { name: /Courtyard apartment/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Quiet bedroom/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Living" }));
    expect(screen.getByRole("link", { name: /Courtyard apartment/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Quiet bedroom/ })).toBeNull();
  });

  it("labels the supplied bedroom photograph as illustrative service imagery", async () => {
    renderSite();

    expect(await screen.findByRole("img", {
      name: "Bedroom Design · illustrative sample interior",
    })).toBeTruthy();
  });

  it("validates the contact form before calling the submission handler", async () => {
    const user = userEvent.setup();
    const onSubmitEnquiry = vi.fn<(payload: EnquiryPayload) => Promise<void>>();
    renderSite(onSubmitEnquiry);

    await user.click(screen.getByRole("button", { name: "Send enquiry" }));
    expect(screen.getByText("Please enter your name.")).toBeTruthy();
    expect(onSubmitEnquiry).not.toHaveBeenCalled();
  });

  it("shows failed submissions and retains the visitor's form values", async () => {
    const user = userEvent.setup();
    const onSubmitEnquiry = vi.fn<(payload: EnquiryPayload) => Promise<void>>()
      .mockRejectedValue(new Error("network unavailable"));
    renderSite(onSubmitEnquiry);

    await user.type(screen.getByLabelText("Full name"), "Asha");
    await user.type(screen.getByLabelText("Email address"), "asha@example.com");
    await user.type(screen.getByLabelText("Project description"), "A calm living room with more storage.");
    await user.click(screen.getByRole("checkbox", { name: /I agree that Pavan Lellela/i }));
    await user.click(screen.getByRole("button", { name: "Send enquiry" }));

    expect(await screen.findByText("Your enquiry could not be saved. network unavailable")).toBeTruthy();
    expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe("Asha");
    expect((screen.getByLabelText("Project description") as HTMLTextAreaElement).value).toBe("A calm living room with more storage.");
    expect(onSubmitEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Asha", email: "asha@example.com", phone: null, consent: true }),
    );
  });

  it("shows success only after the enquiry handler saves the payload", async () => {
    const user = userEvent.setup();
    const onSubmitEnquiry = vi.fn<(payload: EnquiryPayload) => Promise<void>>()
      .mockResolvedValue(undefined);
    renderSite(onSubmitEnquiry);

    await user.type(screen.getByLabelText("Full name"), "Asha");
    await user.type(screen.getByLabelText("Email address"), "asha@example.com");
    await user.type(screen.getByLabelText("Project description"), "A calm living room.");
    await user.click(screen.getByRole("checkbox", { name: /I agree that Pavan Lellela/i }));
    await user.click(screen.getByRole("button", { name: "Send enquiry" }));

    expect(await screen.findByText("Thank you. Your enquiry has been sent to Pavan Lellela.")).toBeTruthy();
    expect(onSubmitEnquiry).toHaveBeenCalledOnce();
    expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe("");
  });
});
