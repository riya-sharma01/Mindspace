import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [resources, files, projects, links, tags, resourceTags] = await Promise.all(
    ["resources", "files", "projects", "project_resources", "tags", "resource_tags"].map((t) => supabase.from(t).select("*")));
  const body = JSON.stringify({
    exported_at: new Date().toISOString(), account: { id: user.id, email: user.email },
    note: "File contents are not included here; download each file from its page. Records only.",
    resources: resources.data, files: files.data, projects: projects.data, project_resources: links.data, tags: tags.data, resource_tags: resourceTags.data,
  }, null, 2);
  return new NextResponse(body, { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="mindspace-export.json"' } });
}
