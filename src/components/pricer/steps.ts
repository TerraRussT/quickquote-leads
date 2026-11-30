import type { Section } from "@/data/catalogue"

/**
 * The six steps of a quote, in order. Each step that adds cost owns a
 * season key colour; the same colour marks its line in the price rail.
 */
export const steps = [
  { slug: "customer", label: "Customer", title: "Who is this for?", section: null },
  { slug: "room", label: "Room", title: "Choose the room", section: "room" },
  { slug: "walls", label: "Walls and doors", title: "Choose the walls", section: "walls" },
  { slug: "roof", label: "Roof", title: "Choose the roof", section: "roof" },
  { slug: "site", label: "Site work", title: "Prepare the site", section: "site" },
  { slug: "review", label: "Review", title: "Review the quote", section: null },
] as const satisfies readonly { slug: string; label: string; title: string; section: Section | null }[]

export type StepSlug = (typeof steps)[number]["slug"]

/** CSS variable for each section's season key (defined in index.css). */
export const keyColor: Record<Section, string> = {
  room: "var(--key-room)",
  walls: "var(--key-walls)",
  roof: "var(--key-roof)",
  site: "var(--key-site)",
}
