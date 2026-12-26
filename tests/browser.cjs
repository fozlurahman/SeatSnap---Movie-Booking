
const {chromium}=require('playwright-core'),dir=require('path').resolve(__dirname,'..');
(async()=>{
const profile=require('fs').mkdtempSync(require('path').join(require('os').tmpdir(),'seatsnap-test-'));
const launch=()=>chromium.launchPersistentContext(profile,{headless:true,channel:'chromium',args:['--disable-extensions-except='+dir,'--load-extension='+dir]});
let c=await launch();
try{
const w=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:8000});
const ext=w.url().replace('worker.js','popup.html');
const t=c.pages()[0],u=await c.newPage();u.on('pageerror',console.error);
const url='https://starcineplex.com',path='/shows/17204cef-62c6-43a3-9a88-f400d77c39d0/seats';
const run=()=>w.evaluate(async()=> (await chrome.storage.session.get('run')).run);
const fields={movie:'Avengers: Doomsday',branch:'Centrepoint, Uttara',date:'2026-12-20',showId:path.split('/')[2]};
async function go(){
for(const [name,v] of Object.entries(fields)){
const input=u.locator('[name='+name+']');
await input.selectOption(v,{timeout:3000});
}
if(!await u.locator('option[value="sold"]').isDisabled())throw Error('Sold out not disabled');
await t.bringToFront();await u.evaluate(()=>document.querySelector('#start').click());
}
const later=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
fields.date=new Date(Date.now()+86400000).toISOString().slice(0,10);
await w.evaluate(async ({f,later})=>chrome.storage.session.set({catalog:{updated:Date.now(),branches:[f.branch,'Other'],rows:[
{venueId:'branch1',hallId:'hall1',hallName:'Hall 1',seatMapId:'layout1',branch:f.branch,movie:f.movie,date:f.date,id:f.showId,time:'10:40',closes:Date.now()+3600000,format:'3D'},
{venueId:'branch1',hallId:'hall2',hallName:'Hall 2 (Royal)',seatMapId:'layout2',branch:f.branch,movie:f.movie,date:f.date,id:'other',time:'11:40',closes:Date.now()+3600000},
{venueId:'branch1',hallId:'hall1',hallName:'Hall 1',seatMapId:'layout1',branch:f.branch,movie:f.movie,date:later,id:'again',time:'11:50',closes:Date.now()+3600000},
{venueId:'branch1',hallId:'hall3',hallName:'Hall 3',seatMapId:'layout3',branch:f.branch,movie:f.movie,date:f.date,id:'different',time:'11:50',closes:Date.now()+3600000},
{venueId:'branch1',hallId:'hall1',hallName:'Hall 1',seatMapId:'layout1',branch:f.branch,movie:f.movie,date:f.date,id:'sold',time:'12:40',closes:Date.now()+3600000,reason:'Sold out'}
]}}),{f:fields,later});
await u.goto(ext); if(await u.locator('[name=category],[name=price]').count()) throw Error('Unexpected filters');
const assert=require('node:assert/strict');
assert.equal((await w.evaluate(()=>chrome.sidePanel.getPanelBehavior())).openPanelOnActionClick,true);
assert.equal(await w.evaluate(()=>chrome.runtime.getManifest().side_panel.default_path),'popup.html');
const controls=await u.locator('#fields input,#fields select[name]').evaluateAll(els=>els.map(e=>e.name).sort().join(','));
if(controls!=='branch,count,date,movie,showId')throw Error('Unexpected fields '+controls);
const d=new Date(fields.date+'T12:00:00');
const fixture='<button aria-pressed="true">'+['weekday','day','month'].map(k=>'<span>'+d.toLocaleDateString('en-BD',{[k]:k==='day'?'2-digit':'short'})+'</span>').join('')+'</button><button aria-pressed="true"><span>Centrepoint, Uttara</span></button><ul><li><header><h2>Centrepoint, Uttara</h2></header><ul><li><h3><a>Avengers: Doomsday</a></h3><a href="'+path+'" data-testid="tenant-showtime-chip" aria-label="10:40 AM 3D">10:40 AM</a></li></ul></li></ul>';
const seat=String.raw`<script type="application/json">\"signedIn\":true,\"sessionUnavailable\":false</script>
<h1 data-testid="tenant-seats-title"><span>Avengers: Doomsday</span></h1><p><span>Centrepoint, Uttara</span><span>${d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})} 10:40 AM</span></p>
<div data-testid="seat-grid" aria-rowcount="1"><div data-row-label="G">${[18,17,16,15].map((n,i)=>'<button style="width:45px" data-seat-id="G'+n+'" data-category="premium" aria-colindex="'+(i+1)+'" data-seat-state="available" aria-label="Row G seat G'+n+', available, Premium, ৳550">G'+n+'</button>').join('')}</div></div>
<button id="proceed" aria-label="Proceed to checkout with 2 seats for ৳1,100">Continue</button>
<script>
let first=true;
for(const el of document.querySelectorAll('[data-seat-id]'))el.onclick=()=>{
document.querySelector('p[role]')?.remove();
if(el.textContent==='G17'&&first){first=false;el.dataset.seatState='sold';document.body.insertAdjacentHTML('beforeend','<p role="alert" data-testid="tenant-seats-notice">One or more of those seats were just taken. Please pick again.</p>');return}
el.dataset.seatState=el.dataset.seatState==='available'?'selected':'available'};
proceed.onclick=()=>{if([...document.querySelectorAll('[data-seat-state=selected]')].map(e=>e.textContent).join(',')==='G16,G15')location.href='/checkout';};
</script>`;
let logged=false,wrong=false,small=true;
await c.route('**/*',route=>{
if(route.request().url().startsWith('chrome-extension://'))return route.continue();
const page=new URL(route.request().url()).pathname;
if(page.endsWith('/availability')){
  const id=page.split('/').at(-2);
  const seats=small?[18,17,16,15].map((n,i)=>({seatId:'G'+n,label:'G'+n,row:'G',column:i+1,status:'Available'})):
    mixed.map(s=>({seatId:(id==='other'?'new-':'')+s.id,label:s.label,row:s.row,column:s.col,status:s.available?'Available':'Booked'}));
  return route.fulfill({json:{showId:id,seats,aisleLayout:id==='different'?{aisleAfterColumns:[10]}:{}}});
}
const body=page==='/tickets'&&!logged?'<a href="/api/auth/sign-in?returnTo=%2Ftickets">Sign in</a>':page==='/api/auth/sign-in'?'<a href="/showtimes">Simulate login</a>':page==='/showtimes'?fixture:page===path||page==='/shows/again/seats'?(wrong?seat.replace('1,100','1,200'):seat):'Review';
return route.fulfill({contentType:'text/html; charset=utf-8',body})});
const mixed=require('./layout.cjs')({G:[6,7,8,9,10,11,12,13,14,15,16,17,18,19,20],H:[17,18],F:[8,9]});
await u.evaluate(async()=>{
 const layoutKey=Templates.key({venueId:'branch1',hallId:'hall1',hallName:'Hall 1',seatMapId:'layout1'});
 const old={layoutKey,signature:JSON.stringify([15,16,17,18].map(n=>JSON.stringify(['G'+n,'G','g'+n])).sort()),
 id:'old',name:'Legacy',marks:[['G18',1],['G17',2],['G16',3],['G15',1]]};
 await chrome.storage.local.set({[layoutKey]:{items:[old],active:'old'}});
});
await t.goto(url+'/showtimes');await go();
await t.getByText('Simulate login').waitFor({timeout:4000});
logged=true;await t.getByText('Simulate login').click();
await t.waitForURL('**/checkout',{timeout:6000}).catch(()=>{});
await u.getByText(/Seats handed/).waitFor({timeout:1200}).catch(()=>{});
console.log(t.url(),await run());
if((await run()).attempt!==2||!t.url().endsWith('/checkout')||(await run()).active)throw Error('flow failed');
assert.equal((await run()).pending,true);
assert.equal(await u.locator('#start').isDisabled(),true);
await u.locator('#payment').click();
await u.getByText('Seats selected successfully. Please complete your payment.').waitFor({timeout:2000});
await u.locator('#clear').click();
await t.goto(url+'/showtimes');logged=false;
await go();await t.getByText('Simulate login').waitFor({timeout:3000});
await u.locator('#stop').click();
await u.getByText(/Stopped/).waitFor({timeout:2000});
assert.equal((await run()).active,false);
logged=true;wrong=true;await t.goto(url+path);await go();
await u.getByText(/Could not verify/).waitFor({timeout:4000});
assert.equal((await run()).active,false);
assert.equal(t.url(),url+path);
// Replace the simulated price mismatch with the nine-ticket primary split layout.
async function installMap(map,expected){
await t.evaluate(({map,expected})=>{
  const grid=document.querySelector('[data-testid="seat-grid"]');
  grid.replaceChildren();
  const rows=[...new Set(map.map(s=>s.row))];
  grid.setAttribute('aria-rowcount',rows.length);
  for(const row of rows){
    const line=document.createElement('div');
    line.dataset.rowLabel=row;
    line.style.cssText='position:relative;height:40px';
    for(const s of map.filter(s=>s.row===row)){
      const el=document.createElement('button');
      el.style.cssText='position:absolute;width:36px;left:'+40*s.x+'px';
      el.textContent=s.label;
      el.dataset.seatId=s.id;
      el.dataset.seatState=s.available?'available':'sold';
      el.setAttribute('aria-colindex',s.col);
      el.setAttribute('aria-label','Row '+row+' seat '+s.label+', '+el.dataset.seatState+', Premium, ৳400');
      el.disabled=!s.available;
      el.onclick=()=>{el.dataset.seatState='selected'};
      line.append(el);
    }
    grid.append(line);
  }
  const button=document.querySelector('#proceed');
  button.setAttribute('aria-label','Proceed to checkout with 9 seats for ৳3,600');
  button.onclick=()=>{
    const labels=[...grid.querySelectorAll('[data-seat-state="selected"]')].map(el=>el.textContent);
    if(labels.join(',')===expected)location.href='/checkout';
  };
},{map,expected});
}
small=false;
await u.reload();
await u.waitForFunction(()=>document.querySelector('[name=showId]').value!=='' ,null,{timeout:3000});
await u.locator('[name=count]').fill('9');
const opened=c.waitForEvent('page',{timeout:4000});
await u.locator('#save').click({timeout:3000});
const editor=await opened;
editor.setDefaultTimeout(4000);
const cell=id=>editor.getByText(id,{exact:true});
assert.equal(await editor.locator('#tools button').count(),2);await cell('G14').dragTo(cell('H20'));
await editor.getByText('14 marked · 9 tickets').waitFor();
await editor.locator('#undo').click();
await editor.getByText('0 marked · 9 tickets').waitFor();
await editor.locator('#name').fill('Friends');
await cell('G19').dragTo(cell('G11'));
await editor.bringToFront();await u.evaluate(()=>document.querySelector('#save').click());
await u.getByText(/9 marked/).waitFor({timeout:3000});
await cell('G10').click();
editor.once('dialog',dialog=>dialog.accept('Alternate'));
await editor.locator('#copy').click();
await u.getByText(/10 marked/).waitFor({timeout:3000});
await editor.locator('#templates').selectOption('');
await editor.locator('#name').fill('Pair');
await cell('G18').dragTo(cell('G17'));
await editor.locator('#save').click();
await u.getByText(/2 marked/).waitFor({timeout:3000});
await Promise.all([editor.waitForEvent('close'),editor.locator('#close').click()]);
assert.equal(await u.locator('#start').isEnabled(),true);
assert.equal(await u.locator('[name=count]').inputValue(),'9');
const picker=u.locator('#template');
assert.match(await u.locator('[name=showId] option:checked').textContent(),/10:40 AM · Hall 1 · 3D/);
assert.match(await u.locator('[name=showId] option[value=other]').textContent(),/Hall 2 \(Royal\)/);
await picker.selectOption({label:'Friends · 9 seats'});
await u.getByLabel('Alternate · 10 seats').check({timeout:3000});
await u.waitForFunction(async()=>Object.keys(await chrome.storage.local.get(null)).some(k=>k.startsWith('backups:')),null,{timeout:3000});
await u.getByText(/9 marked/).waitFor({timeout:3000});
await u.reload();
await u.getByText(/9 marked/).waitFor({timeout:3000});
await u.locator('#backupList input:checked').waitFor({timeout:3000});
await u.locator('#allHalls').click();
await u.locator('[name=showId]').selectOption('other');
await u.getByText(/Select a matching template/).waitFor({timeout:3000});
assert.equal(await picker.inputValue(),'');
await picker.selectOption(await picker.locator('optgroup[label^="Matching layouts"] option').first().getAttribute('value'));
await u.getByText(/Copied for this hall/).waitFor({timeout:3000});
const cloned=await u.evaluate(()=>Templates.active(Templates.key(Schedule.current())));
assert.ok(cloned.marks.every(m=>m.startsWith('new-')));
await u.locator('#deleteTemplate').click();
assert.match(await u.locator('#deleteTarget').textContent(),/Hall 2/);
await u.locator('#cancelDelete').click();
assert.equal(await picker.inputValue(),cloned.id);
await u.locator('#deleteTemplate').click();
await u.locator('#confirmDelete').click();
await u.getByText(/Deleted “/).waitFor({timeout:3000});
assert.equal(await u.evaluate(async()=> (await Templates.read(Templates.key(Schedule.current()))).items.length),0);
await u.locator('[name=showId]').selectOption('different');
await u.getByText(/No compatible template/).waitFor({timeout:3000});
assert.equal(await picker.isDisabled(),false);
assert.equal(await picker.locator('optgroup[label^="Matching layouts"]').count(),0);
for(const [id,name] of [['different','Third'],['other','Royal']]){
  await u.locator('[name=showId]').selectOption(id);
  const opened=c.waitForEvent('page',{timeout:4000});
  await u.locator('#create').click();
  const page=await opened;
  page.setDefaultTimeout(4000);
  await page.locator('#name').fill(name);
  await page.getByText('G16',{exact:true}).click();
  await page.locator('#save').click();
  await page.getByText(/Saved “/).waitFor();
  await page.close();
}
await u.reload();
for(const [id,name] of [[fields.showId,'Friends'],['different','Third'],['other','Royal'],[fields.showId,'Friends']]){
  await picker.selectOption({label:name+' · '+(name==='Friends'?9:1)+' seats'},{timeout:4000});
  await u.waitForFunction(([id,name])=>Schedule.current()?.id===id&&document.querySelector('#template option:checked')?.textContent.startsWith(name),[id,name],{timeout:4000});
}
console.log('PASS: three independent halls from Seat template');
await u.locator('[name=date]').selectOption(later);
await u.locator('[name=showId]').selectOption('again');
await u.getByText(/9 marked/).waitFor({timeout:3000});
await u.getByLabel('Pair · 2 seats').check({timeout:3000});
await u.waitForFunction(async()=>Object.entries(await chrome.storage.local.get(null)).some(([k,v])=>k.startsWith('backups:')&&v.length===2));
await picker.selectOption({label:'Pair · 2 seats'});
await u.getByText(/2 marked/).waitFor({timeout:3000});
await u.locator('#deleteTemplate').click();
await u.locator('#confirmDelete').click();
await u.getByText(/Deleted “Pair”/).waitFor({timeout:3000});
await u.reload();
await picker.locator('option').filter({hasText:'Friends · 9 seats'}).first().waitFor({state:'attached',timeout:3000});
assert.equal(await picker.inputValue(),'');
assert.equal(await picker.locator('option').filter({hasText:'Pair'}).count(),0);
await picker.selectOption({label:'Friends · 9 seats'});
await u.locator('#backupList input:checked').waitFor({timeout:3000});
assert.equal(await u.locator('#backupList input:checked').count(),1);
console.log('PASS: cancel, delete copy, delete backup, persistence and preserved original');
await t.goto(url+'/shows/again/seats');
await t.evaluate(date=>{
  document.querySelector('h1 + p span:last-child').textContent=
    new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})+' 11:50 AM';
},later);
await installMap(mixed,'G17,G16,H17');
await t.locator('#proceed').evaluate(b=>b.setAttribute('aria-label','Proceed to checkout with 3 seats for ৳1,200'));
async function propose(){
  await t.bringToFront();
  await u.evaluate(async()=>{
    const fields=Object.fromEntries(new FormData(document.querySelector('form')));
    const layoutKey=Templates.key(Schedule.current());
    const template={...await Templates.active(layoutKey),marks:['G16','G17','H17']};
    await chrome.runtime.sendMessage({type:'start',p:{...fields,count:3,time:Schedule.resolve(fields),layoutKey,template}});
  });
  await u.locator('#splitDialog').waitFor({timeout:4000});
  assert.match(await u.locator('#splitAlone').textContent(),/H17/);
  assert.equal(await t.locator('[data-seat-state=selected]').count(),0);
}
await propose();
await u.locator('#declineSplit').click();
await u.getByText(/Separate seating declined/).waitFor({timeout:3000});
await propose();
await t.locator('[data-seat-id=H17]').evaluate(el=>el.dataset.seatState='sold');
await u.locator('#allowSplit').click();
await u.getByText(/Seat options changed/).waitFor({timeout:3000});
await t.locator('[data-seat-id=H17]').evaluate(el=>el.dataset.seatState='available');
await propose();
await u.locator('#allowSplit').click();
await t.waitForURL('**/checkout',{timeout:5000});
await u.locator('#clear').click({timeout:3000});
await u.locator('#start:enabled').waitFor({timeout:3000});
console.log('PASS: separate seating requires approval, decline and changed seats prevent selection');
await t.goto(url+'/shows/again/seats');
await t.evaluate(date=>{
  document.querySelector('h1 + p span:last-child').textContent=
    new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})+' 11:50 AM';
},later);
await installMap(mixed,'G19,G18,G17,G16,G15,G14,G13,G12,G11');
await t.bringToFront();await u.evaluate(()=>document.querySelector('#start').click());
await t.waitForURL('**/checkout',{timeout:5000});
assert.equal((await run()).p.date,later);
assert.equal((await run()).p.time,'11:50');
assert.deepEqual((await run()).p.backups.map(b=>b.name),['Alternate']);
assert.equal((await run()).p.template.name,'Friends');
assert.equal((await run()).p.template.marks.length,9);
assert.equal(c.pages().filter(p=>p.url().includes('editor.html')).length,0);
console.log('PASS: drag, undo, custom booking, isolation by hall and reuse between shows');
console.log('PASS: simulated login, retry, checkout lock, manual payment handoff, Stop and price mismatch');
const catalog=await w.evaluate(async()=> (await chrome.storage.session.get('catalog')).catalog);
await c.close();
c=await launch();
const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:8000});
await worker.evaluate(catalog=>chrome.storage.session.set({catalog}),catalog);
await c.route('https://**/*',r=>r.abort());
const panel=await c.newPage();
await panel.goto(ext);
await panel.getByText(/9 marked/).waitFor({timeout:4000});
for(const name of ['Friends','Third','Royal','Alternate']){
  assert.equal(await panel.locator('#template option').filter({hasText:name}).count(),1);
}
assert.equal(await panel.locator('[name=showId]').inputValue(),'again');
console.log('PASS: templates for all three halls and selected show survive browser restart');
}finally{await c.close()}})();
