'use strict';
(()=>{
const one=(s,root=document)=>root.querySelector(s);
const all=(s,root=document)=>[...root.querySelectorAll(s)];
const test=(id,root)=>one('[data-testid="'+id+'"]',root);
const norm=s=>s?.trim().replace(/\s+/g,' ').toLowerCase();
const same=(a,b)=>norm(a)===norm(b);
const seatPath=/^\/shows\/[^/]+\/seats\/?$/;
const text=e=>e?.textContent.trim();
const time=p=>((+p.time.slice(0,2)%12)||12)+p.time.slice(2)+(+p.time.slice(0,2)<12?' AM':' PM');
const money=t=>Math.round(Number(t.replaceAll(',',''))*100);
const fail=message=>{throw Error(message)};
let active, panel;
function show(message){
  if(!panel?.host.isConnected){
    const host=document.createElement('div');
    host.style.cssText='position:fixed;z-index:2147483647;top:10px;right:12px;max-width:min(345px,92vw)';
    panel=host.attachShadow({mode:'closed'});
    const bar=document.createElement('div');
    bar.style.cssText='display:flex;gap:10px;align-items:center;background:#19182e;color:#faf9ff;padding:12px;border:1px solid #ae98ff;border-radius:10px;font:13px/1.45 system-ui;box-shadow:0 4px 20px #0003';
    const label=document.createElement('span');
    label.setAttribute('role','status');
    const close=document.createElement('button');
    close.style.cssText='border:none;background:#3b3658;border-radius:5px;color:white;cursor:pointer;padding:6px 9px';
    close.textContent='×';
    close.title='Hide status. Use the extension popup to stop.';
    close.onclick=()=>host.remove();
    bar.append(label,close);panel.append(bar);document.documentElement.append(host);
  }
  panel.querySelector('span').textContent='SeatSnap · '+message;
}
function checkedTitle(p){
  const h=test('tenant-seats-title');
  if(!h) return false;
  const [branch,when]=h.nextElementSibling.children;
  const d=new Date(p.date+'T12:00:00');
  const date=d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  return same(text(h.firstElementChild),p.movie)&&same(text(branch),p.branch)&&
    same(text(when)?.replace(/\b0(\d) /,'$1 '),date+' '+time(p));
}
function session(){
  // Only read the server-rendered boolean flags. Never inspect form values.
  for(const script of all('script:not([src])')){
    const m=script.textContent.match(/\\"signedIn\\":(true|false),\\"sessionUnavailable\\":(true|false)/);
    if(m) return m[2]==='true'?'unknown':m[1]==='true'?'in':'out';
  }
}
function mapReady(){
  const grid=test('seat-grid');
  if(!grid) return false;
  const rows=all('[data-row-label]',grid);
  return rows.length>0&&rows.length===Number(grid.getAttribute('aria-rowcount'))&&
    rows.every(row=>one('button[data-seat-id]',row));
}
function readMap(){
  const seats=all('button[data-seat-id]',test('seat-grid')).map(el=>{
    const aria=el.getAttribute('aria-label')||'';
    const m=aria.match(/^Row .+? seat ([^,]+), .*?৳([\d,]+(?:\.\d+)?)/);
    if(!m) fail('Unrecognized seat or price. Check the map manually.');
    const box=el.getBoundingClientRect(), data=el.dataset;
    return {el,id:data.seatId,label:m[1],price:money(m[2]),
      row:el.closest('[data-row-label]').dataset.rowLabel,col:Number(el.getAttribute('aria-colindex')),
      x:box.left+box.width/2,y:box.top+box.height/2,width:box.width,
      selected:data.seatState==='selected',available:data.seatState==='available'&&
      el.getAttribute('aria-disabled')!=='true'&&!el.disabled&&!data.couplePartner&&!aria.includes('wheelchair space')};
  });
  const gaps=seats.flatMap((s,i)=>{
    const prev=seats[i-1];
    return prev&&prev.row===s.row&&s.col===prev.col+1?[s.x-prev.x]:[];
  }).filter(x=>x>0).sort((a,b)=>a-b);
  const pitch=gaps[Math.floor(gaps.length/2)]||seats[0]?.width;
  if(!pitch||new Set(seats.map(s=>s.id)).size!==seats.length) fail('Cannot verify seating layout.');
  for(const s of seats){s.x/=pitch;s.y/=pitch}
  return seats;
}
function collision(){
  return /just taken|no longer available/i.test(text(test('tenant-seats-notice'))||'');
}
function challenge(){
  return test('waiting-room')||test('waiting-room-holding')||test('waiting-room-checking')||
    test('tenant-seats-turnstile-stalled')||text(test('tenant-seats-turnstile-verifying'))||
    all('iframe').some(f=>f.getBoundingClientRect().height>20&&/captcha|challenges.cloudflare/i.test(f.src+' '+f.title)&&!test('tenant-seat-hold-countdown'));
}
function blocked(){
  for(const id of ['waiting-room-refused','tenant-seats-booking-closed','tenant-seats-turnstile-unavailable','tenant-seats-hold-error','tenant-seats-notice']){
    const message=text(test(id));
    if(message&&!collision()) fail(message.slice(0,180));
  }
}
async function start(){
  if(active) return;
  const controller=new AbortController(),signal=controller.signal;
  active=controller;
  let r,timer;
  const check=()=>{if(signal.aborted) throw signal.reason};
  async function update(patch){
    check();
    const result=await chrome.runtime.sendMessage({type:'update',id:r.id,patch});
    if(!result?.value){controller.abort();check()}
    r=result.value;
    check();
    if(patch.status) show(patch.status);
  }
  const status=status=>update({status});
  const stop=status=>update({active:false,status});
  // Subscribe only to a specific UI transition. Never wait for inventory changes.
  function wait(predicate,error,limit=18000){
    return new Promise((resolve,reject)=>{
      let frame,paused=false;
      const observer=new MutationObserver(()=>{if(!frame)frame=requestAnimationFrame(probe)});
      let timeout=setTimeout(()=>finish(Error(error)),limit);
      function abort(){finish(signal.reason)}
      function finish(e,v){
        observer.disconnect();clearTimeout(timeout);cancelAnimationFrame(frame);
        signal.removeEventListener('abort',abort);
        if(e)reject(e);else resolve(v);
      }
      function probe(){
        frame=0;
        try{
          check();
          if(test('waiting-room-refused')) fail('Queue admission refused. Follow the site instructions.');
          if(challenge()){
            if(!paused){
              paused=true;clearTimeout(timeout);
              status('Paused for queue or verification. Follow the site instructions.').catch(abort);
            }
            return;
          }
          if(paused){paused=false;timeout=setTimeout(()=>finish(Error(error)),limit)}
          const result=predicate();
          if(result) finish(null,result);
        }catch(e){finish(e)}
      }
      observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
      signal.addEventListener('abort',abort,{once:true});
      probe();
    });
  }
  async function requestSplit(proposal){
    const token=crypto.randomUUID();
    const split={token,name:proposal.name,seats:proposal.group.map(s=>s.label),alone:proposal.alone.map(s=>s.label)};
    const decision=new Promise(resolve=>{
      function finish(value){
        chrome.runtime.onMessage.removeListener(receive);
        signal.removeEventListener('abort',abort);
        resolve(value);
      }
      function abort(){finish(false)}
      function receive(m,s,reply){
        if(m.type!=='split-decision'||m.token!==token||s.url!==chrome.runtime.getURL('popup.html'))return;
        finish(m.allow===true);
        reply(true);
      }
      chrome.runtime.onMessage.addListener(receive);
      signal.addEventListener('abort',abort,{once:true});
    });
    await update({split,status:'Separate seating needs permission. Open the SeatSnap side panel.'});
    const approved=await decision;
    check();
    if(!approved)fail('Separate seating declined. Booking stopped.');
    await update({split:null,status:'Checking the approved seats…'});
  }
  async function login(back){
    if(r.login) fail('Sign-in was not confirmed. Sign in manually and start again.');
    await update({login:true,status:'Sign in on Star Cineplex. Booking will resume on return.'});
    location.assign('/api/auth/sign-in?returnTo='+encodeURIComponent(back)+'&reason=purchase');
  }
  async function schedule(p){
    await status('Matching movie, branch and showtime…');
    const buttons=()=>all('button[aria-pressed]');
    await wait(()=>buttons().some(b=>b.children.length===3)||document.body.innerText.includes('No showtimes match'),
      'No schedule loaded. Check the site and use English.');
    const day=new Date(p.date+'T12:00:00');
    const pieces=['weekday','day','month'].map(k=>day.toLocaleDateString('en-BD',{[k]:k==='day'?'2-digit':'short'}));
    const date=buttons().find(b=>b.children.length===3&&pieces.every((v,i)=>same(text(b.children[i]),v)));
    if(!date) fail('Date is not listed. Check the date and use English.');
    async function press(b){
      if(b.getAttribute('aria-pressed')==='true') return;
      check();b.click();
      await wait(()=>b.getAttribute('aria-pressed')==='true','Filter did not apply.');
    }
    await press(date);
    const branch=buttons().find(b=>b!==date&&same(text(b.firstElementChild),p.branch));
    if(!branch) fail('Branch not found. Copy the full branch name from Showtimes.');
    if(!all('li header h2').some(h=>same(text(h),p.branch))) await press(branch);
    const hits=all('a[data-testid="tenant-showtime-chip"]').filter(a=>{
      const row=a.closest('li');
      return a.pathname.split('/')[2]===p.showId&&same(text(one('h3 a',row)),p.movie)&&same(text(one('h2',row.parentElement.closest('li'))),p.branch)&&
        (a.getAttribute('aria-label')+' ').startsWith(time(p)+' ');
    });
    if(hits.length!==1) fail(hits.length?'Multiple matches. Open the desired seat map and start again.':'No open show matches your preferences.');
    const a=hits[0];
    if(a.origin!==location.origin||!seatPath.test(a.pathname)) fail('Unrecognized booking link.');
    await update({path:a.pathname,status:'Opening the matching seat map…'});
    a.click();
  }
  async function select(p){
    await status('Reading the seating layout…');
    await wait(()=>{blocked();return mapReady()},'The full map did not load.');
    const excluded=new Set(r.excluded||[]);
    const current=()=>readMap().filter(s=>s.selected);
    if(current().length) fail('Existing seat selection detected. Review it manually.');
    for(let attempt=r.attempt+1;attempt<=3;attempt++){
      blocked();
      if(!checkedTitle(p)) fail('The show changed.');
      let {group,name,proposal}=SeatSnap.chooseTemplate(readMap(),p,excluded);
      if(proposal){
        await requestSplit(proposal);
        blocked();
        if(!mapReady()||current().length||!checkedTitle(p)||location.pathname.split('/')[2]!==p.showId)
          fail('The show or selection changed. Please review your seats.');
        const fresh=SeatSnap.chooseTemplate(readMap(),p,excluded).proposal;
        if(!fresh||fresh.name!==proposal.name||fresh.group.some((s,i)=>s.id!==proposal.group[i].id||s.price!==proposal.group[i].price))
          fail('Seat options changed. Start again to review the new arrangement.');
        ({group,name}=fresh);
      }
      if(!group.length) fail('No suitable group among your marked seats.');
      const labels=group.map(s=>s.label).join(', ');
      const ids=group.map(s=>s.id);
      await update({attempt,status:name+' · Selecting '+labels+' · attempt '+attempt+' of 3'});
      let lost=false;
      const tried=new Set();
      for(const seat of group){
        check();blocked();
        if(!checkedTitle(p)) fail('Show mismatch.');
        const now=readMap().find(s=>s.id===seat.id);
        tried.add(seat.id);
        if(!now?.available){lost=true;excluded.add(seat.id);break}
        now.el.click();
        await wait(()=>collision()||current().some(s=>s.id===seat.id),'Seat selection not confirmed.');
        if(collision()){lost=true;break}
      }
      if(!lost){
        const total=group.reduce((sum,s)=>sum+s.price,0);
        const verify=()=>{
          blocked();
          if(collision()) return 'lost';
          const selected=current();
          if(selected.length!==p.count||!selected.every(s=>group.some(g=>g.id===s.id&&g.price===s.price))) fail('Selection changed. Review the map.');
          const btn=one('button[aria-label^="Proceed to checkout with "]');
          const parts=btn?.getAttribute('aria-label').match(/^Proceed to checkout with (\d+) seats? for ৳([\d,.]+)$/);
          if(!parts||+parts[1]!==p.count||money(parts[2])!==total||!checkedTitle(p)) fail('Could not verify the show, ticket count or price.');
          return !btn.disabled&&btn;
        };
        const button=await wait(verify,'Checkout unavailable.');
        if(button!=='lost'){
          await update({pending:true,status:'Verified '+labels+' · ৳'+total/100+'. Opening checkout…'});
          if(verify()!==button||challenge()) fail('Selection changed before checkout. Review the tab.');
          button.click();
          await wait(()=>{if(location.pathname==='/checkout')return true;blocked();return collision()||test('tenant-seats-signin-prompt')},
            'Checkout was not confirmed. Inspect the booking tab before trying again.',30000);
          if(location.pathname==='/checkout') return handoff();
          if(!collision()) fail('Session changed. Review your selection manually.');
        }
      }
      // Only an explicit rejection or a visibly lost seat permits another group.
      const remaining=current();
      if(remaining.some(s=>!ids.includes(s.id))) fail('Unexpected selection. Review the map.');
      const missing=[...tried].filter(id=>!remaining.some(s=>s.id===id));
      if(!missing.length) fail('Conflict could not be isolated. Check your seats.');
      for(const id of missing) excluded.add(id);
      for(const s of remaining){
        check();
        const held=current().find(x=>x.id===s.id);
        if(held) held.el.click();
        await wait(()=>!current().some(x=>x.id===s.id),'Could not clear the partial group.');
      }
      await update({pending:false,excluded:[...excluded],status:'Seat conflict. Checking the next group.'});
    }
    fail('Three groups failed. No more retries.');
  }
  async function handoff(){
    await update({active:false,handoff:true,status:'Seats handed to checkout. Review the order and proceed to payment manually.'});
  }
  try{
    r=(await chrome.runtime.sendMessage({type:'ready'}))?.value;
    if(!r) return;
    check();
    show(r.status);
    timer=setTimeout(()=>{stop('Attempt expired. Review the booking tab.').finally(()=>controller.abort())},Math.max(1,r.until-Date.now()));
    const p=r.p,path=location.pathname;
    if(path==='/checkout'&&r.pending) return await handoff();
    if(path==='/login'||path==='/api/auth/sign-in'){
      await status('Waiting for manual sign-in. Return to your show after login.');
      await wait(()=>location.pathname!==path,'Login timed out.',600000);
      location.reload(); return;
    }
    if(r.pending||r.attempt) fail('Attempt interrupted. Check existing holds before restarting.');
    if(path==='/checkout') fail('Checkout is already open. Review it manually.');
    if(seatPath.test(path)){
      if(path.split('/')[2]!==p.showId||(r.path&&path!==r.path)) fail('Unexpected show. Check the tab.');
      await wait(()=>{blocked();return test('tenant-seats-title')},'Show details unavailable.');
      if(!checkedTitle(p)) fail('Open seat map does not match the movie, branch, date and time. Check English labels.');
      const auth=session();
      if(auth==='out') return await login(path);
      if(auth!=='in') fail('Cannot verify the current login session. Reopen the show from Showtimes.');
      await select(p);
    }else{
      if(r.path) fail('Left the selected show. Stopped to prevent duplicates.');
      if(!r.checked){
        const response=await fetch('/tickets',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
        if(!response.ok) fail('Session check failed. Follow any site restrictions.');
        const html=await response.text();
        if(html.includes('href="/api/auth/sign-in?')||new URL(response.url).pathname==='/login')
          return await login('/showtimes');
        await update({checked:true});
      }
      if(path!=='/showtimes') location.assign('/showtimes');
      else await schedule(p);
    }
  }catch(e){
    if(!signal.aborted&&r) await stop(e.message||'Booking interrupted.');
  }finally{
    clearTimeout(timer);
    if(active===controller) active=null;
  }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(m.type==='split-decision')return;
  if(m.type==='stop'){active?.abort();show('Stopped. Review existing holds manually.')}
  if(m.type==='start') start();
  reply(true);
});
window.addEventListener('pagehide',()=>active?.abort());
start();
})();
