import type { Config } from "tailwindcss";
const v = (n: string) => `var(--${n})`;
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"), tint: v("tint"), surface: v("surface"), elevated: v("elevated"),
        ink: v("text"), muted: v("muted"), line: v("border"),
        accent: v("accent"), "on-accent": v("on-accent"),
        success: v("success"), warning: v("warning"), danger: v("danger"),
      },
      fontFamily: { sans: ["var(--font-dm)", "system-ui", "sans-serif"], hand: ["var(--font-caveat)", "cursive"], display: ["var(--font-fraunces)", "Georgia", "serif"] },
      fontSize: {
        page: ["1.5rem", { lineHeight: "2rem", fontWeight: "650", letterSpacing: "-0.02em" }],
        section: ["1.125rem", { lineHeight: "1.75rem", fontWeight: "600", letterSpacing: "-0.01em" }],
        card: ["0.9375rem", { lineHeight: "1.375rem", fontWeight: "600" }],
        body: ["0.9375rem", { lineHeight: "1.5rem" }],
        meta: ["0.8125rem", { lineHeight: "1.25rem" }],
        label: ["0.8125rem", { lineHeight: "1rem", fontWeight: "500" }],
      },
      borderRadius: { ctl: "8px", panel: "12px" },
      boxShadow: { raised: "0 1px 2px rgba(60,40,20,.06), 0 8px 22px rgba(60,40,20,.08)" },
    },
  },
  plugins: [],
};
export default config;
