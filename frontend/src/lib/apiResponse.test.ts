import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicProfile } from "../content/publicApi";
import { readApiResponse } from "./apiResponse";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API response handling", () => {
  it("reads JSON responses", async () => {
    const response = new Response(JSON.stringify({ owner_name: "Pavan Lellela" }), {
      headers: { "content-type": "application/json; charset=utf-8" },
    });

    await expect(readApiResponse(response)).resolves.toEqual({
      owner_name: "Pavan Lellela",
    });
  });

  it("does not parse HTML returned for a successful API request", async () => {
    const response = new Response("<!doctype html><html></html>", {
      headers: { "content-type": "text/html; charset=utf-8" },
    });

    await expect(readApiResponse(response)).rejects.toThrow(
      /HTML instead of JSON.*VITE_API_BASE_URL and backend routing/,
    );
  });

  it("detects an HTML body even when the response claims JSON", async () => {
    const response = new Response("<!doctype html><html></html>", {
      headers: { "content-type": "application/json" },
    });

    await expect(readApiResponse(response)).rejects.toThrow(/HTML instead of JSON/);
  });

  it("reports authentication failures without trying to parse HTML", async () => {
    const response = new Response("<!doctype html><html>Sign in</html>", {
      status: 401,
      headers: { "content-type": "text/html" },
    });

    await expect(readApiResponse(response)).rejects.toThrow(/Authentication failed \(401\)/);
  });

  it("preserves the backend message when a profile is missing", async () => {
    const response = new Response(
      JSON.stringify({ detail: "Portfolio owner profile was not found." }),
      { status: 404, headers: { "content-type": "application/json" } },
    );

    await expect(readApiResponse(response)).rejects.toThrow(
      "Portfolio owner profile was not found.",
    );
  });

  it("requests the database-backed public profile API path", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("<!doctype html>", {
      headers: { "content-type": "text/html" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicProfile()).rejects.toThrow(/HTML instead of JSON/);
    expect(fetchMock).toHaveBeenCalledWith("/api/public/profile");
  });
});
