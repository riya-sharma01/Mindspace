// Identify an image by its first bytes (never trust the declared Content-Type). SVG is deliberately not accepted.
export type ImageType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";
export function sniffImage(b: Uint8Array): ImageType | null {
  const at = (i: number) => b[i] ?? -1;
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => at(i) === v)) return "image/png";
  const ascii = (s: string, o: number) => [...s].every((c, i) => at(o + i) === c.charCodeAt(0));
  if (ascii("GIF87a", 0) || ascii("GIF89a", 0)) return "image/gif";
  if (ascii("RIFF", 0) && ascii("WEBP", 8)) return "image/webp";
  return null;
}
