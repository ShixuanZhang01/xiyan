// Small pure functions shared by the meal editor, the grocery basket and training.
(() => {
 function value(z){
  if(!z||!Number.isFinite(z.min)||!Number.isFinite(z.max))return '—';
  return z.min===z.max?String(z.min/2):(z.min/2)+'–'+(z.max/2);
 }
 function stars(z,compact=false){
  if(!z)return '—';
  const pct=Math.min(100,Math.max(0,z.min*10)),high=Math.min(100,Math.max(pct,z.max*10));
  return '<span class="xy-rating" aria-label="'+value(z)+' / 5">'+(compact?'':'<i class="xy-stars" aria-hidden="true" style="--known:'+pct+'%;--possible:'+high+'%">★★★★★</i>')+'<b>'+value(z)+'/5</b></span>';
 }
 function context(date,{peek,add,allSets,planOf}){
  return [0,1,2].map(offset=>{
   const key=add(date,-offset),d=peek(key);
   return {daysAgo:offset,plan:planOf(key),sleepHours:d?.sleep??null,workingSets:d?allSets(d):0,cardioLoggedMin:d?.cardio||0,
    mealsLogged:d?.meals?.length||0,proteinMeals:d?.meals?.filter(m=>m.pho?.profile?.protein===true).length||0,
    highStress:d?.stress!=null?d.stress>=4:null};
  });
 }
 function suggestion(days,goal,base){
  // Planning heuristics, not biological cutoffs. Recorded activity wins.
  const [d,y]=days;
  if(d.workingSets)return {type:'X',reason:'Continue with your logged lifts.'};
  if(d.cardioLoggedMin)return {type:'C',reason:'You already logged aerobic activity.'};
  if(d.sleepHours!=null&&d.sleepHours<6||d.highStress||y.workingSets>=8)
   return {type:'R',reason:y.workingSets>=8?'A strength session is logged yesterday. Check soreness before training hard again.':'Check how rested you feel before a hard session.'};
  const previous=days.slice(1).find(day=>day.workingSets);
  const strength=previous?.plan==='A'?'B':previous?.plan==='B'?'A':base==='B'?'B':'A';
  if(goal==='muscle')return y.workingSets?{type:'R',reason:'You lifted yesterday. Take a lighter day if you need it.'}:
   {type:strength,reason:previous?'Alternate the movements from your recent session.':'Start with a full-body strength session.'};
  if(base==='C'&&days.slice(1).some(day=>day.cardioLoggedMin>0))return {type:strength,reason:'You logged cardio recently. Strength is another option.'};
  return {type:base,reason:''};
 }
 function concern(rows,prior){
  const large=rows.find(r=>r.sets>=8),total=rows.reduce((n,r)=>n+r.sets,0);
  if(large)return {text:large.name+' · '+large.sets+' sets. Consider splitting these across sessions if reps or form drop.',ref:'acsm'};
  if(prior>=4&&total>prior*1.5)return {text:'You planned '+total+' sets after '+prior+' in your last session. Check whether the extra volume is intentional.',ref:'acsm'};
  if(rows.length>=3&&rows.every(row=>/press|push.?up|fly|triceps|卧推|推举|俯卧撑/i.test(row.name)))
   return {text:'This looks like a push session. Check where pulling movements and leg work fit into your week.',ref:'acsm'};
  return null;
 }
 function timerIssue(a,b,target){
  if(!a||!b||!target)return '';
  if(a.w===b.w&&b.r>0&&a.r>=5&&b.r<=a.r*.65)return 'Your reps dropped from '+a.r+' to '+b.r+' at the same load. Check your form and how recovered you feel before adding weight.';
  if(a.ra>=Math.max(180,target+90))return 'About '+Math.round(a.ra/60)+' min between sets, longer than your timer. If you feel ready, start the next set. Take longer when you need it.';
  return '';
 }
 // Three original companions. Only local SVG, including in airplane mode.
 function buddy(kind='general'){
  const moon=kind==='sleep',sport=kind==='training',meal=kind==='food';
  const shape=moon?'<path fill="#8385bf" d="M33 12 Q49 5 67 12 Q88 6 84 26 Q99 61 60 62 Q20 62 26 26 Q23 7 33 12"/>':
   sport?'<path fill="#9fc666" d="M29 36 Q29 9 56 10 Q87 8 88 36 Q88 61 57 61 Q28 61 29 36"/><path d="M29 30 Q57 20 88 30" fill="none" stroke="#fbf4d4" stroke-width="7"/>':
   '<path fill="'+(meal?'#f0a35c':'#65b8ae')+'" d="M30 39 Q31 17 54 15 Q61 11 66 15 Q87 18 87 42 Q87 62 58 62 Q29 62 30 39"/><path d="M57 16 Q40 16 42 4 Q55 3 57 16 M59 16 Q60 1 74 4 Q74 17 59 16" fill="#4e9057"/>';
  const extra=sport?'<g stroke="#3e594f" stroke-linecap="round"><path d="M12 32h16m58 0h20" stroke-width="4"/><path d="M12 24v16m7-18v20m80-20v20m7-18v16" stroke-width="5"/></g>':
   moon?'<path d="M88 14h9l-8 8h10m0-19h10l-9 9h10" stroke="#868ac8" stroke-width="2.5" fill="none"/>':
   '<path d="M21 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM98 28l2 7 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#e8ae45"/>';
  return '<div class="xy-buddy '+kind+'" aria-hidden="true"><svg width="116" height="74" viewBox="0 0 116 74"><ellipse cx="58" cy="67" rx="26" ry="4" fill="#625848" opacity=".12"/><g class="xy-hop">'+shape+extra+
   '<g stroke="#283032" fill="none" stroke-width="3.5" stroke-linecap="round"><path d="'+(moon?'M42 37q3 4 7 0m18 0q3 4 7 0':'M46 34v4m24-4v4')+'"/><path d="M54 43q4 5 9 0"/></g><path d="M38 43h6m28 0h6" stroke="#f5c2a0" stroke-width="4" stroke-linecap="round"/></g></svg></div>';
 }
 globalThis.DayGuide={value,stars,context,suggestion,concern,timerIssue,buddy};
})();
