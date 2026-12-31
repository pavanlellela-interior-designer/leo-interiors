import { apiUrl, normalizeApiUrls } from "../lib/apiUrl";

export interface StudioProfile {
  owner_name: string;
  brand_name: string;
  tagline: string;
  hero_headline: string;
  hero_description: string;
  biography: string;
  experience: string;
  philosophy: string;
  skills: string[];
  design_approach: string;
  location: string;
  phone: string;
  email: string;
  whatsapp: string;
  instagram_url: string;
  linkedin_url: string;
  photo_url: string | null;
  updated_at: string;
}

export interface StudioService {
  id: string;
  title: string;
  description: string;
  points: string[];
  image_url: string;
  display_order: number;
  is_active: boolean;
}

export interface PortfolioImage {
  id: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  display_order: number;
  created_at: string;
  download_url: string;
}

export interface PortfolioProject {
  id: string;
  slug: string;
  title: string;
  category: string;
  location: string;
  design_style: string;
  completion_year: number | null;
  area: number | null;
  duration: string;
  description: string;
  design_concept: string;
  materials: string;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  images: PortfolioImage[];
  created_at: string;
  updated_at: string;
}

export const SAMPLE_PROJECT_TITLE_PREFIX = "Sample concept — ";
const SUPPLIED_SAMPLE_IMAGE_URLS = new Set([
  "/images/bedroom.png",
  "/images/living_room.png",
  "/images/ceiling_design.png",
]);

export function isSamplePortfolioProject(project: Pick<PortfolioProject, "title">): boolean {
  return project.title.startsWith(SAMPLE_PROJECT_TITLE_PREFIX);
}

export function portfolioProjectDisplayTitle(project: Pick<PortfolioProject, "title">): string {
  return isSamplePortfolioProject(project)
    ? project.title.slice(SAMPLE_PROJECT_TITLE_PREFIX.length)
    : project.title;
}

export function isSampleImageUrl(url: string): boolean {
  return url.startsWith("/images/sample-portfolio/") || SUPPLIED_SAMPLE_IMAGE_URLS.has(url);
}

interface ApiError {
  detail?: string | { msg?: string }[];
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(apiUrl(`/api${path}`));
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body = await response.json() as ApiError;
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail)) {
        message = body.detail.map((item) => item.msg).filter(Boolean).join(" ");
      }
    } catch {
      message = `Request failed (${response.status}).`;
    }
    throw new Error(message);
  }
  return normalizeApiUrls(await response.json() as T);
}

export const getPublicProfile = () => get<StudioProfile>("/public/profile");
export const getPublicServices = () => get<StudioService[]>("/public/services");
export const getPublicPortfolio = () => get<PortfolioProject[]>("/public/portfolio");
export const getPublicProject = (slug: string) =>
  get<PortfolioProject>(`/public/portfolio/${encodeURIComponent(slug)}`);

export const DEFAULT_PROFILE: StudioProfile = {
  owner_name: "Pavan Lellela",
  brand_name: "LEO Interior Designer",
  tagline: "Designing Spaces. Defining Lifestyles.",
  hero_headline: "Transforming Spaces Into Experiences.",
  hero_description:
    "I am Pavan Lellela, an interior designer passionate about creating beautiful, functional, and timeless spaces. Explore my portfolio and discover my approach to modern interior design.",
  biography:
    "I am Pavan Lellela, an interior designer passionate about creating beautiful, functional, and timeless spaces. Explore my portfolio and discover my approach to modern interior design.",
  experience: "[Add your professional experience]",
  philosophy: "[Add your design philosophy]",
  skills: [],
  design_approach: "[Add your design approach]",
  location: "",
  phone: "",
  email: "",
  whatsapp: "",
  instagram_url: "",
  linkedin_url: "",
  photo_url: null,
  updated_at: "",
};
