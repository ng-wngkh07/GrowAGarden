import { getDb } from "@/lib/db";
import { byWeek } from "@/lib/weekly";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export function GET(){
  const rows=getDb().prepare("SELECT started_at,effective_minutes,total_xp FROM sessions WHERE status='completed' AND effective_minutes>0").all();
  return Response.json(byWeek(rows as unknown as Parameters<typeof byWeek>[0]),{headers:{"Cache-Control":"no-store"}});
}
