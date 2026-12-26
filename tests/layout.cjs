// Descending numbers match the supplied plan. Include unavailable rows so
// two separated blocks cannot become neighbors when the middle row sells out.
module.exports=function layout(open={}){
  return [...'EFGHJKLMN'].flatMap((row,y)=>Array.from({length:20},(_,x)=>{
    const n=24-x,label=row+n;
    return {id:label,label,row,col:x+1,x,y,price:40000,available:!!open[row]?.includes(n)};
  }));
};
