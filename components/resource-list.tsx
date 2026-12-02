import Link from "next/link";
import { ItemLink } from "./item-link";
import { File, Link2, StickyNote, Lightbulb, TextQuote } from "lucide-react";
import { KIND_LABEL, STATUS_LABEL, IDEA_LABEL, type Kind, type Summary } from "@/lib/types";

const ICON: Record<Kind, typeof File> = { file: File, link: Link2, snippet: TextQuote, note: StickyNote, idea: Lightbulb };

function host(u: string) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } }

export function ResourceList({ rows, view = "list" }: { rows: Summary[]; view?: "list" | "grid" }) {
  return (
    <ul className={view === "grid" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" : "divide-y divide-line rounded-panel border border-line bg-surface"}>
      {rows.map((r) => {
        const Icon = ICON[r.kind];
        return (
          <li key={r.id} className={view === "grid" ? "rounded-panel border border-line bg-surface p-4" : "p-4"}>
            <div className="flex items-start justify-between gap-3">
            <ItemLink id={r.id} url={r.source_url} className="flex min-w-0 items-start gap-3">
              <Icon size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate text-card">{r.title}</span>
                <span className="block text-meta text-muted">
                  {KIND_LABEL[r.kind]}{r.source_url ? ` · ${host(r.source_url)}` : ""} · {r.kind === "idea" && r.idea_status ? IDEA_LABEL[r.idea_status] : STATUS_LABEL[r.status]} · {new Date(r.created_at).toLocaleDateString()}
                </span>
                {r.description && <span className="mt-1 line-clamp-2 block text-meta text-muted">{r.description}</span>}
              </span>
            </ItemLink>
            {r.source_url && <Link href={`/library/${r.id}`} className="shrink-0 text-meta text-accent underline">Details</Link>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
