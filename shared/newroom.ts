/** What a new project gets when nobody has chosen yet: a name and a colour. Used by the page and by the kit. */

export const PALETTE = ['#7fb2ff', '#48d0c4', '#8fe07a', '#ffd65c', '#ffb347', '#ff7a6b', '#ff9ec4', '#b48cff', '#c0c8d8'];

/** The first colour that no other room has. */
export function freeColor(projects: { color: string }[]): string {
  const used = new Set(projects.map((p) => p.color));
  return PALETTE.find((c) => !used.has(c)) ?? PALETTE[projects.length % PALETTE.length]!;
}

/** my-cool_app → My cool app */
export function nice(folder: string): string {
  const s = folder.replace(/[-_]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
