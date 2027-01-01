import type { PropertyPhoto } from "@/types/stay";

export function illustrations(slug: string): PropertyPhoto[] {
  return ["hero", "courtyard", "suite"].map((key, i) => ({
    url: `/images/stays/${slug}/${key}.webp`,
    alt: ["A pavilion at sunset", "The hills through an arcade", "A lake framed by an arch"][i],
    caption: ["Pavilion", "Courtyard", "Window seat"][i] + " · Concept illustration",
    category: (["exterior", "courtyard", "suite"] as const)[i],
    aspect: "landscape",
    sourceLabel: "StayKhas",
  }));
}
