export const names = {'.':'No label', '?':'Unavailable', '0':'Abnormally dry', '1':'Moderate', '2':'Severe', '3':'Extreme', '4':'Exceptional'};
export const colours = {'.':'#bfdcd6','?':'#e5e9eb','0':'#fae07b','1':'#feb341','2':'#ef7127','3':'#c63823','4':'#721a45'};
export const short = s => s==='.'?'·':s==='?'?'–':'D'+s;
export function months(begin,end) {
  const keys=[];
  for(let y=+begin.slice(0,4);y<=+end.slice(0,4);y++) for(let m=1;m<=12;m++){
    const k=y+'-'+String(m).padStart(2,'0');
    if(k>=begin&&k<=end)keys.push(k);
  }
  return keys;
}
export function stats(values,threshold,idx) {
  let run=0,best=0,end=-1,now=0,visits=0,hits=0;
  values.forEach((v,i)=>{
    run=+v>=threshold?run+1:0;
    if(run&&run>=best){best=run;end=i}
    if(i===idx)now=v==='?'?null:run;
    if((i-idx)%12===0&&v!=='?'){visits++;if(run)hits++}
  });
  return {best,end,now,visits,hits};
}
export function fold(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
export function matches(list,text,limit=12){
  const t=fold(text);
  return list.filter(p=>p.label.startsWith(t)||p.label.includes(' '+t))
    .sort((a,b)=>Number(b.label.startsWith(t))-Number(a.label.startsWith(t))).slice(0,limit)
}
export function csv(rows){
  return rows.map(r=>r.map(x=>'"'+String(x).replace(/^[=+@-](?!\d)/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
}
