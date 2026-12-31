import { writeFile } from "node:fs/promises";

const configuredSiteUrl = process.env.VITE_PUBLIC_SITE_URL?.trim();
const siteUrl = configuredSiteUrl ? new URL(configuredSiteUrl) : null;

if (siteUrl && siteUrl.protocol !== "https:") {
  throw new Error("VITE_PUBLIC_SITE_URL must use HTTPS for production builds.");
}

const routes = ["/", "/about", "/services", "/projects", "/contact"];
const sitemap = siteUrl
  ? `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
      .map((route) => `  <url><loc>${new URL(route, siteUrl).toString()}</loc></url>`)
      .join("\n")}\n</urlset>\n`
  : null;

const robots = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /admin",
  ...(siteUrl ? [`Sitemap: ${new URL("/sitemap.xml", siteUrl).toString()}`] : []),
  "",
].join("\n");

await writeFile(new URL("../dist/robots.txt", import.meta.url), robots, "utf8");
if (sitemap) {
  await writeFile(new URL("../dist/sitemap.xml", import.meta.url), sitemap, "utf8");
} else {
  console.warn("Skipping sitemap.xml: set VITE_PUBLIC_SITE_URL to the production site URL.");
}
