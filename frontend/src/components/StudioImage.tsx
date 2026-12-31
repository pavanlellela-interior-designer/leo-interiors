import { useState, type ImgHTMLAttributes } from "react";

type StudioImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
};

export function StudioImage({ src, alt, ...props }: StudioImageProps) {
  const [hasFailed, setHasFailed] = useState(false);

  if (hasFailed) {
    return (
      <span
        className={`studio-image-unavailable${props.className ? ` ${props.className}` : ""}`}
        role="img"
        aria-label={alt || "Image unavailable"}
        style={props.style}
      >
        Image unavailable
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setHasFailed(true)}
      {...props}
    />
  );
}
