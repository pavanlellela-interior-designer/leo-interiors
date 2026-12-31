import { describe, expect, it } from "vitest";
import { apiUrl, normalizeApiUrls } from "./apiUrl";

describe("API URL configuration", () => {
  it("uses the same-origin API path by default", () => {
    expect(apiUrl("/api/health", "")).toBe("/api/health");
  });

  it("joins a deployed API origin without duplicate slashes", () => {
    expect(apiUrl("/api/health", "https://api.example.com/")).toBe(
      "https://api.example.com/api/health",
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
