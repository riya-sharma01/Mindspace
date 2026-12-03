import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { ItemLink } from "@/components/item-link";
import type { Summary } from "@/lib/types";
import type { CardInfo } from "@/lib/thumbs";

const PALS = [
  { bg: "#DDE5CF", a: "#8FA67A", b: "#F1E3B5" }, { bg: "#F8D9C6", a: "#E8A184", b: "#FBEBD3" },
  { bg: "#DAD3EE", a: "#9B8BCB", b: "#EBD9E6" }, { bg: "#D3D8EE", a: "#7C8CC0", b: "#F4E7C8" },
];
const KNOWN = ["cooking", "learning", "tech", "fitness"];
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const host = (u: string | null) => { try { return u ? new URL(u).hostname.replace(/^www\./, "") : ""; } catch { return ""; } };

// Paper-cut-out cover, chosen from the item's id so it stays the same every time.
function Cover({ id }: { id: string }) {
  const n = hash(id), p = PALS[n % 4], v = Math.floor(n / 4) % 4, h = 88 + (n % 3) * 22;
  return (
    <div style={{ background: p.bg }}>
      <svg viewBox="0 0 160 150" preserveAspectRatio="xMidYMid slice" style={{ height: h }} className="block w-full" aria-hidden="true">
        {v === 0 && <><path d="M30 150V80a50 50 0 01100 0v70z" fill={p.a} /><circle cx="120" cy="34" r="16" fill={p.b} /></>}
        {v === 1 && <><circle cx="62" cy="62" r="38" fill={p.a} /><circle cx="102" cy="86" r="28" fill={p.b} opacity=".9" /></>}
        {v === 2 && <><circle cx="44" cy="40" r="16" fill={p.b} /><path d="M0 150V96c24-20 48-14 72 0s56 22 88-4v58z" fill={p.a} /></>}
        {v === 3 && <><circle cx="116" cy="38" r="18" fill={p.b} /><path d="M80 150c-30-20-24-66 6-96 30 30 30 76-6 96z" fill={p.a} /><path d="M80 150V70" stroke={p.b} strokeWidth="3" /></>}
      </svg>
    </div>
  );
}

export function PinGrid({ rows, info }: { rows: Summary[]; info: Map<string, CardInfo> }) {
  return (
    <ul className="columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4 xl:columns-5">
      {rows.map((r) => {
        const c = info.get(r.id), tag = c?.tags[0];
        return (
          <li key={r.id} className="mb-3 break-inside-avoid sm:mb-4">
            <div className="group relative overflow-hidden rounded-3xl bg-surface shadow-raised transition hover:-translate-y-0.5">
              <ItemLink id={r.id} url={r.source_url} className="block">
              {c?.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.thumb} alt="" loading="lazy" className="w-full bg-bg object-cover" />
              ) : <Cover id={r.id} />}
              <div className="space-y-1 p-3.5">
                {tag && <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted" style={KNOWN.includes(tag.toLowerCase()) ? { color: `var(--c-${tag.toLowerCase()})` } : undefined}>{tag}</p>}
                <p className="line-clamp-3 font-display text-[15px] leading-snug">{r.title}</p>
                {r.description && <p className="line-clamp-2 text-meta text-muted">{r.description}</p>}
                <p className="pt-1 text-[11px] text-muted">{host(r.source_url) || new Date(r.created_at).toLocaleDateString()}</p>
              </div>
              </ItemLink>
              {r.source_url && (
                <Link href={`/library/${r.id}`} aria-label={`Details for ${r.title}`} className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-surface/90 text-ink shadow-raised"><MoreHorizontal size={18} /></Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
