export interface Palette {
  name: string;
  materials: string[];
  colors: string[];
  wall: string;
  floor: string;
  wood: string;
  textile: string;
  detail: string;
}

export interface Project {
  title: string;
  type: string;
  slug?: string;
  location?: string;
  style?: string;
  gallery?: { src: string; alt: string }[];
  area?: number;
  duration?: string;
  materials?: string;
  story?: string;
  palette: number;
  photo?: string;
  photoAlt?: string;
  before?: string;
}

export interface SiteContent {
  name: string;
  headline: string;
  intro: string;
  location: string;
  phone: string;
  email: string;
  whatsapp: string;
  instagramUrl: string;
  palettes: Palette[];
  projects: Project[];
  services: { title: string; description: string; points: string[] }[];
  process: { title: string; duration: string }[];
  budgetRates: { name: string; min: number; max: number }[];
  finishRates: { name: string; multiplier: number }[];
}

export const SITE: SiteContent = {
  name: "LEO Interior Designer",
  headline: "Designing Spaces. Defining Lifestyles.",
  intro:
    "I am Pavan Lellela, an interior designer passionate about creating beautiful, functional, and timeless spaces. Explore my portfolio and discover my approach to modern interior design.",
  location: "",
  phone: "",
  email: "",
  whatsapp: "",
  instagramUrl: "",
  palettes: [
    {
      name: "Teak and lime",
      materials: ["Lime plaster", "Kota stone", "Teak", "Green linen", "Brass"],
      colors: ["#d9d5bd", "#858779", "#956543", "#667866", "#b08a4d"],
      wall: "#dedbc8",
      floor: "#a9a58f",
      wood: "#986744",
      textile: "#637667",
      detail: "#b08a4d",
    },
    {
      name: "Indigo and stone",
      materials: ["Chalk paint", "Sandstone", "Ash wood", "Indigo cotton", "Red clay"],
      colors: ["#e6e2d7", "#c5a17c", "#b8a78d", "#354e6d", "#a3553e"],
      wall: "#e5e0d5",
      floor: "#bea283",
      wood: "#9b8a72",
      textile: "#405979",
      detail: "#a65c44",
    },
    {
      name: "Clay and cane",
      materials: ["Clay wash", "Dark oxide", "Cane", "Khadi", "Leaf green"],
      colors: ["#c98969", "#494542", "#c29b6c", "#ded4bf", "#64704e"],
      wall: "#c88668",
      floor: "#514b45",
      wood: "#bd986b",
      textile: "#ddd3bd",
      detail: "#63704e",
    },
  ],
  projects: [],
  services: [],
  process: [],
  budgetRates: [
    { name: "Design only", min: 90, max: 150 },
    { name: "Design and execution", min: 1400, max: 2000 },
    { name: "Kitchen and wardrobes", min: 600, max: 900 },
  ],
  finishRates: [
    { name: "Essential", multiplier: 1 },
    { name: "Refined", multiplier: 1.3 },
    { name: "Bespoke", multiplier: 1.75 },
  ],
};

export const formatArea = (area: number) =>
  `${Number(area).toLocaleString("en-IN")} sq ft`;
