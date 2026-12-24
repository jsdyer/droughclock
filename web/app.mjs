import {names, colours, short, months, stats, fold, matches, csv} from './model.mjs';
const $=id=>document.getElementById(id);
const mon='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const fmt=k=>mon[+k.slice(5)-1]+' '+k.slice(0,4);
const el=(tag,txt='',className='')=>{const n=document.createElement(tag);n.textContent=txt;n.className=className;return n};
const btn=(text,action)=>{const n=el('button',text);n.onclick=action;return n};
const link=(text,url)=>{const n=el('a',text);n.href=url;return n};
const plural=x=>x+' month'+(x===1?'':'s');
const svg=(tag,att,txt='')=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,x] of Object.entries(att))n.setAttribute(k,x);n.textContent=txt;return n};
const load=async name=>{const r=await fetch(name);if(!r.ok)throw Error(name);return r.json()};

function search(container,side,list,select,current){
 const input=container.querySelector('input'), panel=container.querySelector('[role=listbox]');
 panel.id='choices-'+side;
 input.setAttribute('aria-controls',panel.id);
 let results=[],pos=-1;
 function close(){panel.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');input.value=current().text}
 function pick(point){select(point);close();input.blur()}
 function mark(i){
  pos=i;[...panel.children].forEach((row,j)=>row.setAttribute('aria-selected',j===i));
  if(panel.children[i]){input.setAttribute('aria-activedescendant',panel.children[i].id);panel.children[i].scrollIntoView({block:'nearest'})}
 }
 function show(){
  pos=-1;input.removeAttribute('aria-activedescendant');panel.hidden=false;input.setAttribute('aria-expanded','true');
  results=matches(list,input.value);panel.replaceChildren();
  results.forEach((p,i)=>{
   const n=el('div',p.text);n.id=panel.id+'-'+i;n.setAttribute('role','option');
   n.append(el('small',p.lat.toFixed(3)+'° N · '+Math.abs(p.lon).toFixed(3)+'° W'));
   n.onmousedown=e=>e.preventDefault();n.onclick=()=>pick(p);
   panel.append(n)
  });
  if(!results.length)panel.append(el('p','No match. Try a nearby place.'));
 }
 input.onfocus=()=>{input.select();show()};
 input.onclick=()=>{if(panel.hidden)show();if(input.value===current().text)input.select()};
 input.oninput=show;input.onblur=close;
 input.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();close();input.blur()}
  if(e.key==='Enter'&&results.length){e.preventDefault();pick(results[Math.max(0,pos)])}
  if(['ArrowUp','ArrowDown'].includes(e.key)&&results.length){
   e.preventDefault();mark(e.key==='ArrowDown'?(pos+1)%results.length:pos===-1?results.length-1:(pos-1+results.length)%results.length)
  }
 }
}

function dial(root,year,m,series){
 root.replaceChildren();
 const status=series[m],title=short(status)+' '+names[status];
 root.setAttribute('aria-label',mon[m]+' '+year+' · '+title+'. Monthly classes clockwise from January.');
 const at=(radius,i)=>[120+radius*Math.sin(Math.PI*i/6),120-radius*Math.cos(Math.PI*i/6)];
 for(let i=0;i<12;i++){
  const c=series[i],angle=i*30;
  const part=svg('path',{d:'M '+at(79,i-.442).join(' ')+' A 79 79 0 0 1 '+at(79,i+.442).join(' '),fill:'none',stroke:colours[c]||'#e3ecec','stroke-width':20,opacity:c?1:.26});
  part.append(svg('title',{},mon[i]+' '+year+' · '+(names[c]||'Outside archive')));
  root.append(part);
  if(c==='?')root.append(svg('text',{x:120,y:45,transform:'rotate('+angle+' 120 120)'},'–'));
  if(m===i)root.append(svg('path',{d:'M 112 58 L 128 58 L 120 49 Z',fill:'#102a3c',transform:'rotate('+angle+' 120 120)'}));
  const [x,y]=at(105,i);root.append(svg('text',{x,y:y+4,class:m===i?'chosen':''},mon[i]));
 }
 root.append(svg('text',{x:120,y:101,class:'stamp'},mon[m]+' '+year),
  svg('text',{x:120,y:139,class:'big'},status==='.'?'—':short(status)),
  svg('text',{x:120,y:158,class:'label'},names[status]));
}
async function start(){
 const [data,status,config]=await Promise.all(['./data/samples.json','./data/status.json','./config.json'].map(load));
 const available=Object.keys(data.series).sort(),keys=months(available[0],available.at(-1)),last=keys.length-1;
 const points=data.places.map(([id,n,r,lat,lon],i)=>({id,i,n,r,lat,lon,text:n+', '+r,label:fold(n+' '+r)}));
 const byid=new Map(points.map(p=>[p.id,p]));
 const cards=[],tables=[],picked=[];
 let idx=last,th=1,descending=true;
 const value=(p,k)=>data.series[k]?.values[p.i]||'?';
 function restore(){
  const f=new URLSearchParams(location.hash.slice(1));
  ['a','b'].forEach((a,i)=>picked[i]=byid.get(+f.get(a))||byid.get(config.examples[0][i+1]));
  idx=keys.includes(f.get('m'))?keys.indexOf(f.get('m')):last;
  th=['1','2','3','4'].includes(f.get('t'))?+f.get('t'):1;
 }
 restore();
 const saveHash=()=>history.replaceState(null,'','#a='+picked[0].id+'&b='+picked[1].id+'&m='+keys[idx]+'&t='+th);
 const goto=i=>{idx=Math.max(0,Math.min(last,i));render()};
 const list=[...new Set(keys.map(k=>k.slice(0,4)))];
 function calendar(side){
  const p=picked[side],box=tables[side];box.replaceChildren(el('h3',p.text));
  const table=el('table');table.setAttribute('aria-label',p.text+' monthly drought classes');
  const row=table.createTHead().insertRow();for(const title of ['Year',...mon])row.append(el('th',title));
  const body=table.createTBody();
  for(const year of (descending?[...list].reverse():list)){
   const r=body.insertRow();r.append(el('th',year));
   for(let i=0;i<12;i++){
    const k=year+'-'+String(i+1).padStart(2,'0'),index=keys.indexOf(k),cell=r.insertCell();
    if(index<0)continue;
    const c=value(p,k),n=btn(c==='?'?'–':c==='.'?'·':c,()=>goto(index));
    n.title=p.text+' · '+fmt(k)+' · '+names[c];n.setAttribute('aria-label',n.title);
    n.className='tile'+(c==='?'?' gap':'');n.style.backgroundColor=colours[c];
    if(+c>=3)n.style.color='white';
    n.dataset.idx=index;n.tabIndex=-1;
    n.onkeydown=e=>{
      const delta={ArrowRight:1,ArrowLeft:-1,ArrowDown:descending?-12:12,ArrowUp:descending?12:-12}[e.key];
      if(delta){e.preventDefault();goto(index+delta);box.querySelector('[aria-pressed=true]').focus()}
    };
    cell.append(n);
   }
  }
  box.append(table);
 }
 function render(refresh=false){
  const k=keys[idx],year=k.slice(0,4),m=+k.slice(5)-1,record=data.series[k];
  $('month').value=k;$('threshold').value=th;$('line').value=idx;
  $('line').setAttribute('aria-valuetext',fmt(k));$('prev').disabled=!idx;$('latest').disabled=$('next').disabled=idx===last;
  $('share').textContent='Copy link';
  const phrase='D'+th+(th===4?'':'+');
  for(let side=0;side<2;side++){
   const p=picked[side],card=cards[side],box=tables[side];
   const series=keys.map(q=>value(p,q)),stat=stats(series,th,idx);
   const yearRow=mon.map((_,i)=>series[keys.indexOf(year+'-'+String(i+1).padStart(2,'0'))]);
   dial(card.querySelector('svg'),year,m,yearRow);
   card.querySelector('input').value=p.text;
   const part=card.querySelector('.summary'),note=el('p');
   note.textContent=stat.now===null?'No usable cell for this month.':stat.now?'Since '+fmt(keys[idx-stat.now+1]):series[idx]==='.'?'No dry class at this point.':'Below the selected threshold.';
   part.replaceChildren(el('small',phrase+' through '+fmt(k)),el('strong',stat.now===null?'—':plural(stat.now)),note);
   const records=card.querySelector('.records'),best=el('div'),monthCount=el('div');
   best.append(el('small','Longest '+phrase+' run'),el('b',stat.best?plural(stat.best):'None observed'));
   if(stat.best)best.append(btn(fmt(keys[stat.end-stat.best+1])+' – '+fmt(keys[stat.end])+' →',()=>goto(stat.end)));
   monthCount.append(el('small',mon[m]+' maps at '+phrase),el('b',stat.visits?stat.hits+' of '+stat.visits:'Unavailable'),el('span','Full archive'));
   records.replaceChildren(best,monthCount);
   if(refresh)calendar(side);
   box.querySelectorAll('[aria-pressed=true]').forEach(r=>{r.tabIndex=-1;r.removeAttribute('aria-pressed')});
   const active=box.querySelector('[data-idx="'+idx+'"]');active.tabIndex=0;active.setAttribute('aria-pressed','true');
  }
  $('result').textContent=fmt(k)+'  •  '+picked.map(p=>p.text+' — '+names[value(p,k)]).join('   /   ')+'. Rings show January to December '+year+'. Streaks can cross years.';
  const evidence=$('evidence');evidence.replaceChildren();
  for(const p of picked){
   const vals=keys.map(t=>value(p,t)),lost=vals.filter(c=>c==='?').length;
   const rec=el('p');rec.append(link(p.text,'https://www.geonames.org/'+p.id+'/'),' · '+p.lat+'° N, '+Math.abs(p.lon)+'° W · '+names[vals[idx]]+' in '+fmt(k)+'. '+lost+' of '+keys.length+' months unavailable.');
   evidence.append(rec);
  }
  const source=el('p');
  if(record)source.append(link('Open '+fmt(k)+' map · GeoTIFF',data.base+record.file),' · Saved '+record.captured_at.slice(0,10)+' UTC. The JSON includes a SHA-256 fingerprint for every file.');
  else source.textContent='No map for this month in the saved archive.';
  evidence.append(source,el('p',available.length+' maps · '+fmt(available[0])+' to '+fmt(available.at(-1))+' · '+points.length.toLocaleString('en-CA')+' place points · Archive checked '+status.checked_at.slice(0,10)+' UTC.'));
  saveHash();
 }
 for(let side=0;side<2;side++){
  const node=$('place').content.firstElementChild.cloneNode(true);
  node.querySelector('label span').textContent='Community '+(side+1)+' · Search Canada';
  search(node,side,points,p=>{picked[side]=p;render(true)},()=>picked[side]);
  cards.push(node);$('places').append(node);
  const box=el('div');tables.push(box);$('calendars').append(box)
 }
 $('years').textContent=' · '+list[0]+'–'+list.at(-1);
 for(const [label,a,b] of config.examples)$('pairs').append(btn(label,()=>{picked[0]=byid.get(a);picked[1]=byid.get(b);render(true)}));
 for(const key of [...keys].reverse())$('month').append(new Option(fmt(key),key));
 $('line').max=last;
 $('month').onchange=e=>goto(keys.indexOf(e.target.value));
 $('line').oninput=e=>goto(+e.target.value);
 $('threshold').onchange=e=>{th=+e.target.value;render()};
 $('next').onclick=()=>goto(idx+1);$('prev').onclick=()=>goto(idx-1);$('latest').onclick=()=>goto(last);
 $('order').onclick=()=>{descending=!descending;$('order').textContent=descending?'Oldest first':'Newest first';render(true)};
 for(const code of ['.','0','1','2','3','4','?']){
  const badge=el('span'),key=el('b',short(code));key.style.backgroundColor=colours[code];if(+code>=3)key.style.color='white';badge.append(key,names[code]);$('legend').append(badge)
 }
 if(status.revisions.length){
   const box=$('revision');box.append(el('h3','Superseded samples'));
   for(const name of status.revisions)box.append(link(name.slice(0,7)+' · '+name.slice(8,18)+' JSON', './data/revisions/'+name),' ');
 }
 $('csv').onclick=()=>{
  const rows=[['month','place','province','geoname_id','latitude','longitude','class','description','source_map','captured_utc','sha256']];
  for(const k of keys)for(const p of picked){
   const c=value(p,k),r=data.series[k];
   rows.push([k,p.n,p.r,p.id,p.lat,p.lon,short(c),names[c],r?data.base+r.file:'',r?.captured_at||'',r?.sha256||'']);
  }
  const a=link('',URL.createObjectURL(new Blob(['\ufeff'+csv(rows)],{type:'text/csv;charset=utf-8'})));a.download='drought-'+picked[0].id+'-'+picked[1].id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 };
 $('share').onclick=async()=>{saveHash();try{await navigator.clipboard.writeText(location.href);$('share').textContent='Link copied'}catch{prompt('Copy this comparison',location.href)}};
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#a=')){restore();render(true)}});
 render(true);$('loading').hidden=true;$('app').hidden=false;$('csv').disabled=$('share').disabled=false;
}
start().catch(err=>{console.error(err);$('loading').textContent='The saved data could not load. Reload the page or use the Canadian Drought Monitor link below.'});
