export function apiUrl(path: string, baseUrl = import.meta.env.VITE_API_BASE_URL ?? ""): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  if (import.meta.env.PROD) {
    if (!base) {
      throw new Error(
        "VITE_API_BASE_URL is not configured for production. Set it to the backend API origin and redeploy.",
      );
    }

    let apiOrigin: URL;
    try {
      apiOrigin = new URL(base);
    } catch {
      throw new Error("VITE_API_BASE_URL must be an absolute HTTPS origin in production.");
    }
    if (
      apiOrigin.protocol !== "https:"
      || apiOrigin.pathname !== "/"
      || apiOrigin.search
      || apiOrigin.hash
      || apiOrigin.username
      || apiOrigin.password
    ) {
      throw new Error(
        "VITE_API_BASE_URL must be an HTTPS origin without a path, query, or fragment.",
      );
    }
    if (typeof window !== "undefined" && apiOrigin.origin === window.location.origin) {
      throw new Error(
        "VITE_API_BASE_URL points to the frontend origin. Configure the backend origin because Vercel rewrites frontend /api paths to index.html.",
      );
    }
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export function normalizeApiUrls<T>(
  value: T,
  baseUrl = import.meta.env.VITE_API_BASE_URL ?? "",
): T {
  if (typeof value === "string") {
    return (value.startsWith("/api/") ? apiUrl(value, baseUrl) : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeApiUrls(item, baseUrl)) as T;
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, normalizeApiUrls(item, baseUrl)]),
    ) as T;
  }
  return value;
}
