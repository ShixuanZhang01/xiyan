/* Patterns are learned from this device's dated meal records. */
(() => {
 const defaults={早餐:510,午餐:750,晚餐:1110};
 const slots=Object.keys(defaults);
 function minutes(value){
  if(typeof value!=='string'||!/^\d{1,2}:\d{2}$/.test(value))return null;
  const [h,m]=value.split(':').map(Number);
  return h<24&&m<60?h*60+m:null;
 }
 function median(values){
  const ordered=values.slice().sort((a,b)=>a-b),mid=Math.floor(ordered.length/2);
  return ordered.length%2?ordered[mid]:(ordered[mid-1]+ordered[mid])/2;
 }
 function weekend(key){
  const weekday=new Date(key+'T12:00:00').getDay();
  return weekday===0||weekday===6;
 }
 function profile(days,today,breakfast='auto'){
  const date=new Date(today+'T12:00:00');
  date.setDate(date.getDate()-28);
  const from=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  const history=Object.entries(days).filter(([key,day])=>key>=from&&key<today&&Array.isArray(day?.meals)&&day.meals.length)
   .sort(([a],[b])=>b.localeCompare(a));
  const windows=slots.map(slot=>{
   const samples=history.flatMap(([key,{meals}])=>{
    const recorded=meals.filter(m=>m.slot===slot).map(m=>minutes(m.t)).filter(t=>t!=null);
    return recorded.length?[{time:Math.min(...recorded),weekend:weekend(key)}]:[];
   });
   const similar=samples.filter(s=>s.weekend===weekend(today));
   const preferred=similar.length>=3?similar:samples;
   const recent=preferred.slice(0,12).map(s=>s.time);
   const count=recent.length;
   const time=count>=3?Math.min(1435,Math.round(median(recent)/5)*5):defaults[slot];
   return {slot,time,count,remind:slot!=='早餐'||breakfast==='on'||breakfast!=='off'&&samples.length>=3};
  });
  const gaps=history.flatMap(([,day])=>{
   const times=day.meals.map(m=>minutes(m.t)).filter(t=>t!=null).sort((a,b)=>a-b);
   return times.slice(1).map((v,i)=>v-times[i]).filter(g=>g>=60);
  });
  return {windows,usualGap:gaps.length>=4?median(gaps):null};
 }
 function assign(rhythm,meals,at){
  const slotsLogged=new Set(meals.map(m=>m.slot));
  const close=rhythm.windows.filter(w=>!slotsLogged.has(w.slot)&&at>=w.time-110&&at<=w.time+155)
   .sort((a,b)=>Math.abs(at-a.time)-Math.abs(at-b.time));
  return close[0]||{slot:'加餐',time:at,count:0};
 }
 function check(rhythm,meals,memo,now){
  const at=now.getHours()*60+now.getMinutes(),logged=new Set(meals.map(m=>m.slot));
  const due=rhythm.windows.filter(w=>w.remind&&!logged.has(w.slot)&&!memo[w.slot]?.skip&&at>=w.time-25&&at<=w.time+135)
   .sort((a,b)=>Math.abs(at-a.time)-Math.abs(at-b.time))[0];
  if(!due)return null;
  const response=memo[due.slot];
  const snoozed=response?.until>now.getTime();
  const times=meals.map(m=>minutes(m.t)).filter(t=>t!=null&&t<=at);
  const last=times.length?Math.max(...times):null;
  const longer=last!=null&&rhythm.usualGap!=null&&at-last>=rhythm.usualGap+45;
  return {...due,snoozed,waiting:response?.waiting===true&&snoozed,last,longer};
 }
 globalThis.MealRhythm={minutes,profile,assign,check};
})();
