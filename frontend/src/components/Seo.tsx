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
    document.title = `${title} | ${profile.brand_name}`;
    const descriptionTag = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    const openGraphTitle = document.querySelector<HTMLMetaElement>(
      'meta[property="og:title"]',
    );
    const openGraphDescription = document.querySelector<HTMLMetaElement>(
      'meta[property="og:description"]',
    );
    if (descriptionTag) descriptionTag.content = description;
    if (openGraphTitle) openGraphTitle.content = `${title} | ${profile.brand_name}`;
    if (openGraphDescription) openGraphDescription.content = description;
  }, [description, profile.brand_name, title]);

  return null;
}
