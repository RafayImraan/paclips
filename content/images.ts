type SlotNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type ImageSlot =
  | "hero"
  | "about"
  | `campaign-${SlotNumber}`
  | `reel-${SlotNumber}`
  | "team"
  | "cta"
  | "og";

type ImageSlotDefinition = { src: string; label: string; ratio: string };

const campaignImageSlots = Object.fromEntries(
  Array.from({ length: 12 }, (_, index) => {
    const number = (index + 1) as SlotNumber;
    return [`campaign-${number}`, { src: `/images/campaign-${number}.svg`, label: `Campaign ${number}`, ratio: "4 / 3" }];
  }),
) as Record<`campaign-${SlotNumber}`, ImageSlotDefinition>;

const reelImageSlots = Object.fromEntries(
  Array.from({ length: 12 }, (_, index) => {
    const number = (index + 1) as SlotNumber;
    return [`reel-${number}`, { src: `/images/campaign-${number}.svg`, label: `Creator reel ${number}`, ratio: "9 / 16" }];
  }),
) as Record<`reel-${SlotNumber}`, ImageSlotDefinition>;

export const imageSlots: Record<ImageSlot, ImageSlotDefinition> = {
  hero: { src: "/images/paclips-creator-3d.svg", label: "PACLIPS creator campaign in motion", ratio: "16 / 9" },
  about: { src: "/images/campaign-2.svg", label: "Creators at work", ratio: "4 / 3" },
  ...campaignImageSlots,
  ...reelImageSlots,
  team: { src: "/images/campaign-3.svg", label: "The PACLIPS team", ratio: "3 / 2" },
  cta: { src: "/images/campaign-4.svg", label: "Your next campaign", ratio: "16 / 9" },
  og: { src: "/images/campaign-5.svg", label: "PACLIPS creator marketplace", ratio: "1200 / 630" },
};

export const videoSlots = {
  "hero-reel": {
    src: "/videos/hero-reel-web.mp4",
    poster: "/images/paclips-creator-3d.svg",
    label: "PACLIPS campaign reel",
    ratio: "16 / 9",
  },
} as const;

export type VideoSlot = keyof typeof videoSlots;
