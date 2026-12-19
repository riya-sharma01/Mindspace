export type Kind = "file" | "link" | "snippet" | "note" | "idea";
export type Resource = {
  id: string; kind: Kind; title: string; description: string | null; body: string | null; source_url: string | null;
  reason: string | null; remind_at: string | null; done_at: string | null; cover_color: string | null; next_action: string | null; takeaway: string | null; priority: string; status: string; idea_status: string | null; review_date: string | null;
  created_at: string; updated_at: string; last_accessed_at: string | null;
};
export type Summary = Pick<Resource, "id" | "kind" | "title" | "description" | "status" | "idea_status" | "created_at" | "source_url" | "done_at" | "last_accessed_at" | "cover_color">;
export const SUMMARY_COLS = "id,kind,title,description,status,idea_status,created_at,source_url,done_at,last_accessed_at,cover_color";
export type FileRow = { id: string; storage_path: string; file_name: string; mime_type: string | null; size_bytes: number; sha256: string | null };
export type Project = { id: string; title: string; description: string | null; objectives: string | null; status: string; start_date: string | null; target_date: string | null };

export const STATUS_LABEL: Record<string, string> = { inbox: "Inbox", active: "Active", useful: "Useful", needs_review: "Needs review", archived: "Archived", expired: "Expired", deleted: "Deleted" };
export const STATUS_VALUES = ["inbox", "active", "useful", "needs_review", "archived", "expired"];
export const KIND_LABEL: Record<Kind, string> = { file: "File", link: "Link", snippet: "Snippet", note: "Note", idea: "Idea" };
export const PROJECT_STATUS_LABEL: Record<string, string> = { planning: "Planning", active: "Active", on_hold: "On hold", completed: "Completed", archived: "Archived" };
export const IDEA_LABEL: Record<string, string> = { raw: "Raw idea", exploring: "Exploring", developing: "Developing", ready: "Ready to execute", implemented: "Implemented", abandoned: "Abandoned" };
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
