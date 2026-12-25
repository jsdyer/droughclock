import {names,colours,short,stats,months} from './model.mjs';

// A replay uses one edition throughout. A saved round cannot silently acquire
// new months, different point positions or revised classes on the next refresh.
export function readArchive(data) {
 const available=Object.keys(data.series).sort();
 const keys=months(available[0],available.at(-1));
 const index=new Map(data.places.map(([id],i)=>[id,i]));
 return {
  keys,available,source:data,
  value:(point,key)=>data.series[key]?.values[index.get(point.id)]??'?'
 };
}

export function streak(series,level) {
 const {best,end}=stats(series,level,series.length-1);
 const counts=[];
 let count=0;
 for(const code of series){
  count=Number(code)>=level?count+1:0;
  counts.push(code==='?'?null:count);
 }
 return {series,best,end,start:best?end-best+1:-1,counts,lost:counts.filter(v=>v===null).length};
}
export function chooseWinner(a,b) {
 if(a.lost||b.lost)return null;
 return a.best===b.best?2:a.best>b.best?0:1;
}
export function monthAt(x,width,n) {
 return Math.min(n-1,Math.max(0,Math.floor(x/width*n)));
}

const $=id=>document.getElementById(id);
const copy=id=>$(id).content.firstElementChild.cloneNode(true);
const word=n=>n+' month'+(n===1?'':'s');
const fill=(root,name,text)=>{root.querySelector('.'+name).textContent=text};

function scenery() {
 const scene=copy('scene');
 return code=>{
  scene.dataset.code=code;
  const badge=scene.querySelector('.badge');
  badge.textContent=code==='guess'?'?':(code==='.'||code==='?')?names[code]:short(code)+' · '+names[code];
  return scene;
 };
}

export function setupViews({jump,startRun,fmt}) {
 const views=[];
 for(let side=0;side<2;side++){
  const card=copy('land'),draw=scenery();
  card.querySelector('.nameplate').after(draw('.'));
  $('views').append(card);
  const strip=card.querySelector('.strip');
  let previous;
  views.push((point,run,keys,idx,level)=>{
   if(previous!==run){
    previous=run;
    fill(card,'nameplate',point.text);
    const {series,best,start,end,lost}=run;
    const tiles=series.map(c=>{
     const tile=document.createElement('i');
     tile.style.backgroundColor=colours[c];
     if(c==='?')tile.className='gap';
     return tile;
    });
    strip.querySelector('.marks').replaceChildren(...tiles);
    const mark=strip.querySelector('.bracket');
    mark.hidden=!best;
    mark.style.left=(100*start/keys.length)+'%';
    mark.style.width=(100*best/keys.length)+'%';
    strip.onclick=e=>jump(monthAt(e.clientX-strip.getBoundingClientRect().left,strip.clientWidth,keys.length));
    const dates=best?fmt(keys[start])+' – '+fmt(keys[end]):'';
    fill(card,'best',best?word(best):lost===keys.length?'No data':'None seen');
    fill(card,'when',dates);
    fill(card,'gaps',lost?lost+' unavailable':'No missing months');
    const replay=card.querySelector('.replayRun');
    replay.disabled=!best;
    replay.textContent=best?'▶︎ Replay longest':'No run to play';
    replay.setAttribute('aria-label',point.text+' · '+replay.textContent.replace('▶︎ ','')+' '+dates);
    replay.onclick=()=>startRun(start,end);
   }
   const n=run.counts[idx],code=run.series[idx];
   draw(code);
   fill(card,'run',n===null?'No data':word(n));
   fill(card,'started',n?'Since '+fmt(keys[idx+1-n]):code==='?'?'Gap in maps':code==='.'?'No class here':'Below D'+level);
   strip.querySelector('.needle').style.left=((idx+.5)*100/keys.length)+'%';
  });
 }
 return (points,runs,keys,idx,level)=>{
  $('position').textContent=fmt(keys[idx]);
  $('span').textContent=fmt(keys[0])+' – '+fmt(keys.at(-1))+' · D'+level+(level<4?'+':'');
  views.forEach((view,i)=>view(points[i],runs[i],keys,idx,level));
 };
}

export function ask(points,answer) {
 $('options').replaceChildren();
 points.forEach((p,i)=>{
  const button=document.createElement('button');
  button.append(scenery()('guess'),p.text);
  button.onclick=()=>answer(i);
  $('options').append(button);
 });
 $('tie').onclick=()=>answer(2);
}

export function player(move) {
 let timer;
 const stop=()=>{
  clearInterval(timer);
  timer=null;
  $('play').textContent='▶︎ Play';
  $('play').setAttribute('aria-label','Play monthly replay');
  $('result').setAttribute('aria-live','polite');
 };
 const play=(i,end)=>{
  stop();
  $('result').setAttribute('aria-live','off');
  move(i);
  if(i>=end){stop();return}
  $('play').textContent='Ⅱ Pause';
  $('play').setAttribute('aria-label','Pause monthly replay');
  const interval=window.matchMedia('(prefers-reduced-motion: reduce)').matches?450:215;
  timer=setInterval(()=>{
   if(i+1===end)stop();
   move(++i);
  },interval);
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 return {play,stop,toggle:(i,end)=>timer?stop():play(i===end?0:i,end)};
}
