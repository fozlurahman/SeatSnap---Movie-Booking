'use strict';
chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true}).catch(console.error);
const root='https://starcineplex.com/';
const state=chrome.storage.session;
const read=async()=> (await state.get('run')).run;
let queue=Promise.resolve();
function serial(fn){
  const job=queue.then(fn);
  queue=job.catch(console.error);
  return job;
}
async function save(run){
  await state.set({run});
  await chrome.action.setBadgeText({text:run.active?'ON':run.pending?'!':''});
  return run;
}
function signal(tabId,type){
  return chrome.tabs.sendMessage(tabId,{type}).catch(()=>null);
}
async function handle(m,s){
  let r=await read();
  if(s.url===chrome.runtime.getURL('popup.html')){
    if(m.type==='start'){
      if(r?.active||r?.pending) throw Error('Review the current attempt first.');
      const [current]=await chrome.tabs.query({active:true,currentWindow:true});
      const use=current?.url?.startsWith(root);
      const tab=use?current:await chrome.tabs.create({url:root+'showtimes'});
      r=await save({active:true,id:crypto.randomUUID(),tab:tab.id,p:m.p,
        until:Date.now()+600000,status:'Checking your session',attempt:0});
      if(use && !await signal(tab.id,'start') && tab.status==='complete'){
        // A tab opened before installation has no content script.
        await chrome.tabs.reload(tab.id);
      }
      return r;
    }
    if(m.type==='stop'&&r?.active){
      await save({...r,active:false,status:'Stopped. Review any holds in the booking tab.'});
      await signal(r.tab,'stop');
    }
    if(m.type==='payment'&&!r?.active&&r?.pending&&r?.handoff)
      await save({...r,handoff:false,status:'Seats selected successfully. Please complete your payment.'});
    if(m.type==='clear'&&!r?.active&&r?.pending)
      await save({...r,pending:false,status:'Ready for a new attempt.'});
    return;
  }
  if(!r?.active || s.tab?.id!==r.tab || s.frameId!==0 || !s.url.startsWith(root)) return null;
  if(Date.now()>r.until){
    await save({...r,active:false,status:'Attempt expired. Check your booking tab.'});
    return null;
  }
  if(m.type==='ready') return r;
  if(m.id!==r.id) return null;
  if(m.type==='update'){
    if(m.patch.pending && r.pending) return null;
    return save({...r,...m.patch});
  }
  return null;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(m.type==='save-template')return false;
  serial(()=>handle(m,s)).then(value=>reply({value}),e=>reply({error:e.message}));
  return true;
});
chrome.tabs.onRemoved.addListener(id=>serial(async()=>{
  const r=await read();
  if(r?.active&&r.tab===id) await save({...r,active:false,status:'Booking tab closed.'});
}));
chrome.tabs.onUpdated.addListener((id,change)=>{
  if(change.status!=='loading') return;
  serial(async()=>{
    const r=await read();
    if(r?.active&&r.tab===id){
      const tab=await chrome.tabs.get(id);
      if(tab.url&&!tab.url.startsWith(root))
        await save({...r,active:false,status:'Left Star Cineplex. Check your tab manually.'});
    }
  });
});


