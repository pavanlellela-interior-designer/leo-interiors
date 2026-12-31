interface ApiErrorBody {
  detail?: string | { msg?: string }[];
}

function isJsonContentType(contentType: string): boolean {
  const normalized = contentType.split(";", 1)[0].trim().toLowerCase();
  return normalized === "application/json" || normalized.endsWith("+json");
}

function hasHtmlBody(contentType: string, body: string): boolean {
  return contentType.toLowerCase().includes("text/html")
    || /^\s*<(?:!doctype\s+html|html\b)/i.test(body);
}

function getErrorDetail(value: unknown): string | undefined {
  if (!value || typeof value !== "object" || !("detail" in value)) return undefined;
  const detail = (value as ApiErrorBody).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).filter(Boolean).join(" ") || undefined;
  }
  return undefined;
}

export async function readApiResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get("content-type") ?? "";
  const body = await response.text();
  const isJson = isJsonContentType(contentType);
  const isHtml = hasHtmlBody(contentType, body);
  const endpoint = response.url ? ` from ${response.url}` : "";

  if (response.redirected && isHtml) {
    throw new Error(
      `The API request was redirected to an HTML page${endpoint}. Check the API origin and authentication configuration.`,
    );
  }

  let parsedBody: unknown;
  if (isJson && !isHtml && body.trim()) {
    parsedBody = JSON.parse(body) as unknown;
  }

  if (!response.ok) {
    const detail = getErrorDetail(parsedBody);
    if (detail) throw new Error(detail);
    if (response.status === 401) {
      throw new Error("Authentication failed (401). Sign in again and retry.");
    }
    if (response.status === 403) {
      throw new Error("Access denied (403). Check the account's permissions.");
    }

    const responseType = isHtml
      ? "HTML instead of JSON"
      : `non-JSON content (${contentType || "missing Content-Type"})`;
    throw new Error(
      `API request failed with HTTP ${response.status}${endpoint} and returned ${responseType}. Check VITE_API_BASE_URL and backend routing.`,
    );
  }

  if (!isJson || isHtml) {
    const responseType = isHtml
      ? "HTML instead of JSON"
      : `non-JSON content (${contentType || "missing Content-Type"})`;
    throw new Error(
      `API returned ${responseType} with HTTP ${response.status}${endpoint}. Check VITE_API_BASE_URL and backend routing.`,
    );
  }
  if (!body.trim()) {
    throw new Error(`API returned an empty JSON response with HTTP ${response.status}${endpoint}.`);
  }

  return parsedBody as T;
}
