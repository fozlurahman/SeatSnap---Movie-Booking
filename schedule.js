'use strict';
// Public show listings and the hall directory. No credentials or seat-map requests.
const Schedule=(()=>{
  const tenant='0ab00001-0000-0000-0000-000000000001';
  const label=x=>x?.en||x?.bn;
  const unique=items=>[...new Set(items)].sort((a,b)=>a.localeCompare(b));
  async function load(){
    async function list(path){
      const r=await fetch('https://api.kichole.com/'+path,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!r.ok) throw Error('Schedule request failed ('+r.status+').');
      const data=await r.json();
      if(!Array.isArray(data)) throw Error('Unknown schedule format.');
      return data;
    }
    const [venues,movies,shows,halls]=await Promise.all([
      list('catalog/api/venues'),list('catalog/api/movies'),list('inventory/api/shows'),
      list('catalog/api/halls').catch(()=>[])
    ]);
    const names=new Map(halls.filter(h=>!h.ownerOrgId||h.ownerOrgId===tenant)
      .map(h=>[h.venueId+'/'+h.id,label(h.name)]));
    const branches=new Map(venues.filter(v=>!(v.ownerOrgId||v.orgId)||(v.ownerOrgId||v.orgId)===tenant).map(v=>[v.id,label(v.name)]));
    const titles=new Map(movies.map(m=>[m.id,label(m.title)]));
    const rows=[];
    for(const s of shows){
      const branch=branches.get(s.venueId),movie=titles.get(s.movieId);
      if(!branch||!movie||!s.id||s.ownerOrgId&&s.ownerOrgId!==tenant) continue;
      if(s.status&&!/^(selling|published|scheduled)$/i.test(s.status)) continue;
      const time=s.time.slice(0,5),date=s.date;
      const closes=Date.parse(date+'T'+time+':00+06:00')-60000*Math.max(0,s.effectiveOnlineSalesCutoffMinutes||0);
      if(!(closes>Date.now())) continue;
      const reason=/^counter/i.test(s.effectiveSalesChannel||'')?'Counter only':s.availableSeats===0?'Sold out':'';
      const {venueId,hallId,seatMapId}=s;
      const hallName=names.get(venueId+'/'+hallId)||'Hall unavailable';
      rows.push({branch,movie,date,time,id:s.id,format:s.format||'',reason,closes,venueId,hallId,seatMapId,hallName});
    }
    if(!branches.size||shows.length&&!rows.length&&shows.some(s=>!titles.has(s.movieId)&&s.movieId))
      throw Error('Could not match the schedule.');
    return {updated:Date.now(),branches:unique([...branches.values()].filter(Boolean)),rows,halls:Object.fromEntries(names)};
  }
  const names=['branch','movie','date','showId'];
  const field=name=>document.querySelector('select[name="'+name+'"]');
  let data,loading=false,locked=false,active=false,focusKey=null;
  function selected(){
    return Object.fromEntries(names.map(n=>[n,field(n).value]));
  }
  function render(saved={}){
    const rows=data.rows.filter(s=>s.closes>Date.now()&&(!focusKey||Templates.key(s)===focusKey));
    function fill(name,values,placeholder,format=v=>v){
      const el=field(name);
      el.replaceChildren(new Option(placeholder,''));
      for(const v of values) el.add(new Option(format(v),v));
      el.disabled=!values.length;
      if(values.includes(saved[name])) el.value=saved[name];
      return el.value;
    }
    const branch=fill('branch',focusKey?unique(rows.map(s=>s.branch)):data.branches,'Choose a branch');
    const local=rows.filter(s=>!branch||s.branch===branch);
    const movies=unique(local.map(s=>s.movie));
    const movie=fill('movie',movies,movies.length?'Choose a movie':'No upcoming movies');
    const matches=local.filter(s=>branch&&s.movie===movie);
    const date=fill('date',unique(matches.map(s=>s.date)),'Choose date',v=>
      new Date(v+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}));
    const slots=matches.filter(s=>s.date===date).sort((a,b)=>a.time.localeCompare(b.time)||a.hallName.localeCompare(b.hallName,'en',{numeric:true}));
    const el=field('showId');
    el.replaceChildren(new Option('Choose time',''));
    el.disabled=!slots.length;
    for(const s of slots){
      const h=Number(s.time.slice(0,2));
      const display=(h%12||12)+s.time.slice(2)+(h>=12?' PM':' AM');
      const opt=new Option([display,s.hallName,s.format,s.reason].filter(Boolean).join(' · '),s.id);
      opt.disabled=!!s.reason;
      el.add(opt);
      if(!opt.disabled&&(saved.showId===s.id||(!saved.showId&&saved.time===s.time&&slots.filter(x=>x.time===s.time).length===1))) el.value=s.id;
    }
    const info=slots.length&&!slots.some(s=>!s.reason)?'No online times available':data.branches.length+' branches · '+unique(rows.map(s=>s.movie)).length+' movies · '+new Date(data.updated).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
    $('schedule').textContent=info;
    document.dispatchEvent(new Event('schedule-ready'));
  }
  function buttons(){
    $('refresh').disabled=loading||active;
    $('start').disabled=locked||loading||!data;
  }
  async function refresh(saved,manual){
    if(loading||active&&manual)return;
    loading=true;buttons();
    $('schedule').textContent='Loading schedule…';
    try{
      const stored=(await chrome.storage.session.get('catalog')).catalog;
      const cache=stored?.rows?.every(s=>s.hallId&&s.seatMapId&&s.hallName)?stored:null;
      if(cache&&!manual){data=cache;render(saved)}
      if(active||!manual&&cache&&Date.now()-cache.updated<300000)return;
      data=await load();
      render(saved);
      await chrome.storage.session.set({catalog:data});
    }catch(e){
      $('schedule').textContent=data?'Using saved schedule. Refresh failed.':'Schedule unavailable. Check site access and refresh.';
    }finally{loading=false;buttons()}
  }
  function init(fields){
    focusKey=fields.focusKey||null;
    names.slice(0,3).forEach(name=>field(name).onchange=()=>{
      const keep=selected();
      keep.showId='';
      if(name!=='date')keep.date='';
      render(keep);
    });
    $('refresh').onclick=()=>refresh(data?selected():fields,true);
    return refresh(fields,false);
  }
  function resolve(f){
    const s=data?.rows.find(x=>x.id===f.showId&&x.branch===f.branch&&x.movie===f.movie&&x.date===f.date);
    if(!s||s.reason||s.closes<=Date.now())throw Error('Choose an open showtime or refresh the schedule.');
    return s.time;
  }
  function state(r){
    active=!!r?.active;locked=active||!!r?.pending;buttons();

  }
  function focus(key){
    const keep=selected();
    focusKey=key;
    if(!data)return;
    if(key){
      const shows=data.rows.filter(s=>Templates.key(s)===key&&s.closes>Date.now());
      keep.branch=shows[0]?.branch||'';
      const matches=shows.filter(s=>!s.reason&&s.movie===keep.movie&&s.date===keep.date);
      if(matches.length===1)keep.showId=matches[0].id;
    }
    render(keep);
  }
  return {init,resolve,state,focus,focused:()=>focusKey,
    describe:key=>data?.rows.find(s=>Templates.key(s)===key),
    current:()=>data?.rows.find(s=>s.id===field('showId').value),
    hallName:(venue,hall)=>data?.halls?.[venue+'/'+hall]};
})();

