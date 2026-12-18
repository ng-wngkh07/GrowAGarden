import type { RecentSession } from "./types";

export function sessionCsv(rows: RecentSession[]) {
  return ["started_at,minutes,xp,subjects,evidence_count", ...rows.map(r =>
    [new Date(r.startedAt).toISOString(),r.effectiveMinutes,r.totalXp,r.subjects.length,r.evidenceCount].join(",")
  )].join("\r\n");
}

// Only the local event formats emitted by ARYM timetable_ics.py.
function timestamp(value: string) {
  if (!/^\d{8}T\d{6}Z?$/.test(value)) return NaN;
  const iso = value.replace(/^(....)(..)(..)T(..)(..)(..)(Z?)$/, "$1-$2-$3T$4:$5:$6$7");
  return Date.parse(value.endsWith("Z") ? iso : iso+"+07:00");
}

export function nextLesson(text: string, now: number) {
  const week = 7*86400000;
  let next: { title:string; start:number; end:number } | undefined;
  const blocks = text.replace(/\r?\n[ \t]/g,"").split(/^BEGIN:VEVENT\r?$/m).slice(1);
  for (const block of blocks) {
    if (!/^END:VEVENT\r?$/m.test(block)) continue;
    const lines = block.split(/\r?\n/);
    const field = (key:string) => lines.find(l => l.startsWith(key+":"))?.slice(key.length+1) ?? "";
    const title = field("SUMMARY").replace(/\\([,;\\])/g,"$1").trim();
    let start = timestamp(field("DTSTART;TZID=Asia/Ho_Chi_Minh"));
    let end = timestamp(field("DTEND;TZID=Asia/Ho_Chi_Minh"));
    if (!title || !(end>start) || field("STATUS")==="CANCELLED") continue;
    const rule = field("RRULE");
    if (rule) {
      const match = /^FREQ=WEEKLY;BYDAY=(MO|TU|WE|TH|FR|SA|SU);UNTIL=(\d{8}T\d{6}Z)$/.exec(rule);
      if (!match) continue;
      const offset = Math.max(0,Math.floor((now-end)/week)+1)*week;
      start += offset;
      end += offset;
      if (!(start<=timestamp(match[2]))) continue;
    }
    if (end>now && (!next || start<next.start)) next = {title,start,end};
  }
  return next;
}
