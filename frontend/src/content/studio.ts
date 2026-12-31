export interface StudioService {
  title: string;
  slug: string;
  description: string;
  image: string;
  imageAlt: string;
}

const unsplash = (photo: string) =>
  `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=1400&q=85`;

export const STUDIO_SERVICES: StudioService[] = [
  {
    title: "Residential Interior Design",
    slug: "residential-interior-design",
    description:
      "A cohesive design for the way you live, from the first spatial plan to the final layer of light and texture.",
    image: "/images/living_room.png",
    imageAlt: "A warm, sunlit living room with natural materials.",
  },
  {
    title: "Luxury Home Interiors",
    slug: "luxury-home-interiors",
    description:
      "Quietly distinctive interiors shaped around considered materials, tailored details, and lasting comfort.",
    image: unsplash("photo-1600210492486-724fe5c67fb0"),
    imageAlt: "A refined contemporary interior with warm timber and soft daylight.",
  },
  {
    title: "Apartment Interior Design",
    slug: "apartment-interior-design",
    description:
      "Make every square foot work harder with thoughtful planning, flexible storage, and a connected material palette.",
    image: unsplash("photo-1600607687939-ce8a6c25118c"),
    imageAlt: "An airy apartment interior with a generous living area.",
  },
  {
    title: "Villa Interior Design",
    slug: "villa-interior-design",
    description:
      "A considered response to scale, light, and landscape, bringing a villa together as one welcoming home.",
    image: unsplash("photo-1600607687920-4e2a09cf159d"),
    imageAlt: "A contemporary residence opening into a landscaped garden.",
  },
  {
    title: "Commercial Interior Design",
    slug: "commercial-interior-design",
    description:
      "Welcoming, practical environments that support the people who use them and the work that happens there.",
    image: unsplash("photo-1600210491892-03d54c0aaf87"),
    imageAlt: "A thoughtfully arranged contemporary commercial interior.",
  },
  {
    title: "Office Interiors",
    slug: "office-interiors",
    description:
      "Workplaces planned for focus, collaboration, and the everyday rhythms of a team.",
    image: unsplash("photo-1497366754035-f200968a6e72"),
    imageAlt: "A bright modern workspace with natural finishes.",
  },
  {
    title: "Modular Kitchen Design",
    slug: "modular-kitchen-design",
    description:
      "Clear workflows, useful storage, and durable finishes make a kitchen feel as good to use as it looks.",
    image: unsplash("photo-1600585154340-be6161a56a0c"),
    imageAlt: "A modern kitchen with warm wood and pale stone finishes.",
  },
  {
    title: "Bedroom Design",
    slug: "bedroom-design",
    description:
      "A softer place to land, composed with restful light, tactile textiles, and details that feel personal.",
    image: "/images/bedroom.png",
    imageAlt: "A calm bedroom with a low wooden bed and natural textiles.",
  },
  {
    title: "Living Room Design",
    slug: "living-room-design",
    description:
      "A flexible gathering place arranged for conversation, quiet evenings, and everything between.",
    image: unsplash("photo-1616486338812-3dadae4b4ace"),
    imageAlt: "A contemporary living room in a warm, understated palette.",
  },
  {
    title: "Turnkey Interior Solutions",
    slug: "turnkey-interior-solutions",
    description:
      "A connected design and execution process, with decisions coordinated from concept through handover.",
    image: unsplash("photo-1600566753086-00f18fb6b3ea"),
    imageAlt: "A finished interior with natural light and considered furnishings.",
  },
  {
    title: "Space Planning and Consultation",
    slug: "space-planning-consultation",
    description:
      "Start with a clear plan. We look at circulation, furniture, storage, and the best use of your space.",
    image: unsplash("photo-1600607687644-c7171b42498f"),
    imageAlt: "A carefully planned open interior with distinct living zones.",
  },
];

export const STUDIO_VALUES = [
  {
    number: "01",
    title: "Designed around real life",
    description:
      "Every plan starts with the people, routines, and small rituals that make a space feel like yours.",
  },
  {
    number: "02",
    title: "Materials with meaning",
    description:
      "We balance texture, durability, and warmth instead of chasing finishes that only look good in a photograph.",
  },
  {
    number: "03",
    title: "Clear at every step",
    description:
      "A thoughtful process gives each decision context, so you know what is happening and what comes next.",
  },
];

export const SAMPLE_TESTIMONIALS = [
  {
    quote:
      "We had a sense of how we wanted our home to feel, but not how to bring it together. The design made the rooms feel connected without losing the character of each one.",
    attribution: "Illustrative sample · Residential client",
  },
  {
    quote:
      "The process felt considered from the first conversation. Every detail had a reason, and the finished space feels easy to live in.",
    attribution: "Illustrative sample · Home renovation",
  },
];

export const STUDIO_GALLERY = [
  {
    image: unsplash("photo-1600210492486-724fe5c67fb0"),
    alt: "Warm contemporary living room with layered natural materials.",
  },
  {
    image: "/images/bedroom.png",
    alt: "Quiet bedroom arranged in a calm, natural palette.",
  },
  {
    image: unsplash("photo-1600585154340-be6161a56a0c"),
    alt: "Kitchen detail with warm timber and clean-lined cabinetry.",
  },
  {
    image: unsplash("photo-1616486338812-3dadae4b4ace"),
    alt: "Sculptural furniture and soft daylight in a living space.",
  },
];
