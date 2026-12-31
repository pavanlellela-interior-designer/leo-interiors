import { useEffect } from "react";
import { useStudioProfile } from "./StudioProfileContext";

export function Seo({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { profile } = useStudioProfile();
  useEffect(() => {
    const pageTitle = `${title} | ${profile.brand_name}`;
    document.title = pageTitle;
    const descriptionTag = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    const openGraphTitle = document.querySelector<HTMLMetaElement>(
      'meta[property="og:title"]',
    );
    const openGraphDescription = document.querySelector<HTMLMetaElement>(
      'meta[property="og:description"]',
    );
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const openGraphUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (descriptionTag) descriptionTag.content = description;
    if (openGraphTitle) openGraphTitle.content = pageTitle;
    if (openGraphDescription) openGraphDescription.content = description;
    if (canonical) canonical.href = `${window.location.origin}${window.location.pathname}`;
    if (openGraphUrl) openGraphUrl.content = `${window.location.origin}${window.location.pathname}`;
  }, [description, profile.brand_name, title]);

  return null;
}
