'use strict';
const $=id=>document.getElementById(id);
const grid=$('grid'), chooser=$('templates'),tools=[...document.querySelectorAll('[data-level]')];
let show,count,key,book,signature,level=1,marks=new Set(),historyList=[],drag,dirty=false;
const cells=[];
function paint(){
  for(const {el,id} of cells){
    const value=Number(marks.has(id));
    if(el.dataset.level!==String(value)){
      el.dataset.level=value;
      el.setAttribute('aria-pressed',String(value>0));
      el.setAttribute('aria-label',el.title+(value?' · marked':' · unmarked'));
    }
  }
  $('total').textContent=marks.size+' marked · '+count+' tickets';
  $('hint').textContent=marks.size<count?'Mark at least '+count+' seats to start booking.':'Only marked seats will be considered. SeatSnap tries to keep everyone together.';
  $('undo').disabled=!historyList.length;
  $('clear').disabled=!marks.size;
  $('save').disabled=!marks.size||!$('name').value.trim();
  $('copy').disabled=!marks.size;
}
function changed(){
  dirty=true;$('saved').textContent='Unsaved changes';paint();
}
function remember(before){
  historyList.push(before);
  if(historyList.length>50)historyList.shift();
}
function draw(target){
  const {start,before}=drag;
  const selection=new Set(before);
  const brush=start===target&&before.has(start.id)?0:level;
  for(const cell of cells){
    if(cell.el.disabled||(cell.x-start.x)*(cell.x-target.x)>0||(cell.y-start.y)*(cell.y-target.y)>0)continue;
    if(brush)selection.add(cell.id);else selection.delete(cell.id);
  }
  marks=selection;paint();
}
function end(cancel=false){
  if(!drag)return;
  if(cancel){marks=drag.before;paint()}
  else{remember(drag.before);changed()}
  drag=null;
}
grid.onpointerdown=e=>{
  const start=cells.find(c=>c.el===e.target);
  if(!start||e.button!==0||start.el.disabled)return;
  e.preventDefault();
  drag={start,before:marks};
  grid.setPointerCapture(e.pointerId);draw(start);
};
grid.onpointermove=e=>{
  if(!drag)return;
  const el=document.elementFromPoint(e.clientX,e.clientY);
  const target=cells.find(c=>c.el===el);
  if(target)draw(target);
};
grid.onpointerup=()=>end();
grid.onpointercancel=()=>end(true);
grid.onlostpointercapture=()=>end(true);
grid.onclick=e=>{
  if(e.detail!==0)return;
  const start=cells.find(c=>c.el===e.target);
  if(start&&!start.el.disabled){drag={start,before:marks};draw(start);end()}
};
for(const tool of tools)tool.onclick=()=>{
  level=Number(tool.dataset.level);
  for(const t of tools)t.setAttribute('aria-pressed',String(t===tool));
};
$('undo').onclick=()=>{if(historyList.length){marks=historyList.pop();changed()}};
$('clear').onclick=()=>{remember(marks);marks=new Set();changed()};
$('name').oninput=changed;
$('close').onclick=()=>window.close();
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});

let current='',geometry;
function choose(id){
  const item=book.items.find(t=>t.id===id);
  current=item?.id||'';
  $('copy').hidden=!current;
  chooser.value=current;
  $('name').value=item?.name||('My seats'+(book.items.length?' '+(book.items.length+1):''));
  const mismatch=item&&item.signature!==signature;
  marks=new Set(mismatch?[]:item?.marks);
  historyList=[];dirty=false;
  $('saved').textContent=mismatch?'Layout changed. Mark the new seats before saving.':'';
  paint();
}
function list(){
  chooser.replaceChildren(new Option('+ New template',''));
  for(const t of book.items)chooser.add(new Option(t.name+(t.id===book.active?' · active':''),t.id));
  choose(book.active);
}
chooser.onchange=()=>{
  if(dirty&&!confirm('Discard unsaved changes?')){chooser.value=current;return}
  choose(chooser.value);
};
$('save').onclick=()=>saveTemplate(false);
$('copy').onclick=()=>saveTemplate(true);
async function saveTemplate(copy){
  try{
    const draft=$('name').value.trim();
    const original=book.items.find(t=>t.id===current);
    const name=copy?prompt('Name your new template',draft===original?.name?draft+' copy':draft)?.trim():draft;
    if(!name||!marks.size)throw Error('Enter a name and mark at least one seat.');
    if(name.length>40)throw Error('Use a name of up to 40 characters.');
    const fresh=await Templates.read(key);
    if(!copy&&original&&name!==original.name)copy=true;
    if(current&&!copy&&!fresh.items.some(t=>t.id===current))
      throw Error('This template was deleted. Use Save as new template to keep these marks.');
    if(fresh.items.some(t=>(copy||t.id!==current)&&t.name.toLowerCase()===name.toLowerCase()))
      throw Error('That template name is already in use.');
    const item=Templates.stamp({id:copy?crypto.randomUUID():current||crypto.randomUUID(),name,signature,layoutKey:key,marks:[...marks]},geometry,show);
    fresh.items=fresh.items.filter(t=>t.id!==item.id).concat(item);
    fresh.active=item.id;
    await chrome.storage.local.set({[key]:fresh});
    book=fresh;list();
    $('saved').textContent='Saved “'+name+'”. Select it in Seat template for future shows.';
    return {name,id:item.id};
  }catch(e){$('saved').textContent=e.message;return {error:e.message}}
};

function render(data){
  if(data.showId!==show.id||!Array.isArray(data.seats)||!data.seats.length)throw Error('Could not verify this show’s layout.');
  const seats=data.seats.map(s=>({...s,id:s.seatId,label:s.label||s.row+s.column}));
  if(seats.some(s=>!s.id||!s.row||!Number.isInteger(s.column))||new Set(seats.map(s=>s.id)).size!==seats.length)
    throw Error('Ambiguous seat map. No template was changed.');
  signature=SeatSnap.signature(seats);
  const rows=[...new Set(seats.map(s=>s.row))];
  const min=Math.min(...seats.map(s=>s.column)),max=Math.max(...seats.map(s=>s.column+Math.max(1,s.width||1)-1));
  if(max-min>200)throw Error('Unrecognized column spacing.');
  const reverse=data.orientation?.reverseColumnOrder;
  const cols=Array.from({length:max-min+1},(_,i)=>reverse?max-i:min+i);
  const layout=data.aisleLayout||{},ac=new Set(layout.aisleAfterColumns||[]),ar=new Set(layout.aisleAfterRows||[]);
  const tracks=['22px'],index=new Map();
  for(const col of cols){
    index.set(col,tracks.push('clamp(29px, 2.55vw, 42px)'));
    if(ac.has(reverse?col-1:col))tracks.push('14px');
  }
  grid.style.gridTemplateColumns=tracks.join(' ');
  let y=1;
  for(const row of rows){
    const label=document.createElement('span');
    label.textContent=row;label.className='row';label.style.gridArea=y+' / 1';grid.append(label);
    for(const s of seats.filter(s=>s.row===row)){
      const el=document.createElement('button'),w=Math.max(1,s.width||1);
      const x=index.get(s.column+(reverse?w-1:0));
      el.className='seat';
      el.style.gridRow=y;
      el.style.gridColumn=x+' / span '+w;
      el.textContent=s.label;
      el.disabled=!!s.wheelchair;
      const open=s.status?.toLowerCase()==='available'&&!s.onlineLocked&&!s.onlineHold;
      el.classList.toggle('taken',!open);
      el.title=s.label+' · '+(el.disabled?'Manual selection only':open?'Available at preview':'Unavailable at preview');
      cells.push({el,id:s.id,x,y});grid.append(el);
    }
    y+=ar.has(row)?2:1;
  }
}
(async()=>{
  const token='edit:'+location.hash.slice(1);
  const entry=(await chrome.storage.session.get(token))[token];
  if(!entry)throw Error('Reopen the editor from the SeatSnap popup.');
  ({show,count}=entry);key=Templates.key(show);
  if(!key)throw Error('Missing auditorium information. Refresh the schedule.');
  $('title').textContent=show.movie;
  $('detail').textContent=[show.branch,show.hallName,show.date,show.time,show.format].filter(Boolean).join('  ·  ');
  const data=await Templates.loadMap(show);
  geometry=Templates.describe(data);
  render(data);
  book=await Templates.read(key);list();
  if(entry.create)choose('');
  else if(entry.itemId)choose(entry.itemId);
  $('workspace').hidden=false;
  const tab=await chrome.tabs.getCurrent();
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(m.type!=='save-template'||m.tabId!==tab.id||s.url!==chrome.runtime.getURL('popup.html'))return false;
    if(m.key!==key){reply({error:'This editor belongs to another hall. Save from that editor.'});return false}
    saveTemplate(false).then(reply);
    return true;
  });
  $('stamp').textContent='Snapshot · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  $('notice').textContent='Use this template for future shows here, or copy it to an identical layout from the side panel.';
})().catch(e=>{
  $('notice').textContent=e.message+' No booking was started.';
  if($('title').textContent.startsWith('Loading'))$('title').textContent='Map unavailable';
});
