import type { PublicDesigner } from "./types";
import { apiUrl, normalizeApiUrls } from "../lib/apiUrl";

async function getPublicData<T>(path: string): Promise<T> {
  const response = await fetch(apiUrl(path));
  if (!response.ok) {
    let message = `Could not load studio designer data (HTTP ${response.status}).`;
    try {
      const body = await response.json() as { detail?: string };
      message = body.detail || message;
    } catch {
      // The response body may not be JSON.
    }
    throw new Error(message);
  }
  return normalizeApiUrls(await response.json() as T);
}

export const getPublicDesigners = () =>
  getPublicData<PublicDesigner[]>("/api/public/designers");

export const getPublicDesigner = (slug: string) =>
  getPublicData<PublicDesigner>(`/api/public/designers/${encodeURIComponent(slug)}`);

export const getProjectDesigners = (slug: string) =>
  getPublicData<PublicDesigner[]>(`/api/public/projects/${encodeURIComponent(slug)}/designers`);
