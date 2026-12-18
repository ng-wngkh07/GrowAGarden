import {expect,it} from "vitest";
import {byWeek,readWeekly,weeklyCsv,plannerNote} from "../src/lib/weekly";
const row={started_at:"2026-12-20T17:00:00Z",effective_minutes:25,total_xp:9};
it("groups every completed session using Monday midnight in Vietnam",()=>{
  const weeks=byWeek([{...row,started_at:"2026-12-20T16:59:59Z"},...Array(16).fill(row)]);
  expect(weeks).toEqual([{monday:"2026-12-21",minutes:400,sessions:16,days:1,xp:144},
    {monday:"2026-12-14",minutes:25,sessions:1,days:1,xp:9}]);
  expect(plannerNote(weeks[0])).toBe("Mỗi phiên 25 phút, tối đa 400 phút mỗi ngày.");
  expect(readWeekly("\uFEFF"+weeklyCsv(weeks))).toEqual(weeks);
});
it("deduplicates identical batches and rejects conflicting weeks, edits and empty data",()=>{
  const w=byWeek([row])[0];
  expect(readWeekly(weeklyCsv([w,w]))).toEqual([w]);
  expect(()=>readWeekly(weeklyCsv([w,{...w,minutes:30}]))).toThrow();
  expect(()=>readWeekly(weeklyCsv([w]).replace(",25,",",26,"))).toThrow();
  for(const bad of ["","....",weeklyCsv([]),"PK\u0003\u0004"])expect(()=>readWeekly(bad)).toThrow();
});
