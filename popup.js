'use strict';
const $=id=>document.getElementById(id);
const form=$('prefs'),picker=$('template');
let generation=0,choices=new Map(),pending=Promise.resolve(),saving=Promise.resolve();
const snapshots=new Map(),library=new Map(),blocked=new Set();
const currentKey=()=>Templates.key(Schedule.current())||Schedule.focused();
function hallLabel(key,item){
  const [venue,hall]=JSON.parse(key.slice(6)),show=Schedule.describe(key);
  return [show?.branch||item?.branch,show?.hallName||Schedule.hallName(venue,hall)||item?.hallName||'Hall '+hall.slice(0,8)].filter(Boolean).join(' · ');
}
function remember(){
  const fields=Object.fromEntries(new FormData(form));
  fields.focusKey=Schedule.focused();
  return chrome.storage.local.set({fields});
}
function focusHall(key){
  const before=generation;
  Schedule.focus(key);
  if(before===generation)refreshTemplates();
  return remember();
}
$('allHalls').onclick=()=>focusHall(null);
form.addEventListener('change',e=>{
  if(e.target.name)remember().catch(err=>{$('status').textContent=err.message});
});
let backupOrder=[],backupKey='',localIds=new Set(),backupSave=Promise.resolve();
function drawBackups(){
  const first=choices.get(picker.value);
  const compatible=[...choices.values()].filter(t=>first&&!blocked.has(t.id)&&!blocked.has(first.id)&&t.id!==first.id&&localIds.has(t.id)&&
    t.layoutKey===first.layoutKey&&t.signature===first.signature&&(!t.shape||!first.shape||t.shape===first.shape));
  const box=$('backupList');
  box.replaceChildren();
  $('backups').hidden=!compatible.length;
  backupOrder=backupOrder.filter(id=>compatible.some(t=>t.id===id));
  for(const item of compatible){
    const label=document.createElement('label'),input=document.createElement('input');
    const name=document.createElement('span'),order=document.createElement('b');
    input.type='checkbox';
    input.checked=backupOrder.includes(item.id);
    name.textContent=item.name+' · '+item.marks.length+' seats';
    order.textContent=input.checked?'#'+(backupOrder.indexOf(item.id)+2):'';
    input.onchange=()=>{
      backupOrder=backupOrder.filter(id=>id!==item.id);
      if(input.checked)backupOrder.push(item.id);
      const change={[backupKey]:[...backupOrder]};
      backupSave=backupSave.then(()=>chrome.storage.local.set(change)).catch(e=>{$('status').textContent=e.message});
      drawBackups();
    };
    label.append(input,name,order);
    box.append(label);
  }
}
function snapshot(show){
  // One user-triggered show selection can require a map comparison. No polling.
  if(!snapshots.has(show.id)){
    snapshots.set(show.id,Templates.loadMap(show).then(data=>Templates.describe(data)));
    if(snapshots.size>15)snapshots.delete(snapshots.keys().next().value);
  }
  return snapshots.get(show.id);
}
function report(){
  const item=choices.get(picker.value);
  $('deleteTemplate').disabled=!item||!localIds.has(item.id);
  $('edit').disabled=!item||!Schedule.current();
  if(item&&blocked.has(item.id))$('summary').textContent='Layout unverified or changed. Open Edit template to review seats.';
  else if(item)$('summary').textContent=item.marks.length+' marked · '+(item.source?'Copied for this hall':'Saved for this hall');
}
function refreshTemplates(){
  const serial=++generation,show=Schedule.current(),key=currentKey();
  library.clear();blocked.clear();
  choices=new Map();
  localIds=new Set();backupOrder=[];backupKey='';
  $('backups').hidden=true;$('backupList').replaceChildren();
  picker.replaceChildren(new Option('Choose a template',''));
  picker.options[0].disabled=true;
  picker.disabled=true;
  $('create').disabled=$('save').disabled=!Templates.key(show);
  $('hallFilter').hidden=!Schedule.focused();
  $('edit').disabled=true;
  $('deleteTemplate').disabled=true;
  $('summary').textContent=key?'Loading templates…':'Choose a showtime with a seating layout.';
  pending=populate(serial,show,key).catch(e=>{
    if(serial===generation)$('summary').textContent=e.message;
  });
}
async function populate(serial,show,key){
  const all=await chrome.storage.local.get(null);
  if(serial!==generation)return;
  const book=Templates.normalize(all[key]);
  localIds=new Set(book.items.map(t=>t.id));
  backupKey='backups:'+key+':'+book.active;
  backupOrder=all[backupKey]||[];
  const others=Object.entries(all).filter(([k])=>k.startsWith('seats:')&&k!==key)
    .flatMap(([,b])=>b.items||[]).filter(t=>t.shape&&!t.source&&!book.items.some(i=>i.source===t.id));
  const own=document.createElement('optgroup');
  if(key)own.label='This hall · '+hallLabel(key,book.items[0]);
  for(const item of book.items){
    if(item.layoutKey!==key)continue;
    choices.set(item.id,item);
    own.append(new Option(item.name+' · '+item.marks.length+' seats',item.id));
  }
  if(own.children.length)picker.append(own);
  for(const [target,entry] of Object.entries(all)){
    if(!target.startsWith('seats:')||target===key||!entry?.items?.length)continue;
    const group=document.createElement('optgroup');
    group.label=hallLabel(target,entry.items[0]);
    for(const t of Templates.normalize(entry).items){
      if(t.layoutKey!==target)continue;
      const value='switch:'+t.id;
      library.set(value,t);
      group.append(new Option(t.name+' · '+t.marks.length+' seats',value));
    }
    if(group.children.length)picker.append(group);
  }
  if(Schedule.focused())$('hallLabel').textContent=hallLabel(key,book.items[0]);
  picker.value=choices.has(book.active)?book.active:'';
  picker.disabled=!choices.size&&!library.size;
  $('summary').textContent=choices.size?'Select a saved template.':'No saved seats for this hall.';
  report();
  if(!show){
    $('summary').textContent=key?'Choose a show in this hall or click All halls.':library.size?'Choose a template to switch halls.':'Choose a showtime to create a template.';
    return;
  }
  const legacy=book.items.some(t=>!t.shape);
  if(!others.length&&!legacy&&!book.items.some(t=>t.source)){drawBackups();return}
  if(!picker.value)$('summary').textContent='Checking compatible layouts…';
  let layout;
  try{layout=await snapshot(show)}
  catch{
    if(serial!==generation)return;
    for(const [id,t] of choices)if(t.source)blocked.add(id);
    picker.disabled=!choices.size&&!library.size;
    if(!choices.has(book.active))picker.value='';
    report();
    drawBackups();
    if(!picker.value)$('summary').textContent='Other halls could not be verified. Use a local template or create one.';
    return;
  }
  if(serial!==generation)return;
  const selected=picker.value;
  for(const opt of [...own.children]){
    const t=choices.get(opt.value);
    if(t.signature!==layout.signature||t.shape&&t.shape!==layout.shape){
      blocked.add(opt.value);
    }
  }
  if(legacy){
    const upgraded=book.items.map(t=>t.shape?t:Templates.stamp(t,layout,show));
    if(upgraded.some((t,i)=>t!==book.items[i])){
      const latest=await Templates.read(key);
      if(serial!==generation)return;
      if(JSON.stringify(latest)===JSON.stringify(book)){
        await chrome.storage.local.set({[key]:{...book,items:upgraded}});
        return;
      }
    }
  }
  const group=document.createElement('optgroup');
  group.label='Matching layouts · select to copy';
  for(const t of others){
    const copy=Templates.transfer(t,layout,show);
    if(!copy)continue;
    choices.set(copy.id,copy);
    const venue=JSON.parse(t.layoutKey.slice(6))[0];
    const hall=Schedule.hallName(venue,t.hall)||t.hallName||'Hall unavailable';
    group.append(new Option('Copy '+t.name+' · '+t.marks.length+' seats · '+t.branch+' / '+hall,copy.id));
  }
  if(group.children.length)picker.append(group);
  picker.value=choices.has(selected)?selected:'';
  picker.disabled=!choices.size&&!library.size;
  if(!picker.value)$('summary').textContent=group.children.length?'Select a matching template to save a copy here.':choices.size?'Choose a template.':'No compatible template. Create one for this layout.';
  report();
  drawBackups();
}
picker.onchange=()=>{
  $('deleteTemplate').disabled=true;
  const remote=library.get(picker.value),item=remote||choices.get(picker.value);
  if(!item){report();return}
  const key=item.layoutKey,copy=!remote&&!localIds.has(item.id);
  ++generation;
  picker.disabled=true;
  $('backups').hidden=true;
  saving=(async()=>{
    const book=await Templates.read(key);
    if(!book.items.some(t=>t.id===item.id)){
      if(!copy||!item.source)throw Error('Template changed. Choose again.');
      const base=item.name;
      let suffix=2;
      while(book.items.some(t=>t.name.toLowerCase()===item.name.toLowerCase()))item.name=base+' ('+(suffix++)+')';
      book.items.push(item);
    }
    book.active=item.id;
    await chrome.storage.local.set({[key]:book});
    if(!copy)await focusHall(key);
    else refreshTemplates();
  })().catch(e=>{refreshTemplates();$('status').textContent=e.message});
};
const deletion=$('deleteDialog');
$('cancelDelete').onclick=()=>deletion.close();
$('deleteTemplate').onclick=()=>{
  const show=Schedule.current(),key=currentKey(),item=choices.get(picker.value);
  if(!item||!localIds.has(item.id)||item.layoutKey!==key)return;
  $('deleteTarget').textContent='“'+item.name+'” · '+hallLabel(key,item);
  $('confirmDelete').onclick=async()=>{
    $('confirmDelete').disabled=true;
    try{
      await Promise.all([saving,backupSave]);
      if($('fields').disabled||currentKey()!==key||picker.value!==item.id)
        throw Error('Selection changed. Please select the template again.');
      await Templates.remove(key,item);
      $('status').textContent='Deleted “'+item.name+'”.';
    }catch(e){$('status').textContent=e.message}
    finally{
      deletion.close();
      $('confirmDelete').disabled=false;
      refreshTemplates();
    }
  };
  deletion.showModal();
};
document.addEventListener('schedule-ready',refreshTemplates);
form.elements.showId.addEventListener('change',refreshTemplates);
const split=$('splitDialog');
function display(r){
  if(r?.active&&r.split){
    const {token,seats,alone,name}=r.split;
    $('splitSeats').textContent=name+' · '+seats.join(', ');
    $('splitAlone').textContent='No arrangement keeps everyone with a companion. Sitting alone: '+alone.join(', ')+'.';
    const respond=async allow=>{
      try{
        const ok=await chrome.tabs.sendMessage(r.tab,{type:'split-decision',token,allow});
        if(!ok)throw Error('Seat proposal expired. Stop and try again.');
        split.close();
      }catch(e){split.close();$('status').textContent=e.message}
    };
    $('declineSplit').onclick=()=>respond(false);
    $('allowSplit').onclick=()=>respond(true);
    split.oncancel=e=>{e.preventDefault();respond(false)};
    if(!split.open)split.showModal();
  }else split.close();
  $('status').textContent=r?.status||'Ready when you are.';
  $('fields').disabled=!!r?.active;
  Schedule.state(r);
  $('stop').disabled=!r?.active;
  $('payment').hidden=!r?.pending||!r?.handoff; $('clear').hidden=r?.active||!r?.pending;
}
async function send(type,p){
  const response=await chrome.runtime.sendMessage({type,p});
  if(response.error) throw Error(response.error);
}
async function act(type){
  try{
    if(type==='payment'||type==='stop'||type==='clear') return await send(type);
    if(!form.reportValidity()) return;
    const fields=Object.fromEntries(new FormData(form));
    fields.focusKey=Schedule.focused();
    fields.time=Schedule.resolve(fields);
    const p={...fields,count:Number(fields.count)};
    const show=Schedule.current();
    p.layoutKey=Templates.key(show);
    if(!p.layoutKey)throw Error('Refresh the schedule and choose a show with a layout.');
    const requested=picker.value;
    await Promise.all([saving,backupSave]);
    if(type==='start'||type==='edit'){
      while(!picker.value||choices.get(picker.value)?.source||backupOrder.length){
        const current=pending;
        await current;
        if(current===pending)break;
      }
      const chosen=choices.get(picker.value);
      if(!chosen||(requested&&requested!==chosen.id)||chosen.layoutKey!==p.layoutKey||Schedule.current()?.id!==show.id)
        throw Error('Choose a compatible seat template or create one.');
      if(type==='start'&&blocked.has(chosen.id))throw Error('Review the layout in Edit template before booking.');
      p.template=chosen;
    }
    if(type==='start'){
      p.backups=backupOrder.map(id=>choices.get(id)).filter(t=>t&&localIds.has(t.id)&&
        t.layoutKey===p.layoutKey&&t.signature===p.template.signature&&t.id!==p.template.id)
        .map(({id,name,marks})=>({id,name,marks}));
      if(![p.template,...p.backups].some(t=>t.marks.length>=p.count))
        throw Error('Choose at least one template with '+p.count+' or more marked seats.');
    }
    const ms=Date.parse(p.date+'T'+p.time+':00+06:00')-Date.now();
    if(type==='start'&&(!(ms>0)||ms>365*86400000)) throw Error('Choose a future show within the next year.');
    await chrome.storage.local.set({fields});
    if(type==='save'){
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const result=await chrome.runtime.sendMessage({type:'save-template',tabId:tab?.id,key:p.layoutKey}).catch(()=>null);
      if(result?.error)throw Error(result.error);
      if(result?.name){$('status').textContent='Saved “'+result.name+'”.';return}
      $('status').textContent='Name the template, mark seats and click Save template.';
      type='create';
    }
    if(type==='edit'||type==='create'){
      const token=crypto.randomUUID();
      await chrome.storage.session.set({['edit:'+token]:{show,count:p.count,create:type==='create',itemId:p.template?.id}});
      await chrome.tabs.create({url:chrome.runtime.getURL('editor.html#'+token)});
    }
    else await send(type,p);
  }catch(e){$('status').textContent=e.message}
}
form.onsubmit=e=>{e.preventDefault();act('start')};
for(const id of ['save','stop','clear','payment','edit','create']) $(id).onclick=()=>act(id);
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='session'&&changes.run) display(changes.run.newValue);
  if(area==='local'&&Object.keys(changes).some(k=>k.startsWith('seats:')))refreshTemplates();
});
(async()=>{
  const {fields}=await chrome.storage.local.get('fields');
  if(fields?.count) form.elements.count.value=fields.count;
  display((await chrome.storage.session.get('run')).run);
  await Schedule.init(fields||{});
  if(!generation)refreshTemplates();

})();
