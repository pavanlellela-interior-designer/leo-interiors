export function apiUrl(path: string, baseUrl = import.meta.env.VITE_API_BASE_URL ?? ""): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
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
