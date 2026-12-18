import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { ItemLink } from "@/components/item-link";
import { friendlyLabel } from "@/lib/labels";
import { COVER_COLORS } from "@/lib/covers";
import type { Summary } from "@/lib/types";
import type { CardInfo } from "@/lib/thumbs";

export const PALS = [
  { bg: "#DDE5CF", a: "#8FA67A", b: "#F1E3B5" }, { bg: "#F8D9C6", a: "#E8A184", b: "#FBEBD3" },
  { bg: "#DAD3EE", a: "#9B8BCB", b: "#EBD9E6" }, { bg: "#D3D8EE", a: "#7C8CC0", b: "#F4E7C8" },
];
const KNOWN = ["cooking", "learning", "tech", "fitness"];
// Each category has its own colour world, so the board reads at a glance.
export const BY_TAG: Record<string, { bg: string; a: string; b: string }> = {
  cooking: { bg: "#F8D9C6", a: "#E8A184", b: "#FBEBD3" }, tech: { bg: "#D3D8EE", a: "#7C8CC0", b: "#EBD9E6" },
  learning: { bg: "#F4E7C8", a: "#E0B96B", b: "#F6C9D0" }, fitness: { bg: "#DDE5CF", a: "#8FA67A", b: "#CFE3E8" },
  fun: { bg: "#DAD3EE", a: "#9B8BCB", b: "#F8D9C6" },
};
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

// Cover card for saves without a picture. With `text` it becomes a typographic cover (your own words), so saves from the
// same app (for example two Instagram reels) look different. The colour is your choice, else the category's, else varied.
export function Cover({ id, height, tag, label, text, color, compact }: { id: string; height?: number; tag?: string; label?: string; text?: string; color?: string | null; compact?: boolean }) {
  const n = hash(id);
  const p = (color && COVER_COLORS[color]) || BY_TAG[(tag ?? "").toLowerCase()] || PALS[n % 4];
  const v = Math.floor(n / 4) % 4;
  const h = height ?? (text ? 150 : 88 + (n % 3) * 22);
  return (
    <div className="relative" style={{ backgroundImage: `linear-gradient(160deg, ${p.bg}, ${p.b}99)` }}>
      <svg viewBox="0 0 160 150" preserveAspectRatio="xMidYMid slice" style={{ height: h, opacity: text ? 0.55 : 1 }} className="block w-full" aria-hidden="true">
        <defs><filter id="ms-grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter></defs>
        {v === 0 && <><path d="M30 150V80a50 50 0 01100 0v70z" fill={p.a} /><circle cx="120" cy="34" r="16" fill={p.b} /></>}
        {v === 1 && <><circle cx="62" cy="62" r="38" fill={p.a} /><circle cx="102" cy="86" r="28" fill={p.b} opacity=".9" /></>}
        {v === 2 && <><circle cx="44" cy="40" r="16" fill={p.b} /><path d="M0 150V96c24-20 48-14 72 0s56 22 88-4v58z" fill={p.a} /></>}
        {v === 3 && <><circle cx="116" cy="38" r="18" fill={p.b} /><path d="M80 150c-30-20-24-66 6-96 30 30 30 76-6 96z" fill={p.a} /><path d="M80 150V70" stroke={p.b} strokeWidth="3" /></>}
        <rect width="160" height="150" filter="url(#ms-grain)" opacity=".10" style={{ mixBlendMode: "multiply" }} />
      </svg>
      {text && (
        <div className="absolute inset-0 flex items-end p-3">
          <p className={`font-display leading-tight text-[#1F1A33] ${compact ? "line-clamp-3 text-[12px]" : "line-clamp-4 text-[17px]"}`}>{text}</p>
        </div>
      )}
      {label && (
        <span className={`absolute left-1.5 flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[10px] font-semibold text-[#1F1A33] shadow-sm ${text ? "top-1.5" : "bottom-1.5"}`}>
          <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg>{label}
        </span>
      )}
    </div>
  );
}

// Polaroid-style cards. compact: a fixed grid that fits on one screen (Home). Otherwise a masonry board.
export function PinGrid({ rows, info, compact = false }: { rows: Summary[]; info: Map<string, CardInfo>; compact?: boolean }) {
  return (
    <ul className={compact ? "grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4" : "columns-2 gap-x-4 sm:columns-3 lg:columns-4 xl:columns-5"}>
      {rows.map((r, i) => {
        const c = info.get(r.id), tag = c?.tags[0], label = friendlyLabel(r.source_url);
        return (
          <li key={r.id} className={`rise ${compact ? `min-w-0 ${i >= 4 ? "hidden md:block" : ""}` : "mb-6 break-inside-avoid"}`} style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
            <div className="group relative bg-white p-2 pb-2.5 shadow-[0_8px_16px_rgba(70,50,20,.18)] transition [transform:rotate(var(--r))] hover:[transform:translateY(-2px)_rotate(var(--r))]"
              style={{ "--r": `${i % 2 ? 1.3 : -1.5}deg` } as React.CSSProperties}>
              <span aria-hidden="true" className="absolute -top-2 left-1/2 z-10 h-4 w-12 -translate-x-1/2 -rotate-3 bg-[#D6684A]/55" />
              <ItemLink id={r.id} url={r.source_url} className="block">
                {c?.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.thumb} alt="" loading="lazy" className={`w-full bg-[#EFE7D6] object-cover ${compact ? "h-20" : "aspect-[4/3]"}`} />
                ) : <Cover id={r.id} height={compact ? 80 : undefined} tag={tag} label={label || undefined} color={r.cover_color} compact={compact} />}
                <p className={`mt-2 px-0.5 font-hand leading-[1.05] text-[#2A2118] ${compact ? "line-clamp-2 text-[17px]" : "line-clamp-3 text-[21px]"}`}>{r.title}</p>
                {!compact && tag && <p className="px-0.5 pt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#6B5C48]" style={KNOWN.includes(tag.toLowerCase()) ? { color: `var(--c-${tag.toLowerCase()})` } : undefined}>{tag}</p>}
              </ItemLink>
              {r.done_at && <span aria-label="Done" className={`absolute top-3 grid h-6 w-6 place-items-center rounded-full bg-success text-[12px] text-white shadow-sm ${r.source_url ? "right-12" : "right-3"}`}>✓</span>}
              {r.source_url && (
                <Link href={`/library/${r.id}`} aria-label={`Details for ${r.title}`} className={`absolute right-2 top-3 grid place-items-center rounded-full bg-white/90 text-[#2A2118] shadow-raised ${compact ? "h-8 w-8" : "h-11 w-11"}`}><MoreHorizontal size={compact ? 15 : 18} /></Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
