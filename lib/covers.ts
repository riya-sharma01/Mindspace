// Cover colours a person can pick for saves that have no picture.
export const COVER_COLORS: Record<string, { label: string; bg: string; a: string; b: string }> = {
  sage: { label: "Sage", bg: "#DDE5CF", a: "#8FA67A", b: "#F1E3B5" },
  peach: { label: "Peach", bg: "#F8D9C6", a: "#E8A184", b: "#FBEBD3" },
  lavender: { label: "Lavender", bg: "#DAD3EE", a: "#9B8BCB", b: "#EBD9E6" },
  sky: { label: "Sky", bg: "#D3E4EE", a: "#7FA8C7", b: "#EBD9E6" },
  butter: { label: "Butter", bg: "#F4E7C8", a: "#E0B96B", b: "#F6C9D0" },
  rose: { label: "Rose", bg: "#F6D3D9", a: "#D98FA0", b: "#FBEBD3" },
};
export const COVER_COLOR_KEYS = Object.keys(COVER_COLORS);
