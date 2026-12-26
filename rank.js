'use strict';
const SeatSnap = (() => {
  const key = x => x.toLowerCase().replace(/[\s_-]+/g,'').replace(/(\D)0+(?=\d)/g,'$1');
  const rowOf = s => String(s.row).trim().toUpperCase();

  // One block is a physically uninterrupted run in a single row.
  function blocks(line, count, target) {
    const result=[];
    line.sort((a,b)=>a.seat.x-b.seat.x);
    for(let i=0;i<line.length;i++){
      const seats=[];
      let centerCost=0;
      for(let j=i;j<line.length && seats.length<count;j++){
        const {seat,number}=line[j];
        if(j>i){
          const prev=line[j-1];
          const dx=seat.x-prev.seat.x;
          if(Math.abs(number-prev.number)!==1 || seat.col!==prev.seat.col+1 ||
             dx<=0 || dx>1.32)break;
        }
        seats.push(seat);
        centerCost+=Math.abs(number-target);
        result.push({seats:[...seats],centerCost,x:(seats[0].x+seat.x)/2,y:seat.y});
      }
    }
    return result;
  }

  function better(a,b){
    if(!b)return true;
    for(let i=0;i<a.cost.length;i++){
      if(a.cost[i]!==b.cost[i])return a.cost[i]<b.cost[i];
    }
    return false;
  }

  function extend(previous,block){
    const last=previous?.last;
    const depth=(previous?.depth||0)+1;
    const alignment=(previous?.alignment||0)+(last?Math.hypot(block.x-last.x,block.y-last.y):0);
    const center=(previous?.center||0)+block.centerCost;
    const alone=(previous?.alone||0)+Number(block.seats.length===1);
    return {previous,last:block,depth,alignment,center,alone,cost:[alone,depth,alignment,center],
      size:(previous?.size||0)+block.seats.length};
  }

  function candidateGroup(map,p,excluded){
    const {count,template}=p;
    if(!Number.isInteger(count)||count<1||count>10)return [];
    if(!p.layoutKey||template?.layoutKey!==p.layoutKey||template.signature!==signature(map))
      throw Error('This layout differs from the saved map. Reopen the custom seat editor.');
    const marks=new Set(template.marks);
    if(marks.size<count)return [];
    const rows=[...new Set([...map].sort((a,b)=>a.y-b.y).map(rowOf))];
    const lines=new Map(rows.map(r=>[r,[]]));
    const numbers=[];
    for(const seat of map){
      if(!marks.has(seat.id))continue;
      const row=rowOf(seat);
      const match=String(seat.label).trim().toUpperCase().match(/^([A-Z]+)[- ]?0*(\d+)$/);
      if(!match||match[1]!==row)continue;
      const number=Number(match[2]);
      numbers.push(number);
      if(seat.available!==true||seat.selected||seat.sold||seat.reserved||seat.disabled||
         excluded.has(seat.id)||!(seat.price>0)||!Number.isFinite(seat.x)||!Number.isFinite(seat.y))continue;
      lines.get(row).push({seat,number});
    }
    if(numbers.length<count)return [];
    const center=numbers.reduce((a,b)=>a+b,0)/numbers.length;
    const groups=new Map();
    let single;
    for(const row of rows){
      const runs=blocks(lines.get(row),count,center);
      groups.set(row,runs);
      for(const block of runs){
        if(block.seats.length===count&&(!single||block.centerCost<single.centerCost))single=block;
      }
    }
    if(single)return single.seats;
    // Dynamic programming over neighboring rows. Each state ends at a
    // particular block with a particular party size. The next transition
    // depends only on that block's position and the remaining ticket count.
    let winner,previous=[];
    for(const row of rows){
      const next=[];
      for(const block of groups.get(row)){
        const best=new Map();
        const solo=extend(null,block);
        best.set(solo.size,solo);
        for(const state of previous){
          if(state.size+block.seats.length>count)continue;
          const candidate=extend(state,block);
          if(better(candidate,best.get(candidate.size)))best.set(candidate.size,candidate);
        }
        for(const state of best.values()){
          if(state.size<count)next.push(state);
          else if(better(state,winner))winner=state;
        }
      }
      previous=next;

    }
    const selected=[];
    for(let state=winner;state;state=state.previous)selected.push(...state.last.seats);
    return selected.sort((a,b)=>rows.indexOf(rowOf(a))-rows.indexOf(rowOf(b))||a.x-b.x);
  }

  function signature(map){
    return JSON.stringify(map.map(s=>JSON.stringify([s.id,rowOf(s),key(s.label)])).sort());
  }
  // Each row contributes exactly one uninterrupted block.
  function isolated(group){
    if(group.length<2)return [];
    return group.filter(s=>!group.some(t=>t!==s&&rowOf(s)===rowOf(t)));
  }
  function rank(map,p,excluded=new Set()){
    const group=candidateGroup(map,p,excluded);
    return isolated(group).length?[]:group;
  }
  function chooseTemplate(map,p,excluded=new Set()){
    let proposal;
    for(const item of [p.template,...(p.backups||[])]){
      const group=candidateGroup(map,{...p,template:{...p.template,marks:item.marks}},excluded);
      if(!group.length)continue;
      const alone=isolated(group);
      if(!alone.length)return {group,name:item.name};
      if(!proposal||alone.length<proposal.alone.length)proposal={group,name:item.name,alone};
    }
    return {group:[],name:'',proposal};
  }
  return {rank,key,signature,chooseTemplate};
})();
if(typeof module!=='undefined') module.exports=SeatSnap;
