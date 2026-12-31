import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl, normalizeApiUrls } from "./apiUrl";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("API URL configuration", () => {
  it("uses the same-origin API path by default", () => {
    expect(apiUrl("/api/health", "")).toBe("/api/health");
  });

  it("joins a deployed API origin without duplicate slashes", () => {
    expect(apiUrl("/api/health", "https://api.example.com/")).toBe(
      "https://api.example.com/api/health",
    );
  });

  it("requires a backend origin in production", () => {
    vi.stubEnv("PROD", true);
    expect(() => apiUrl("/api/health", "")).toThrow(/VITE_API_BASE_URL is not configured/);
  });

  it("rejects the Vercel frontend as the production API origin", () => {
    vi.stubEnv("PROD", true);
    vi.stubGlobal("window", { location: { origin: "https://leo-interiors.vercel.app" } });

    expect(() => apiUrl("/api/health", "https://leo-interiors.vercel.app")).toThrow(
      /points to the frontend origin/,
    );
  });

  it("resolves API asset links in nested API responses only", () => {
    expect(
      normalizeApiUrls(
        {
          download_url: "/api/admin/files/123",
          service_image: "/images/bedroom.png",
          nested: [{ photo_url: "/api/public/profile/photo?v=1" }],
        },
        "https://api.example.com",
      ),
    ).toEqual({
      download_url: "https://api.example.com/api/admin/files/123",
      service_image: "/images/bedroom.png",
      nested: [{ photo_url: "https://api.example.com/api/public/profile/photo?v=1" }],
    });
  });
});
