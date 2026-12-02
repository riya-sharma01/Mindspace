import Link from "next/link";
import type { Summary } from "@/lib/types";
import type { CardInfo } from "@/lib/thumbs";

const EMOJI: Record<string, string> = { cooking: "🍳", tech: "💻", learning: "📚", fitness: "💪", fun: "🎬", shopping: "🛍️" };
const KIND_EMOJI = { file: "📄", link: "🔗", snippet: "✂️", note: "📝", idea: "💡" } as const;
const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const host = (u: string | null) => { try { return u ? new URL(u).hostname.replace(/^www\./, "") : ""; } catch { return ""; } };

export function PinGrid({ rows, info }: { rows: Summary[]; info: Map<string, CardInfo> }) {
  return (
    <ul className="columns-2 gap-3 sm:gap-4 md:columns-3 xl:columns-4">
      {rows.map((r) => {
        const c = info.get(r.id), tags = c?.tags ?? [], h = hue(r.id);
        const emoji = EMOJI[(tags[0] ?? "").toLowerCase()] ?? KIND_EMOJI[r.kind];
        return (
          <li key={r.id} className="mb-3 break-inside-avoid sm:mb-4">
            <Link href={`/library/${r.id}`} className="group block overflow-hidden rounded-2xl border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-raised">
              {c?.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.thumb} alt="" loading="lazy" className="w-full bg-bg object-cover" />
              ) : (
                <div aria-hidden className="grid place-items-center text-4xl" style={{ height: 96 + (h % 3) * 32, background: `linear-gradient(135deg, hsl(${h} 85% 62% / .30), hsl(${(h + 55) % 360} 85% 62% / .12))` }}>{emoji}</div>
              )}
              <div className="space-y-1.5 p-3">
                <p className="line-clamp-2 text-card">{r.title}</p>
                {r.description && <p className="line-clamp-2 text-meta text-muted">{r.description}</p>}
                <p className="text-meta text-muted">{host(r.source_url) || new Date(r.created_at).toLocaleDateString()}</p>
                {tags.length > 0 && (
                  <p className="flex flex-wrap gap-1 pt-0.5">
                    {tags.slice(0, 3).map((t) => <span key={t} className="rounded-full bg-bg px-2 py-0.5 text-[11px] text-muted">{t}</span>)}
                  </p>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
