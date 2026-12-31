import type { Palette, Project } from "../content/site";
import { StudioImage } from "./StudioImage";

interface RoomIllustrationProps {
  palette: Palette;
}

export function RoomIllustration({ palette }: RoomIllustrationProps) {
  return (
    <svg
      viewBox="0 0 520 520"
      role="img"
      aria-label={`Illustration of a sunlit interior in ${palette.name} materials`}
    >
      <rect width="520" height="520" fill={palette.wall} />
      <path d="M0 370h520v150H0z" fill={palette.floor} />
      <path d="M45 70h178v208H45z" fill="#d8e1d7" />
      <path d="M134 70v208M45 175h178" stroke="#f8f4e7" strokeWidth="9" />
      <path d="M224 278h91v-125h-91z" fill={palette.detail} opacity=".28" />
      <path d="M242 278V165h58v113" fill="#e9dcb8" />
      <path d="M324 278V112h115v166" fill={palette.wood} />
      <path d="M339 127h85v136h-85z" fill={palette.wall} />
      <path d="M33 384h215v19H33zM50 403v80M224 403v80" fill={palette.wood} />
      <path d="M54 313q45-49 90 0v69H54z" fill={palette.textile} />
      <path d="M56 382h104v14H56z" fill={palette.wood} />
      <path d="M343 350h133v15H343zM354 365v88M465 365v88" fill={palette.wood} />
      <path d="M356 318q49-38 96 0v33h-96z" fill={palette.textile} />
      <path d="M389 318v32M420 318v32" stroke={palette.detail} strokeWidth="3" />
      <path d="M0 485q110-22 221 0t299 0v35H0z" fill={palette.floor} opacity=".55" />
      <circle cx="278" cy="90" r="13" fill={palette.detail} />
      <path d="M278 103v46" stroke={palette.detail} strokeWidth="2" />
      <path d="M264 149h28" stroke={palette.detail} strokeWidth="7" />
    </svg>
  );
}

interface ProjectArtworkProps {
  project: Project;
  palette: Palette;
  mode?: "before" | "after";
}

export function ProjectArtwork({
  project,
  palette,
  mode = "after",
}: ProjectArtworkProps) {
  const imagePath = mode === "before" ? project.before : project.photo;
  if (imagePath) {
    return (
      <StudioImage
        src={imagePath}
        alt={
          mode === "before"
            ? `Before renovation: ${project.title}`
            : project.photoAlt ?? `Finished ${project.type.toLowerCase()} design: ${project.title}`
        }
      />
    );
  }
  return <RoomIllustration palette={palette} />;
}
