export function sanitizeOverlayText(value: string, maxWords = 7): string {
  return value
    .replace(/\s+/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, maxWords)
    .join(" ");
}
