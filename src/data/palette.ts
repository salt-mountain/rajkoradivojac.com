export const palettes = ["navy", "parchment"] as const;

export type Palette = (typeof palettes)[number];

/** Switch the whole site's colors here. */
export const activePalette: Palette = "parchment";
