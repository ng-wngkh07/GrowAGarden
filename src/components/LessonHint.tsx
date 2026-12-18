"use client";

import { useState } from "react";
import { nextLesson } from "@/lib/studyExchange";

export function LessonHint() {
  const [message,setMessage] = useState("");
  return <div className="min-w-0 max-w-56 text-xs">
    <label className="relative inline-flex cursor-pointer rounded-xl border border-current px-3 py-2 focus-within:ring-2">
      Lịch Agent Học Tập (.ics)
      <input type="file" accept=".ics" className="absolute inset-0 w-full cursor-pointer opacity-0"
        onChange={async e => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (!file) return;
          if (file.size > 1048576) return setMessage("Chọn lịch tối đa 1 MiB.");
          try {
            const lesson = nextLesson(await file.text(), Date.now());
            if (!lesson) return setMessage("Không tìm thấy buổi học sắp tới theo định dạng ARYM.");
            const when = new Date(lesson.start).toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"});
            setMessage(when+" · "+lesson.title);
          } catch { setMessage("Không đọc được tệp lịch."); }
        }}/>
    </label>
    {message && <p role="status" className="mt-1 break-words">{message}</p>}
  </div>;
}
