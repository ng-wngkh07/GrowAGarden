"use client";

import {useState} from "react";
import { type Week, plannerNote, readWeekly, weeklyCsv } from "@/lib/weekly";

export function WeeklyExchange(){
  const [rows,setRows]=useState<Week[]>([]);
  const [message,setMessage]=useState("");
  const [source,setSource]=useState("");
  const [selected,select]=useState(0);
  const current=rows[selected];
  function show(weeks:Week[],label:string){
    setRows(weeks);
    select(0);
    setSource(label);
    setMessage(weeks.length?"":"Chưa có phiên hoàn tất.");
  }
  return <section className="rounded-2xl bg-[#EDF5F0] p-4 text-sm text-[#254F3B]">
    <h3 className="mb-2 font-semibold">Nhịp học theo tuần</h3>
    <div className="flex flex-wrap gap-3">
      <button className="rounded-xl bg-[#1E6B45] px-3 py-2 text-white" type="button" onClick={async()=>{
        try{
          const res=await fetch("/api/sessions/weekly",{cache:"no-store"});
          if(!res.ok)throw Error();
          show(await res.json(),"Nhật ký");
        }catch{setMessage("Không đọc được nhật ký. Hãy thử lại.");}
      }}>Tổng hợp toàn bộ nhật ký</button>
      <label className="relative rounded-xl border px-3 py-2 focus-within:ring-2">Đọc CSV tuần từ DataFlow
        <input type="file" accept=".csv" className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={async e=>{
          const file=e.currentTarget.files?.[0]; e.currentTarget.value="";
          if(!file)return;
          try{
            if(file.size>1048576 || !/\.csv$/i.test(file.name))throw Error("Chọn CSV tối đa 1 MiB.");
            show(readWeekly(await file.text()),"CSV xem trước");
          }catch(err){setMessage(err instanceof Error?err.message:"Không đọc được CSV.");}
        }}/>
      </label>
    </div>
    {current && <div className="mt-3 space-y-2">
      <label>{source} · Tuần bắt đầu ngày <select className="rounded-lg bg-white p-2" value={selected} onChange={e=>{select(Number(e.target.value));setMessage("");}}>
        {rows.map((w,i)=><option value={i} key={w.monday}>{w.monday}</option>)}
      </select></label>
      <p>{current.minutes} phút · {current.sessions} phiên · {current.days} ngày học · {current.xp} XP</p>
      <a download="garden-weeks.csv" className="inline-block font-semibold underline" href={"data:text/csv;charset=utf-8,"+encodeURIComponent(weeklyCsv(rows))}>Xuất {rows.length} tuần cho DataFlow</a>
      <p>Gợi ý cho Agent Học Tập theo trung bình phiên và ngày có học, làm tròn 5 phút.</p>
      <p className="font-semibold">{plannerNote(current)}</p>
      <button type="button" className="underline" onClick={async()=>{
        try{await navigator.clipboard.writeText(plannerNote(current));setMessage("Đã sao chép. Dán vào ghi chú lập kế hoạch nếu bạn đồng ý.");}
        catch{setMessage("Không thể sao chép tự động. Bạn có thể chọn dòng gợi ý ở trên.");}
      }}>Sao chép gợi ý</button>
    </div>}
    <p role="status" className="mt-2">{message}</p>
    <p className="mt-1 text-xs">Tính theo ngày bắt đầu phiên tại Việt Nam. CSV chỉ để xem, không cộng XP hoặc tự đổi lịch.</p>
  </section>;
}
