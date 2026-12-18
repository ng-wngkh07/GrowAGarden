export type Week = {monday:string; minutes:number; sessions:number; days:number; xp:number};
type Study = {started_at:string; effective_minutes:number; total_xp:number};
const header="schema,batch,week_start,minutes,sessions,active_days,xp";
const day=86400000;
const date=(ms:number)=>new Date(ms).toISOString().slice(0,10);

export function byWeek(rows:Study[]):Week[] {
  const results=new Map<string,Week>(), seen=new Set<string>();
  for(const r of rows){
    const time=Date.parse(r.started_at)+7*3600000;
    if(!Number.isFinite(time)) throw Error("Ngày học không hợp lệ.");
    const monday=date(time-((new Date(time).getUTCDay()+6)%7)*day);
    const week=results.get(monday)??{monday,minutes:0,sessions:0,days:0,xp:0};
    week.minutes+=r.effective_minutes;
    week.xp+=r.total_xp;
    week.sessions++;
    if(!seen.has(date(time)))week.days++;
    seen.add(date(time));
    results.set(monday,week);
  }
  return [...results.values()].sort((a,b)=>b.monday.localeCompare(a.monday));
}

function batch(w:Week){
  return ["cg1",w.monday,w.minutes,w.sessions,w.days,w.xp].join("_");
}
export function weeklyCsv(rows:Week[]){
  return [header,...rows.map(w=>["v1",batch(w),w.monday,w.minutes,w.sessions,w.days,w.xp].join(","))].join("\r\n");
}

export function readWeekly(text:string):Week[] {
  const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  if(lines.shift()!==header || !lines.length)throw Error("Chọn CSV theo tuần của Vườn Mây, giữ nguyên bảy cột.");
  const result=new Map<string,Week>();
  for(const line of lines){
    const [schema,id,monday,...fields]=line.split(",");
    if(schema!=="v1" || !/^\d{4}-\d\d-\d\d$/.test(monday) ||
      new Date(monday).getUTCDay()!==1 || date(Date.parse(monday))!==monday ||
      fields.length!==4 || !fields.every(v=>/^\d{1,9}$/.test(v)))throw Error("Dữ liệu tuần không hợp lệ.");
    const [minutes,sessions,days,xp]=fields.map(Number);
    const w={monday,minutes,sessions,days,xp};
    if(!days || days>7 || sessions<days || !minutes || batch(w)!==id)throw Error("Mã lô hoặc số liệu tuần không khớp.");
    const old=result.get(monday);
    if(old && batch(old)!==id)throw Error("Hai bản khác nhau cho cùng tuần. Chỉ giữ bản mới nhất.");
    result.set(monday,w);
  }
  return [...result.values()].sort((a,b)=>b.monday.localeCompare(a.monday));
}

export function plannerNote(w:Week){
  const round=(n:number)=>5*Math.round(n/5);
  const session=Math.max(20,Math.min(180,round(w.minutes/w.sessions)));
  const daily=Math.max(session,Math.min(840,round(w.minutes/w.days)));
  return `Mỗi phiên ${session} phút, tối đa ${daily} phút mỗi ngày.`;
}
