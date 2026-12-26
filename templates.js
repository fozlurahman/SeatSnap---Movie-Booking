'use strict';
const Templates={
  key(show){
    const ids=[show?.venueId,show?.hallId,show?.seatMapId];
    if(!ids.every(v=>typeof v==='string'&&v.length))return null;
    return 'seats:'+JSON.stringify(ids);
  },
  normalize(entry){
    if(!entry)return {items:[],active:null};
    // v1.4 stored [seat ID, priority] pairs. Keep every marked seat equally.
    for(const item of entry.items){
      item.marks=[...new Set(item.marks.map(m=>Array.isArray(m)?m[0]:m))];
    }
    return entry;
  },
  async read(key){
    return this.normalize((await chrome.storage.local.get(key))[key]);
  },
  async remove(key,item){
    const all=await chrome.storage.local.get(null);
    const book=this.normalize(all[key]);
    const saved=book.items.find(t=>t.id===item.id);
    if(!saved||saved.layoutKey!==key||JSON.stringify(saved)!==JSON.stringify(item))
      throw Error('The template changed. Review it before deleting.');
    book.items=book.items.filter(t=>t.id!==item.id);
    if(book.active===item.id)book.active=null;
    const updates={[key]:book},prefix='backups:'+key+':';
    for(const [k,list] of Object.entries(all)){
      if(k.startsWith(prefix)&&Array.isArray(list)&&list.includes(item.id))
        updates[k]=list.filter(id=>id!==item.id);
    }
    await chrome.storage.local.set(updates);
    await chrome.storage.local.remove(prefix+item.id);
  },
  async loadMap(show){
    const response=await fetch('https://api.kichole.com/inventory/api/shows/'+encodeURIComponent(show.id)+'/availability',
      {credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Seat map unavailable ('+response.status+'). Follow any site restrictions.');
    const data=await response.json();
    if(data.showId!==show.id||!Array.isArray(data.seats)||!data.seats.length)throw Error('Could not verify the seating layout.');
    return data;
  },
  describe(data){
    // Availability changes between shows. Only structural details belong here.
    const seats=data.seats.map(s=>({...s,id:s.seatId,label:s.label||s.row+s.column}));
    const labels=new Map(),ids=new Map(),rows=new Set(),cells=[];
    for(const s of seats){
      const label=SeatSnap.key(s.label);
      if(!s.id||!s.row||!Number.isInteger(s.column)||ids.has(s.id)||labels.has(label))
        throw Error('Cannot match ambiguous seating layouts.');
      labels.set(label,s.id);ids.set(s.id,label);rows.add(s.row);
      cells.push([s.row,s.column,label,s.width||1,!!s.wheelchair]);
    }
    cells.sort((a,b)=>a[0].localeCompare(b[0])||a[1]-b[1]);
    const shape=JSON.stringify([[...rows],cells,data.orientation||{},data.aisleLayout||{},
      data.coupleSeats||[],(data.sectionBands||[]).map(b=>b.rows)]);
    return {shape,signature:SeatSnap.signature(seats),labels,ids};
  },
  stamp(item,layout,show){
    const labels=item.marks.map(id=>layout.ids.get(id));
    if(labels.some(label=>!label)||item.signature!==layout.signature)return item;
    return {...item,shape:layout.shape,labels,branch:show.branch,hall:show.hallId,hallName:show.hallName};
  },
  transfer(item,layout,show){
    if(!item.shape||item.shape!==layout.shape||item.labels?.length!==item.marks.length)return null;
    const marks=item.labels.map(label=>layout.labels.get(label));
    if(marks.some(id=>!id)||new Set(marks).size!==marks.length)return null;
    return {id:crypto.randomUUID(),source:item.id,name:item.name,marks,layoutKey:this.key(show),
      signature:layout.signature,shape:layout.shape,labels:item.labels,branch:show.branch,hall:show.hallId,hallName:show.hallName};
  },
  async active(key){
    const book=await this.read(key);
    return book.items.find(t=>t.id===book.active);
  }
};
