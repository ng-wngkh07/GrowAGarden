import { nextLesson } from "../src/lib/studyExchange";
const el = selector => document.querySelector(selector);
const schedule = "garden.ics", timer = "garden.end";
function update() {
  const now=Date.now(), text=localStorage.getItem(schedule);
  const lesson=text && nextLesson(text,now);
  el("#clear").hidden=!text;
  el("#stage").textContent=lesson ? lesson.start<=now?"ĐANG HỌC":"BUỔI HỌC TIẾP THEO" : "LỊCH HỌC";
  el("#title").textContent=lesson ? lesson.title : text?"Đã hết lịch học":"Chọn lịch để bắt đầu";
  el("#when").textContent=lesson ? new Date(lesson.start).toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"})+" – "+
    new Date(lesson.end).toLocaleTimeString("vi-VN",{timeStyle:"short"}) : "Nhập lịch .ics từ Agent Học Tập hoặc dùng riêng đồng hồ.";
  updateTimer();
}
function updateTimer(){
  const end=Number(localStorage.getItem(timer)), seconds=end?Math.max(0,Math.ceil((end-Date.now())/1000)):1500;
  el("output").textContent=seconds?[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,"0")).join(":"):"Đã hoàn thành";
  el("#start").hidden=!!end && seconds>0;
  el("#reset").hidden=!end;
}
el("input").onchange=async event=>{
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  try{
    if(file.size>1048576 || !/\.ics$/i.test(file.name))throw Error();
    const text=await file.text();
    if(!nextLesson(text,Date.now()))throw Error();
    localStorage.setItem(schedule,text);
    el("#error").textContent="";
    update();
  }catch{el("#error").textContent="Chọn lịch ARYM .ics tối đa 1 MiB còn buổi học. Lịch cũ được giữ nguyên.";}
};
el("#clear").onclick=()=>{localStorage.removeItem(schedule);el("#error").textContent="";update()};
el("#start").onclick=()=>{localStorage.setItem(timer,String(Date.now()+1500000));updateTimer()};
el("#reset").onclick=()=>{localStorage.removeItem(timer);updateTimer()};
window.addEventListener("storage",update);
setInterval(updateTimer,1000);
setInterval(update,30000);
update();
